import { db } from '@/api/base44Client';

import React, { useState, useRef } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  BarChart3, AlertTriangle, Users, BookOpen,
  Download, Printer, Sparkles, Brain, Upload
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const PERIODS = [
  { num: 1, start: '7:30', end: '8:10' }, { num: 2, start: '8:10', end: '8:50' },
  { num: 3, start: '8:50', end: '9:30' }, { num: 4, start: '9:50', end: '10:30' },
  { num: 5, start: '10:30', end: '11:10' }, { num: 6, start: '11:10', end: '11:50' },
  { num: 7, start: '12:30', end: '13:10' }, { num: 8, start: '13:10', end: '13:50' },
  { num: 9, start: '13:50', end: '14:30' }, { num: 10, start: '14:30', end: '15:10' },
];
const COLORS = ['#1e3a5f','#c5a84a','#ef4444','#22c55e','#8b5cf6','#f97316','#06b6d4'];

const WATERMARK_HTML = `
  <div style="position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-30deg);
    opacity:0.04;font-size:64px;font-weight:900;color:#1e3a5f;white-space:nowrap;
    pointer-events:none;z-index:0;font-family:Arial">
    OVISWARE SYSTEMS
  </div>`;

const HEADER_HTML = (title) => `
  <div style="text-align:center;margin-bottom:24px;border-bottom:3px solid #1e3a5f;padding-bottom:16px">
    <div style="display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:8px">
      <div style="width:48px;height:48px;background:#1e3a5f;border-radius:10px;display:flex;align-items:center;justify-content:center">
        <span style="color:#c5a84a;font-weight:900;font-size:16px">OW</span>
      </div>
      <div style="text-align:left">
        <h1 style="color:#1e3a5f;margin:0;font-size:22px;font-weight:900">Marist Brothers Dete Secondary School</h1>
        <p style="color:#666;margin:2px 0 0;font-size:12px">Powered by Ovisware School Intelligence System</p>
      </div>
    </div>
    <h2 style="color:#333;margin:8px 0 4px;font-size:18px">${title}</h2>
    <p style="color:#999;font-size:11px;margin:0">Generated: ${new Date().toLocaleDateString('en-GB', { weekday:'long', year:'numeric', month:'long', day:'numeric' })}</p>
  </div>`;

const FOOTER_HTML = `
  <div style="text-align:center;margin-top:24px;border-top:1px solid #eee;padding-top:12px">
    <p style="font-size:10px;color:#bbb;margin:0">
      © ${new Date().getFullYear()} Ovisware Systems — Marist Brothers Dete Secondary School — Confidential School Document
    </p>
  </div>`;

