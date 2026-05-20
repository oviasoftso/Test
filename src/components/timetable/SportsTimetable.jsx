import { db } from '@/api/base44Client';

import React, { useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Plus, Trophy, Trash2, Sparkles, MapPin, Users } from 'lucide-react';
import { format } from 'date-fns';

const SPORTS = ['Athletics', 'Football', 'Netball', 'Cricket', 'Basketball', 'Volleyball', 'Table Tennis', 'Chess', 'Swimming', 'Rugby', 'Tennis', 'Cross Country'];
const SPORT_COLORS = { Athletics: '#ef4444', Football: '#22c55e', Netball: '#ec4899', Cricket: '#f59e0b', Basketball: '#f97316', Volleyball: '#8b5cf6', default: '#1e3a5f' };

export default function SportsTimetable({ user, canEdit }) {
  const [showForm, setShowForm] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [form, setForm] = useState({ date: '', subject: '', class_name: '', room: '', teacher_name: '', notes: '', period_start: '', period_end: '', timetable_type: 'sports', day: 'Monday', period: 1 });
  const queryClient = useQueryClient();

  const { data: slots = [] } = useQuery({ queryKey: ['timetable'], queryFn: () => db.entities.TimetableSlot.list('-created_date', 500) });
  const { data: teachers = [] } = useQuery({ queryKey: ['teachers'], queryFn: () => db.entities.User.list(), select: d => d.filter(u => u.role === 'teacher') });
  const { data: classes = [] } = useQuery({ queryKey: ['classes'], queryFn: () => db.entities.SchoolClass.list('name', 50) });

  const sportsSlots = slots.filter(s => s.timetable_type === 'sports').sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const byDate = sportsSlots.reduce((acc, s) => { const d = s.date || 'Ongoing'; if (!acc[d]) acc[d] = []; acc[d].push(s); return acc; }, {});

  const handleSave = async () => {
    await db.entities.TimetableSlot.create({ ...form, timetable_type: 'sports' });
    queryClient.invalidateQueries({ queryKey: ['timetable'] });
    setShowForm(false);
  };

  const handleDelete = async (id) => { await db.entities.TimetableSlot.delete(id); queryClient.invalidateQueries({ queryKey: ['timetable'] }); };

  const handleAIGenerate = async (config) => {
    setGenerating(true);
    const res = await db.integrations.Core.InvokeLLM({
      prompt: `Generate a sports fixtures and activities timetable for Marist Brothers Dete Secondary School.
Sports term: ${config.start_date} to ${config.end_date}
Sports to include: ${config.sports}
Classes/Teams: ${config.classes.join(', ')}
Schedule inter-house and inter-school competitions. Include practice sessions and match days.
Typical sports times: afternoons 14:30-17:00 and Saturdays 08:00-13:00.`,
      response_json_schema: {
        type: 'object',
        properties: {
          fixtures: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                date: { type: 'string' },
                sport: { type: 'string' },
                activity_type: { type: 'string', enum: ['practice', 'inter-house', 'inter-school', 'tournament'] },
                teams: { type: 'string' },
                venue: { type: 'string' },
                start_time: { type: 'string' },
                end_time: { type: 'string' }
              }
            }
          }
        }
      }
    });
    for (const f of (res.fixtures || [])) {
      await db.entities.TimetableSlot.create({
        timetable_type: 'sports', day: 'Monday', period: 1,
        date: f.date, subject: f.sport, class_name: f.teams || '',
        room: f.venue || '', period_start: f.start_time || '', period_end: f.end_time || '',
        notes: f.activity_type || '', ai_generated: true
      });
    }
    queryClient.invalidateQueries({ queryKey: ['timetable'] });
    setGenerating(false);
    setShowAI(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center"><Trophy className="w-4 h-4 text-emerald-600" /></div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Sports Schedule & Fixtures</h3>
            <p className="text-xs text-muted-foreground">{sportsSlots.length} fixtures scheduled</p>
          </div>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowAI(true)}><Sparkles className="w-3.5 h-3.5 mr-1.5 text-primary" /> AI Generate</Button>
            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setShowForm(true)}><Plus className="w-3.5 h-3.5 mr-1.5" /> Add Fixture</Button>
          </div>
        )}
      </div>

      {sportsSlots.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Trophy className="w-12 h-12 mx-auto mb-3 opacity-20" />
          <p>No sports fixtures yet</p>
          {canEdit && <Button size="sm" variant="outline" className="mt-3" onClick={() => setShowAI(true)}><Sparkles className="w-3.5 h-3.5 mr-1.5" /> Generate with AI</Button>}
        </div>
      ) : (
        Object.entries(byDate).map(([date, daySlots]) => (
          <Card key={date} className="border-0 shadow-sm">
            <div className="px-5 pt-4 pb-1">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                {date !== 'Ongoing' ? format(new Date(date), 'EEEE, MMMM d yyyy') : 'Ongoing'}
              </p>
            </div>
            <CardContent className="space-y-2 pb-4">
              {daySlots.map(s => {
                const color = SPORT_COLORS[s.subject] || SPORT_COLORS.default;
                return (
                  <div key={s.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border-l-4 transition-shadow hover:shadow-sm" style={{ borderLeftColor: color }}>
                    <div className="min-w-[60px] text-center">
                      <p className="text-xs font-bold" style={{ color }}>{s.period_start || '—'}</p>
                      <p className="text-[10px] text-muted-foreground">{s.period_end || ''}</p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-foreground">{s.subject}</span>
                        {s.notes && <Badge className="text-[10px] capitalize" style={{ backgroundColor: color + '15', color }}>{s.notes}</Badge>}
                        {s.ai_generated && <span className="text-[10px] text-primary">✦ AI</span>}
                      </div>
                      <div className="flex gap-3 mt-0.5 text-xs text-muted-foreground">
                        {s.class_name && <span className="flex items-center gap-1"><Users className="w-3 h-3" />{s.class_name}</span>}
                        {s.room && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{s.room}</span>}
                        {s.teacher_name && <span>{s.teacher_name}</span>}
                      </div>
                    </div>
                    {canEdit && <button onClick={() => handleDelete(s.id)} className="text-red-300 hover:text-red-500 ml-2"><Trash2 className="w-3.5 h-3.5" /></button>}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ))
      )}

      {/* Add Fixture */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-foreground">Add Sports Fixture</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Date</Label><Input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} /></div>
            <div>
              <Label>Sport</Label>
              <Select value={form.subject} onValueChange={v => setForm({...form, subject: v})}>
                <SelectTrigger><SelectValue placeholder="Select sport" /></SelectTrigger>
                <SelectContent>{SPORTS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Teams / Classes</Label><Input value={form.class_name} onChange={e => setForm({...form, class_name: e.target.value})} placeholder="e.g. Form 3A vs Form 3B" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Start</Label><Input value={form.period_start} onChange={e => setForm({...form, period_start: e.target.value})} placeholder="14:30" /></div>
              <div><Label>End</Label><Input value={form.period_end} onChange={e => setForm({...form, period_end: e.target.value})} placeholder="17:00" /></div>
            </div>
            <div><Label>Venue</Label><Input value={form.room} onChange={e => setForm({...form, room: e.target.value})} placeholder="Sports Field" /></div>
            <div><Label>Type</Label>
              <Select value={form.notes} onValueChange={v => setForm({...form, notes: v})}>
                <SelectTrigger><SelectValue placeholder="Fixture type" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="practice">Practice</SelectItem>
                  <SelectItem value="inter-house">Inter-house</SelectItem>
                  <SelectItem value="inter-school">Inter-school</SelectItem>
                  <SelectItem value="tournament">Tournament</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleSave} disabled={!form.date || !form.subject} className="w-full bg-emerald-600 hover:bg-emerald-700">Save Fixture</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Generator */}
      <AIFixtureGenerator open={showAI} onClose={() => setShowAI(false)} onGenerate={handleAIGenerate} generating={generating} classes={classes} />
    </div>
  );
}

function AIFixtureGenerator({ open, onClose, onGenerate, generating, classes }) {
  const [config, setConfig] = useState({ start_date: '', end_date: '', sports: '', classes: [] });
  const toggleClass = (n) => setConfig(c => ({ ...c, classes: c.classes.includes(n) ? c.classes.filter(x => x !== n) : [...c.classes, n] }));
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle className="flex items-center gap-2 text-foreground"><Sparkles className="w-4 h-4 text-primary" /> AI Fixtures Generator</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div><Label>From</Label><Input type="date" value={config.start_date} onChange={e => setConfig({...config, start_date: e.target.value})} /></div>
            <div><Label>To</Label><Input type="date" value={config.end_date} onChange={e => setConfig({...config, end_date: e.target.value})} /></div>
          </div>
          <div><Label>Sports (comma-separated)</Label><Input value={config.sports} onChange={e => setConfig({...config, sports: e.target.value})} placeholder="Football, Netball, Athletics..." /></div>
          <div>
            <Label>Teams / Classes</Label>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {classes.map(c => (
                <button key={c.id} onClick={() => toggleClass(c.name)} className={`text-xs px-2 py-1 rounded-full border transition-colors ${config.classes.includes(c.name) ? 'bg-emerald-600 text-white border-emerald-600' : 'border-border text-muted-foreground hover:border-emerald-300'}`}>{c.name}</button>
              ))}
            </div>
          </div>
          <Button onClick={() => onGenerate(config)} disabled={generating || !config.start_date || !config.sports} className="w-full bg-emerald-600 hover:bg-emerald-700">
            {generating ? <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Generating...</span> : <span className="flex items-center gap-2"><Sparkles className="w-4 h-4" /> Generate Fixtures</span>}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}