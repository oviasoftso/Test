import { db } from '@/api/base44Client';

import React, { useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Utensils, CheckCircle2, XCircle, Save } from 'lucide-react';
import { format } from 'date-fns';

const MEAL_COLORS = { breakfast: 'bg-amber-100 text-amber-700', lunch: 'bg-blue-100 text-blue-700', dinner: 'bg-purple-100 text-purple-700', supper: 'bg-muted text-foreground' };

export default function DiningPanel({ canEdit }) {
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [meal, setMeal] = useState('dinner');
  const [dormFilter, setDormFilter] = useState('');
  const [mealMap, setMealMap] = useState({});
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  const { data: students = [] } = useQuery({
    queryKey: ['boarding-students'],
    queryFn: () => db.entities.BoardingStudent.list('student_name', 200),
  });

  const { data: existing = [] } = useQuery({
    queryKey: ['dining', date, meal],
    queryFn: () => db.entities.DiningLog.filter({ date, meal }, 'student_name', 200),
  });

  const dorms = [...new Set(students.map(s => s.dormitory).filter(Boolean))];
  const filtered = students.filter(s => (!dormFilter || s.dormitory === dormFilter) && s.status !== 'on_leave');

  const getStatus = (studentId) => {
    if (mealMap[studentId] !== undefined) return mealMap[studentId];
    return existing.find(e => e.student_id === studentId)?.status || 'present';
  };

  const toggle = (id) => setMealMap(m => ({ ...m, [id]: getStatus(id) === 'present' ? 'absent' : 'present' }));
  const markAll = (status) => { const m = {}; filtered.forEach(s => { m[s.id] = status; }); setMealMap(m); };

  const handleSave = async () => {
    setSaving(true);
    for (const s of filtered) {
      const status = getStatus(s.id);
      const rec = existing.find(e => e.student_id === s.id);
      const data = { date, meal, student_id: s.id, student_name: s.student_name, dormitory: s.dormitory, status };
      if (rec) await db.entities.DiningLog.update(rec.id, data);
      else await db.entities.DiningLog.create(data);
    }
    queryClient.invalidateQueries({ queryKey: ['dining', date, meal] });
    setSaving(false);
    setMealMap({});
  };

  const presentCount = filtered.filter(s => getStatus(s.id) === 'present').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-end">
        <div><Label>Date</Label><Input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-40" /></div>
        <div>
          <Label>Meal</Label>
          <Select value={meal} onValueChange={setMeal}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="breakfast">Breakfast</SelectItem>
              <SelectItem value="lunch">Lunch</SelectItem>
              <SelectItem value="dinner">Dinner</SelectItem>
              <SelectItem value="supper">Supper</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Dormitory</Label>
          <Select value={dormFilter} onValueChange={setDormFilter}>
            <SelectTrigger className="w-44"><SelectValue placeholder="All dorms" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={null}>All</SelectItem>
              {dorms.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Badge className={MEAL_COLORS[meal]}>{meal.charAt(0).toUpperCase() + meal.slice(1)}</Badge>
          <span className="text-sm font-bold text-emerald-600">{presentCount}</span>
          <span className="text-xs text-muted-foreground">/ {filtered.length} present</span>
        </div>
        {canEdit && (
          <div className="flex gap-2 ml-auto">
            <Button size="sm" variant="outline" onClick={() => markAll('present')}><CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-500" /> All Present</Button>
            <Button size="sm" onClick={handleSave} disabled={saving} className="bg-primary">
              <Save className="w-3.5 h-3.5 mr-1.5" /> {saving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-1.5">
        {filtered.map(s => {
          const status = getStatus(s.id);
          return (
            <div key={s.id}
              onClick={() => canEdit && toggle(s.id)}
              className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors select-none ${status === 'present' ? 'bg-emerald-50 border-emerald-100' : 'bg-red-50 border-red-100'}`}>
              <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${status === 'present' ? 'bg-emerald-500' : 'bg-red-400'}`}>
                {status === 'present' ? <CheckCircle2 className="w-3.5 h-3.5 text-white" /> : <XCircle className="w-3.5 h-3.5 text-white" />}
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">{s.student_name}</p>
                <p className="text-xs text-muted-foreground">{s.class_name} · {s.dormitory}</p>
              </div>
              <span className={`text-xs font-medium ${status === 'present' ? 'text-emerald-600' : 'text-red-500'}`}>{status}</span>
            </div>
          );
        })}
        {filtered.length === 0 && <div className="text-center py-10 text-muted-foreground"><Utensils className="w-10 h-10 mx-auto mb-2 opacity-20" /><p>No students found</p></div>}
      </div>
    </div>
  );
}