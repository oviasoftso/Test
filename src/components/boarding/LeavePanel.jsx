import { db } from '@/api/base44Client';

import React, { useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Plus, LogOut, CheckCircle2, XCircle, Phone, MessageCircle } from 'lucide-react';
import { differenceInDays } from 'date-fns';
import { sendWhatsApp, WA_TEMPLATES } from '@/utils/whatsapp';

const STATUS_COLORS = { pending: 'bg-amber-100 text-amber-700', approved: 'bg-emerald-100 text-emerald-700', rejected: 'bg-red-100 text-red-700', returned: 'bg-blue-100 text-blue-700' };

export default function LeavePanel({ canEdit }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ student_name: '', class_name: '', start_date: '', end_date: '', reason: '', parent_phone: '' });
  const queryClient = useQueryClient();

  const { data: leaves = [] } = useQuery({
    queryKey: ['boarding-leave'],
    queryFn: () => db.entities.BoardingLeave.list('-created_date', 100),
  });

  const handleSave = async () => {
    await db.entities.BoardingLeave.create({ ...form, status: 'pending' });
    queryClient.invalidateQueries({ queryKey: ['boarding-leave'] });
    setShowForm(false);
  };

  const updateStatus = async (leave, status) => {
    await db.entities.BoardingLeave.update(leave.id, { status });
    queryClient.invalidateQueries({ queryKey: ['boarding-leave'] });
    // Send WhatsApp notification to parent
    if (leave.parent_phone && (status === 'approved' || status === 'rejected')) {
      const dates = `${leave.start_date} to ${leave.end_date}`;
      const msg = status === 'approved'
        ? WA_TEMPLATES.leave_approved(leave.student_name, dates)
        : WA_TEMPLATES.leave_rejected(leave.student_name, dates);
      sendWhatsApp(leave.parent_phone, msg);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">{leaves.filter(l => l.status === 'pending').length} pending approvals</p>
        {canEdit && <Button size="sm" className="bg-primary hover:bg-primary/90" onClick={() => setShowForm(true)}><Plus className="w-3.5 h-3.5 mr-1.5" /> New Leave</Button>}
      </div>

      <div className="space-y-2">
        {leaves.map(l => {
          const days = l.start_date && l.end_date ? differenceInDays(new Date(l.end_date), new Date(l.start_date)) + 1 : null;
          return (
            <Card key={l.id} className="border-0 shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-foreground">{l.student_name}</span>
                      <span className="text-xs text-muted-foreground">{l.class_name}</span>
                      <Badge className={`text-xs capitalize ${STATUS_COLORS[l.status]}`}>{l.status}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {l.start_date} → {l.end_date} {days && <span className="text-muted-foreground">({days} day{days > 1 ? 's' : ''})</span>}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{l.reason}</p>
                    {l.parent_phone && <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5"><Phone className="w-3 h-3" />{l.parent_phone}</p>}
                  </div>
                  {canEdit && l.status === 'pending' && (
                    <div className="flex gap-1.5 flex-wrap justify-end">
                      <Button size="sm" onClick={() => updateStatus(l, 'approved')} className="bg-emerald-600 hover:bg-emerald-700 h-7 px-2 text-xs"><CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Approve {l.parent_phone && '& WA'}</Button>
                      <Button size="sm" variant="outline" onClick={() => updateStatus(l, 'rejected')} className="h-7 px-2 text-xs text-red-500 border-red-200"><XCircle className="w-3.5 h-3.5 mr-1" /> Reject {l.parent_phone && '& WA'}</Button>
                    </div>
                  )}
                  {canEdit && l.status === 'approved' && (
                    <div className="flex gap-1.5 flex-wrap justify-end">
                      <Button size="sm" variant="outline" onClick={() => updateStatus(l, 'returned')} className="h-7 px-2 text-xs">Mark Returned</Button>
                      {l.parent_phone && (
                        <button onClick={() => sendWhatsApp(l.parent_phone, WA_TEMPLATES.leave_approved(l.student_name, `${l.start_date} to ${l.end_date}`))}
                          className="h-7 px-2 text-xs rounded-md border border-[#25D366]/40 text-[#25D366] hover:bg-[#25D366]/10 flex items-center gap-1 transition-colors">
                          <MessageCircle className="w-3 h-3" /> WA
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
        {leaves.length === 0 && <div className="text-center py-10 text-muted-foreground"><LogOut className="w-10 h-10 mx-auto mb-2 opacity-20" /><p>No leave requests</p></div>}
      </div>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-foreground">New Leave Request</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Student Name</Label><Input value={form.student_name} onChange={e => setForm({...form, student_name: e.target.value})} /></div>
            <div><Label>Class</Label><Input value={form.class_name} onChange={e => setForm({...form, class_name: e.target.value})} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>From</Label><Input type="date" value={form.start_date} onChange={e => setForm({...form, start_date: e.target.value})} /></div>
              <div><Label>To</Label><Input type="date" value={form.end_date} onChange={e => setForm({...form, end_date: e.target.value})} /></div>
            </div>
            <div><Label>Reason</Label><Input value={form.reason} onChange={e => setForm({...form, reason: e.target.value})} /></div>
            <div><Label>Parent Phone</Label><Input value={form.parent_phone} onChange={e => setForm({...form, parent_phone: e.target.value})} placeholder="+263..." /></div>
            <Button onClick={handleSave} disabled={!form.student_name || !form.start_date} className="w-full bg-primary">Submit Request</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}