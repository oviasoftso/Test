import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, FileText, CheckCircle2, XCircle } from 'lucide-react';
import { format } from 'date-fns';

const statusColors = {
  pending: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400',
  approved: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400',
  rejected: 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400',
};

export default function LeaveRequests() {
  const [user, setUser] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ start_date: '', end_date: '', reason: '', type: 'personal' });
  const [detailReq, setDetailReq] = useState(null);
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: requests = [] } = useQuery({
    queryKey: ['leave-requests'],
    queryFn: () => db.entities.LeaveRequest.list('-created_date', 100),
  });

  const role = user?.role || 'teacher';
  const canApprove = role === 'secretary' || role === 'admin';
  const myRequests = role === 'teacher' ? requests.filter(r => r.teacher_id === user?.id) : requests;

  const handleSubmit = async () => {
    setSaving(true);
    await db.entities.LeaveRequest.create({ ...form, teacher_id: user.id, teacher_name: user.full_name, status: 'pending' });
    setSaving(false);
    queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
    setShowForm(false);
    setForm({ start_date: '', end_date: '', reason: '', type: 'personal' });
  };

  const handleDecision = async (req, status) => {
    await db.entities.LeaveRequest.update(req.id, { status });
    queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
    setDetailReq(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        {role === 'teacher' && (
          <Button onClick={() => setShowForm(true)} className="rounded-xl">
            <Plus className="w-4 h-4 mr-2" /> Request Leave
          </Button>
        )}
      </div>

      {myRequests.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No leave requests</p>
        </div>
      ) : (
        <div className="space-y-2.5 stagger-children">
          {myRequests.map(req => (
            <Card key={req.id} className="border-border/40 shadow-sm hover:shadow-card-hover transition-all duration-200 cursor-pointer rounded-2xl" onClick={() => setDetailReq(req)}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[13px] font-semibold text-foreground">{req.teacher_name}</h3>
                      <Badge className={statusColors[req.status]}>{req.status}</Badge>
                      <Badge variant="outline">{req.type}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{req.reason}</p>
                    <p className="text-[11px] text-muted-foreground/60 mt-1">
                      {format(new Date(req.start_date), 'MMM d')} → {format(new Date(req.end_date), 'MMM d, yyyy')}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader><DialogTitle>Request Leave</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Leave Type</Label>
              <Select value={form.type} onValueChange={v => setForm({...form, type: v})}>
                <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sick">Sick Leave</SelectItem>
                  <SelectItem value="personal">Personal</SelectItem>
                  <SelectItem value="family">Family</SelectItem>
                  <SelectItem value="professional">Professional</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Start Date</Label>
                <Input type="date" value={form.start_date} onChange={e => setForm({...form, start_date: e.target.value})} className="rounded-xl" />
              </div>
              <div>
                <Label>End Date</Label>
                <Input type="date" value={form.end_date} onChange={e => setForm({...form, end_date: e.target.value})} className="rounded-xl" />
              </div>
            </div>
            <div>
              <Label>Reason</Label>
              <Textarea value={form.reason} onChange={e => setForm({...form, reason: e.target.value})} placeholder="Explain reason for leave" className="rounded-xl" />
            </div>
            <Button onClick={handleSubmit} disabled={!form.start_date || !form.end_date || !form.reason || saving} className="w-full rounded-xl">
              {saving ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!detailReq} onOpenChange={() => setDetailReq(null)}>
        <DialogContent className="rounded-2xl">
          <DialogHeader><DialogTitle>Leave Request</DialogTitle></DialogHeader>
          {detailReq && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <Badge className={statusColors[detailReq.status]}>{detailReq.status}</Badge>
                <Badge variant="outline">{detailReq.type}</Badge>
              </div>
              <p className="text-sm font-medium">{detailReq.teacher_name}</p>
              <p className="text-sm text-muted-foreground">{detailReq.reason}</p>
              <p className="text-xs text-muted-foreground">
                {format(new Date(detailReq.start_date), 'PPP')} → {format(new Date(detailReq.end_date), 'PPP')}
              </p>
              {canApprove && detailReq.status === 'pending' && (
                <div className="flex gap-2">
                  <Button onClick={() => handleDecision(detailReq, 'approved')} className="flex-1 bg-emerald-600 hover:bg-emerald-700 rounded-xl">
                    <CheckCircle2 className="w-4 h-4 mr-2" /> Approve
                  </Button>
                  <Button onClick={() => handleDecision(detailReq, 'rejected')} variant="destructive" className="flex-1 rounded-xl">
                    <XCircle className="w-4 h-4 mr-2" /> Reject
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
