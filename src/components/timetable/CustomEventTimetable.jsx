import { db } from '@/api/base44Client';

import React, { useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Calendar, Trash2, Sparkles, MapPin, Users, Edit2 } from 'lucide-react';
import { format } from 'date-fns';

const EVENT_TYPES = ['Assembly', 'Workshop', 'Meeting', 'Trip', 'Camp', 'Cultural', 'Open Day', 'Fundraiser', 'Graduation', 'Prize Giving', 'Other'];
const TYPE_COLORS = { Assembly: '#1e3a5f', Workshop: '#7c3aed', Meeting: '#0369a1', Trip: '#065f46', Camp: '#9a3412', Cultural: '#c5a84a', 'Open Day': '#06b6d4', Fundraiser: '#ec4899', Graduation: '#f59e0b', default: '#64748b' };

export default function CustomEventTimetable({ user, canEdit }) {
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [showAI, setShowAI] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [form, setForm] = useState({ date: '', subject: '', class_name: '', room: '', teacher_name: '', notes: '', period_start: '', period_end: '', timetable_type: 'custom', day: 'Monday', period: 1 });
  const queryClient = useQueryClient();

  const { data: slots = [] } = useQuery({ queryKey: ['timetable'], queryFn: () => db.entities.TimetableSlot.list('-created_date', 500) });
  const { data: teachers = [] } = useQuery({ queryKey: ['teachers'], queryFn: () => db.entities.User.list(), select: d => d.filter(u => u.role === 'teacher') });

  const customSlots = slots.filter(s => s.timetable_type === 'custom').sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const byDate = customSlots.reduce((acc, s) => { const d = s.date || 'No Date'; if (!acc[d]) acc[d] = []; acc[d].push(s); return acc; }, {});

  const openEdit = (slot) => {
    setEditItem(slot);
    setForm({ ...slot });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (editItem) await db.entities.TimetableSlot.update(editItem.id, { ...form, timetable_type: 'custom' });
    else await db.entities.TimetableSlot.create({ ...form, timetable_type: 'custom' });
    queryClient.invalidateQueries({ queryKey: ['timetable'] });
    setShowForm(false);
    setEditItem(null);
  };

  const handleDelete = async (id) => { await db.entities.TimetableSlot.delete(id); queryClient.invalidateQueries({ queryKey: ['timetable'] }); };

  const handleAIGenerate = async (prompt) => {
    setGenerating(true);
    const res = await db.integrations.Core.InvokeLLM({
      prompt: `You are helping a school administrator plan custom events for Marist Brothers Dete Secondary School in Zimbabwe.
Based on this request, generate a structured event schedule:
"${prompt}"
Return realistic event entries with dates, times, and logistics.`,
      response_json_schema: {
        type: 'object',
        properties: {
          events: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                date: { type: 'string', description: 'YYYY-MM-DD' },
                event_type: { type: 'string' },
                title: { type: 'string' },
                target_group: { type: 'string' },
                venue: { type: 'string' },
                start_time: { type: 'string' },
                end_time: { type: 'string' },
                notes: { type: 'string' }
              }
            }
          }
        }
      }
    });
    for (const e of (res.events || [])) {
      await db.entities.TimetableSlot.create({
        timetable_type: 'custom', day: 'Monday', period: 1,
        date: e.date, subject: e.title || e.event_type,
        class_name: e.target_group || '',
        room: e.venue || '', period_start: e.start_time || '', period_end: e.end_time || '',
        notes: e.notes || '', ai_generated: true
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
          <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center"><Calendar className="w-4 h-4 text-purple-600" /></div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Custom Events</h3>
            <p className="text-xs text-muted-foreground">{customSlots.length} events scheduled</p>
          </div>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowAI(true)}><Sparkles className="w-3.5 h-3.5 mr-1.5 text-primary" /> AI Plan</Button>
            <Button size="sm" className="bg-purple-600 hover:bg-purple-700" onClick={() => { setEditItem(null); setForm({ date: '', subject: '', class_name: '', room: '', teacher_name: '', notes: '', period_start: '', period_end: '', timetable_type: 'custom', day: 'Monday', period: 1 }); setShowForm(true); }}>
              <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Event
            </Button>
          </div>
        )}
      </div>

      {customSlots.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Calendar className="w-12 h-12 mx-auto mb-3 opacity-20" />
          <p>No custom events yet</p>
          {canEdit && <Button size="sm" variant="outline" className="mt-3" onClick={() => setShowAI(true)}><Sparkles className="w-3.5 h-3.5 mr-1.5" /> Plan with AI</Button>}
        </div>
      ) : (
        Object.entries(byDate).map(([date, daySlots]) => (
          <Card key={date} className="border-0 shadow-sm">
            <div className="px-5 pt-4 pb-1">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                {date !== 'No Date' ? format(new Date(date), 'EEEE, MMMM d yyyy') : 'No Date Set'}
              </p>
            </div>
            <CardContent className="space-y-2 pb-4">
              {daySlots.map(s => {
                const color = TYPE_COLORS[s.subject] || TYPE_COLORS.default;
                return (
                  <div key={s.id} className="flex items-start gap-3 p-3 rounded-xl bg-muted/50 border-l-4 hover:shadow-sm transition-shadow" style={{ borderLeftColor: color }}>
                    <div className="min-w-[60px] text-center flex-shrink-0">
                      {s.period_start && <p className="text-xs font-bold" style={{ color }}>{s.period_start}</p>}
                      {s.period_end && <p className="text-[10px] text-muted-foreground">{s.period_end}</p>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-foreground">{s.subject}</span>
                        {s.ai_generated && <span className="text-[10px] text-primary">✦ AI</span>}
                      </div>
                      {s.notes && <p className="text-xs text-muted-foreground mt-0.5">{s.notes}</p>}
                      <div className="flex gap-3 mt-1 text-xs text-muted-foreground">
                        {s.class_name && <span className="flex items-center gap-1"><Users className="w-3 h-3" />{s.class_name}</span>}
                        {s.room && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{s.room}</span>}
                      </div>
                    </div>
                    {canEdit && (
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(s)} className="text-muted-foreground/50 hover:text-foreground"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDelete(s.id)} className="text-red-300 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ))
      )}

      {/* Add/Edit Form */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-foreground">{editItem ? 'Edit Event' : 'Add Custom Event'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Date</Label><Input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} /></div>
            <div><Label>Event Title</Label><Input value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} placeholder="e.g. Open Day, Workshop..." /></div>
            <div><Label>Target Group / Classes</Label><Input value={form.class_name} onChange={e => setForm({...form, class_name: e.target.value})} placeholder="e.g. All Forms, Form 6" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Start Time</Label><Input value={form.period_start} onChange={e => setForm({...form, period_start: e.target.value})} placeholder="08:00" /></div>
              <div><Label>End Time</Label><Input value={form.period_end} onChange={e => setForm({...form, period_end: e.target.value})} placeholder="13:00" /></div>
            </div>
            <div><Label>Venue</Label><Input value={form.room} onChange={e => setForm({...form, room: e.target.value})} placeholder="Main Hall" /></div>
            <div>
              <Label>Organiser</Label>
              <Select value={form.teacher_name} onValueChange={v => setForm({...form, teacher_name: v})}>
                <SelectTrigger><SelectValue placeholder="Select organiser" /></SelectTrigger>
                <SelectContent>{teachers.map(t => <SelectItem key={t.id} value={t.full_name}>{t.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Notes</Label><Input value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} placeholder="Additional details" /></div>
            <Button onClick={handleSave} disabled={!form.subject} className="w-full bg-purple-600 hover:bg-purple-700">
              {editItem ? 'Update Event' : 'Save Event'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Planner */}
      <AICustomPlanner open={showAI} onClose={() => setShowAI(false)} onGenerate={handleAIGenerate} generating={generating} />
    </div>
  );
}

function AICustomPlanner({ open, onClose, onGenerate, generating }) {
  const [prompt, setPrompt] = useState('');
  const suggestions = [
    'Plan a 3-day Open Day event in June with parent visits, exhibitions and sports',
    'Schedule a week-long cultural festival with drama, music and art competitions',
    'Create a Year End Graduation ceremony programme for Upper Six',
  ];
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle className="flex items-center gap-2 text-foreground"><Sparkles className="w-4 h-4 text-primary" /> AI Event Planner</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">Describe the event(s) you want to schedule and AI will create a structured plan.</p>
          <textarea
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
            className="w-full h-24 rounded-xl border border-border p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/20"
            placeholder="e.g. Plan an Open Day for March with parent visits..."
          />
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground font-medium">Quick suggestions:</p>
            {suggestions.map((s, i) => (
              <button key={i} onClick={() => setPrompt(s)} className="w-full text-left text-xs p-2 rounded-lg bg-muted/50 hover:bg-muted text-muted-foreground transition-colors">{s}</button>
            ))}
          </div>
          <Button onClick={() => onGenerate(prompt)} disabled={generating || !prompt.trim()} className="w-full bg-purple-600 hover:bg-purple-700">
            {generating ? <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Planning...</span> : <span className="flex items-center gap-2"><Sparkles className="w-4 h-4" /> Generate Plan</span>}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}