import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Users, Plus, Search, AlertTriangle, TrendingUp,
  TrendingDown, Minus, Sparkles, Trash2, Edit, Brain, MessageCircle, Star
} from 'lucide-react';

const GRADES = ['A', 'B', 'C', 'D', 'E', 'U'];
const TERMS = ['Term 1', 'Term 2', 'Term 3'];

const GRADE_COLOR = { A: 'text-emerald-600 bg-emerald-50', B: 'text-blue-600 bg-blue-50', C: 'text-purple-600 bg-purple-50', D: 'text-amber-600 bg-amber-50', E: 'text-red-500 bg-red-50', U: 'text-red-700 bg-red-100' };
const TREND_ICON = { improving: TrendingUp, stable: Minus, declining: TrendingDown };
const TREND_COLOR = { improving: 'text-emerald-600', stable: 'text-muted-foreground', declining: 'text-red-500' };
const PRIORITY_COLOR = { low: 'bg-muted text-muted-foreground', medium: 'bg-amber-100 text-amber-700', high: 'bg-orange-100 text-orange-700', urgent: 'bg-red-100 text-red-700' };
const BEHAVIOUR_COLOR = { excellent: 'bg-emerald-100 text-emerald-700', good: 'bg-blue-100 text-blue-700', fair: 'bg-amber-100 text-amber-700', poor: 'bg-red-100 text-red-700' };

const BLANK_OBS = { student_name: '', class_name: '', subject: '', term: 'Term 1', current_grade: 'B', academic_trend: 'stable', strengths: '', concerns: '', behaviour_rating: 'good', attendance_note: '', talking_points: '', parent_action_needed: false, priority: 'low' };

