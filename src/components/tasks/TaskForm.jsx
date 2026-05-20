import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { X, Upload } from 'lucide-react';

export default function TaskForm({ open, onClose, onSaved }) {
  const [teachers, setTeachers] = useState([]);
  const [form, setForm] = useState({
    title: '', description: '', priority: 'medium',
    deadline: '', assigned_to_ids: [], assigned_to_names: [],
    require_acknowledgment: true, attachment_url: ''
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    db.entities.User.list().then(users => {
      setTeachers(users.filter(u => u.role === 'teacher'));
    });
  }, []);

  const handleTeacherToggle = (teacher) => {
    const ids = [...form.assigned_to_ids];
    const names = [...form.assigned_to_names];
    const idx = ids.indexOf(teacher.id);
    if (idx >= 0) { ids.splice(idx, 1); names.splice(idx, 1); }
    else { ids.push(teacher.id); names.push(teacher.full_name); }
    setForm({ ...form, assigned_to_ids: ids, assigned_to_names: names });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const { file_url } = await db.integrations.Core.UploadFile({ file });
    setForm({ ...form, attachment_url: file_url });
  };

  const handleSubmit = async () => {
    setSaving(true);
    await db.entities.Task.create({ ...form, status: 'pending', acknowledged_by: [] });
    setSaving(false);
    onSaved();
    onClose();
    setForm({ title: '', description: '', priority: 'medium', deadline: '', assigned_to_ids: [], assigned_to_names: [], require_acknowledgment: true, attachment_url: '' });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
        <DialogHeader><DialogTitle>Create New Task</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Title</Label>
            <Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="Task title" className="rounded-xl" />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Describe the task..." className="rounded-xl" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Priority</Label>
              <Select value={form.priority} onValueChange={v => setForm({...form, priority: v})}>
                <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Deadline</Label>
              <Input type="datetime-local" value={form.deadline} onChange={e => setForm({...form, deadline: e.target.value})} className="rounded-xl" />
            </div>
          </div>

          <div>
            <Label className="mb-2 block">Assign Teachers</Label>
            <div className="space-y-1 max-h-40 overflow-y-auto border rounded-xl p-2">
              {teachers.length === 0 && <p className="text-xs text-muted-foreground p-2">No teachers found</p>}
              {teachers.map(t => (
                <label key={t.id} className="flex items-center gap-2 p-2 rounded-lg hover:bg-muted/50 cursor-pointer">
                  <input type="checkbox" checked={form.assigned_to_ids.includes(t.id)} onChange={() => handleTeacherToggle(t)} className="rounded" />
                  <span className="text-sm">{t.full_name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Switch checked={form.require_acknowledgment} onCheckedChange={v => setForm({...form, require_acknowledgment: v})} />
            <Label>Require acknowledgment</Label>
          </div>

          <div>
            <Label>Attachment</Label>
            <div className="mt-1">
              {form.attachment_url ? (
                <div className="flex items-center gap-2 p-2 bg-muted rounded-xl text-sm">
                  <span className="truncate flex-1">File attached</span>
                  <button onClick={() => setForm({...form, attachment_url: ''})}><X className="w-4 h-4" /></button>
                </div>
              ) : (
                <label className="flex items-center gap-2 p-3 border-2 border-dashed rounded-xl cursor-pointer hover:border-primary/30 transition-colors">
                  <Upload className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Upload file</span>
                  <input type="file" className="hidden" onChange={handleFileUpload} />
                </label>
              )}
            </div>
          </div>

          <Button onClick={handleSubmit} disabled={!form.title || saving} className="w-full rounded-xl">
            {saving ? 'Creating...' : 'Create Task'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
