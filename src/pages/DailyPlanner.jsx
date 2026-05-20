import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { BookOpen, ClipboardList, Megaphone,
  CheckCircle2, Sparkles, Target,
  AlarmClock, Zap, Sun, Edit3
} from 'lucide-react';

const PERIODS = [
  { num: 1, start: '7:30', end: '8:10' }, { num: 2, start: '8:10', end: '8:50' },
  { num: 3, start: '8:50', end: '9:30' }, { num: 4, start: '9:50', end: '10:30' },
  { num: 5, start: '10:30', end: '11:10' }, { num: 6, start: '11:10', end: '11:50' },
  { num: 7, start: '12:30', end: '13:10' }, { num: 8, start: '13:10', end: '13:50' },
  { num: 9, start: '13:50', end: '14:30' }, { num: 10, start: '14:30', end: '15:10' },
];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const SUBJECT_COLORS = ['#1e3a5f','#7c3aed','#0369a1','#065f46','#9a3412','#6b21a8','#0e7490','#c5a84a','#b45309','#dc2626'];

function getSubjectColor(subject) {
  if (!subject) return '#1e3a5f';
  let hash = 0;
  for (let i = 0; i < subject.length; i++) hash = subject.charCodeAt(i) + ((hash << 5) - hash);
  return SUBJECT_COLORS[Math.abs(hash) % SUBJECT_COLORS.length];
}

