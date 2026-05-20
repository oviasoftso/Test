import { db } from '@/api/base44Client';

import React, { useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { ClipboardCheck, CheckCircle2, Save } from 'lucide-react';
import { format } from 'date-fns';

const STATUS_MAP = {
  present: { color: 'bg-emerald-100 text-emerald-700', label: 'Present' },
  absent: { color: 'bg-red-100 text-red-700', label: 'Absent' },
  sick: { color: 'bg-amber-100 text-amber-700', label: 'Sick' },
  on_leave: { color: 'bg-blue-100 text-blue-700', label: 'On Leave' },
};

export default function RollCallPanel({ canEdit }) {
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [session, setSession] = useState('morning');
  const [dormFilter, setDormFilter] = useState('');
  const [rollMap, setRollMap] = useState({});
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  const { data: students = [] } = useQuery({
    queryKey: ['boarding-students'],
    queryFn: () => db.entities.BoardingStudent.list('student_name', 200),
  });

  const { data: existingRolls = [] } = useQuery({
    queryKey: ['rollcalls', date, session],
    queryFn: () => db.entities.RollCall.filter({ date, session }, 'student_name', 200),
  });

  const dorms = [...new Set(students.map(s => s.dormitory).filter(Boolean))];
  const filtered = students.filter(s => !dormFilter || s.dormitory === dormFilter);

  const getStatus = (studentId) => {
    if (rollMap[studentId]) return rollMap[studentId];
    const existing = existingRolls.find(r => r.student_id === studentId);
    return existing?.status || 'present';
  };

  const setStatus = (studentId, status) => setRollMap(m => ({ ...m, [studentId]: status }));

  const markAll = (status) => {
    const m = {};
    filtered.forEach(s => { m[s.id] = status; });
    setRollMap(m);
  };

  const handleSave = async () => {
    setSaving(true);
    for (const s of filtered) {
      const status = getStatus(s.id);
      const existing = existingRolls.find(r => r.student_id === s.id);
      const data = { date, session, student_id: s.id, student_name: s.student_name, dormitory: s.dormitory, status };
      if (existing) await db.entities.RollCall.update(existing.id, data);
      else await db.entities.RollCall.create(data);
    }
    queryClient.invalidateQueries({ queryKey: ['rollcalls', date, session] });
    setSaving(false);
    setRollMap({});
  };

  const presentCount = filtered.filter(s => getStatus(s.id) === 'present').length;
  const absentCount = filtered.filter(s => getStatus(s.id) === 'absent').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-end">
        <div><Label>Date</Label><Input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-40" /></div>
        <div>
          <Label>Session</Label>
          <Select value={session} onValueChange={setSession}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="morning">Morning</SelectItem>
              <SelectItem value="evening">Evening</SelectItem>
              <SelectItem value="night">Night</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Dormitory</Label>
          <Select value={dormFilter} onValueChange={setDormFilter}>
            <SelectTrigger className="w-44"><SelectValue placeholder="All dorms" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={null}>All Dormitories</SelectItem>
              {dorms.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-emerald-600 font-bold">{presentCount}</span><span className="text-muted-foreground">present</span>
          <span className="text-red-500 font-bold ml-2">{absentCount}</span><span className="text-muted-foreground">absent</span>
        </div>
        {canEdit && (
          <div className="flex gap-2 ml-auto">
            <Button size="sm" variant="outline" onClick={() => markAll('present')}><CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-500" /> Mark All Present</Button>
            <Button size="sm" onClick={handleSave} disabled={saving} className="bg-primary">
              <Save className="w-3.5 h-3.5 mr-1.5" /> {saving ? 'Saving...' : 'Save Roll Call'}
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-2">
        {filtered.map(s => {
          const status = getStatus(s.id);
          return (
            <div key={s.id} className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${status === 'present' ? 'bg-emerald-50 border-emerald-100' : status === 'absent' ? 'bg-red-50 border-red-100' : 'bg-white border-border/40'}`}>
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">{s.student_name}</p>
                <p className="text-xs text-muted-foreground">{s.class_name} · {s.dormitory}</p>
              </div>
              {canEdit ? (
                <div className="flex gap-1">
                  {Object.entries(STATUS_MAP).map(([val, cfg]) => (
                    <button key={val} onClick={() => setStatus(s.id, val)}
                      className={`text-xs px-2 py-1 rounded-full border transition-colors ${status === val ? cfg.color + ' border-transparent font-bold' : 'border-border text-muted-foreground hover:border-border'}`}>
                      {cfg.label}
                    </button>
                  ))}
                </div>
              ) : (
                <Badge className={`text-xs ${STATUS_MAP[status]?.color}`}>{STATUS_MAP[status]?.label}</Badge>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && <div className="text-center py-10 text-muted-foreground"><ClipboardCheck className="w-10 h-10 mx-auto mb-2 opacity-20" /><p>No students found</p></div>}
      </div>
    </div>
  );
}