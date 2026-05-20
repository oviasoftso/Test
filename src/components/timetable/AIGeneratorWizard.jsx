import { db } from '@/api/base44Client';

import React, { useState, useRef } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Sparkles, AlertTriangle, CheckCircle2, Trash2, ChevronRight, Upload, Brain } from 'lucide-react';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const PERIODS = [
  { num: 1, start: '7:30', end: '8:10' }, { num: 2, start: '8:10', end: '8:50' },
  { num: 3, start: '8:50', end: '9:30' }, { num: 4, start: '9:50', end: '10:30' },
  { num: 5, start: '10:30', end: '11:10' }, { num: 6, start: '11:10', end: '11:50' },
  { num: 7, start: '12:30', end: '13:10' }, { num: 8, start: '13:10', end: '13:50' },
  { num: 9, start: '13:50', end: '14:30' }, { num: 10, start: '14:30', end: '15:10' },
];

const STEPS = ['Upload Past', 'AI Analyse', 'Configure', 'Review & Apply'];

export default function AIGeneratorWizard({ open, onClose, classes, teachers, existingSlots }) {
  const [step, setStep] = useState(1);
  const [selectedClass, setSelectedClass] = useState('');
  const [subjects, setSubjects] = useState([{ name: '', teacher_id: '', teacher_name: '', periods_per_week: 4 }]);
  const [generating, setGenerating] = useState(false);
  const [preview, setPreview] = useState([]);
  const [conflicts, setConflicts] = useState([]);
  const [saving, setSaving] = useState(false);
  const [aiInsights, setAiInsights] = useState(null);
  const [analysing, setAnalysing] = useState(false);
  const [importedData, setImportedData] = useState([]);
  const [importStatus, setImportStatus] = useState(null);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef();
  const queryClient = useQueryClient();

  const addSubject = () => setSubjects([...subjects, { name: '', teacher_id: '', teacher_name: '', periods_per_week: 4 }]);
  const removeSubject = (i) => setSubjects(subjects.filter((_, j) => j !== i));
  const updateSubject = (i, field, val) => {
    const s = [...subjects];
    s[i] = { ...s[i], [field]: val };
    if (field === 'teacher_id') {
      const t = teachers.find(t => t.id === val);
      s[i].teacher_name = t?.full_name || '';
    }
    setSubjects(s);
  };

  const detectConflicts = (slots) => {
    const found = [];
    DAYS.forEach(day => {
      PERIODS.forEach(p => {
        const atTime = slots.filter(s => s.day === day && s.period === p.num);
        const tMap = {};
        atTime.forEach(s => {
          if (s.teacher_id && tMap[s.teacher_id]) found.push(`${s.teacher_name} double-booked: ${day} P${p.num}`);
          if (s.teacher_id) tMap[s.teacher_id] = true;
        });
      });
    });
    return [...new Set(found)];
  };

  // ── Step 1: Parse uploaded CSV ──────────────────────────────
  const handleCSVUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportStatus(null);
    const text = await file.text();
    const lines = text.trim().split('\n').filter(l => l.trim());
    if (lines.length < 2) { setImportStatus({ error: 'CSV needs header + data rows.' }); setImporting(false); return; }

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/['"]/g, ''));
    const dayIdx = headers.findIndex(h => h.includes('day'));
    const periodIdx = headers.findIndex(h => h.includes('period'));
    const subjectIdx = headers.findIndex(h => h.includes('subject'));
    const classIdx = headers.findIndex(h => h.includes('class'));
    const teacherIdx = headers.findIndex(h => h.includes('teacher'));
    const roomIdx = headers.findIndex(h => h.includes('room'));

    if (dayIdx === -1 || subjectIdx === -1) {
      setImportStatus({ error: 'CSV must have Day and Subject columns.' });
      setImporting(false); return;
    }

    const parsed = [];
    const VALID_DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map(c => c.trim().replace(/['"]/g, ''));
      const day = cols[dayIdx];
      const period = parseInt(cols[periodIdx]) || 1;
      const subject = cols[subjectIdx];
      if (!subject || !VALID_DAYS.includes(day)) continue;
      parsed.push({
        day, period, subject,
        class_name: classIdx >= 0 ? cols[classIdx] : '',
        teacher_name: teacherIdx >= 0 ? cols[teacherIdx] : '',
        room: roomIdx >= 0 ? cols[roomIdx] : '',
      });
    }
    setImportedData(parsed);
    setImportStatus({ count: parsed.length });
    setImporting(false);
  };

  // ── Step 2: AI Analyses imported data ────────────────────────
  const handleAIAnalyse = async () => {
    setAnalysing(true);
    const allData = importedData.length > 0 ? importedData : existingSlots;

    // Detect patterns from old data
    const subjectFrequency = allData.reduce((acc, s) => {
      acc[s.subject] = (acc[s.subject] || 0) + 1; return acc;
    }, {});
    const teacherLoad = allData.reduce((acc, s) => {
      if (s.teacher_name) acc[s.teacher_name] = (acc[s.teacher_name] || 0) + 1; return acc;
    }, {});
    const classesInData = [...new Set(allData.map(s => s.class_name).filter(Boolean))];

    // Find conflicts in old data
    const oldConflicts = [];
    DAYS.forEach(day => {
      PERIODS.forEach(p => {
        const atTime = allData.filter(s => s.day === day && s.period === p.num);
        const tMap = {};
        atTime.forEach(s => {
          if (s.teacher_name && tMap[s.teacher_name]) oldConflicts.push(`${s.teacher_name}: ${day} P${p.num}`);
          if (s.teacher_name) tMap[s.teacher_name] = true;
        });
      });
    });

    const res = await db.integrations.Core.InvokeLLM({
      prompt: `You are an expert timetable analyst for Marist Brothers Dete Secondary School, Zimbabwe.

Analyse this ${importedData.length > 0 ? 'IMPORTED PAST' : 'existing current'} timetable data and provide deep insights:

Subject frequency: ${JSON.stringify(subjectFrequency)}
Teacher workload: ${JSON.stringify(teacherLoad)}
Classes detected: ${classesInData.join(', ')}
Total slots: ${allData.length}
Conflicts found in old data: ${oldConflicts.length > 0 ? oldConflicts.join('; ') : 'None'}

Identify:
1. Which subjects appear most/least (possibly misconfigured)
2. Teacher overload / underload patterns
3. Any structural inefficiencies (e.g. same subject consecutive days)
4. Recommendations for the new timetable to fix these issues
5. Suggested periods_per_week for each detected subject (based on frequency)
6. Pre-filled subject list for class: ${selectedClass || classesInData[0] || 'unknown'}`,
      response_json_schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          conflicts_in_old: { type: 'array', items: { type: 'string' } },
          inefficiencies: { type: 'array', items: { type: 'string' } },
          recommendations: { type: 'array', items: { type: 'string' } },
          suggested_subjects: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                periods_per_week: { type: 'number' },
                reason: { type: 'string' }
              }
            }
          }
        }
      }
    });

    setAiInsights(res);
    // Pre-fill subject list from AI suggestions
    if (res.suggested_subjects?.length > 0) {
      setSubjects(res.suggested_subjects.map(s => ({
        name: s.name,
        periods_per_week: s.periods_per_week || 4,
        teacher_id: '',
        teacher_name: ''
      })));
    }
    setAnalysing(false);
    setStep(3);
  };

  // ── Step 3→4: Generate optimised timetable ───────────────────
  const handleGenerate = async () => {
    setGenerating(true);
    const classObj = classes.find(c => c.name === selectedClass);
    const oldForClass = [...importedData, ...existingSlots].filter(s => s.class_name === selectedClass);

    const teacherWorkload = teachers.reduce((acc, t) => {
      const tSlots = existingSlots.filter(s => s.teacher_id === t.id);
      acc[t.full_name] = tSlots.length;
      return acc;
    }, {});

    const prompt = `You are an expert school timetable generator for Marist Brothers Dete Secondary School, Zimbabwe.

Generate a FULLY OPTIMISED weekly timetable for class: ${selectedClass}

${aiInsights ? `AI Analysis Insights (MUST address these):
- ${aiInsights.recommendations?.join('\n- ')}
${aiInsights.conflicts_in_old?.length > 0 ? `\nOld conflicts to FIX: ${aiInsights.conflicts_in_old.join(', ')}` : ''}` : ''}

Subjects to schedule:
${subjects.map(s => `- ${s.name}: ${s.periods_per_week} periods/week, Teacher: ${s.teacher_name || 'TBA'}`).join('\n')}

School structure:
- Monday to Friday, 10 periods/day
- P1(7:30-8:10) P2(8:10-8:50) P3(8:50-9:30) [break] P4(9:50-10:30) P5(10:30-11:10) P6(11:10-11:50) [lunch] P7(12:30-13:10) P8(13:10-13:50) P9(13:50-14:30) P10(14:30-15:10)

Current school-wide teacher workload (do NOT overload):
${Object.entries(teacherWorkload).map(([n, w]) => `${n}: ${w} periods`).join('\n')}

${oldForClass.length > 0 ? `Previous timetable pattern for ${selectedClass} (IMPROVE on this, fix conflicts):
${oldForClass.map(s => `${s.day} P${s.period}: ${s.subject} (${s.teacher_name || 'TBA'})`).join('\n')}` : ''}

STRICT RULES:
1. NO teacher can appear in two slots at the same day+period across ANY class
2. Hard/core subjects (Maths, Sciences, English) must go in P1-P5 (morning)
3. No same subject on consecutive periods
4. Distribute subjects evenly Mon-Fri (not all on one day)
5. Match EXACTLY the required periods_per_week per subject
6. Assign rooms sensibly (labs for sciences, halls for PE)

Return ONLY valid JSON.`;

    const res = await db.integrations.Core.InvokeLLM({
      prompt,
      model: 'claude_sonnet_4_6',
      response_json_schema: {
        type: 'object',
        properties: {
          slots: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                day: { type: 'string' },
                period: { type: 'number' },
                subject: { type: 'string' },
                teacher_name: { type: 'string' },
                room: { type: 'string' }
              }
            }
          },
          optimisation_notes: { type: 'string' }
        }
      }
    });

    const generated = (res.slots || []).map(s => {
      const subj = subjects.find(x => x.name.toLowerCase() === s.subject.toLowerCase()) ||
                   subjects.find(x => s.subject.toLowerCase().includes(x.name.toLowerCase()));
      return {
        day: s.day, period: s.period, subject: s.subject,
        teacher_id: subj?.teacher_id || '',
        teacher_name: subj?.teacher_name || s.teacher_name || '',
        class_id: classObj?.id || '',
        class_name: selectedClass,
        room: s.room || '',
        timetable_type: 'lesson',
        ai_generated: true,
        period_start: PERIODS.find(p => p.num === s.period)?.start || '',
        period_end: PERIODS.find(p => p.num === s.period)?.end || '',
      };
    });

    setPreview(generated);
    setConflicts(detectConflicts([...existingSlots.filter(s => s.class_name !== selectedClass), ...generated]));
    setStep(4);
    setGenerating(false);
  };

  const removePreviewSlot = (i) => {
    const updated = preview.filter((_, j) => j !== i);
    setPreview(updated);
    setConflicts(detectConflicts([...existingSlots.filter(s => s.class_name !== selectedClass), ...updated]));
  };

  const handleSave = async () => {
    setSaving(true);
    const toDelete = existingSlots.filter(s => s.class_name === selectedClass && s.timetable_type === 'lesson');
    for (const s of toDelete) await db.entities.TimetableSlot.delete(s.id);
    for (const s of preview) await db.entities.TimetableSlot.create(s);
    queryClient.invalidateQueries({ queryKey: ['timetable'] });
    setSaving(false);
    onClose();
    setStep(1); setSelectedClass(''); setPreview([]); setAiInsights(null); setImportedData([]);
  };

  const handleClose = () => { onClose(); setStep(1); setPreview([]); setAiInsights(null); setImportedData([]); };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <Sparkles className="w-5 h-5 text-primary" /> AI Timetable Engine
            <span className="text-xs font-normal text-muted-foreground ml-1">Powered by Ovisware Intelligence</span>
          </DialogTitle>
        </DialogHeader>

        {/* Step Indicator */}
        <div className="flex items-center gap-1 mb-4 flex-wrap">
          {STEPS.map((s, i) => (
            <React.Fragment key={s}>
              <div className={`flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full transition-colors
                ${step === i+1 ? 'bg-primary text-white' : step > i+1 ? 'bg-emerald-50 text-emerald-600' : 'bg-muted text-muted-foreground'}`}>
                {step > i+1 ? <CheckCircle2 className="w-3 h-3" /> : <span>{i+1}</span>}
                <span>{s}</span>
              </div>
              {i < STEPS.length - 1 && <ChevronRight className="w-3 h-3 text-muted-foreground/50 shrink-0" />}
            </React.Fragment>
          ))}
        </div>

        {/* ── STEP 1: Upload Past Timetable ── */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <Label className="text-sm font-semibold">Select Class to Generate For</Label>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            <div className="border-2 border-dashed border-[#1e3a5f]/20 rounded-2xl p-6 text-center space-y-3 bg-primary/2">
              <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto">
                <Upload className="w-6 h-6 text-foreground" />
              </div>
              <div>
                <p className="font-semibold text-foreground text-sm">Upload Previous Timetable CSV</p>
                <p className="text-xs text-muted-foreground mt-1">The AI will analyse patterns, find clashes, and build an improved version</p>
              </div>
              <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg p-2">
                Expected columns: <code className="text-foreground">Day, Period, Subject, Class, Teacher, Room</code>
              </p>
              <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleCSVUpload} />
              <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={importing} className="border-[#1e3a5f]/30">
                {importing ? <><div className="w-3.5 h-3.5 border-2 border-[#1e3a5f]/30 border-t-[#1e3a5f] rounded-full animate-spin mr-2" />Reading...</> : <><Upload className="w-3.5 h-3.5 mr-1.5" />Choose CSV</>}
              </Button>
              {importStatus && (
                importStatus.error
                  ? <p className="text-xs text-red-600">❌ {importStatus.error}</p>
                  : <p className="text-xs text-emerald-600 font-medium">✓ {importStatus.count} rows loaded — ready for AI analysis</p>
              )}
            </div>

            {existingSlots.length > 0 && importedData.length === 0 && (
              <div className="p-3 bg-amber-50 rounded-xl text-xs text-amber-700 border border-amber-200">
                <strong>Note:</strong> No CSV uploaded — AI will analyse the {existingSlots.length} existing slots in the system.
              </div>
            )}

            <Button
              onClick={() => setStep(2)}
              disabled={!selectedClass}
              className="w-full bg-primary hover:bg-primary/90"
            >
              Next: AI Analyse Patterns →
            </Button>
          </div>
        )}

        {/* ── STEP 2: AI Analysis ── */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="text-center py-4">
              <div className="w-16 h-16 bg-gradient-to-br from-[#c5a84a]/20 to-amber-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Brain className="w-8 h-8 text-primary" />
              </div>
              <h3 className="font-bold text-foreground text-base">AI Pattern Analysis</h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-xs mx-auto">
                AI will examine {importedData.length > 0 ? `${importedData.length} imported rows` : `${existingSlots.length} existing slots`},
                detect inefficiencies, clashes, and build a smarter configuration.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center">
              {[
                { label: 'Slots to Analyse', value: importedData.length > 0 ? importedData.length : existingSlots.length },
                { label: 'Target Class', value: selectedClass || '—' },
                { label: 'Teachers Available', value: teachers.length },
                { label: 'Classes Configured', value: classes.length },
              ].map(item => (
                <div key={item.label} className="p-3 bg-muted/50 rounded-xl">
                  <p className="text-lg font-bold text-foreground">{item.value}</p>
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setStep(1)}>← Back</Button>
              <Button
                onClick={handleAIAnalyse}
                disabled={analysing}
                className="bg-gradient-to-r from-[#c5a84a] to-amber-500 text-foreground font-semibold"
              >
                {analysing ? (
                  <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-[#1e3a5f]/30 border-t-[#1e3a5f] rounded-full animate-spin" /> Analysing...</span>
                ) : <span className="flex items-center gap-2"><Brain className="w-4 h-4" /> Run AI Analysis</span>}
              </Button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Configure Subjects ── */}
        {step === 3 && (
          <div className="space-y-4">
            {/* AI Insights panel */}
            {aiInsights && (
              <div className="p-4 bg-gradient-to-br from-[#c5a84a]/10 to-amber-50 rounded-2xl border border-[#c5a84a]/30 space-y-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" />
                  <span className="text-sm font-bold text-foreground">AI Found Issues in Old Timetable</span>
                </div>
                <p className="text-xs text-muted-foreground">{aiInsights.summary}</p>
                {aiInsights.conflicts_in_old?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {aiInsights.conflicts_in_old.map((c, i) => (
                      <Badge key={i} className="bg-red-100 text-red-700 text-[10px]">⚠ {c}</Badge>
                    ))}
                  </div>
                )}
                {aiInsights.inefficiencies?.slice(0, 3).map((r, i) => (
                  <p key={i} className="text-xs text-muted-foreground">• {r}</p>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between">
              <Label className="text-sm font-semibold">Subjects & Periods per Week</Label>
              <Button size="sm" variant="outline" onClick={addSubject}>+ Add</Button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {subjects.map((sub, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center p-3 bg-muted/50 rounded-xl">
                  <div className="col-span-4">
                    <Input value={sub.name} onChange={e => updateSubject(i, 'name', e.target.value)} placeholder="Subject" className="h-8 text-sm" />
                  </div>
                  <div className="col-span-5">
                    <Select value={sub.teacher_id} onValueChange={v => updateSubject(i, 'teacher_id', v)}>
                      <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Teacher" /></SelectTrigger>
                      <SelectContent>{teachers.map(t => <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-2">
                    <Input type="number" min={1} max={10} value={sub.periods_per_week} onChange={e => updateSubject(i, 'periods_per_week', +e.target.value)} className="h-8 text-sm text-center" />
                  </div>
                  <button onClick={() => removeSubject(i)} className="col-span-1 flex justify-center text-red-400 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground text-right">
              Total: {subjects.reduce((s, x) => s + (+x.periods_per_week || 0), 0)} / 50 periods per week
            </p>
            <p className="text-xs text-primary font-medium flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Uses Claude Sonnet for maximum optimisation — note: uses more integration credits
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setStep(2)}>← Back</Button>
              <Button onClick={handleGenerate} disabled={generating || subjects.some(s => !s.name)} className="bg-gradient-to-r from-[#1e3a5f] to-[#2a4f7a] text-white">
                {generating ? (
                  <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Generating...</span>
                ) : <span className="flex items-center gap-2"><Sparkles className="w-4 h-4" /> Generate Optimised Timetable</span>}
              </Button>
            </div>
          </div>
        )}

        {/* ── STEP 4: Review & Apply ── */}
        {step === 4 && (
          <div className="space-y-4">
            {conflicts.length > 0 ? (
              <div className="p-3 bg-red-50 rounded-xl border border-red-200">
                <div className="flex items-center gap-2 mb-1"><AlertTriangle className="w-4 h-4 text-red-500" /><span className="text-sm font-semibold text-red-700">{conflicts.length} Conflict{conflicts.length > 1 ? 's' : ''} Detected</span></div>
                {conflicts.map((c, i) => <p key={i} className="text-xs text-red-600">• {c}</p>)}
                <p className="text-xs text-muted-foreground mt-2">Go back and adjust subjects/teachers or remove conflicting slots.</p>
              </div>
            ) : (
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600" /><span className="text-sm font-semibold text-emerald-700">Zero Conflicts — Timetable is clean ✓</span></div>
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[560px] text-xs">
                <thead className="bg-primary text-white">
                  <tr>
                    <th className="p-2 text-left">Day</th>
                    <th className="p-2 text-left">Period</th>
                    <th className="p-2 text-left">Subject</th>
                    <th className="p-2 text-left">Teacher</th>
                    <th className="p-2 text-left">Room</th>
                    <th className="p-2 w-8"></th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((s, i) => (
                    <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-muted/50'}>
                      <td className="p-2 font-medium">{s.day}</td>
                      <td className="p-2">P{s.period} <span className="text-muted-foreground">({PERIODS.find(p=>p.num===s.period)?.start})</span></td>
                      <td className="p-2 font-semibold text-foreground">{s.subject}</td>
                      <td className="p-2 text-muted-foreground">{s.teacher_name || '—'}</td>
                      <td className="p-2 text-muted-foreground">{s.room || '—'}</td>
                      <td className="p-1">
                        <button onClick={() => removePreviewSlot(i)} className="text-red-300 hover:text-red-500"><Trash2 className="w-3 h-3" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><span className="text-primary">✦</span> {preview.length} AI-optimised slots for {selectedClass}</span>
              <span>Replaces existing class timetable</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setStep(3)}>← Regenerate</Button>
              <Button
                onClick={handleSave}
                disabled={saving || conflicts.length > 0}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {saving ? 'Applying...' : `Apply Timetable (${preview.length} slots)`}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}