export default function DailyPlanner() {
  const [user, setUser] = useState(null);
  const [aiDigest, setAiDigest] = useState(null);
  const [loadingDigest, setLoadingDigest] = useState(false);
  const [personalNote, setPersonalNote] = useState('');
  const [editingNote, setEditingNote] = useState(false);
  const queryClient = useQueryClient();

  const today = DAYS[new Date().getDay()];
  const todayStr = new Date().toISOString().split('T')[0];
  const now = new Date();
  const currentMins = now.getHours() * 60 + now.getMinutes();

  useEffect(() => {
    db.auth.me().then(u => {
      setUser(u);
      const savedNote = localStorage.getItem(`planner_note_${u.id}_${todayStr}`);
      if (savedNote) setPersonalNote(savedNote);
    }).catch(() => {});
  }, []);

  const { data: slots = [] } = useQuery({
    queryKey: ['timetable'],
    queryFn: () => db.entities.TimetableSlot.list('-created_date', 500),
  });
  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => db.entities.Task.list('-created_date', 100),
  });
  const { data: announcements = [] } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => db.entities.Announcement.list('-created_date', 10),
  });
  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => db.entities.CalendarEvent.list('-date', 10),
  });

  const myLessons = slots.filter(s =>
    s.teacher_id === user?.id &&
    s.day === today &&
    (!s.timetable_type || s.timetable_type === 'lesson')
  ).sort((a, b) => a.period - b.period);

  const myTasks = tasks.filter(t =>
    t.assigned_to_ids?.includes(user?.id) &&
    t.status !== 'completed'
  ).sort((a, b) => {
    const priority = { urgent: 0, medium: 1, low: 2 };
    return (priority[a.priority] || 1) - (priority[b.priority] || 1);
  });

  const todayEvents = events.filter(e => e.date === todayStr || (e.date <= todayStr && e.end_date >= todayStr));
  const relevantAnnouncements = announcements.filter(a => a.visible_to === 'all' || a.visible_to === 'teachers').slice(0, 3);

  const dueSoonTasks = myTasks.filter(t => {
    if (!t.deadline) return false;
    const diff = new Date(t.deadline) - new Date();
    return diff > 0 && diff < 48 * 3600 * 1000;
  });

  const overdueTasks = myTasks.filter(t => {
    if (!t.deadline) return false;
    return new Date(t.deadline) < new Date();
  });

  const acknowledgeMutation = useMutation({
    mutationFn: async (task) => {
      const alreadyAck = task.acknowledged_by?.includes(user?.id);
      if (!alreadyAck) {
        await db.entities.Task.update(task.id, {
          acknowledged_by: [...(task.acknowledged_by || []), user?.id],
          status: 'acknowledged',
        });
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  });

  const saveNote = () => {
    if (user) localStorage.setItem(`planner_note_${user.id}_${todayStr}`, personalNote);
    setEditingNote(false);
  };

  const generateAIDigest = async () => {
    setLoadingDigest(true);
    const lessonsText = myLessons.map(l => `Period ${l.period} (${PERIODS.find(p=>p.num===l.period)?.start}): ${l.subject} — ${l.class_name}${l.room ? ' in ' + l.room : ''}`).join('\n') || 'No lessons scheduled';
    const tasksText = myTasks.slice(0, 5).map(t => `- ${t.title} [${t.priority}${t.deadline ? ', due: ' + new Date(t.deadline).toLocaleDateString() : ''}]`).join('\n') || 'No pending tasks';

    const res = await db.integrations.Core.InvokeLLM({
      prompt: `You are an intelligent school assistant for ${user?.full_name || 'a teacher'} at Marist Brothers Dete Secondary School, Zimbabwe.

Today is ${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.

Today's Schedule:
${lessonsText}

Pending Tasks:
${tasksText}

Events today: ${todayEvents.map(e => e.title).join(', ') || 'None'}

Provide a practical morning briefing:
1. A motivational but concise greeting (1 sentence, specific to their day)
2. Top 3 priorities for today
3. A preparation tip for each lesson today (if any)
4. Any time management advice based on workload`,
      response_json_schema: {
        type: 'object',
        properties: {
          greeting: { type: 'string' },
          top_priorities: { type: 'array', items: { type: 'string' } },
          lesson_tips: { type: 'array', items: { type: 'object', properties: { lesson: { type: 'string' }, tip: { type: 'string' } } } },
          time_management_tip: { type: 'string' },
        }
      }
    });
    setAiDigest(res);
    setLoadingDigest(false);
  };

  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-5 pb-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#1e3a5f] via-[#2a4f7a] to-[#1e3a5f] rounded-2xl p-5 text-white">
        <div className="absolute -top-8 -right-8 w-40 h-40 rounded-full bg-primary/10 pointer-events-none" />
        <div className="relative">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="text-white/50 text-xs">
                {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
              </p>
              <h1 className="text-xl font-bold mt-0.5">{greeting}, {user?.full_name?.split(' ')[0] || 'Teacher'} ☀️</h1>
              <p className="text-white/50 text-xs mt-1">
                {myLessons.length > 0 ? `${myLessons.length} lesson${myLessons.length > 1 ? 's' : ''} today` : 'No lessons scheduled today'} · {myTasks.length} pending task{myTasks.length !== 1 ? 's' : ''}
              </p>
            </div>
            <div className="flex gap-2">
              {overdueTasks.length > 0 && (
                <div className="flex items-center gap-1.5 bg-red-500/20 border border-red-400/30 rounded-xl px-3 py-2">
                  <Zap className="w-3.5 h-3.5 text-red-300" />
                  <span className="text-xs text-red-200">{overdueTasks.length} overdue</span>
                </div>
              )}
              {dueSoonTasks.length > 0 && (
                <div className="flex items-center gap-1.5 bg-amber-500/20 border border-amber-400/30 rounded-xl px-3 py-2">
                  <AlarmClock className="w-3.5 h-3.5 text-amber-300" />
                  <span className="text-xs text-amber-200">Due soon</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* AI Morning Digest */}
      <Card className="border-[#c5a84a]/30 bg-gradient-to-br from-[#c5a84a]/5 to-amber-50 shadow-sm">
        <CardContent className="p-4 space-y-3">
          {!aiDigest ? (
            <Button
              onClick={generateAIDigest}
              disabled={loadingDigest}
              className="w-full bg-gradient-to-r from-[#c5a84a] to-amber-500 text-foreground font-semibold"
            >
              {loadingDigest
                ? <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-[#1e3a5f]/30 border-t-[#1e3a5f] rounded-full animate-spin" />Generating your day briefing...</span>
                : <span className="flex items-center gap-2"><Sparkles className="w-4 h-4" /> Generate AI Day Briefing</span>}
            </Button>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                <span className="font-bold text-foreground text-sm">Your AI Day Briefing</span>
              </div>
              <p className="text-sm text-foreground italic">"{aiDigest.greeting}"</p>
              {aiDigest.top_priorities?.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-foreground mb-1.5 flex items-center gap-1"><Target className="w-3 h-3" /> Top Priorities</p>
                  {aiDigest.top_priorities.map((p, i) => (
                    <div key={i} className="flex items-start gap-2 mb-1">
                      <span className="w-4 h-4 rounded-full bg-primary text-white text-[10px] flex items-center justify-center flex-shrink-0 mt-0.5">{i+1}</span>
                      <p className="text-xs text-muted-foreground">{p}</p>
                    </div>
                  ))}
                </div>
              )}
              {aiDigest.lesson_tips?.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-foreground mb-1.5 flex items-center gap-1"><BookOpen className="w-3 h-3" /> Lesson Tips</p>
                  {aiDigest.lesson_tips.map((lt, i) => (
                    <div key={i} className="bg-white/70 rounded-xl p-2.5 mb-2">
                      <p className="text-xs font-semibold text-foreground">{lt.lesson}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{lt.tip}</p>
                    </div>
                  ))}
                </div>
              )}
              {aiDigest.time_management_tip && (
                <div className="bg-white/70 rounded-xl p-2.5">
                  <p className="text-xs font-bold text-emerald-600 mb-1">⏰ Time Management</p>
                  <p className="text-xs text-muted-foreground">{aiDigest.time_management_tip}</p>
                </div>
              )}
              <Button variant="outline" size="sm" className="text-xs" onClick={() => setAiDigest(null)}>
                Regenerate
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-5">
        {/* Today's Lessons */}
        <div>
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" /> Today's Lessons
          </h3>
          {myLessons.length === 0 ? (
            <div className="text-center py-8 bg-white rounded-2xl border border-border/40">
              <Sun className="w-8 h-8 text-slate-200 mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">No lessons on {today}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {myLessons.map((lesson, i) => {
                const period = PERIODS.find(p => p.num === lesson.period);
                const startMins = period ? parseInt(period.start.split(':')[0]) * 60 + parseInt(period.start.split(':')[1]) : 0;
                const endMins = period ? parseInt(period.end.split(':')[0]) * 60 + parseInt(period.end.split(':')[1]) : 0;
                const isNow = currentMins >= startMins && currentMins < endMins;
                const isPast = currentMins >= endMins;
                const color = getSubjectColor(lesson.subject);

                return (
                  <div key={i} className={`flex items-center gap-3 p-3 rounded-2xl border transition-all ${
                    isNow ? 'bg-primary text-white border-[#1e3a5f] shadow-lg' :
                    isPast ? 'bg-muted/50 border-border/40 opacity-60' :
                    'bg-white border-border/40 hover:shadow-sm'
                  }`}>
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${isNow ? 'bg-white/20' : ''}`}
                      style={!isNow ? { background: color + '20' } : {}}>
                      <span className={`text-xs font-black ${isNow ? 'text-white' : ''}`} style={!isNow ? { color } : {}}>P{lesson.period}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-bold truncate ${isNow ? 'text-white' : 'text-foreground'}`}>{lesson.subject}</p>
                      <p className={`text-xs truncate ${isNow ? 'text-white/70' : 'text-muted-foreground'}`}>
                        {lesson.class_name} {lesson.room ? `· ${lesson.room}` : ''}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className={`text-xs font-semibold ${isNow ? 'text-white/80' : 'text-muted-foreground'}`}>{period?.start}</p>
                      {isNow && <Badge className="text-[10px] bg-primary text-foreground border-0 mt-1">Now</Badge>}
                      {isPast && !isNow && <CheckCircle2 className="w-4 h-4 text-emerald-400 ml-auto mt-1" />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* My Tasks */}
        <div>
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <ClipboardList className="w-3.5 h-3.5" /> My Tasks
          </h3>
          {myTasks.length === 0 ? (
            <div className="text-center py-8 bg-white rounded-2xl border border-border/40">
              <CheckCircle2 className="w-8 h-8 text-emerald-200 mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">All clear — no pending tasks!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {myTasks.slice(0, 6).map((task, i) => {
                const isOverdue = task.deadline && new Date(task.deadline) < new Date();
                const isDueSoon = task.deadline && !isOverdue && (new Date(task.deadline) - new Date()) < 48 * 3600 * 1000;
                const isAcknowledged = task.acknowledged_by?.includes(user?.id);

                return (
                  <div key={i} className={`p-3 rounded-2xl border transition-all ${
                    isOverdue ? 'bg-red-50 border-red-200' : isDueSoon ? 'bg-amber-50 border-amber-200' : 'bg-white border-border/40'
                  }`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-foreground truncate">{task.title}</span>
                          <Badge className={`text-[10px] flex-shrink-0 ${
                            task.priority === 'urgent' ? 'bg-red-100 text-red-700' :
                            task.priority === 'medium' ? 'bg-amber-100 text-amber-700' :
                            'bg-muted text-muted-foreground'
                          }`}>{task.priority}</Badge>
                        </div>
                        {task.deadline && (
                          <p className={`text-xs mt-0.5 ${isOverdue ? 'text-red-600 font-medium' : isDueSoon ? 'text-amber-600' : 'text-muted-foreground'}`}>
                            {isOverdue ? '⚠ Overdue: ' : isDueSoon ? '⏰ Due soon: ' : 'Due: '}
                            {new Date(task.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                          </p>
                        )}
                      </div>
                      {!isAcknowledged && task.require_acknowledgment && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-[10px] h-7 px-2 flex-shrink-0"
                          onClick={() => acknowledgeMutation.mutate(task)}
                          disabled={acknowledgeMutation.isPending}
                        >
                          Acknowledge
                        </Button>
                      )}
                      {isAcknowledged && <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-1" />}
                    </div>
                  </div>
                );
              })}
              {myTasks.length > 6 && (
                <p className="text-xs text-muted-foreground text-center py-2">+{myTasks.length - 6} more tasks</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Announcements + Personal Note */}
      <div className="grid md:grid-cols-2 gap-5">
        {/* Announcements */}
        {relevantAnnouncements.length > 0 && (
          <div>
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Megaphone className="w-3.5 h-3.5" /> Latest Announcements
            </h3>
            <div className="space-y-2">
              {relevantAnnouncements.map((a, i) => (
                <div key={i} className={`p-3 rounded-2xl border ${
                  a.priority === 'urgent' ? 'bg-red-50 border-red-200' :
                  a.priority === 'important' ? 'bg-amber-50 border-amber-200' :
                  'bg-white border-border/40'
                }`}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-foreground">{a.title}</span>
                    {a.priority !== 'normal' && (
                      <Badge className={`text-[10px] ${a.priority === 'urgent' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                        {a.priority}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">{a.body}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Personal Note */}
        <div>
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <Edit3 className="w-3.5 h-3.5" /> My Notes for Today
          </h3>
          <div className="bg-white rounded-2xl border border-border/40 p-4">
            {editingNote ? (
              <div className="space-y-2">
                <Textarea
                  value={personalNote}
                  onChange={e => setPersonalNote(e.target.value)}
                  placeholder="Jot down anything for today — reminders, things to prepare, ideas..."
                  className="resize-none text-sm h-28 border-border"
                  maxLength={500}
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={saveNote} className="bg-primary text-xs">Save</Button>
                  <Button size="sm" variant="outline" className="text-xs" onClick={() => setEditingNote(false)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div
                className="min-h-[80px] cursor-pointer"
                onClick={() => setEditingNote(true)}
              >
                {personalNote ? (
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{personalNote}</p>
                ) : (
                  <p className="text-sm text-muted-foreground/50 italic">Click to add notes for today...</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}