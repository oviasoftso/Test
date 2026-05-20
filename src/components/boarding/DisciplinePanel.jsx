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
import { Plus, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { sendWhatsApp, WA_TEMPLATES } from '@/utils/whatsapp';
import { format } from 'date-fns';

const SEV_COLORS = { minor: 'bg-amber-100 text-amber-700', moderate: 'bg-orange-100 text-orange-700', serious: 'bg-red-100 text-red-700' };
const STATUS_COLORS = { open: 'bg-red-50 text-red-600', resolved: 'bg-emerald-50 text-emerald-600', escalated: 'bg-purple-50 text-purple-600' };

export default function DisciplinePanel({ canEdit }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ student_name: '', class_name: '', date: format(new Date(), 'yyyy-MM-dd'), offense: '', description: '', severity: 'minor', action_taken: '', reported_by: '', status: 'open', parent_phone: '' });
  const queryClient = useQueryClient();

  const { data: logs = [] } = useQuery({
    queryKey: ['discipline-logs'],
    queryFn: () => db.entities.DisciplineLog.list('-date', 100),
  });

  const handleSave = async () => {
    const { parent_phone, ...logData } = form;
    await db.entities.DisciplineLog.create(logData);
    queryClient.invalidateQueries({ queryKey: ['discipline-logs'] });
    if (parent_phone) {
      sendWhatsApp(parent_phone, WA_TEMPLATES.discipline_notice(form.student_name, form.offense, form.severity));
    }
    setShowForm(false);
    setForm({ student_name: '', class_name: '', date: format(new Date(), 'yyyy-MM-dd'), offense: '', description: '', severity: 'minor', action_taken: '', reported_by: '', status: 'open', parent_phone: '' });
  };

  const resolve = async (id) => {
    await db.entities.DisciplineLog.update(id, { status: 'resolved' });
    queryClient.invalidateQueries({ queryKey: ['discipline-logs'] });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">{logs.filter(l => l.status === 'open').length} open cases</p>
        {canEdit && <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={() => setShowForm(true)}><Plus className="w-3.5 h-3.5 mr-1.5" /> Log Incident</Button>}
      </div>

      <div className="space-y-2">
        {logs.map(log => (
          <Card key={log.id} className={`border-0 shadow-sm ${log.status === 'open' ? 'border-l-4 border-l-amber-400' : ''}`}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-foreground">{log.student_name}</span>
                    <span className="text-xs text-muted-foreground">{log.class_name}</span>
                    <Badge className={`text-xs capitalize ${SEV_COLORS[log.severity]}`}>{log.severity}</Badge>
                    <Badge className={`text-xs capitalize ${STATUS_COLORS[log.status]}`}>{log.status}</Badge>
                  </div>
                  <p className="text-xs font-semibold text-foreground mt-1">{log.offense}</p>
                  {log.description && <p className="text-xs text-muted-foreground mt-0.5">{log.description}</p>}
                  {log.action_taken && <p className="text-xs text-muted-foreground"><strong>Action:</strong> {log.action_taken}</p>}
                  <p className="text-xs text-muted-foreground mt-1">{log.date} {log.reported_by && `· by ${log.reported_by}`}</p>
                </div>
                {canEdit && log.status === 'open' && (
                  <div className="flex flex-col gap-1.5 items-end">
                    <Button size="sm" variant="outline" onClick={() => resolve(log.id)} className="text-emerald-600 border-emerald-200 flex-shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Resolve
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        {logs.length === 0 && <div className="text-center py-10 text-muted-foreground"><ShieldAlert className="w-10 h-10 mx-auto mb-2 opacity-20" /><p>No discipline records</p></div>}
      </div>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-foreground">Log Discipline Incident</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Student Name</Label><Input value={form.student_name} onChange={e => setForm({...form, student_name: e.target.value})} /></div>
            <div><Label>Class</Label><Input value={form.class_name} onChange={e => setForm({...form, class_name: e.target.value})} /></div>
            <div><Label>Date</Label><Input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} /></div>
            <div><Label>Offense</Label><Input value={form.offense} onChange={e => setForm({...form, offense: e.target.value})} placeholder="e.g. Late for roll call..." /></div>
            <div><Label>Description</Label><Input value={form.description} onChange={e => setForm({...form, description: e.target.value})} /></div>
            <div>
              <Label>Severity</Label>
              <Select value={form.severity} onValueChange={v => setForm({...form, severity: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="minor">Minor</SelectItem>
                  <SelectItem value="moderate">Moderate</SelectItem>
                  <SelectItem value="serious">Serious</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Action Taken</Label><Input value={form.action_taken} onChange={e => setForm({...form, action_taken: e.target.value})} /></div>
            <div><Label>Reported By</Label><Input value={form.reported_by} onChange={e => setForm({...form, reported_by: e.target.value})} /></div>
            <div>
              <Label>Parent Phone <span className="text-muted-foreground font-normal text-xs">(optional – for WhatsApp notice)</span></Label>
              <Input value={form.parent_phone} onChange={e => setForm({...form, parent_phone: e.target.value})} placeholder="+263..." />
            </div>
            <Button onClick={handleSave} disabled={!form.student_name || !form.offense} className="w-full bg-amber-600 hover:bg-amber-700">
              Save {form.parent_phone ? '& Notify Parent via WhatsApp' : ''}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}