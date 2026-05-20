import { db } from '@/api/base44Client';

import React, { useState } from 'react';

import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertTriangle, Brain, TrendingDown, TrendingUp, Minus,
  User, BookOpen, Sparkles, RefreshCw, ShieldAlert, CheckCircle2
} from 'lucide-react';

const RISK_COLORS = {
  critical: { bg: 'bg-red-50 border-red-200', badge: 'bg-red-100 text-red-700', dot: 'bg-red-500', label: 'Critical' },
  high: { bg: 'bg-orange-50 border-orange-200', badge: 'bg-orange-100 text-orange-700', dot: 'bg-orange-500', label: 'High Risk' },
  medium: { bg: 'bg-amber-50 border-amber-200', badge: 'bg-amber-100 text-amber-700', dot: 'bg-amber-400', label: 'Medium Risk' },
  low: { bg: 'bg-blue-50 border-blue-100', badge: 'bg-blue-100 text-blue-700', dot: 'bg-blue-400', label: 'Low Risk' },
  safe: { bg: 'bg-emerald-50 border-emerald-100', badge: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500', label: 'On Track' },
};

function computeRiskScore(obs) {
  let score = 0;
  if (obs.current_grade === 'D') score += 20;
  if (obs.current_grade === 'E') score += 35;
  if (obs.current_grade === 'U') score += 50;
  if (obs.academic_trend === 'declining') score += 25;
  if (obs.behaviour_rating === 'poor') score += 20;
  if (obs.behaviour_rating === 'fair') score += 10;
  if (obs.parent_action_needed) score += 15;
  if (obs.priority === 'urgent') score += 20;
  if (obs.priority === 'high') score += 10;
  if (obs.attendance_note && obs.attendance_note.trim()) score += 10;
  return Math.min(score, 100);
}

function getRiskLevel(score) {
  if (score >= 70) return 'critical';
  if (score >= 50) return 'high';
  if (score >= 30) return 'medium';
  if (score >= 15) return 'low';
  return 'safe';
}

export default function AtRiskRadar() {
  const [filterClass, setFilterClass] = useState('all');
  const [filterTerm, setFilterTerm] = useState('all');
  const [filterLevel, setFilterLevel] = useState('all');
  const [aiInsights, setAiInsights] = useState({});
  const [loadingAI, setLoadingAI] = useState(null);
  const [expandedStudent, setExpandedStudent] = useState(null);

  const { data: observations = [], isLoading } = useQuery({
    queryKey: ['observations'],
    queryFn: () => db.entities.StudentObservation.list('-created_date', 500),
  });

  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: () => db.entities.SchoolClass.list('name', 50),
  });

  // Group observations by student
  const studentMap = observations.reduce((acc, obs) => {
    const key = `${obs.student_name}__${obs.class_name}`;
    if (!acc[key]) acc[key] = { student_name: obs.student_name, class_name: obs.class_name, observations: [] };
    acc[key].observations.push(obs);
    return acc;
  }, {});

  const students = Object.values(studentMap).map(s => {
    const totalScore = s.observations.reduce((sum, o) => sum + computeRiskScore(o), 0);
    const avgScore = Math.round(totalScore / s.observations.length);
    const riskLevel = getRiskLevel(avgScore);
    const decliningCount = s.observations.filter(o => o.academic_trend === 'declining').length;
    const urgentCount = s.observations.filter(o => o.priority === 'urgent' || o.priority === 'high').length;
    const poorGrades = s.observations.filter(o => ['D','E','U'].includes(o.current_grade)).length;
    const parentAction = s.observations.some(o => o.parent_action_needed);
    return { ...s, avgScore, riskLevel, decliningCount, urgentCount, poorGrades, parentAction };
  }).sort((a, b) => b.avgScore - a.avgScore);

  const filtered = students.filter(s => {
    if (filterClass !== 'all' && s.class_name !== filterClass) return false;
    if (filterLevel !== 'all' && s.riskLevel !== filterLevel) return false;
    if (filterTerm !== 'all' && !s.observations.some(o => o.term === filterTerm)) return false;
    return true;
  });

  const allClasses = [...new Set(observations.map(o => o.class_name).filter(Boolean))].sort();

  const riskCounts = {
    critical: students.filter(s => s.riskLevel === 'critical').length,
    high: students.filter(s => s.riskLevel === 'high').length,
    medium: students.filter(s => s.riskLevel === 'medium').length,
    safe: students.filter(s => ['low', 'safe'].includes(s.riskLevel)).length,
  };

  const generateAIIntervention = async (student) => {
    setLoadingAI(student.student_name);
    const obsText = student.observations.map(o =>
      `[${o.subject} - ${o.term}] Grade: ${o.current_grade}, Trend: ${o.academic_trend}, Behaviour: ${o.behaviour_rating}, Concerns: ${o.concerns || 'none'}, Strengths: ${o.strengths || 'none'}`
    ).join('\n');

    const res = await db.integrations.Core.InvokeLLM({
      prompt: `You are a school pastoral care expert at Marist Brothers Dete Secondary School, Zimbabwe.

Student: ${student.student_name}, Class: ${student.class_name}
Risk Score: ${student.avgScore}/100 (${student.riskLevel})

Observations across ${student.observations.length} subject(s):
${obsText}

Provide a focused intervention plan:
1. Root cause analysis (what's driving the risk)
2. 3 immediate actions (next 2 weeks)
3. Medium-term strategy (this term)
4. Who needs to be involved (teacher/parent/counsellor)
5. Success indicators to track`,
      response_json_schema: {
        type: 'object',
        properties: {
          root_cause: { type: 'string' },
          immediate_actions: { type: 'array', items: { type: 'string' } },
          medium_term_strategy: { type: 'string' },
          stakeholders: { type: 'array', items: { type: 'string' } },
          success_indicators: { type: 'array', items: { type: 'string' } },
        }
      }
    });

    setAiInsights(prev => ({ ...prev, [student.student_name]: res }));
    setLoadingAI(null);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-red-500 to-rose-700 flex items-center justify-center">
          <ShieldAlert className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-foreground">Student At-Risk Radar</h2>
          <p className="text-xs text-muted-foreground">AI-powered early warning system — identifies students needing intervention before it's too late</p>
        </div>
      </div>

      {/* Risk Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Critical', count: riskCounts.critical, color: 'text-red-600', bg: 'bg-red-50 border-red-200', dot: 'bg-red-500' },
          { label: 'High Risk', count: riskCounts.high, color: 'text-orange-600', bg: 'bg-orange-50 border-orange-200', dot: 'bg-orange-500' },
          { label: 'Medium', count: riskCounts.medium, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200', dot: 'bg-amber-400' },
          { label: 'On Track', count: riskCounts.safe, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-100', dot: 'bg-emerald-500' },
        ].map(item => (
          <button
            key={item.label}
            onClick={() => setFilterLevel(prev => prev === item.label.toLowerCase().replace(' risk','').replace(' ','_') ? 'all' : item.label.toLowerCase().replace(' risk','').replace(' ','_'))}
            className={`text-center p-4 rounded-2xl border ${item.bg} hover:shadow-md transition-all cursor-pointer`}
          >
            <div className="flex items-center justify-center gap-1.5 mb-1">
              <div className={`w-2 h-2 rounded-full ${item.dot}`} />
              <p className={`text-2xl font-black ${item.color}`}>{item.count}</p>
            </div>
            <p className="text-xs text-muted-foreground">{item.label}</p>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Select value={filterClass} onValueChange={setFilterClass}>
          <SelectTrigger className="w-40 h-8 text-xs"><SelectValue placeholder="All Classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {allClasses.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterTerm} onValueChange={setFilterTerm}>
          <SelectTrigger className="w-36 h-8 text-xs"><SelectValue placeholder="All Terms" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Terms</SelectItem>
            <SelectItem value="Term 1">Term 1</SelectItem>
            <SelectItem value="Term 2">Term 2</SelectItem>
            <SelectItem value="Term 3">Term 3</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterLevel} onValueChange={setFilterLevel}>
          <SelectTrigger className="w-40 h-8 text-xs"><SelectValue placeholder="All Risk Levels" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Levels</SelectItem>
            <SelectItem value="critical">Critical Only</SelectItem>
            <SelectItem value="high">High Risk</SelectItem>
            <SelectItem value="medium">Medium Risk</SelectItem>
            <SelectItem value="low">Low Risk</SelectItem>
            <SelectItem value="safe">On Track</SelectItem>
          </SelectContent>
        </Select>
        {(filterClass !== 'all' || filterTerm !== 'all' || filterLevel !== 'all') && (
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => { setFilterClass('all'); setFilterTerm('all'); setFilterLevel('all'); }}>
            <RefreshCw className="w-3 h-3 mr-1" /> Clear
          </Button>
        )}
      </div>

      {/* Student List */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground text-sm">Loading observations...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12">
          <CheckCircle2 className="w-12 h-12 text-emerald-300 mx-auto mb-3" />
          <p className="text-muted-foreground font-medium">No students match the current filter</p>
          <p className="text-xs text-muted-foreground mt-1">Add student observations via PT Consultation to populate this radar</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(student => {
            const rc = RISK_COLORS[student.riskLevel];
            const isExpanded = expandedStudent === student.student_name;
            const insight = aiInsights[student.student_name];
            const isLoading = loadingAI === student.student_name;

            return (
              <Card key={student.student_name + student.class_name} className={`border shadow-sm transition-all ${rc.bg}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      {/* Risk indicator */}
                      <div className="flex flex-col items-center gap-1 pt-1">
                        <div className={`w-3 h-3 rounded-full ${rc.dot} shadow-sm`} />
                        <span className="text-[10px] font-bold text-muted-foreground">{student.avgScore}</span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-foreground text-sm">{student.student_name}</span>
                          <Badge className="text-[10px] bg-primary/10 text-foreground">{student.class_name}</Badge>
                          <Badge className={`text-[10px] ${rc.badge}`}>{rc.label}</Badge>
                          {student.parentAction && <Badge className="text-[10px] bg-purple-100 text-purple-700">Parent Action Needed</Badge>}
                        </div>

                        <div className="flex flex-wrap gap-3 mt-2">
                          {student.decliningCount > 0 && (
                            <div className="flex items-center gap-1 text-xs text-red-600">
                              <TrendingDown className="w-3 h-3" />
                              <span>{student.decliningCount} declining subject{student.decliningCount > 1 ? 's' : ''}</span>
                            </div>
                          )}
                          {student.poorGrades > 0 && (
                            <div className="flex items-center gap-1 text-xs text-orange-600">
                              <BookOpen className="w-3 h-3" />
                              <span>{student.poorGrades} D/E/U grade{student.poorGrades > 1 ? 's' : ''}</span>
                            </div>
                          )}
                          {student.urgentCount > 0 && (
                            <div className="flex items-center gap-1 text-xs text-amber-600">
                              <AlertTriangle className="w-3 h-3" />
                              <span>{student.urgentCount} urgent flag{student.urgentCount > 1 ? 's' : ''}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <User className="w-3 h-3" />
                            <span>{student.observations.length} subject observation{student.observations.length > 1 ? 's' : ''}</span>
                          </div>
                        </div>

                        {/* Subject chips */}
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {student.observations.map((o, i) => (
                            <div key={i} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                              ['E','U'].includes(o.current_grade) ? 'bg-red-100 text-red-700' :
                              o.current_grade === 'D' ? 'bg-orange-100 text-orange-700' :
                              'bg-muted text-muted-foreground'
                            }`}>
                              {o.subject}
                              <span className="font-bold">{o.current_grade}</span>
                              {o.academic_trend === 'declining' && <TrendingDown className="w-2.5 h-2.5 text-red-500" />}
                              {o.academic_trend === 'improving' && <TrendingUp className="w-2.5 h-2.5 text-emerald-500" />}
                              {o.academic_trend === 'stable' && <Minus className="w-2.5 h-2.5 text-muted-foreground" />}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2 flex-shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs h-8"
                        onClick={() => setExpandedStudent(isExpanded ? null : student.student_name)}
                      >
                        {isExpanded ? 'Hide' : 'Details'}
                      </Button>
                      {['critical','high','medium'].includes(student.riskLevel) && (
                        <Button
                          size="sm"
                          className="text-xs h-8 bg-primary"
                          onClick={() => generateAIIntervention(student)}
                          disabled={isLoading}
                        >
                          {isLoading
                            ? <span className="flex items-center gap-1.5"><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> AI...</span>
                            : <span className="flex items-center gap-1.5"><Brain className="w-3 h-3" /> Intervene</span>}
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Expanded observations */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-white/60 space-y-3">
                      <p className="text-xs font-bold text-foreground mb-2">Observation Details</p>
                      {student.observations.map((o, i) => (
                        <div key={i} className="bg-white/70 rounded-xl p-3 text-xs space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-foreground">{o.subject}</span>
                            <Badge className="text-[10px]">{o.term}</Badge>
                            <span className="text-muted-foreground">by {o.teacher_name || 'Unknown'}</span>
                          </div>
                          {o.strengths && <p className="text-emerald-700"><span className="font-medium">Strengths:</span> {o.strengths}</p>}
                          {o.concerns && <p className="text-red-600"><span className="font-medium">Concerns:</span> {o.concerns}</p>}
                          {o.attendance_note && <p className="text-amber-600"><span className="font-medium">Attendance:</span> {o.attendance_note}</p>}
                          {o.talking_points && <p className="text-muted-foreground"><span className="font-medium">Talking points:</span> {o.talking_points}</p>}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* AI Intervention Plan */}
                  {insight && (
                    <div className="mt-4 pt-4 border-t border-white/60">
                      <div className="flex items-center gap-2 mb-3">
                        <Sparkles className="w-4 h-4 text-primary" />
                        <span className="text-xs font-bold text-foreground">AI Intervention Plan</span>
                      </div>
                      <div className="space-y-3">
                        <div className="bg-white/80 rounded-xl p-3">
                          <p className="text-xs font-bold text-red-600 mb-1">Root Cause</p>
                          <p className="text-xs text-foreground">{insight.root_cause}</p>
                        </div>
                        <div className="grid md:grid-cols-2 gap-3">
                          {insight.immediate_actions?.length > 0 && (
                            <div className="bg-white/80 rounded-xl p-3">
                              <p className="text-xs font-bold text-foreground mb-2">⚡ Immediate Actions (2 weeks)</p>
                              {insight.immediate_actions.map((a, i) => <p key={i} className="text-xs text-muted-foreground mb-1">• {a}</p>)}
                            </div>
                          )}
                          {insight.stakeholders?.length > 0 && (
                            <div className="bg-white/80 rounded-xl p-3">
                              <p className="text-xs font-bold text-purple-600 mb-2">👥 Who to Involve</p>
                              {insight.stakeholders.map((a, i) => <p key={i} className="text-xs text-muted-foreground mb-1">• {a}</p>)}
                            </div>
                          )}
                        </div>
                        {insight.medium_term_strategy && (
                          <div className="bg-white/80 rounded-xl p-3">
                            <p className="text-xs font-bold text-amber-600 mb-1">📈 Medium-term Strategy</p>
                            <p className="text-xs text-foreground">{insight.medium_term_strategy}</p>
                          </div>
                        )}
                        {insight.success_indicators?.length > 0 && (
                          <div className="bg-white/80 rounded-xl p-3">
                            <p className="text-xs font-bold text-emerald-600 mb-2">✓ Success Indicators</p>
                            {insight.success_indicators.map((a, i) => <p key={i} className="text-xs text-muted-foreground mb-1">• {a}</p>)}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}