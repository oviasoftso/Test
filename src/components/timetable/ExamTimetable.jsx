import { db } from '@/api/base44Client';

import React, { useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, GraduationCap, Trash2, Sparkles } from 'lucide-react';
import { format } from 'date-fns';

const SESSION_COLORS = { morning: '#1e3a5f', afternoon: '#c5a84a', evening: '#7c3aed' };

export default function ExamTimetable({ user, canEdit }) {
  const [showForm, setShowForm] = useState(false);
  const [showAIForm, setShowAIForm] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [form, setForm] = useState({ date: '', subject: '', class_name: '', session: 'morning', room: '', teacher_name: '', duration: '2 hours', notes: '', timetable_type: 'exam', day: 'Monday', period: 1 });
  const queryClient = useQueryClient();

  const { data: slots = [] } = useQuery({
    queryKey: ['timetable'],
    queryFn: () => db.entities.TimetableSlot.list('-created_date', 500),
  });
  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: () => db.entities.SchoolClass.list('name', 50),
  });
  const { data: teachers = [] } = useQuery({
    queryKey: ['teachers'],
    queryFn: () => db.entities.User.list(),
    select: d => d.filter(u => u.role === 'teacher'),
  });

  const examSlots = slots.filter(s => s.timetable_type === 'exam').sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  // Group by date
  const byDate = examSlots.reduce((acc, s) => {
    const d = s.date || 'No Date';
    if (!acc[d]) acc[d] = [];
    acc[d].push(s);
    return acc;
  }, {});

  const handleSave = async () => {
    await db.entities.TimetableSlot.create({ ...form, timetable_type: 'exam' });
    queryClient.invalidateQueries({ queryKey: ['timetable'] });
    setShowForm(false);
    setForm({ date: '', subject: '', class_name: '', session: 'morning', room: '', teacher_name: '', duration: '2 hours', notes: '', timetable_type: 'exam', day: 'Monday', period: 1 });
  };

  const handleDelete = async (id) => {
    await db.entities.TimetableSlot.delete(id);
    queryClient.invalidateQueries({ queryKey: ['timetable'] });
  };

  const handleAIGenerate = async (config) => {
    setGenerating(true);
    const classesStr = config.classes.join(', ');
    const res = await db.integrations.Core.InvokeLLM({
      prompt: `Generate an examination timetable for Marist Brothers Dete Secondary School.
Exam period: ${config.start_date} to ${config.end_date}
Classes: ${classesStr}
Subjects to examine (each class): ${config.subjects}
Format: 2 exams per day (morning 8:00-10:00, afternoon 13:00-15:00)
Ensure no class has 2 exams at the same time. Spread exams evenly.
Each exam is typically 2 hours.`,
      response_json_schema: {
        type: 'object',
        properties: {
          exams: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                date: { type: 'string', description: 'YYYY-MM-DD' },
                session: { type: 'string', enum: ['morning', 'afternoon'] },
                subject: { type: 'string' },
                class_name: { type: 'string' },
                room: { type: 'string' },
                start_time: { type: 'string' },
                end_time: { type: 'string' }
              }
            }
          }
        }
      }
    });
    for (const e of (res.exams || [])) {
      await db.entities.TimetableSlot.create({
        timetable_type: 'exam', day: 'Monday', period: 1,
        date: e.date, subject: e.subject, class_name: e.class_name,
        room: e.room || '', notes: `${e.start_time || ''} - ${e.end_time || ''}`,
        period_start: e.start_time || '', period_end: e.end_time || '',
        ai_generated: true, session: e.session
      });
    }
    queryClient.invalidateQueries({ queryKey: ['timetable'] });
    setGenerating(false);
    setShowAIForm(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center"><GraduationCap className="w-4 h-4 text-red-600" /></div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Examination Timetable</h3>
            <p className="text-xs text-muted-foreground">{examSlots.length} exams scheduled</p>
          </div>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowAIForm(true)}><Sparkles className="w-3.5 h-3.5 mr-1.5 text-primary" /> AI Generate</Button>
            <Button size="sm" className="bg-red-600 hover:bg-red-700" onClick={() => setShowForm(true)}><Plus className="w-3.5 h-3.5 mr-1.5" /> Add Exam</Button>
          </div>
        )}
      </div>

      {examSlots.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <GraduationCap className="w-12 h-12 mx-auto mb-3 opacity-20" />
          <p>No exams scheduled yet</p>
          {canEdit && <Button size="sm" variant="outline" className="mt-3" onClick={() => setShowAIForm(true)}><Sparkles className="w-3.5 h-3.5 mr-1.5" /> Generate with AI</Button>}
        </div>
      ) : (
        Object.entries(byDate).map(([date, dayExams]) => (
          <Card key={date} className="border-0 shadow-sm">
            <CardHeader className="pb-2 pt-4">
              <CardTitle className="text-sm text-foreground flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-500" />
                {date !== 'No Date' ? format(new Date(date), 'EEEE, MMMM d yyyy') : 'No Date Set'}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              {dayExams.map(ex => (
                <div key={ex.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border-l-4 border-l-red-400">
                  <div>
                    <Badge className="text-[10px] font-bold capitalize" style={{ backgroundColor: SESSION_COLORS[ex.session || ex.notes?.includes('morning') ? 'morning' : 'afternoon'] + '20', color: SESSION_COLORS[ex.session || 'morning'] }}>
                      {ex.session || (ex.notes?.includes('13') ? 'afternoon' : 'morning')}
                    </Badge>
                  </div>
                  <div className="flex-1">
                    <span className="text-sm font-bold text-foreground">{ex.subject}</span>
                    <span className="text-xs text-muted-foreground ml-2">{ex.class_name}</span>
                    {ex.notes && <span className="text-xs text-muted-foreground ml-2">{ex.notes}</span>}
                  </div>
                  {ex.room && <span className="text-xs text-muted-foreground">{ex.room}</span>}
                  {ex.ai_generated && <span className="text-[10px] text-primary">✦ AI</span>}
                  {canEdit && <button onClick={() => handleDelete(ex.id)} className="text-red-300 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>}
                </div>
              ))}
            </CardContent>
          </Card>
        ))
      )}

      {/* Add Form */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-foreground">Add Exam</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Date</Label><Input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} /></div>
            <div><Label>Subject</Label><Input value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} placeholder="e.g. Mathematics" /></div>
            <div>
              <Label>Class</Label>
              <Select value={form.class_name} onValueChange={v => setForm({...form, class_name: v})}>
                <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Session</Label>
              <Select value={form.session} onValueChange={v => setForm({...form, session: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="morning">Morning (8:00 AM)</SelectItem>
                  <SelectItem value="afternoon">Afternoon (1:00 PM)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Room / Venue</Label><Input value={form.room} onChange={e => setForm({...form, room: e.target.value})} placeholder="e.g. Main Hall" /></div>
            <div><Label>Invigilator</Label>
              <Select value={form.teacher_name} onValueChange={v => setForm({...form, teacher_name: v})}>
                <SelectTrigger><SelectValue placeholder="Select invigilator" /></SelectTrigger>
                <SelectContent>{teachers.map(t => <SelectItem key={t.id} value={t.full_name}>{t.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button onClick={handleSave} disabled={!form.date || !form.subject} className="w-full bg-red-600 hover:bg-red-700">Save Exam</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Generate Form */}
      <AIExamGenerator open={showAIForm} onClose={() => setShowAIForm(false)} onGenerate={handleAIGenerate} generating={generating} classes={classes} />
    </div>
  );
}

function AIExamGenerator({ open, onClose, onGenerate, generating, classes }) {
  const [config, setConfig] = useState({ start_date: '', end_date: '', classes: [], subjects: '' });
  const toggleClass = (name) => setConfig(c => ({ ...c, classes: c.classes.includes(name) ? c.classes.filter(x => x !== name) : [...c.classes, name] }));
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle className="flex items-center gap-2 text-foreground"><Sparkles className="w-4 h-4 text-primary" /> AI Exam Generator</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div><Label>Start Date</Label><Input type="date" value={config.start_date} onChange={e => setConfig({...config, start_date: e.target.value})} /></div>
            <div><Label>End Date</Label><Input type="date" value={config.end_date} onChange={e => setConfig({...config, end_date: e.target.value})} /></div>
          </div>
          <div><Label>Subjects (comma-separated)</Label><Input value={config.subjects} onChange={e => setConfig({...config, subjects: e.target.value})} placeholder="Maths, English, Science..." /></div>
          <div>
            <Label>Classes</Label>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {classes.map(c => (
                <button key={c.id} onClick={() => toggleClass(c.name)} className={`text-xs px-2 py-1 rounded-full border transition-colors ${config.classes.includes(c.name) ? 'bg-red-600 text-white border-red-600' : 'border-border text-muted-foreground hover:border-red-300'}`}>{c.name}</button>
              ))}
            </div>
          </div>
          <Button onClick={() => onGenerate(config)} disabled={generating || !config.start_date || config.classes.length === 0} className="w-full bg-red-600 hover:bg-red-700">
            {generating ? <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Generating...</span> : <span className="flex items-center gap-2"><Sparkles className="w-4 h-4" /> Generate Exam Schedule</span>}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}