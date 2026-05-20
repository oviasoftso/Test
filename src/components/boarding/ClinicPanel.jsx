import { db } from '@/api/base44Client';

import React, { useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Plus, Heart, CheckCircle2 } from 'lucide-react';
import { sendWhatsApp, WA_TEMPLATES } from '@/utils/whatsapp';
import { format } from 'date-fns';

export default function ClinicPanel({ canEdit }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ student_name: '', class_name: '', date: format(new Date(), 'yyyy-MM-dd'), complaint: '', treatment: '', medication: '', status: 'active', nurse_name: '', referred_to_hospital: false, parent_phone: '' });
  const queryClient = useQueryClient();

  const { data: logs = [] } = useQuery({
    queryKey: ['clinic-logs'],
    queryFn: () => db.entities.ClinicLog.list('-date', 100),
  });

  const handleSave = async () => {
    const { parent_phone, ...logData } = form;
    await db.entities.ClinicLog.create(logData);
    queryClient.invalidateQueries({ queryKey: ['clinic-logs'] });
    // Notify parent via WhatsApp
    if (parent_phone) {
      sendWhatsApp(parent_phone, WA_TEMPLATES.clinic_alert(form.student_name, form.complaint));
    }
    setShowForm(false);
    setForm({ student_name: '', class_name: '', date: format(new Date(), 'yyyy-MM-dd'), complaint: '', treatment: '', medication: '', status: 'active', nurse_name: '', referred_to_hospital: false, parent_phone: '' });
  };

  const discharge = async (log) => {
    await db.entities.ClinicLog.update(log.id, { status: 'discharged' });
    queryClient.invalidateQueries({ queryKey: ['clinic-logs'] });
  };

  const STATUS_COLORS = { active: 'bg-red-100 text-red-700', discharged: 'bg-emerald-100 text-emerald-700', referred: 'bg-purple-100 text-purple-700' };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">{logs.filter(l => l.status === 'active').length} active patients</p>
        {canEdit && <Button size="sm" className="bg-red-600 hover:bg-red-700" onClick={() => setShowForm(true)}><Plus className="w-3.5 h-3.5 mr-1.5" /> Log Patient</Button>}
      </div>

      <div className="space-y-2">
        {logs.map(log => (
          <Card key={log.id} className="border-0 shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-foreground">{log.student_name}</span>
                    <span className="text-xs text-muted-foreground">{log.class_name}</span>
                    <Badge className={`text-xs ${STATUS_COLORS[log.status]}`}>{log.status}</Badge>
                    {log.referred_to_hospital && <Badge className="text-xs bg-purple-100 text-purple-700">🏥 Referred</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1"><strong>Complaint:</strong> {log.complaint}</p>
                  {log.treatment && <p className="text-xs text-muted-foreground"><strong>Treatment:</strong> {log.treatment}</p>}
                  {log.medication && <p className="text-xs text-muted-foreground"><strong>Medication:</strong> {log.medication}</p>}
                  <p className="text-xs text-muted-foreground mt-1">{log.date} {log.nurse_name && `· ${log.nurse_name}`}</p>
                </div>
                {canEdit && log.status === 'active' && (
                  <div className="flex gap-1.5 flex-col items-end">
                    <Button size="sm" variant="outline" onClick={() => discharge(log)} className="text-emerald-600 border-emerald-200 flex-shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Discharge
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        {logs.length === 0 && <div className="text-center py-10 text-muted-foreground"><Heart className="w-10 h-10 mx-auto mb-2 opacity-20" /><p>No clinic records</p></div>}
      </div>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-foreground">Log Clinic Visit</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Student Name</Label><Input value={form.student_name} onChange={e => setForm({...form, student_name: e.target.value})} /></div>
            <div><Label>Class</Label><Input value={form.class_name} onChange={e => setForm({...form, class_name: e.target.value})} /></div>
            <div><Label>Date</Label><Input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} /></div>
            <div><Label>Complaint</Label><Input value={form.complaint} onChange={e => setForm({...form, complaint: e.target.value})} placeholder="e.g. Headache, fever..." /></div>
            <div><Label>Treatment</Label><Input value={form.treatment} onChange={e => setForm({...form, treatment: e.target.value})} /></div>
            <div><Label>Medication</Label><Input value={form.medication} onChange={e => setForm({...form, medication: e.target.value})} /></div>
            <div><Label>Nurse/Staff</Label><Input value={form.nurse_name} onChange={e => setForm({...form, nurse_name: e.target.value})} /></div>
            <div>
              <Label>Parent Phone <span className="text-muted-foreground font-normal text-xs">(optional – for WhatsApp alert)</span></Label>
              <Input value={form.parent_phone} onChange={e => setForm({...form, parent_phone: e.target.value})} placeholder="+263..." />
            </div>
            <Button onClick={handleSave} disabled={!form.student_name || !form.complaint} className="w-full bg-red-600 hover:bg-red-700">
              Save {form.parent_phone ? '& Notify Parent via WhatsApp' : ''}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}