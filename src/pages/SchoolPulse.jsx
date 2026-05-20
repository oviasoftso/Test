import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Heart, TrendingUp, TrendingDown, Minus, Shield, BarChart3, Brain
} from 'lucide-react';

const MOODS = [
  { value: 5, emoji: '🌟', label: 'Excellent', color: 'bg-emerald-100 border-emerald-300 text-emerald-700', dot: 'bg-emerald-500' },
  { value: 4, emoji: '😊', label: 'Good', color: 'bg-blue-100 border-blue-300 text-blue-700', dot: 'bg-blue-500' },
  { value: 3, emoji: '😐', label: 'Neutral', color: 'bg-muted border-border text-muted-foreground', dot: 'bg-slate-400' },
  { value: 2, emoji: '😔', label: 'Tough', color: 'bg-amber-100 border-amber-300 text-amber-700', dot: 'bg-amber-500' },
  { value: 1, emoji: '😰', label: 'Difficult', color: 'bg-red-100 border-red-300 text-red-700', dot: 'bg-red-500' },
];

const CATEGORIES = ['Workload', 'Student Behaviour', 'Resources', 'Support', 'Environment', 'General'];

// We'll store pulses in the Announcement entity (repurposed) or create a lightweight approach
// Actually using a simple in-memory + LLM approach to keep it elegant

