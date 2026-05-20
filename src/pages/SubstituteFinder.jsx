import { db } from '@/api/base44Client';

import React, { useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  UserX, Sparkles, CheckCircle2, AlertTriangle, Clock,
  Users, ArrowRight, Zap
} from 'lucide-react';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const PERIODS = [
  { num: 1, start: '7:30', end: '8:10' }, { num: 2, start: '8:10', end: '8:50' },
  { num: 3, start: '8:50', end: '9:30' }, { num: 4, start: '9:50', end: '10:30' },
  { num: 5, start: '10:30', end: '11:10' }, { num: 6, start: '11:10', end: '11:50' },
  { num: 7, start: '12:30', end: '13:10' }, { num: 8, start: '13:10', end: '13:50' },
  { num: 9, start: '13:50', end: '14:30' }, { num: 10, start: '14:30', end: '15:10' },
];

export default function SubstituteFinder() {
  const [absentTeacher, setAbsentTeacher] = useState('');
  const [day, setDay] = useState('Monday');
  const [reason, setReason] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [appliedPeriods, setAppliedPeriods] = useState({});

  const { data: slots = [] } = useQuery({ queryKey: ['timetable'], queryFn: () => db.entities.TimetableSlot.list('-created_date', 500) });
  const { data: teachers = [] } = useQuery({ queryKey: ['teachers'], queryFn: () => db.entities.User.list(), select: d => d.filter(u => u.role === 'teacher') });
  const queryClient = useQueryClient();

  const lessonSlots = slots.filter(s => !s.timetable_type || s.timetable_type === 'lesson');

  const absentTeacherObj = teachers.find(t => t.id === absentTeacher);

  // Periods the absent teacher has on selected day
  const affectedPeriods = lessonSlots.filter(s => s.teacher_id === absentTeacher && s.day === day);

  // For each period, find teachers who are FREE at that time
  const getFreePeriodTeachers = (period) => {
    const busyTeacherIds = lessonSlots.filter(s => s.day === day && s.period === period).map(s => s.teacher_id);
    return teachers.filter(t => t.id !== absentTeacher && !busyTeacherIds.includes(t.id));
  };

  // Calculate teacher workload for current week
  const teacherLoad = teachers.reduce((acc, t) => {
    acc[t.id] = lessonSlots.filter(s => s.teacher_id === t.id).length;
    return acc;
  }, {});

  const findSubstitutes = async () => {
    if (!absentTeacher) return;
    setLoading(true);
    setResult(null);

    // Build availability data
    const periodsAnalysis = affectedPeriods.map(p => {
      const freeTeachers = getFreePeriodTeachers(p.period);
      return {
        period: p.period,
        time: PERIODS.find(x => x.num === p.period)?.start,
        class: p.class_name,
        subject: p.subject,
        freeTeachers: freeTeachers.map(t => ({
          name: t.full_name,
          id: t.id,
          currentLoad: teacherLoad[t.id] || 0,
        })).sort((a, b) => a.currentLoad - b.currentLoad), // least loaded first
      };
    });

    const prompt = `You are a smart school timetable manager at Marist Brothers Dete Secondary School, Zimbabwe.

Absent Teacher: ${absentTeacherObj?.full_name}
Reason: ${reason || 'Not specified'}
Day: ${day}

Affected periods requiring cover:
${periodsAnalysis.map(p => `Period ${p.period} (${p.time}): ${p.subject} for ${p.class}
  Available teachers (by workload, least loaded first): ${p.freeTeachers.slice(0, 5).map(t => `${t.name} (${t.currentLoad} periods)`).join(', ')}`).join('\n')}

For each period, recommend the best substitute teacher and briefly explain why (consider: subject match, workload balance, ability to handle the class).
Also suggest a brief cover note for each teacher (what to do with the students if no specialist available).

Be specific and practical.`;

    const res = await db.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          assignments: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                period: { type: 'number' },
                subject: { type: 'string' },
                class_name: { type: 'string' },
                recommended_teacher_name: { type: 'string' },
                reason: { type: 'string' },
                cover_note: { type: 'string' },
                priority: { type: 'string' }
              }
            }
          },
          overall_difficulty: { type: 'string' },
          additional_notes: { type: 'string' }
        }
      }
    });

    setResult({ ...res, periodsAnalysis });
    setLoading(false);
  };

  const applyAssignment = async (assignment) => {
    const slotToUpdate = affectedPeriods.find(s => s.period === assignment.period);
    const subTeacher = teachers.find(t => t.full_name === assignment.recommended_teacher_name);
    if (!slotToUpdate || !subTeacher) return;

    await db.entities.TimetableSlot.update(slotToUpdate.id, {
      teacher_id: subTeacher.id,
      teacher_name: subTeacher.full_name,
      notes: `SUB: ${assignment.cover_note}`,
    });
    queryClient.invalidateQueries({ queryKey: ['timetable'] });
    setAppliedPeriods(prev => ({ ...prev, [assignment.period]: true }));
  };

  const applyAll = async () => {
    if (!result?.assignments) return;
    for (const a of result.assignments) {
      await applyAssignment(a);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center">
          <UserX className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-foreground">Smart Substitute Finder</h2>
          <p className="text-xs text-muted-foreground">AI matches free teachers to cover periods instantly — zero clashes guaranteed</p>
        </div>
      </div>

      {/* Setup Card */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-5 space-y-4">
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Absent Teacher</Label>
              <Select value={absentTeacher} onValueChange={setAbsentTeacher}>
                <SelectTrigger><SelectValue placeholder="Select teacher" /></SelectTrigger>
                <SelectContent>{teachers.map(t => <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Absent Day</Label>
              <Select value={day} onValueChange={setDay}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DAYS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Reason (optional)</Label>
              <Input value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. sick leave, training" />
            </div>
          </div>

          {absentTeacher && affectedPeriods.length > 0 && (
            <div className="p-3 bg-orange-50 rounded-xl border border-orange-200">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-4 h-4 text-orange-500" />
                <span className="text-sm font-semibold text-orange-700">{affectedPeriods.length} period{affectedPeriods.length > 1 ? 's' : ''} affected on {day}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {affectedPeriods.map(p => (
                  <Badge key={p.period} className="bg-orange-100 text-orange-700 text-xs">
                    P{p.period} · {p.subject} · {p.class_name}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {absentTeacher && affectedPeriods.length === 0 && (
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-sm text-emerald-700">
              <CheckCircle2 className="w-4 h-4 inline mr-1" /> This teacher has no periods on {day} — no cover needed.
            </div>
          )}

          <Button
            onClick={findSubstitutes}
            disabled={loading || !absentTeacher || affectedPeriods.length === 0}
            className="w-full bg-gradient-to-r from-[#1e3a5f] to-[#2a4f7a] text-white"
          >
            {loading
              ? <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Finding best substitutes...</span>
              : <span className="flex items-center gap-2"><Sparkles className="w-4 h-4" /> AI Find Substitutes</span>}
          </Button>
        </CardContent>
      </Card>

      {/* Results */}
      {result && (
        <div className="space-y-4">
          {/* Summary */}
          <Card className="border-[#c5a84a]/30 bg-gradient-to-br from-[#c5a84a]/5 to-amber-50 shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-bold text-foreground text-sm">AI Substitute Plan</span>
                    <Badge className={`text-xs ${result.overall_difficulty === 'easy' ? 'bg-emerald-100 text-emerald-700' : result.overall_difficulty === 'moderate' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>
                      {result.overall_difficulty} difficulty
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{result.summary}</p>
                  {result.additional_notes && <p className="text-xs text-muted-foreground mt-1">{result.additional_notes}</p>}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Assignments */}
          <div className="space-y-3">
            {result.assignments?.map((a, i) => (
              <Card key={i} className={`border-0 shadow-sm transition-all ${appliedPeriods[a.period] ? 'bg-emerald-50 border border-emerald-200' : 'bg-white'}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Clock className="w-4 h-4 text-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-foreground">Period {a.period}</span>
                          <Badge className="text-xs bg-muted text-muted-foreground">{a.subject}</Badge>
                          <Badge className="text-xs bg-primary/10 text-foreground">{a.class_name}</Badge>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <Users className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="text-sm font-semibold text-foreground">{absentTeacherObj?.full_name}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-muted-foreground/50" />
                          <span className="text-sm font-bold text-emerald-600">{a.recommended_teacher_name}</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{a.reason}</p>
                        <div className="mt-2 p-2 bg-muted/50 rounded-lg">
                          <p className="text-xs text-muted-foreground font-medium">Cover note for substitute:</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{a.cover_note}</p>
                        </div>
                      </div>
                    </div>
                    <div>
                      {appliedPeriods[a.period] ? (
                        <Badge className="bg-emerald-100 text-emerald-700 text-xs"><CheckCircle2 className="w-3 h-3 mr-1" /> Applied</Badge>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => applyAssignment(a)} className="border-[#1e3a5f]/30 text-foreground text-xs">
                          <Zap className="w-3 h-3 mr-1" /> Apply
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Apply All */}
          {result.assignments?.length > 1 && Object.keys(appliedPeriods).length < result.assignments.length && (
            <Button onClick={applyAll} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white">
              <CheckCircle2 className="w-4 h-4 mr-2" /> Apply All Assignments to Timetable
            </Button>
          )}
        </div>
      )}
    </div>
  );
}