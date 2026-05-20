import { db } from '@/api/base44Client';

import React, { useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Shield, Plus, CheckCircle2, XCircle } from 'lucide-react';
import { format } from 'date-fns';

export default function SecurityPanel({ canEdit }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    date: format(new Date(), 'yyyy-MM-dd'), shift: 'night', officer_name: '',
    patrol_completed: false, gates_locked: false, lights_checked: false,
    all_students_present: true, incidents: '', notes: '', status: 'pending'
  });
  const queryClient = useQueryClient();

  const { data: logs = [] } = useQuery({
    queryKey: ['security-logs'],
    queryFn: () => db.entities.SecurityLog.list('-date', 30),
  });

  const handleSave = async () => {
    await db.entities.SecurityLog.create({ ...form, status: 'completed' });
    queryClient.invalidateQueries({ queryKey: ['security-logs'] });
    setShowForm(false);
  };

  const SHIFT_COLORS = { evening: 'bg-amber-100 text-amber-700', night: 'bg-primary/10 text-foreground', early_morning: 'bg-blue-100 text-blue-700' };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">{logs.length} security logs</p>
        {canEdit && <Button size="sm" className="bg-primary" onClick={() => setShowForm(true)}><Plus className="w-3.5 h-3.5 mr-1.5" /> Log Shift</Button>}
      </div>

      <div className="space-y-2">
        {logs.map(log => (
          <Card key={log.id} className="border-0 shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-sm font-bold text-foreground">{log.date}</span>
                    <Badge className={`text-xs capitalize ${SHIFT_COLORS[log.shift]}`}>{log.shift.replace('_', ' ')}</Badge>
                    {log.officer_name && <span className="text-xs text-muted-foreground">Officer: {log.officer_name}</span>}
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs mt-1">
                    <span className={`flex items-center gap-1 ${log.patrol_completed ? 'text-emerald-600' : 'text-red-400'}`}>
                      {log.patrol_completed ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />} Patrol
                    </span>
                    <span className={`flex items-center gap-1 ${log.gates_locked ? 'text-emerald-600' : 'text-red-400'}`}>
                      {log.gates_locked ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />} Gates Locked
                    </span>
                    <span className={`flex items-center gap-1 ${log.lights_checked ? 'text-emerald-600' : 'text-red-400'}`}>
                      {log.lights_checked ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />} Lights
                    </span>
                    <span className={`flex items-center gap-1 ${log.all_students_present ? 'text-emerald-600' : 'text-red-500 font-bold'}`}>
                      {log.all_students_present ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />} All Students Present
                    </span>
                  </div>
                  {log.incidents && <p className="text-xs text-red-600 mt-1 font-medium">⚠ {log.incidents}</p>}
                  {log.notes && <p className="text-xs text-muted-foreground mt-0.5">{log.notes}</p>}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {logs.length === 0 && <div className="text-center py-10 text-muted-foreground"><Shield className="w-10 h-10 mx-auto mb-2 opacity-20" /><p>No security logs</p></div>}
      </div>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-foreground">Log Security Shift</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Date</Label><Input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} /></div>
              <div><Label>Shift</Label>
                <Select value={form.shift} onValueChange={v => setForm({...form, shift: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="evening">Evening</SelectItem>
                    <SelectItem value="night">Night</SelectItem>
                    <SelectItem value="early_morning">Early Morning</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div><Label>Officer Name</Label><Input value={form.officer_name} onChange={e => setForm({...form, officer_name: e.target.value})} /></div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'patrol_completed', label: 'Patrol Done' },
                { key: 'gates_locked', label: 'Gates Locked' },
                { key: 'lights_checked', label: 'Lights Checked' },
                { key: 'all_students_present', label: 'All Students Present' },
              ].map(item => (
                <button key={item.key} onClick={() => setForm({ ...form, [item.key]: !form[item.key] })}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-medium transition-colors ${form[item.key] ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-muted/50 border-border text-muted-foreground'}`}>
                  {form[item.key] ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />} {item.label}
                </button>
              ))}
            </div>
            <div><Label>Incidents (if any)</Label><Input value={form.incidents} onChange={e => setForm({...form, incidents: e.target.value})} placeholder="Describe any incidents..." /></div>
            <div><Label>Notes</Label><Input value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} /></div>
            <Button onClick={handleSave} className="w-full bg-primary">Submit Log</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}