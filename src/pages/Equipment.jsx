import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Plus, Upload, Wrench, AlertCircle, PackageSearch } from 'lucide-react';
import { format } from 'date-fns';

const statusColors = {
  submitted: 'bg-muted text-muted-foreground',
  under_review: 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400',
  approved: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400',
  rejected: 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400',
  ordered: 'bg-violet-50 text-violet-600 dark:bg-violet-900/20 dark:text-violet-400',
  completed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400',
};

const typeIcons = {
  broken: <AlertCircle className="w-4 h-4 text-rose-500" />,
  missing: <PackageSearch className="w-4 h-4 text-amber-500" />,
  replacement_needed: <Wrench className="w-4 h-4 text-blue-500" />,
};

export default function Equipment() {
  const [user, setUser] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [detailReport, setDetailReport] = useState(null);
  const [form, setForm] = useState({ title: '', type: 'broken', description: '', location: '', suggested_supplier: '', estimated_cost: 0, photo_url: '', quotation_url: '' });
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: reports = [] } = useQuery({
    queryKey: ['equipment'],
    queryFn: () => db.entities.EquipmentReport.list('-created_date', 100),
  });

  const role = user?.role || 'teacher';
  const canReport = role === 'teacher' || role === 'secretary' || role === 'admin';
  const canReview = role === 'secretary' || role === 'admin' || role === 'head_accountant';
  const filteredReports = statusFilter === 'all' ? reports : reports.filter(r => r.status === statusFilter);

  const handleFileUpload = async (e, field) => {
    const file = e.target.files[0];
    if (!file) return;
    const { file_url } = await db.integrations.Core.UploadFile({ file });
    setForm({ ...form, [field]: file_url });
  };

  const handleSubmit = async () => {
    setSaving(true);
    await db.entities.EquipmentReport.create({ ...form, status: 'submitted', reporter_name: user?.full_name || '' });
    setSaving(false);
    queryClient.invalidateQueries({ queryKey: ['equipment'] });
    setShowForm(false);
    setForm({ title: '', type: 'broken', description: '', location: '', suggested_supplier: '', estimated_cost: 0, photo_url: '', quotation_url: '' });
  };

  const handleStatusUpdate = async (report, newStatus, notes) => {
    await db.entities.EquipmentReport.update(report.id, { status: newStatus, reviewer_notes: notes || report.reviewer_notes });
    queryClient.invalidateQueries({ queryKey: ['equipment'] });
    setDetailReport(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44 rounded-xl"><SelectValue placeholder="Filter status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="submitted">Submitted</SelectItem>
            <SelectItem value="under_review">Under Review</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="ordered">Ordered</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
        {canReport && (
          <Button onClick={() => setShowForm(true)} className="rounded-xl">
            <Plus className="w-4 h-4 mr-2" /> Report Issue
          </Button>
        )}
      </div>

      {filteredReports.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Wrench className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No equipment reports</p>
        </div>
      ) : (
        <div className="space-y-2.5 stagger-children">
          {filteredReports.map(r => (
            <Card key={r.id} className="border-border/40 shadow-sm hover:shadow-card-hover transition-all duration-200 cursor-pointer rounded-2xl" onClick={() => setDetailReport(r)}>
              <CardContent className="p-4 flex items-start gap-3">
                {typeIcons[r.type]}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-[13px] font-semibold text-foreground">{r.title}</h3>
                    <Badge className={statusColors[r.status]}>{r.status?.replace('_', ' ')}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{r.description}</p>
                  <div className="flex gap-3 mt-2 text-[11px] text-muted-foreground">
                    {r.location && <span>📍 {r.location}</span>}
                    {r.estimated_cost > 0 && <span>${r.estimated_cost}</span>}
                    <span>{r.reporter_name}</span>
                    <span>{format(new Date(r.created_date), 'MMM d')}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader><DialogTitle>Report Equipment Issue</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Title</Label>
              <Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="Brief title" className="rounded-xl" />
            </div>
            <div>
              <Label>Type</Label>
              <Select value={form.type} onValueChange={v => setForm({...form, type: v})}>
                <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="broken">Broken Item</SelectItem>
                  <SelectItem value="missing">Missing Equipment</SelectItem>
                  <SelectItem value="replacement_needed">Replacement Needed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Describe the issue in detail" className="rounded-xl" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Location</Label>
                <Input value={form.location} onChange={e => setForm({...form, location: e.target.value})} placeholder="Room/area" className="rounded-xl" />
              </div>
              <div>
                <Label>Estimated Cost</Label>
                <Input type="number" value={form.estimated_cost} onChange={e => setForm({...form, estimated_cost: parseFloat(e.target.value) || 0})} className="rounded-xl" />
              </div>
            </div>
            <div>
              <Label>Suggested Supplier</Label>
              <Input value={form.suggested_supplier} onChange={e => setForm({...form, suggested_supplier: e.target.value})} placeholder="Optional" className="rounded-xl" />
            </div>
            <div>
              <Label>Photo</Label>
              <label className="flex items-center gap-2 p-3 border-2 border-dashed rounded-xl cursor-pointer hover:border-primary/30 transition-colors">
                <Upload className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">{form.photo_url ? 'Photo uploaded' : 'Upload photo'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={e => handleFileUpload(e, 'photo_url')} />
              </label>
            </div>
            <Button onClick={handleSubmit} disabled={!form.title || saving} className="w-full rounded-xl">
              {saving ? 'Submitting...' : 'Submit Report'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!detailReport} onOpenChange={() => setDetailReport(null)}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader><DialogTitle>{detailReport?.title}</DialogTitle></DialogHeader>
          {detailReport && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <Badge className={statusColors[detailReport.status]}>{detailReport.status?.replace('_', ' ')}</Badge>
                <Badge variant="outline">{detailReport.type?.replace('_', ' ')}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{detailReport.description}</p>
              {detailReport.location && <p className="text-xs text-muted-foreground">Location: {detailReport.location}</p>}
              {detailReport.estimated_cost > 0 && <p className="text-xs text-muted-foreground">Estimated Cost: ${detailReport.estimated_cost}</p>}
              {detailReport.suggested_supplier && <p className="text-xs text-muted-foreground">Supplier: {detailReport.suggested_supplier}</p>}
              {detailReport.photo_url && <img src={detailReport.photo_url} alt="Equipment" className="rounded-xl max-h-48 object-cover" />}
              {detailReport.reviewer_notes && <p className="text-sm text-muted-foreground bg-muted p-3 rounded-xl">Notes: {detailReport.reviewer_notes}</p>}

              {canReview && detailReport.status !== 'completed' && (
                <div className="flex gap-2 flex-wrap">
                  {detailReport.status === 'submitted' && (
                    <Button onClick={() => handleStatusUpdate(detailReport, 'under_review')} variant="outline" className="flex-1 rounded-xl">Under Review</Button>
                  )}
                  {(detailReport.status === 'submitted' || detailReport.status === 'under_review') && (
                    <>
                      <Button onClick={() => handleStatusUpdate(detailReport, 'approved')} className="flex-1 bg-emerald-600 hover:bg-emerald-700 rounded-xl">Approve</Button>
                      <Button onClick={() => handleStatusUpdate(detailReport, 'rejected')} variant="destructive" className="flex-1 rounded-xl">Reject</Button>
                    </>
                  )}
                  {detailReport.status === 'approved' && (
                    <Button onClick={() => handleStatusUpdate(detailReport, 'ordered')} className="flex-1 bg-violet-600 hover:bg-violet-700 rounded-xl">Mark Ordered</Button>
                  )}
                  {detailReport.status === 'ordered' && (
                    <Button onClick={() => handleStatusUpdate(detailReport, 'completed')} className="flex-1 bg-emerald-600 hover:bg-emerald-700 rounded-xl">Mark Completed</Button>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