export default function TimetableIntelligence() {
  const [tab, setTab] = useState('workload');
  const [exportClass, setExportClass] = useState('');
  const [exportTeacher, setExportTeacher] = useState('');
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const fileRef = useRef();
  const queryClient = useQueryClient();

  const { data: slots = [] } = useQuery({ queryKey: ['timetable'], queryFn: () => db.entities.TimetableSlot.list('-created_date', 500) });
  const { data: teachers = [] } = useQuery({ queryKey: ['teachers'], queryFn: () => db.entities.User.list(), select: d => d.filter(u => u.role === 'teacher') });
  const { data: classes = [] } = useQuery({ queryKey: ['classes'], queryFn: () => db.entities.SchoolClass.list('name', 50) });

  const lessonSlots = slots.filter(s => !s.timetable_type || s.timetable_type === 'lesson');

  const teacherWorkload = teachers.map(t => ({
    name: t.full_name?.split(' ').slice(-1)[0] || t.full_name,
    fullName: t.full_name, id: t.id,
    periods: lessonSlots.filter(s => s.teacher_id === t.id).length,
  })).sort((a, b) => b.periods - a.periods);

  const conflicts = [];
  DAYS.forEach(day => {
    PERIODS.forEach(p => {
      const atTime = lessonSlots.filter(s => s.day === day && s.period === p.num);
      const tMap = {};
      atTime.forEach(s => {
        if (s.teacher_id && tMap[s.teacher_id]) conflicts.push({ teacher: s.teacher_name, day, period: p.num, time: p.start });
        if (s.teacher_id) tMap[s.teacher_id] = true;
      });
    });
  });

  const subjectCounts = lessonSlots.reduce((acc, s) => { if (s.subject) acc[s.subject] = (acc[s.subject] || 0) + 1; return acc; }, {});
  const subjectData = Object.entries(subjectCounts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 12);

  const dayLoad = DAYS.map(day => ({
    day: day.slice(0, 3),
    lessons: lessonSlots.filter(s => s.day === day).length,
  }));

  // ── CSV Import ──────────────────────────────────────────────
  const handleCSVImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true); setImportResult(null);
    const text = await file.text();
    const lines = text.trim().split('\n').filter(l => l.trim());
    if (lines.length < 2) { setImportResult({ error: 'CSV must have header + data rows.' }); setImporting(false); return; }
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/['"]/g, ''));
    const dayIdx = headers.findIndex(h => h.includes('day'));
    const periodIdx = headers.findIndex(h => h.includes('period'));
    const subjectIdx = headers.findIndex(h => h.includes('subject'));
    const classIdx = headers.findIndex(h => h.includes('class'));
    const teacherIdx = headers.findIndex(h => h.includes('teacher'));
    const roomIdx = headers.findIndex(h => h.includes('room'));
    if (dayIdx === -1 || subjectIdx === -1) { setImportResult({ error: 'CSV must have Day and Subject columns.' }); setImporting(false); return; }
    let imported = 0, skipped = 0;
    const VALID_DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map(c => c.trim().replace(/['"]/g, ''));
      const day = cols[dayIdx]; const subject = cols[subjectIdx];
      if (!subject || !VALID_DAYS.includes(day)) { skipped++; continue; }
      await db.entities.TimetableSlot.create({
        day, period: parseInt(cols[periodIdx]) || 1, subject,
        class_name: classIdx >= 0 ? cols[classIdx] : '', class_id: '',
        teacher_name: teacherIdx >= 0 ? cols[teacherIdx] : '', teacher_id: '',
        room: roomIdx >= 0 ? cols[roomIdx] : '',
        timetable_type: 'lesson', ai_generated: false
      });
      imported++;
    }
    queryClient.invalidateQueries({ queryKey: ['timetable'] });
    setImportResult({ imported, skipped });
    setImporting(false);
  };

  // ── AI Deep Analysis ────────────────────────────────────────
  const handleAIAnalysis = async () => {
    setAnalyzing(true);
    const workloadSummary = teacherWorkload.map(t => `${t.fullName}: ${t.periods} periods`).join(', ');
    const res = await db.integrations.Core.InvokeLLM({
      prompt: `Analyse this school timetable data for Marist Brothers Dete Secondary School, Zimbabwe:
Teacher Workload: ${workloadSummary}
Total Lesson Slots: ${lessonSlots.length}
Conflicts Detected: ${conflicts.length}
Subject Distribution: ${Object.entries(subjectCounts).map(([s,c]) => `${s}:${c}`).join(', ')}
Day Load: ${dayLoad.map(d => `${d.day}:${d.lessons}`).join(', ')}
Provide: 1) Workload balance assessment 2) Overloaded/underloaded teachers 3) Subject distribution issues 4) Top 5 actionable recommendations 5) Overall timetable health score (0-100)`,
      response_json_schema: {
        type: 'object', properties: {
          health_score: { type: 'number' }, summary: { type: 'string' },
          workload_issues: { type: 'array', items: { type: 'string' } },
          recommendations: { type: 'array', items: { type: 'string' } },
          positive_aspects: { type: 'array', items: { type: 'string' } }
        }
      }
    });
    setAiAnalysis(res); setAnalyzing(false);
  };

  // ── Export CSV ──────────────────────────────────────────────
  const handleExportCSV = (type) => {
    let data = lessonSlots, filename = 'timetable_master';
    if (type === 'class' && exportClass) { data = lessonSlots.filter(s => s.class_name === exportClass); filename = `timetable_${exportClass}`; }
    else if (type === 'teacher' && exportTeacher) { data = lessonSlots.filter(s => s.teacher_id === exportTeacher); filename = `timetable_${teachers.find(t=>t.id===exportTeacher)?.full_name?.replace(/ /g,'_') || 'teacher'}`; }
    const headers = ['Day','Period','Time','Subject','Class','Teacher','Room','AI Generated'];
    const rows = data.map(s => [s.day, `P${s.period}`, PERIODS.find(p=>p.num===s.period)?.start||'', s.subject, s.class_name, s.teacher_name||'', s.room||'', s.ai_generated?'Yes':'No']);
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `${filename}.csv`; a.click();
  };

  // ── Print with full Ovisware branding & watermark ───────────
  const handlePrint = (type) => {
    let data = lessonSlots, title = 'Master Timetable';
    if (type === 'class' && exportClass) { data = lessonSlots.filter(s => s.class_name === exportClass); title = `${exportClass} — Class Timetable`; }
    if (type === 'teacher' && exportTeacher) { data = lessonSlots.filter(s => s.teacher_id === exportTeacher); title = `${teachers.find(t=>t.id===exportTeacher)?.full_name || ''} — Teacher Timetable`; }

    const CELL_COLORS = ['#1e3a5f','#7c3aed','#0369a1','#065f46','#9a3412','#6b21a8','#0e7490'];
    const subjects = [...new Set(data.map(s=>s.subject).filter(Boolean))];
    const colorMap = subjects.reduce((a,s,i)=>({...a,[s]:CELL_COLORS[i%CELL_COLORS.length]}),{});

    const tableRows = PERIODS.map((p, idx) => {
      const cells = DAYS.map(day => {
        const slot = data.find(s => s.day === day && s.period === p.num);
        const color = slot ? colorMap[slot.subject] || '#1e3a5f' : null;
        return slot
          ? `<td style="padding:6px 4px;border:1px solid #e2e8f0;font-size:10px;text-align:center;vertical-align:middle;background:${color}11;border-left:3px solid ${color}">
              <strong style="color:${color};display:block">${slot.subject}</strong>
              ${slot.teacher_name?`<span style="color:#555;font-size:9px">${slot.teacher_name}</span>`:''}
              ${slot.room?`<span style="display:block;color:#999;font-size:8px">${slot.room}</span>`:''}
              ${slot.ai_generated?`<span style="color:#c5a84a;font-size:8px">✦AI</span>`:''}
            </td>`
          : '<td style="padding:6px;border:1px solid #f1f5f9;background:#fafafa"></td>';
      }).join('');
      return `<tr style="background:${idx%2===0?'#fff':'#f8fafc'}">
        <td style="padding:6px 8px;border:1px solid #e2e8f0;background:#1e3a5f;color:white;font-weight:bold;font-size:10px;white-space:nowrap;text-align:center">
          P${p.num}<br/><span style="font-weight:normal;font-size:9px;color:#94a3b8">${p.start}</span>
        </td>${cells}</tr>`;
    }).join('');

    const legendHtml = subjects.map(s => `<span style="display:inline-flex;align-items:center;gap:4px;margin:2px 4px;font-size:9px">
      <span style="width:10px;height:10px;border-radius:3px;background:${colorMap[s]};display:inline-block"></span>${s}
    </span>`).join('');

    const html = `<!DOCTYPE html><html><head><title>${title}</title>
      <style>
        body{font-family:Arial,sans-serif;margin:20px;color:#1e1e1e}
        table{width:100%;border-collapse:collapse}
        @media print{body{margin:10mm}.no-print{display:none}@page{margin:10mm;size:A4 landscape}}
      </style></head><body>
      ${WATERMARK_HTML}
      <div style="position:relative;z-index:1">
        ${HEADER_HTML(title)}
        ${conflicts.length > 0 ? `<div style="background:#fef2f2;border:1px solid #fca5a5;padding:8px 12px;border-radius:8px;margin-bottom:12px;font-size:11px;color:#b91c1c">
          ⚠ ${conflicts.length} conflict(s) detected — see analytics for details
        </div>` : '<div style="background:#f0fdf4;border:1px solid #86efac;padding:8px 12px;border-radius:8px;margin-bottom:12px;font-size:11px;color:#166534">✓ No conflicts detected — clean timetable</div>'}
        <table>
          <thead><tr style="background:#1e3a5f;color:white">
            <th style="padding:8px;border:1px solid #2a4f7a;font-size:11px;width:60px">Period</th>
            ${DAYS.map(d=>`<th style="padding:8px;border:1px solid #2a4f7a;font-size:11px;text-align:center">${d}</th>`).join('')}
          </tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
        <div style="margin-top:12px;padding:8px;background:#f8fafc;border-radius:6px">
          <p style="font-size:10px;font-weight:bold;color:#1e3a5f;margin:0 0 4px">Subject Legend:</p>
          ${legendHtml}
        </div>
        ${FOOTER_HTML}
      </div>
      <script>window.onload=()=>{setTimeout(()=>window.print(),600)}</script>
    </body></html>`;

    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Timetable Intelligence</h2>
          <p className="text-xs text-muted-foreground">Analytics · Export · AI Analysis · Import</p>
        </div>
        <Button onClick={handleAIAnalysis} disabled={analyzing} className="bg-gradient-to-r from-[#c5a84a] to-amber-500 text-foreground font-semibold">
          {analyzing
            ? <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-[#1e3a5f]/30 border-t-[#1e3a5f] rounded-full animate-spin" /> Analysing...</span>
            : <span className="flex items-center gap-2"><Brain className="w-4 h-4" /> AI Deep Analysis</span>}
        </Button>
      </div>

      {/* AI Analysis Result */}
      {aiAnalysis && (
        <Card className="border-[#c5a84a]/30 bg-gradient-to-br from-[#c5a84a]/5 to-amber-50 shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2"><Sparkles className="w-5 h-5 text-primary" /><span className="font-bold text-foreground">AI Timetable Analysis</span></div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Health Score</span>
                <div className={`text-2xl font-bold ${aiAnalysis.health_score >= 80 ? 'text-emerald-600' : aiAnalysis.health_score >= 60 ? 'text-amber-600' : 'text-red-600'}`}>{aiAnalysis.health_score}/100</div>
              </div>
            </div>
            <p className="text-sm text-foreground mb-3">{aiAnalysis.summary}</p>
            <div className="grid md:grid-cols-3 gap-3">
              {aiAnalysis.recommendations?.length > 0 && (
                <div className="bg-white rounded-xl p-3"><p className="text-xs font-bold text-foreground mb-2">💡 Recommendations</p>{aiAnalysis.recommendations.map((r,i)=><p key={i} className="text-xs text-muted-foreground mb-1">• {r}</p>)}</div>
              )}
              {aiAnalysis.workload_issues?.length > 0 && (
                <div className="bg-white rounded-xl p-3"><p className="text-xs font-bold text-amber-600 mb-2">⚠ Workload Issues</p>{aiAnalysis.workload_issues.map((r,i)=><p key={i} className="text-xs text-muted-foreground mb-1">• {r}</p>)}</div>
              )}
              {aiAnalysis.positive_aspects?.length > 0 && (
                <div className="bg-white rounded-xl p-3"><p className="text-xs font-bold text-emerald-600 mb-2">✓ Positives</p>{aiAnalysis.positive_aspects.map((r,i)=><p key={i} className="text-xs text-muted-foreground mb-1">• {r}</p>)}</div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Conflict Alert */}
      {conflicts.length > 0 && (
        <Card className="border-red-200 bg-red-50 shadow-none">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2"><AlertTriangle className="w-4 h-4 text-red-600" /><span className="text-sm font-bold text-red-700">{conflicts.length} Scheduling Conflict{conflicts.length > 1 ? 's' : ''}</span></div>
            <div className="flex flex-wrap gap-2">
              {conflicts.map((c, i) => <Badge key={i} className="bg-red-100 text-red-700 text-xs">{c.teacher} — {c.day} P{c.period} ({c.time})</Badge>)}
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-white border border-border shadow-sm flex-wrap h-auto">
          <TabsTrigger value="workload" className="data-[state=active]:bg-primary data-[state=active]:text-white">Workload</TabsTrigger>
          <TabsTrigger value="subjects" className="data-[state=active]:bg-primary data-[state=active]:text-white">Subjects</TabsTrigger>
          <TabsTrigger value="dayload" className="data-[state=active]:bg-primary data-[state=active]:text-white">Day Load</TabsTrigger>
          <TabsTrigger value="export" className="data-[state=active]:bg-primary data-[state=active]:text-foreground">Export & Print</TabsTrigger>
          <TabsTrigger value="import" className="data-[state=active]:bg-emerald-600 data-[state=active]:text-white">Import CSV</TabsTrigger>
        </TabsList>

        {/* ── Workload Tab ── */}
        <TabsContent value="workload" className="mt-4 space-y-3">
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2"><CardTitle className="text-sm text-foreground">Teacher Period Load</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={teacherWorkload} layout="vertical" margin={{ left: 70, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={70} />
                  <Tooltip formatter={(v) => [`${v} periods`, 'Assigned']} />
                  <Bar dataKey="periods" radius={[0, 6, 6, 0]}>
                    {teacherWorkload.map((t, i) => (
                      <Cell key={i} fill={t.periods > 35 ? '#ef4444' : t.periods < 10 ? '#f59e0b' : '#1e3a5f'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <div className="grid gap-2">
            {teacherWorkload.map((t, i) => (
              <div key={t.id} className="flex items-center gap-3 p-3 bg-white rounded-xl shadow-sm">
                <span className="text-xs text-muted-foreground w-5 text-right">{i+1}</span>
                <span className="flex-1 text-sm font-medium text-foreground">{t.fullName}</span>
                <div className="flex items-center gap-2">
                  <div className="w-28 h-2 bg-muted rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${t.periods > 35 ? 'bg-red-500' : t.periods < 10 ? 'bg-amber-400' : 'bg-primary'}`} style={{ width: `${Math.min((t.periods/50)*100,100)}%` }} />
                  </div>
                  <span className="text-xs font-bold text-foreground w-12 text-right">{t.periods}/50</span>
                  {t.periods > 35 && <Badge className="text-[10px] bg-red-100 text-red-600">Overloaded</Badge>}
                  {t.periods < 10 && t.periods > 0 && <Badge className="text-[10px] bg-amber-100 text-amber-600">Light</Badge>}
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* ── Subjects Tab ── */}
        <TabsContent value="subjects" className="mt-4">
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2"><CardTitle className="text-sm text-foreground">Subject Distribution (top 12)</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={subjectData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-30} textAnchor="end" height={60} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="value" radius={[6,6,0,0]}>
                    {subjectData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Day Load Tab ── */}
        <TabsContent value="dayload" className="mt-4">
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2"><CardTitle className="text-sm text-foreground">Lessons per Day — School-wide</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={dayLoad}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => [`${v} lessons`, 'Count']} />
                  <Bar dataKey="lessons" fill="#c5a84a" radius={[6,6,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Export Tab ── */}
        <TabsContent value="export" className="mt-4 space-y-4">
          <div className="grid md:grid-cols-3 gap-4">
            {/* Class Export */}
            <Card className="border-0 shadow-sm">
              <CardContent className="p-5 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><BookOpen className="w-5 h-5 text-foreground" /></div>
                <h3 className="font-bold text-foreground text-sm">Class Timetable</h3>
                <Select value={exportClass} onValueChange={setExportClass}>
                  <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1" onClick={() => handleExportCSV('class')} disabled={!exportClass}><Download className="w-3.5 h-3.5 mr-1" /> CSV</Button>
                  <Button size="sm" className="flex-1 bg-primary" onClick={() => handlePrint('class')} disabled={!exportClass}><Printer className="w-3.5 h-3.5 mr-1" /> Print</Button>
                </div>
              </CardContent>
            </Card>
            {/* Teacher Export */}
            <Card className="border-0 shadow-sm">
              <CardContent className="p-5 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center"><Users className="w-5 h-5 text-primary" /></div>
                <h3 className="font-bold text-foreground text-sm">Teacher Timetable</h3>
                <Select value={exportTeacher} onValueChange={setExportTeacher}>
                  <SelectTrigger><SelectValue placeholder="Select teacher" /></SelectTrigger>
                  <SelectContent>{teachers.map(t => <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>)}</SelectContent>
                </Select>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1" onClick={() => handleExportCSV('teacher')} disabled={!exportTeacher}><Download className="w-3.5 h-3.5 mr-1" /> CSV</Button>
                  <Button size="sm" className="flex-1 bg-primary" onClick={() => handlePrint('teacher')} disabled={!exportTeacher}><Printer className="w-3.5 h-3.5 mr-1" /> Print</Button>
                </div>
              </CardContent>
            </Card>
            {/* Master Export */}
            <Card className="border-0 shadow-sm">
              <CardContent className="p-5 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center"><BarChart3 className="w-5 h-5 text-emerald-600" /></div>
                <h3 className="font-bold text-foreground text-sm">Master Timetable</h3>
                <p className="text-xs text-muted-foreground">All classes · All teachers · Full school view</p>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1" onClick={() => handleExportCSV('all')}><Download className="w-3.5 h-3.5 mr-1" /> CSV</Button>
                  <Button size="sm" className="flex-1 bg-primary" onClick={() => handlePrint('all')}><Printer className="w-3.5 h-3.5 mr-1" /> Print</Button>
                </div>
              </CardContent>
            </Card>
          </div>
          <div className="p-3 bg-primary/10 rounded-xl text-xs text-foreground flex items-center gap-2 border border-[#c5a84a]/20">
            <span className="text-primary text-base">✦</span>
            All printed exports include full Ovisware Systems branding, colour-coded subject legend, conflict status, and landscape A4 watermark.
          </div>
        </TabsContent>

        {/* ── Import CSV Tab ── */}
        <TabsContent value="import" className="mt-4 space-y-4">
          <Card className="border-0 shadow-sm">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center"><Upload className="w-6 h-6 text-emerald-600" /></div>
                <div>
                  <h3 className="font-bold text-foreground">Import Previous Timetable CSV</h3>
                  <p className="text-xs text-muted-foreground">Upload old timetable — AI learns structure and improves on it</p>
                </div>
              </div>
              <div className="p-3 bg-muted/50 rounded-xl border border-border text-xs space-y-1">
                <p className="font-semibold text-foreground">Expected columns:</p>
                <code className="text-muted-foreground">Day, Period, Subject, Class, Teacher, Room</code>
                <p className="text-muted-foreground">Example: <code>Monday, 1, Mathematics, 3A1, Mr Moyo, Room 12</code></p>
              </div>
              <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleCSVImport} />
              <Button onClick={() => fileRef.current?.click()} disabled={importing} className="w-full bg-emerald-600 hover:bg-emerald-700" size="lg">
                {importing ? <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Importing...</span>
                  : <span className="flex items-center gap-2"><Upload className="w-4 h-4" /> Choose CSV File</span>}
              </Button>
              {importResult && (
                <div className={`p-4 rounded-xl border ${importResult.error ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'}`}>
                  {importResult.error
                    ? <p className="text-sm text-red-600 font-medium">❌ {importResult.error}</p>
                    : <div>
                        <p className="text-sm font-bold text-emerald-700">✓ Import Complete</p>
                        <p className="text-xs text-emerald-600 mt-1">{importResult.imported} slots imported · {importResult.skipped} rows skipped</p>
                        <p className="text-xs text-muted-foreground mt-1">Now go to Timetable Studio → AI Generate — the AI will reference this data.</p>
                      </div>}
                </div>
              )}
              <div className="pt-2 border-t border-border/40 space-y-1.5 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">How the AI Engine works:</p>
                <p>1. Import old timetable CSV here (or use Timetable Studio upload)</p>
                <p>2. Go to <strong>Timetable Studio → AI Generate Timetable</strong></p>
                <p>3. AI analyses patterns, detects all conflicts and inefficiencies</p>
                <p>4. Generates an optimised conflict-free replacement automatically</p>
                <p>5. Review, edit slots, then apply with one click</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}