export default function SchoolPulse() {
  const [user, setUser] = useState(null);
  const [selectedMood, setSelectedMood] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('General');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [aiSummary, setAiSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    db.auth.me().then(u => {
      setUser(u);
      // Check if already submitted today
      const key = `pulse_${u.id}_${new Date().toDateString()}`;
      if (localStorage.getItem(key)) setSubmitted(true);
    }).catch(() => {});
  }, []);

  // Store pulses as Announcements (body encodes mood data as JSON)
  const { data: pulses = [] } = useQuery({
    queryKey: ['pulses'],
    queryFn: () => db.entities.Announcement.filter({ visible_to: 'admin_only' }, '-created_date', 100),
    select: data => data.filter(a => a.title === '__PULSE__').map(a => {
      try { return { ...JSON.parse(a.body), id: a.id, created_date: a.created_date }; } catch { return null; }
    }).filter(Boolean),
  });

  const submitMutation = useMutation({
    mutationFn: () => db.entities.Announcement.create({
      title: '__PULSE__',
      body: JSON.stringify({
        mood: selectedMood,
        category: selectedCategory,
        note: note.trim(),
        date: new Date().toDateString(),
      }),
      visible_to: 'admin_only',
      priority: 'normal',
      author_name: 'anonymous',
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pulses'] });
      const key = `pulse_${user?.id}_${new Date().toDateString()}`;
      localStorage.setItem(key, '1');
      setSubmitted(true);
    },
  });

  const todayPulses = pulses.filter(p => p.date === new Date().toDateString());
  const avgMood = todayPulses.length > 0 ? todayPulses.reduce((s, p) => s + p.mood, 0) / todayPulses.length : null;

  const moodDistribution = MOODS.map(m => ({
    ...m,
    count: todayPulses.filter(p => p.mood === m.value).length,
  }));

  const categoryBreakdown = CATEGORIES.map(cat => ({
    label: cat,
    count: todayPulses.filter(p => p.category === cat).length,
  })).filter(c => c.count > 0).sort((a, b) => b.count - a.count);

  const last7Days = [...Array(7)].map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - i);
    const ds = d.toDateString();
    const dayPulses = pulses.filter(p => p.date === ds);
    return {
      date: d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }),
      avg: dayPulses.length > 0 ? dayPulses.reduce((s, p) => s + p.mood, 0) / dayPulses.length : null,
      count: dayPulses.length,
    };
  }).reverse();

  const getMoodLabel = (val) => {
    if (!val) return '—';
    if (val >= 4.5) return '🌟 Excellent';
    if (val >= 3.5) return '😊 Good';
    if (val >= 2.5) return '😐 Neutral';
    if (val >= 1.5) return '😔 Tough';
    return '😰 Difficult';
  };

  const getTrend = () => {
    const recent = last7Days.filter(d => d.avg !== null);
    if (recent.length < 2) return null;
    const diff = recent[recent.length - 1].avg - recent[0].avg;
    if (diff > 0.3) return 'up';
    if (diff < -0.3) return 'down';
    return 'stable';
  };

  const generateAISummary = async () => {
    setLoadingSummary(true);
    const weekData = last7Days.map(d => `${d.date}: avg ${d.avg?.toFixed(1) || 'no data'} (${d.count} responses)`).join('\n');
    const notes = todayPulses.filter(p => p.note).map(p => `[${p.category}] ${p.note}`).join('\n');
    const res = await db.integrations.Core.InvokeLLM({
      prompt: `You are a school wellbeing analyst. Analyse this anonymous staff pulse data from Marist Brothers Dete Secondary School.

7-Day Mood Data:
${weekData}

Today's Category Breakdown: ${categoryBreakdown.map(c => `${c.label}: ${c.count}`).join(', ')}
Today's Anonymous Notes: ${notes || 'None provided'}

Provide:
1. Overall wellbeing assessment (2-3 sentences)
2. Key concerns to address
3. Positive signals
4. 3 specific actionable recommendations for school leadership
Keep it supportive and constructive. Do not identify individuals.`,
      response_json_schema: {
        type: 'object',
        properties: {
          assessment: { type: 'string' },
          concerns: { type: 'array', items: { type: 'string' } },
          positives: { type: 'array', items: { type: 'string' } },
          recommendations: { type: 'array', items: { type: 'string' } },
        }
      }
    });
    setAiSummary(res);
    setLoadingSummary(false);
  };

  const trend = getTrend();
  const isAdmin = user?.role === 'admin';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center">
            <Heart className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">School Pulse</h2>
            <p className="text-xs text-muted-foreground">Anonymous daily wellbeing check-in for all staff</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Shield className="w-3.5 h-3.5" />
          <span>100% anonymous · Never linked to individuals</span>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {/* Left: Submit pulse */}
        <div className="space-y-4">
          {!submitted ? (
            <Card className="border-0 shadow-sm">
              <CardContent className="p-5 space-y-4">
                <div>
                  <p className="text-sm font-semibold text-foreground mb-3">How is your day going?</p>
                  <div className="grid grid-cols-5 gap-2">
                    {MOODS.map(m => (
                      <button
                        key={m.value}
                        onClick={() => setSelectedMood(m.value)}
                        className={`flex flex-col items-center p-3 rounded-2xl border-2 transition-all ${
                          selectedMood === m.value
                            ? m.color + ' scale-105 shadow-md'
                            : 'border-border/40 hover:border-border bg-white'
                        }`}
                      >
                        <span className="text-2xl">{m.emoji}</span>
                        <span className="text-[10px] mt-1 font-medium">{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-2">What area relates to this?</p>
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.map(cat => (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                          selectedCategory === cat
                            ? 'bg-primary text-white border-[#1e3a5f]'
                            : 'bg-white text-muted-foreground border-border hover:border-border'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Optional note (anonymous)</p>
                  <Textarea
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    placeholder="Anything you'd like leadership to know... (completely anonymous)"
                    className="resize-none text-sm h-20 border-border"
                    maxLength={280}
                  />
                  <p className="text-[10px] text-muted-foreground/50 text-right mt-0.5">{note.length}/280</p>
                </div>

                <Button
                  onClick={() => submitMutation.mutate()}
                  disabled={!selectedMood || submitMutation.isPending}
                  className="w-full bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white"
                >
                  {submitMutation.isPending ? 'Submitting...' : <span className="flex items-center gap-2"><Heart className="w-4 h-4" /> Submit My Pulse</span>}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-0 shadow-sm bg-gradient-to-br from-emerald-50 to-green-50 border border-emerald-200">
              <CardContent className="p-6 text-center space-y-2">
                <div className="text-4xl">✅</div>
                <p className="font-bold text-emerald-700">Thanks for checking in!</p>
                <p className="text-xs text-emerald-600">Your anonymous pulse has been recorded. Come back tomorrow.</p>
              </CardContent>
            </Card>
          )}

          {/* 7-day trend */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-foreground flex items-center gap-2">
                <BarChart3 className="w-4 h-4" /> 7-Day Mood Trend
                {trend === 'up' && <TrendingUp className="w-4 h-4 text-emerald-500" />}
                {trend === 'down' && <TrendingDown className="w-4 h-4 text-red-500" />}
                {trend === 'stable' && <Minus className="w-4 h-4 text-muted-foreground" />}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="flex items-end gap-1.5 h-24">
                {last7Days.map((d, i) => (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    <div className="w-full rounded-t-lg transition-all" style={{
                      height: d.avg ? `${(d.avg / 5) * 72}px` : '4px',
                      background: d.avg
                        ? d.avg >= 4 ? '#22c55e' : d.avg >= 3 ? '#3b82f6' : d.avg >= 2 ? '#f59e0b' : '#ef4444'
                        : '#f1f5f9',
                      minHeight: '4px',
                    }} title={d.avg ? `Avg: ${d.avg.toFixed(1)} (${d.count} responses)` : 'No data'} />
                    <span className="text-[9px] text-muted-foreground leading-tight text-center">{d.date}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Admin view */}
        <div className="space-y-4">
          {/* Today's snapshot */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-foreground">Today's Snapshot</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-3xl font-black text-foreground">{getMoodLabel(avgMood)}</p>
                  <p className="text-xs text-muted-foreground">{todayPulses.length} response{todayPulses.length !== 1 ? 's' : ''} today</p>
                </div>
                {avgMood && (
                  <div className={`text-5xl`}>{MOODS.find(m => Math.round(avgMood) === m.value)?.emoji || '😐'}</div>
                )}
              </div>

              {/* Mood bars */}
              <div className="space-y-1.5">
                {moodDistribution.map(m => (
                  <div key={m.value} className="flex items-center gap-2">
                    <span className="text-sm w-5">{m.emoji}</span>
                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                      <div className={`h-full rounded-full transition-all ${m.dot}`}
                        style={{ width: todayPulses.length ? `${(m.count / todayPulses.length) * 100}%` : '0%' }} />
                    </div>
                    <span className="text-xs text-muted-foreground w-8 text-right">{m.count > 0 ? m.count : ''}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Category breakdown */}
          {categoryBreakdown.length > 0 && (
            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-2"><CardTitle className="text-sm text-foreground">What's on people's minds</CardTitle></CardHeader>
              <CardContent className="pt-0">
                <div className="flex flex-wrap gap-2">
                  {categoryBreakdown.map(c => (
                    <div key={c.label} className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/5 rounded-full">
                      <span className="text-xs font-semibold text-foreground">{c.label}</span>
                      <span className="text-xs bg-primary text-white rounded-full w-4 h-4 flex items-center justify-center">{c.count}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* AI Wellbeing Analysis (Admin only) */}
          {isAdmin && (
            <Card className="border-0 shadow-sm">
              <CardContent className="p-4 space-y-3">
                <Button onClick={generateAISummary} disabled={loadingSummary || todayPulses.length === 0} className="w-full bg-gradient-to-r from-[#c5a84a] to-amber-500 text-foreground font-semibold">
                  {loadingSummary
                    ? <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-[#1e3a5f]/30 border-t-[#1e3a5f] rounded-full animate-spin" /> Analysing...</span>
                    : <span className="flex items-center gap-2"><Brain className="w-4 h-4" /> AI Wellbeing Analysis</span>}
                </Button>

                {aiSummary && (
                  <div className="space-y-3 pt-1">
                    <p className="text-xs text-muted-foreground">{aiSummary.assessment}</p>
                    {aiSummary.concerns?.length > 0 && (
                      <div>
                        <p className="text-xs font-bold text-amber-600 mb-1">⚠ Key Concerns</p>
                        {aiSummary.concerns.map((c, i) => <p key={i} className="text-xs text-muted-foreground">• {c}</p>)}
                      </div>
                    )}
                    {aiSummary.positives?.length > 0 && (
                      <div>
                        <p className="text-xs font-bold text-emerald-600 mb-1">✓ Positive Signals</p>
                        {aiSummary.positives.map((c, i) => <p key={i} className="text-xs text-muted-foreground">• {c}</p>)}
                      </div>
                    )}
                    {aiSummary.recommendations?.length > 0 && (
                      <div>
                        <p className="text-xs font-bold text-foreground mb-1">💡 Recommendations</p>
                        {aiSummary.recommendations.map((c, i) => <p key={i} className="text-xs text-muted-foreground">• {c}</p>)}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}