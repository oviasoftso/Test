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
import { Plus, Search, Bed, Phone, Trash2, Edit2, Upload } from 'lucide-react';
import BulkImportDialog from '@/components/import/BulkImportDialog';

const STUDENT_SCHEMA = {
  type: 'object',
  properties: {
    student_name: { type: 'string', description: 'Full name of student' },
    class_name: { type: 'string', description: 'Class e.g. 3A1' },
    form: { type: 'string', description: 'Form level e.g. Form 3' },
    dormitory: { type: 'string', description: 'Dormitory or house name' },
    bed_number: { type: 'string', description: 'Bed or room number' },
    parent_name: { type: 'string', description: 'Parent or guardian name' },
    parent_phone: { type: 'string', description: 'Parent phone number' },
  },
};

const STUDENT_PREVIEW_COLS = [
  { key: 'student_name', label: 'Name' },
  { key: 'class_name', label: 'Class' },
  { key: 'form', label: 'Form' },
  { key: 'dormitory', label: 'Dormitory' },
  { key: 'parent_name', label: 'Parent' },
  { key: 'parent_phone', label: 'Phone' },
];

const STATUS_COLORS = {
  present: 'bg-emerald-100 text-emerald-700',
  on_leave: 'bg-blue-100 text-blue-700',
  absent: 'bg-red-100 text-red-700',
  sick: 'bg-amber-100 text-amber-700',
};

const FORMS = ['Form 1','Form 2','Form 3','Form 4','Lower Six','Upper Six'];
const DORMS = ['St. Patrick', 'St. Michael', 'St. Joseph', 'St. Mary', 'St. Anne', 'Other'];

export default function BoardingStudents({ canEdit }) {
  const [search, setSearch] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState({ student_name: '', class_name: '', form: 'Form 1', dormitory: '', bed_number: '', parent_name: '', parent_phone: '', status: 'present' });
  const queryClient = useQueryClient();

  const { data: students = [] } = useQuery({
    queryKey: ['boarding-students'],
    queryFn: () => db.entities.BoardingStudent.list('student_name', 200),
  });

  const filtered = students.filter(s =>
    s.student_name?.toLowerCase().includes(search.toLowerCase()) ||
    s.class_name?.toLowerCase().includes(search.toLowerCase()) ||
    s.dormitory?.toLowerCase().includes(search.toLowerCase())
  );

  const openEdit = (s) => { setEditItem(s); setForm({ ...s }); setShowForm(true); };
  const openNew = () => { setEditItem(null); setForm({ student_name: '', class_name: '', form: 'Form 1', dormitory: '', bed_number: '', parent_name: '', parent_phone: '', status: 'present' }); setShowForm(true); };

  const handleSave = async () => {
    if (editItem) await db.entities.BoardingStudent.update(editItem.id, form);
    else await db.entities.BoardingStudent.create(form);
    queryClient.invalidateQueries({ queryKey: ['boarding-students'] });
    setShowForm(false);
  };

  const handleDelete = async (id) => {
    await db.entities.BoardingStudent.delete(id);
    queryClient.invalidateQueries({ queryKey: ['boarding-students'] });
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-3 items-center flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search students..." className="pl-9" />
        </div>
        {canEdit && (
          <>
            <Button onClick={openNew} className="bg-primary hover:bg-primary/90" size="sm"><Plus className="w-3.5 h-3.5 mr-1.5" /> Add Student</Button>
            <Button onClick={() => setShowImport(true)} variant="outline" size="sm" className="border-[#1e3a5f] text-foreground"><Upload className="w-3.5 h-3.5 mr-1.5" /> Bulk Import</Button>
          </>
        )}
      </div>

      <div className="grid gap-2">
        {filtered.map(s => (
          <Card key={s.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <span className="text-sm font-bold text-foreground">{s.student_name?.[0]}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-foreground">{s.student_name}</p>
                <div className="flex gap-3 text-xs text-muted-foreground mt-0.5 flex-wrap">
                  <span>{s.class_name}</span>
                  <span className="flex items-center gap-1"><Bed className="w-3 h-3" />{s.dormitory} {s.bed_number && `· Bed ${s.bed_number}`}</span>
                  {s.parent_phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{s.parent_phone}</span>}
                </div>
              </div>
              <Badge className={`text-xs ${STATUS_COLORS[s.status] || 'bg-muted text-muted-foreground'} capitalize`}>{s.status?.replace('_', ' ')}</Badge>
              {canEdit && (
                <div className="flex gap-1">
                  <button onClick={() => openEdit(s)} className="text-muted-foreground/50 hover:text-foreground p-1"><Edit2 className="w-3.5 h-3.5" /></button>
                  <button onClick={() => handleDelete(s.id)} className="text-muted-foreground/50 hover:text-red-500 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground"><Bed className="w-10 h-10 mx-auto mb-2 opacity-20" /><p>No students found</p></div>
        )}
      </div>

      <BulkImportDialog
        open={showImport}
        onOpenChange={setShowImport}
        title="Bulk Import Boarding Students"
        description="Upload a PDF or DOCX containing student information (name, class, form, dormitory, bed number, parent details). The AI will extract all records for review."
        extractionSchema={STUDENT_SCHEMA}
        onImport={async (records) => {
          for (const rec of records) {
            if (rec.student_name) {
              await db.entities.BoardingStudent.create({ ...rec, status: 'present' });
            }
          }
          queryClient.invalidateQueries({ queryKey: ['boarding-students'] });
        }}
        previewColumns={STUDENT_PREVIEW_COLS}
      />

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-foreground">{editItem ? 'Edit Student' : 'Add Boarder'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Full Name</Label><Input value={form.student_name} onChange={e => setForm({...form, student_name: e.target.value})} placeholder="Student full name" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Class</Label><Input value={form.class_name} onChange={e => setForm({...form, class_name: e.target.value})} placeholder="3A1" /></div>
              <div><Label>Form</Label>
                <Select value={form.form} onValueChange={v => setForm({...form, form: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{FORMS.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Dormitory</Label>
                <Select value={form.dormitory} onValueChange={v => setForm({...form, dormitory: v})}>
                  <SelectTrigger><SelectValue placeholder="Select dorm" /></SelectTrigger>
                  <SelectContent>{DORMS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Bed No.</Label><Input value={form.bed_number} onChange={e => setForm({...form, bed_number: e.target.value})} placeholder="12" /></div>
            </div>
            <div><Label>Parent/Guardian</Label><Input value={form.parent_name} onChange={e => setForm({...form, parent_name: e.target.value})} placeholder="Parent name" /></div>
            <div><Label>Parent Phone</Label><Input value={form.parent_phone} onChange={e => setForm({...form, parent_phone: e.target.value})} placeholder="+263..." /></div>
            <div><Label>Status</Label>
              <Select value={form.status} onValueChange={v => setForm({...form, status: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="present">Present</SelectItem>
                  <SelectItem value="on_leave">On Leave</SelectItem>
                  <SelectItem value="sick">In Clinic/Sick</SelectItem>
                  <SelectItem value="absent">Absent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleSave} disabled={!form.student_name} className="w-full bg-primary hover:bg-primary/90">Save</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}