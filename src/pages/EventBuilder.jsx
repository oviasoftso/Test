import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2, ArrowLeft, Sparkles, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';

const typeLabels = {
  sports_day: 'Sports Day', exam_week: 'Exam Week', prize_giving: 'Prize Giving',
  assembly: 'Assembly', cultural: 'Cultural Event', trip: 'School Trip', camp: 'Academic Camp', other: 'Other',
};

const slotTypes = ['activity', 'break', 'ceremony', 'exam', 'transition'];

export default function EventBuilder() {
  const urlParams = new URLSearchParams(window.location.search);
  const templateId = urlParams.get('template');
  const queryClient = useQueryClient();

  const [step, setStep] = useState(1);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [conflicts, setConflicts] = useState([]);

  const [eventData, setEventData] = useState({
    name: '', type: 'sports_day', start_date: '', end_date: '',
    classes_involved: [], teacher_ids: [], teacher_names: [],
    venues: [], description: '', status: 'draft'
  });

  const [slots, setSlots] = useState([]);
  const [classInput, setClassInput] = useState('');
  const [venueInput, setVenueInput] = useState('');

  const { data: templates = [] } = useQuery({
    queryKey: ['event-templates'],
    queryFn: () => db.entities.EventTemplate.list(),
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => db.entities.User.list(),
    select: d => d.filter(u => u.role === 'teacher'),
  });

  const { data: allClasses = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: () => db.entities.SchoolClass.list('name', 50),
  });

  const { data: venues = [] } = useQuery({
    queryKey: ['venues'],
    queryFn: () => db.entities.Venue.list(),
  });

  // Load template on mount if templateId provided
  useEffect(() => {
    if (templateId && templates.length > 0) {
      const tpl = templates.find(t => t.id === templateId);
      if (tpl) {
        setEventData(d => ({ ...d, type: tpl.event_type }));
        setSlots((tpl.slots || []).map((s, i) => ({ ...s, id: `tpl-${i}`, date: '' })));
      }
    }
  }, [templateId, templates]);

  const handleTeacherToggle = (t) => {
    const ids = [...eventData.teacher_ids];
    const names = [...eventData.teacher_names];
    const idx = ids.indexOf(t.id);
    if (idx >= 0) { ids.splice(idx, 1); names.splice(idx, 1); }
    else { ids.push(t.id); names.push(t.full_name); }
    setEventData({ ...eventData, teacher_ids: ids, teacher_names: names });
  };

  const handleGenerateAI = async () => {
    setGenerating(true);
    try {
      const res = await db.integrations.Core.InvokeLLM({
        prompt: `Generate a detailed timetable schedule for the following school event:
Event: "${eventData.name}" (${typeLabels[eventData.type]})
Date: ${eventData.start_date}${eventData.end_date ? ` to ${eventData.end_date}` : ''}
Classes: ${eventData.classes_involved.join(', ') || 'All classes'}
Teachers available: ${eventData.teacher_names.join(', ') || 'All teachers'}
Venues available: ${eventData.venues.join(', ') || 'Standard school venues'}

Generate a realistic, well-structured timetable from 7:30 AM to 4:00 PM.
Include appropriate breaks. Balance teacher supervision duties.
Return activities in chronological order with realistic time allocations.`,
        response_json_schema: {
          type: 'object',
          properties: {
            slots: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  start_time: { type: 'string', description: 'HH:MM format' },
                  end_time: { type: 'string', description: 'HH:MM format' },
                  activity: { type: 'string' },
                  venue: { type: 'string' },
                  supervisor_name: { type: 'string' },
                  slot_type: { type: 'string', enum: ['activity', 'break', 'ceremony', 'exam', 'transition'] },
                  notes: { type: 'string' }
                }
              }
            }
          }
        }
      });
      const generated = (res.slots || []).map((s, i) => ({
        ...s,
        id: `ai-${i}`,
        date: eventData.start_date,
        supervisor_id: eventData.teacher_ids.find((_, j) => eventData.teacher_names[j] === s.supervisor_name) || '',
      }));
      setSlots(generated);
      setStep(3);
      detectConflicts(generated);
    } catch (e) {
      console.error(e);
    }
    setGenerating(false);
  };

  const detectConflicts = (slotList) => {
    const found = [];
    const byTime = {};
    slotList.forEach(s => {
      if (!s.start_time) return;
      const key = `${s.date}-${s.start_time}`;
      if (!byTime[key]) byTime[key] = [];
      byTime[key].push(s);
    });
    Object.entries(byTime).forEach(([key, group]) => {
      if (group.length > 1) {
        const venueDup = group.filter(s => s.venue).reduce((acc, s) => {
          if (acc[s.venue]) found.push(`Venue clash: "${s.venue}" double-booked at ${s.start_time}`);
          acc[s.venue] = true;
          return acc;
        }, {});
        const supDup = group.filter(s => s.supervisor_name).reduce((acc, s) => {
          if (acc[s.supervisor_name]) found.push(`Teacher clash: ${s.supervisor_name} has 2 duties at ${s.start_time}`);
          acc[s.supervisor_name] = true;
          return acc;
        }, {});
      }
    });
    setConflicts([...new Set(found)]);
  };

  const updateSlot = (id, field, value) => {
    const updated = slots.map(s => s.id === id ? { ...s, [field]: value } : s);
    setSlots(updated);
    detectConflicts(updated);
  };

  const addSlot = () => setSlots([...slots, {
    id: `manual-${Date.now()}`, date: eventData.start_date,
    start_time: '', end_time: '', activity: '', venue: '',
    supervisor_name: '', slot_type: 'activity', notes: ''
  }]);

  const removeSlot = (id) => {
    const updated = slots.filter(s => s.id !== id);
    setSlots(updated);
    detectConflicts(updated);
  };

  const handleSave = async () => {
    setSaving(true);
    const ev = await db.entities.SchoolEvent.create(eventData);
    for (const slot of slots) {
      const { id, ...rest } = slot;
      await db.entities.EventScheduleSlot.create({
        ...rest,
        event_id: ev.id,
        event_name: eventData.name,
        classes: eventData.classes_involved
      });
    }
    queryClient.invalidateQueries({ queryKey: ['school-events'] });
    setSaving(false);
    window.location.href = createPageUrl('EventScheduler');
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-3">
        <Link to={createPageUrl('EventScheduler')}>
          <Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button>
        </Link>
        <div className="flex gap-2">
          {[1, 2, 3].map(n => (
            <div key={n} className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${step >= n ? 'bg-primary text-white' : 'bg-muted text-muted-foreground'}`}>{n}</div>
          ))}
        </div>
        <span className="text-sm text-muted-foreground">{step === 1 ? 'Event Setup' : step === 2 ? 'Assign Resources' : 'Schedule'}</span>
      </div>

      {/* Step 1: Event Setup */}
      {step === 1 && (
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle className="text-foreground">Event Details</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Event Name</Label>
              <Input value={eventData.name} onChange={e => setEventData({...eventData, name: e.target.value})} placeholder="e.g. Form 2 Mid Year Exams" />
            </div>
            <div>
              <Label>Event Type</Label>
              <Select value={eventData.type} onValueChange={v => setEventData({...eventData, type: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(typeLabels).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Start Date</Label><Input type="date" value={eventData.start_date} onChange={e => setEventData({...eventData, start_date: e.target.value})} /></div>
              <div><Label>End Date</Label><Input type="date" value={eventData.end_date} onChange={e => setEventData({...eventData, end_date: e.target.value})} /></div>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={eventData.description} onChange={e => setEventData({...eventData, description: e.target.value})} placeholder="Brief description" />
            </div>

            {/* Classes */}
            <div>
              <Label>Classes Involved</Label>
              <div className="flex gap-2 mt-1">
                <Select value={classInput} onValueChange={setClassInput}>
                  <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>
                    {allClasses.filter(c => !eventData.classes_involved.includes(c.name)).map(c => (
                      <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button type="button" variant="outline" onClick={() => {
                  if (classInput && !eventData.classes_involved.includes(classInput)) {
                    setEventData({...eventData, classes_involved: [...eventData.classes_involved, classInput]});
                    setClassInput('');
                  }
                }}>Add</Button>
              </div>
              <div className="flex flex-wrap gap-1 mt-2">
                {eventData.classes_involved.map(c => (
                  <span key={c} className="text-xs px-2 py-1 bg-primary/10 text-foreground rounded-full flex items-center gap-1">
                    {c} <button onClick={() => setEventData({...eventData, classes_involved: eventData.classes_involved.filter(x => x !== c)})}>×</button>
                  </span>
                ))}
              </div>
            </div>

            {/* Load from template */}
            {templates.length > 0 && (
              <div className="p-4 bg-primary/5 rounded-xl border border-[#c5a84a]/20">
                <p className="text-xs font-medium text-primary mb-2">⚡ Load from template</p>
                <Select onValueChange={v => {
                  const tpl = templates.find(t => t.id === v);
                  if (tpl) {
                    setEventData(d => ({ ...d, type: tpl.event_type, venues: tpl.venues_needed || [] }));
                    setSlots((tpl.slots || []).map((s, i) => ({ ...s, id: `tpl-${i}`, date: eventData.start_date || '' })));
                  }
                }}>
                  <SelectTrigger><SelectValue placeholder="Select template" /></SelectTrigger>
                  <SelectContent>
                    {templates.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}

            <Button onClick={() => setStep(2)} disabled={!eventData.name || !eventData.start_date} className="w-full bg-primary hover:bg-primary/90">
              Next: Assign Resources →
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Resources */}
      {step === 2 && (
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle className="text-foreground">Assign Teachers & Venues</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            {/* Teachers */}
            <div>
              <Label className="mb-2 block">Teachers Involved</Label>
              <div className="max-h-48 overflow-y-auto border rounded-xl p-2 space-y-0.5">
                {teachers.map(t => (
                  <label key={t.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 cursor-pointer">
                    <input type="checkbox" checked={eventData.teacher_ids.includes(t.id)} onChange={() => handleTeacherToggle(t)} className="rounded" />
                    <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-white text-xs font-bold">{t.full_name?.[0]}</div>
                    <span className="text-sm">{t.full_name}</span>
                    {t.department && <span className="text-xs text-muted-foreground ml-auto">{t.department}</span>}
                  </label>
                ))}
              </div>
            </div>

            {/* Venues */}
            <div>
              <Label>Venues / Locations</Label>
              <div className="flex gap-2 mt-1">
                <Input value={venueInput} onChange={e => setVenueInput(e.target.value)} placeholder="Add venue name" onKeyDown={e => e.key === 'Enter' && venueInput.trim() && (setEventData({...eventData, venues: [...eventData.venues, venueInput.trim()]}), setVenueInput(''))} />
                <Button type="button" variant="outline" onClick={() => {
                  if (venueInput.trim()) { setEventData({...eventData, venues: [...eventData.venues, venueInput.trim()]}); setVenueInput(''); }
                }}>Add</Button>
              </div>
              {/* Known venues shortcuts */}
              {venues.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {venues.filter(v => !eventData.venues.includes(v.name)).map(v => (
                    <button key={v.id} onClick={() => setEventData({...eventData, venues: [...eventData.venues, v.name]})} className="text-xs px-2 py-1 bg-muted hover:bg-muted rounded-full text-muted-foreground transition-colors">+ {v.name}</button>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-1 mt-2">
                {eventData.venues.map(v => (
                  <span key={v} className="text-xs px-2 py-1 bg-primary/10 text-foreground rounded-full flex items-center gap-1">
                    {v} <button onClick={() => setEventData({...eventData, venues: eventData.venues.filter(x => x !== v)})}>×</button>
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setStep(1)}>← Back</Button>
              <Button onClick={handleGenerateAI} disabled={generating} className="bg-gradient-to-r from-[#1e3a5f] to-[#2a4f7a] text-white">
                {generating ? (
                  <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Generating...</span>
                ) : (
                  <span className="flex items-center gap-2"><Sparkles className="w-4 h-4" /> AI Generate</span>
                )}
              </Button>
            </div>
            <Button variant="ghost" className="w-full" onClick={() => setStep(3)}>Skip AI → Edit manually</Button>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Schedule Editor */}
      {step === 3 && (
        <div className="space-y-4">
          {conflicts.length > 0 && (
            <Card className="border-red-200 bg-red-50 border-0 shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  <h4 className="text-sm font-semibold text-red-700">Conflicts Detected</h4>
                </div>
                {conflicts.map((c, i) => <p key={i} className="text-xs text-red-600">{c}</p>)}
              </CardContent>
            </Card>
          )}

          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-foreground text-base">Schedule — {eventData.name}</CardTitle>
                <Button size="sm" variant="outline" onClick={addSlot}><Plus className="w-3.5 h-3.5 mr-1" /> Add Slot</Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {slots.length === 0 && (
                <p className="text-center py-8 text-muted-foreground text-sm">No slots yet. Use AI Generate or add manually.</p>
              )}
              {slots.map((slot, idx) => (
                <div key={slot.id} className={`p-3 rounded-xl border ${slot.slot_type === 'break' ? 'bg-muted/50 border-border' : 'bg-white border-border'}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-bold text-foreground w-5">{idx + 1}</span>
                    <Select value={slot.slot_type} onValueChange={v => updateSlot(slot.id, 'slot_type', v)}>
                      <SelectTrigger className="h-7 w-32 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>{slotTypes.map(s => <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>)}</SelectContent>
                    </Select>
                    <button onClick={() => removeSlot(slot.id)} className="ml-auto p-1 text-red-400 hover:text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <Input value={slot.start_time} onChange={e => updateSlot(slot.id, 'start_time', e.target.value)} placeholder="Start (07:30)" className="h-8 text-sm" />
                    <Input value={slot.end_time} onChange={e => updateSlot(slot.id, 'end_time', e.target.value)} placeholder="End (08:10)" className="h-8 text-sm" />
                  </div>
                  <Input value={slot.activity} onChange={e => updateSlot(slot.id, 'activity', e.target.value)} placeholder="Activity name" className="h-8 text-sm mb-2" />
                  <div className="grid grid-cols-2 gap-2">
                    <Input value={slot.venue} onChange={e => updateSlot(slot.id, 'venue', e.target.value)} placeholder="Venue" className="h-8 text-sm" />
                    <Select value={slot.supervisor_name} onValueChange={v => {
                      const t = eventData.teacher_names.find(n => n === v) ? eventData.teacher_ids[eventData.teacher_names.indexOf(v)] : '';
                      updateSlot(slot.id, 'supervisor_name', v);
                      updateSlot(slot.id, 'supervisor_id', t);
                    }}>
                      <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Supervisor" /></SelectTrigger>
                      <SelectContent>
                        {eventData.teacher_names.map(n => <SelectItem key={n} value={n} className="text-sm">{n}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => setStep(2)}>← Back</Button>
            <Button onClick={handleSave} disabled={saving || !eventData.name || conflicts.length > 0} className="bg-primary hover:bg-primary/90">
              {saving ? 'Saving...' : 'Save Event'}
            </Button>
          </div>
          {conflicts.length > 0 && <p className="text-xs text-center text-red-500">Resolve conflicts before saving</p>}
        </div>
      )}
    </div>
  );
}