export default function PTConsultation() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState('overview');
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterTerm, setFilterTerm] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingObs, setEditingObs] = useState(null);
  const [form, setForm] = useState(BLANK_OBS);
  const [aiSummary, setAiSummary] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: observations = [] } = useQuery({
    queryKey: ['observations'],
    queryFn: () => db.entities.StudentObservation.list('-created_date', 500),
  });
  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: () => db.entities.SchoolClass.list('name', 50),
  });
  const { data: slots = [] } = useQuery({
    queryKey: ['timetable'],
    queryFn: () => db.entities.TimetableSlot.list('-created_date', 500),
  });

  const isAdmin = user?.role === 'admin' || user?.role === 'secretary';
  const myObs = isAdmin ? observations : observations.filter(o => o.teacher_id === user?.id);

  // Subjects for selected class in form
  const classSubjects = [...new Set(slots.filter(s => s.class_name === form.class_name).map(s => s.subject).filter(Boolean))];

  const filtered = myObs.filter(o => {
    const matchSearch = !search || o.student_name.toLowerCase().includes(search.toLowerCase());
    const matchClass = !filterClass || o.class_name === filterClass;
    const matchTerm = !filterTerm || o.term === filterTerm;
    const matchPriority = !filterPriority || o.priority === filterPriority;
    return matchSearch && matchClass && matchTerm && matchPriority;
  });

  // Group by student for overview
  const studentGroups = filtered.reduce((acc, o) => {
    if (!acc[o.student_name]) acc[o.student_name] = { name: o.student_name, class_name: o.class_name, obs: [] };
    acc[o.student_name].obs.push(o);
    return acc;
  }, {});

  // Stats
  const urgentCount = myObs.filter(o => o.priority === 'urgent' || o.priority === 'high').length;
  const parentActionCount = myObs.filter(o => o.parent_action_needed).length;
  const uniqueStudents = new Set(myObs.map(o => o.student_name)).size;

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      const payload = { ...data, teacher_id: user?.id, teacher_name: user?.full_name };
      if (editingObs) return db.entities.StudentObservation.update(editingObs.id, payload);
      return db.entities.StudentObservation.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['observations'] });
      setShowForm(false);
      setEditingObs(null);
      setForm(BLANK_OBS);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => db.entities.StudentObservation.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['observations'] }),
  });

  const openNew = () => { setEditingObs(null); setForm(BLANK_OBS); setShowForm(true); };
  const openEdit = (obs) => { setEditingObs(obs); setForm({ ...obs }); setShowForm(true); };

  const generateConsultationBrief = async (studentName, studentObs) => {
    setSelectedStudent(studentName);
    setGenerating(true);
    setAiSummary(null);
    const summary = studentObs.map(o => `${o.subject}: Grade ${o.current_grade}, Trend: ${o.academic_trend}, Behaviour: ${o.behaviour_rating}. Strengths: ${o.strengths || 'none noted'}. Concerns: ${o.concerns || 'none noted'}. ${o.talking_points ? 'Talking points: ' + o.talking_points : ''}`).join('\n');
    const res = await db.integrations.Core.InvokeLLM({
      prompt: `You are preparing a teacher for a parent-teacher consultation at Marist Brothers Dete Secondary School.

Student: ${studentName} (${studentObs[0]?.class_name})
Teacher observations across subjects:
${summary}

Generate a concise consultation brief that:
1. Summarises the student's overall academic picture
2. Highlights the top 3 talking points to raise with parents
3. Lists specific questions teachers should ask parents
4. Suggests what parental support/action would help most
5. Gives a recommended overall tone for the meeting

Keep it practical and ready to use in a 10-minute consultation.`,
      response_json_schema: {
        type: 'object',
        properties: {
          overall_picture: { type: 'string' },
          talking_points: { type: 'array', items: { type: 'string' } },
          questions_for_parents: { type: 'array', items: { type: 'string' } },
          parent_support_needed: { type: 'array', items: { type: 'string' } },
          meeting_tone: { type: 'string' },
          recommended_duration: { type: 'string' }
        }
      }
    });
    setAiSummary(res);
    setGenerating(false);
    setTab('brief');
  };

  const allStudentNames = [...new Set(myObs.map(o => o.student_name))].sort();

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#1e3a5f] to-[#2a4f7a] flex items-center justify-center">
            <Users className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">Parent-Teacher Consultation Hub</h2>
            <p className="text-xs text-muted-foreground">Log student observations throughout the term — AI generates consultation briefs when ready</p>
          </div>
        </div>
        <Button onClick={openNew} className="bg-primary hover:bg-primary/90" size="sm">
          <Plus className="w-4 h-4 mr-1.5" /> Log Observation
        </Button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-black text-foreground">{uniqueStudents}</p>
            <p className="text-xs text-muted-foreground">Students tracked</p>
          </CardContent>
        </Card>
        <Card className={`border-0 shadow-sm ${urgentCount > 0 ? 'bg-red-50 border border-red-100' : ''}`}>
          <CardContent className="p-4 text-center">
            <p className={`text-2xl font-black ${urgentCount > 0 ? 'text-red-600' : 'text-muted-foreground/50'}`}>{urgentCount}</p>
            <p className="text-xs text-muted-foreground">High priority cases</p>
          </CardContent>
        </Card>
        <Card className={`border-0 shadow-sm ${parentActionCount > 0 ? 'bg-amber-50 border border-amber-100' : ''}`}>
          <CardContent className="p-4 text-center">
            <p className={`text-2xl font-black ${parentActionCount > 0 ? 'text-amber-600' : 'text-muted-foreground/50'}`}>{parentActionCount}</p>
            <p className="text-xs text-muted-foreground">Need parent action</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-white border border-border shadow-sm">
          <TabsTrigger value="overview" className="data-[state=active]:bg-primary data-[state=active]:text-white">By Student</TabsTrigger>
          <TabsTrigger value="all" className="data-[state=active]:bg-primary data-[state=active]:text-white">All Observations</TabsTrigger>
          <TabsTrigger value="brief" className="data-[state=active]:bg-primary data-[state=active]:text-foreground">
            <Brain className="w-3.5 h-3.5 mr-1" /> AI Brief
          </TabsTrigger>
        </TabsList>

        {/* Filters */}
        <div className="flex flex-wrap gap-2 mt-3">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-muted-foreground" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search student..." className="pl-8 h-8 text-xs" />
          </div>
          <Select value={filterClass} onValueChange={setFilterClass}>
            <SelectTrigger className="w-36 h-8 text-xs"><SelectValue placeholder="All classes" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={null}>All Classes</SelectItem>
              {classes.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterTerm} onValueChange={setFilterTerm}>
            <SelectTrigger className="w-28 h-8 text-xs"><SelectValue placeholder="All terms" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={null}>All Terms</SelectItem>
              {TERMS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterPriority} onValueChange={setFilterPriority}>
            <SelectTrigger className="w-28 h-8 text-xs"><SelectValue placeholder="Priority" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={null}>All</SelectItem>
              <SelectItem value="urgent">Urgent</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* By Student View */}
        <TabsContent value="overview" className="mt-3 space-y-3">
          {Object.keys(studentGroups).length === 0 ? (
            <div className="text-center py-16 text-muted-foreground/50">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No observations yet</p>
              <p className="text-xs mt-1">Click "Log Observation" to start building consultation data</p>
            </div>
          ) : (
            Object.values(studentGroups).map(({ name, class_name, obs }) => {
              const highPriority = obs.some(o => o.priority === 'urgent' || o.priority === 'high');
              const needsParent = obs.some(o => o.parent_action_needed);
              return (
                <Card key={name} className={`border-0 shadow-sm ${highPriority ? 'border-l-4 border-l-red-400' : needsParent ? 'border-l-4 border-l-amber-400' : ''}`}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center font-bold text-foreground text-sm">
                          {name[0]}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-foreground text-sm">{name}</p>
                            <Badge className="text-[10px] bg-muted text-muted-foreground">{class_name}</Badge>
                            {highPriority && <Badge className="text-[10px] bg-red-100 text-red-600">⚠ High Priority</Badge>}
                            {needsParent && <Badge className="text-[10px] bg-amber-100 text-amber-600">Parent Action Needed</Badge>}
                          </div>
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {obs.map((o, i) => {
                              const TIcon = TREND_ICON[o.academic_trend];
                              return (
                                <div key={i} className="flex items-center gap-1 px-2 py-0.5 bg-muted/50 rounded-full border border-border/40">
                                  <span className={`text-xs font-bold px-1 rounded ${GRADE_COLOR[o.current_grade]}`}>{o.current_grade}</span>
                                  <span className="text-xs text-muted-foreground">{o.subject}</span>
                                  <TIcon className={`w-3 h-3 ${TREND_COLOR[o.academic_trend]}`} />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => generateConsultationBrief(name, obs)}
                        disabled={generating && selectedStudent === name}
                        className="bg-gradient-to-r from-[#c5a84a] to-amber-500 text-foreground font-semibold text-xs"
                      >
                        {generating && selectedStudent === name
                          ? <span className="flex items-center gap-1.5"><div className="w-3 h-3 border-2 border-[#1e3a5f]/30 border-t-[#1e3a5f] rounded-full animate-spin" />Building...</span>
                          : <span className="flex items-center gap-1.5"><Brain className="w-3.5 h-3.5" />AI Brief</span>}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        {/* All Observations */}
        <TabsContent value="all" className="mt-3 space-y-2">
          {filtered.map(o => (
            <Card key={o.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-foreground">{o.student_name}</span>
                      <Badge className="text-[10px] bg-muted text-muted-foreground">{o.class_name}</Badge>
                      <Badge className="text-[10px] bg-primary/10 text-foreground">{o.subject}</Badge>
                      <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${GRADE_COLOR[o.current_grade]}`}>{o.current_grade}</span>
                      <Badge className={`text-[10px] ${PRIORITY_COLOR[o.priority]}`}>{o.priority}</Badge>
                      <Badge className={`text-[10px] ${BEHAVIOUR_COLOR[o.behaviour_rating]}`}>{o.behaviour_rating}</Badge>
                      {o.parent_action_needed && <Badge className="text-[10px] bg-amber-100 text-amber-700">Parent action</Badge>}
                    </div>
                    {o.concerns && <p className="text-xs text-red-600">⚠ {o.concerns}</p>}
                    {o.strengths && <p className="text-xs text-emerald-600">✓ {o.strengths}</p>}
                    {o.talking_points && <p className="text-xs text-muted-foreground italic">💬 {o.talking_points}</p>}
                    <p className="text-[10px] text-muted-foreground/50">{o.term} · {o.teacher_name} · {new Date(o.created_date).toLocaleDateString('en-GB')}</p>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <button onClick={() => openEdit(o)} className="p-1.5 text-muted-foreground/50 hover:text-foreground transition-colors"><Edit className="w-3.5 h-3.5" /></button>
                    <button onClick={() => deleteMutation.mutate(o.id)} className="p-1.5 text-muted-foreground/50 hover:text-red-500 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {filtered.length === 0 && (
            <div className="text-center py-12 text-muted-foreground/50">
              <MessageCircle className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No observations match your filters</p>
            </div>
          )}
        </TabsContent>

        {/* AI Consultation Brief */}
        <TabsContent value="brief" className="mt-3">
          {!aiSummary && !generating && (
            <div className="text-center py-16 text-muted-foreground/50 space-y-2">
              <Brain className="w-12 h-12 mx-auto opacity-20" />
              <p className="text-sm">Click "AI Brief" on any student to generate a consultation brief</p>
              <p className="text-xs">The AI compiles all observations into a ready-to-use 10-minute consultation guide</p>
            </div>
          )}
          {generating && (
            <div className="text-center py-12 space-y-3">
              <div className="w-12 h-12 border-4 border-[#c5a84a]/20 border-t-[#c5a84a] rounded-full animate-spin mx-auto" />
              <p className="text-sm text-muted-foreground">Preparing consultation brief for {selectedStudent}...</p>
            </div>
          )}
          {aiSummary && !generating && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-primary" />
                  <span className="font-bold text-foreground">Consultation Brief — {selectedStudent}</span>
                </div>
                <Badge className="bg-primary/20 text-foreground text-xs">{aiSummary.recommended_duration}</Badge>
              </div>

              <Card className="border-[#c5a84a]/30 bg-gradient-to-br from-[#c5a84a]/5 to-amber-50 shadow-sm">
                <CardContent className="p-4">
                  <p className="text-xs font-bold text-foreground mb-1">Overall Picture</p>
                  <p className="text-sm text-foreground leading-relaxed">{aiSummary.overall_picture}</p>
                  <p className="text-xs text-muted-foreground mt-2">Meeting tone: <span className="font-medium text-foreground">{aiSummary.meeting_tone}</span></p>
                </CardContent>
              </Card>

              <div className="grid md:grid-cols-2 gap-4">
                <Card className="border-0 shadow-sm">
                  <CardContent className="p-4">
                    <p className="text-xs font-bold text-foreground mb-2 flex items-center gap-1.5"><Star className="w-3.5 h-3.5 text-primary" /> Key Talking Points</p>
                    {aiSummary.talking_points?.map((t, i) => (
                      <div key={i} className="flex gap-2 mb-2">
                        <span className="w-5 h-5 rounded-full bg-primary text-white text-[10px] flex items-center justify-center flex-shrink-0 mt-0.5">{i+1}</span>
                        <p className="text-xs text-muted-foreground">{t}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-sm">
                  <CardContent className="p-4">
                    <p className="text-xs font-bold text-muted-foreground mb-2 flex items-center gap-1.5"><MessageCircle className="w-3.5 h-3.5" /> Ask Parents</p>
                    {aiSummary.questions_for_parents?.map((q, i) => (
                      <p key={i} className="text-xs text-muted-foreground mb-1.5">• {q}</p>
                    ))}
                  </CardContent>
                </Card>
              </div>

              <Card className="border-0 shadow-sm">
                <CardContent className="p-4">
                  <p className="text-xs font-bold text-amber-600 mb-2 flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" /> Parent Support Needed</p>
                  <div className="flex flex-wrap gap-2">
                    {aiSummary.parent_support_needed?.map((s, i) => (
                      <Badge key={i} className="bg-amber-50 text-amber-700 text-xs border border-amber-200">{s}</Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Log Observation Dialog */}
      <Dialog open={showForm} onOpenChange={v => { setShowForm(v); if (!v) { setEditingObs(null); setForm(BLANK_OBS); } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-foreground">{editingObs ? 'Edit' : 'Log'} Student Observation</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Student Name *</Label>
                <Input value={form.student_name} onChange={e => setForm({...form, student_name: e.target.value})} placeholder="Full name" className="h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Class *</Label>
                <Select value={form.class_name} onValueChange={v => setForm({...form, class_name: v, subject: ''})}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Subject *</Label>
                {classSubjects.length > 0 ? (
                  <Select value={form.subject} onValueChange={v => setForm({...form, subject: v})}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select subject" /></SelectTrigger>
                    <SelectContent>{classSubjects.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                  </Select>
                ) : (
                  <Input value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} placeholder="Subject" className="h-8 text-sm" />
                )}
              </div>
              <div>
                <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Term</Label>
                <Select value={form.term} onValueChange={v => setForm({...form, term: v})}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>{TERMS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Grade</Label>
                <Select value={form.current_grade} onValueChange={v => setForm({...form, current_grade: v})}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>{GRADES.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Trend</Label>
                <Select value={form.academic_trend} onValueChange={v => setForm({...form, academic_trend: v})}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="improving">📈 Improving</SelectItem>
                    <SelectItem value="stable">➡ Stable</SelectItem>
                    <SelectItem value="declining">📉 Declining</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Behaviour</Label>
                <Select value={form.behaviour_rating} onValueChange={v => setForm({...form, behaviour_rating: v})}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="excellent">Excellent</SelectItem>
                    <SelectItem value="good">Good</SelectItem>
                    <SelectItem value="fair">Fair</SelectItem>
                    <SelectItem value="poor">Poor</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Priority</Label>
                <Select value={form.priority} onValueChange={v => setForm({...form, priority: v})}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.parent_action_needed} onChange={e => setForm({...form, parent_action_needed: e.target.checked})} className="w-4 h-4 rounded" />
                  <span className="text-xs font-semibold text-muted-foreground">Parent action needed</span>
                </label>
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Strengths</Label>
              <Textarea value={form.strengths} onChange={e => setForm({...form, strengths: e.target.value})} placeholder="What is this student doing well?" className="resize-none h-14 text-xs border-border" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Concerns</Label>
              <Textarea value={form.concerns} onChange={e => setForm({...form, concerns: e.target.value})} placeholder="Academic or behavioural concerns..." className="resize-none h-14 text-xs border-border" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Talking Points for Consultation</Label>
              <Textarea value={form.talking_points} onChange={e => setForm({...form, talking_points: e.target.value})} placeholder="Key points to raise with parents..." className="resize-none h-14 text-xs border-border" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-muted-foreground mb-1 block">Attendance Note</Label>
              <Input value={form.attendance_note} onChange={e => setForm({...form, attendance_note: e.target.value})} placeholder="e.g. missed 4 lessons this term" className="h-8 text-sm" />
            </div>

            <div className="flex gap-2 pt-1">
              {editingObs && <Button variant="destructive" size="sm" onClick={() => { deleteMutation.mutate(editingObs.id); setShowForm(false); }}><Trash2 className="w-3.5 h-3.5" /></Button>}
              <Button onClick={() => saveMutation.mutate(form)} disabled={saveMutation.isPending || !form.student_name || !form.subject} className="flex-1 bg-primary hover:bg-primary/90">
                {saveMutation.isPending ? 'Saving...' : 'Save Observation'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}