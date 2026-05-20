import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Users, BookOpen, Pencil, Trash2 } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

const FORMS = ['Form 1', 'Form 2', 'Form 3', 'Form 4', 'Lower Six', 'Upper Six'];
const STREAMS = ['General', 'Sciences', 'Arts', 'Commercials'];

const streamColors = {
  General: 'bg-muted text-foreground',
  Sciences: 'bg-blue-50 text-blue-700',
  Arts: 'bg-purple-50 text-purple-700',
  Commercials: 'bg-amber-50 text-amber-700',
};

export default function Classes() {
  const [user, setUser] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [form, setForm] = useState({ name: '', form: 'Form 1', stream: 'General', student_count: 0, subjects: [] });
  const [subjectInput, setSubjectInput] = useState('');
  const queryClient = useQueryClient();

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: () => db.entities.SchoolClass.list('name', 100),
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => db.entities.User.list(),
    select: d => d.filter(u => u.role === 'teacher'),
  });

  const role = user?.role || 'teacher';
  const canEdit = role === 'secretary' || role === 'admin';

  const handleSave = async () => {
    if (editingClass) {
      await db.entities.SchoolClass.update(editingClass.id, form);
    } else {
      await db.entities.SchoolClass.create(form);
    }
    queryClient.invalidateQueries({ queryKey: ['classes'] });
    setShowForm(false);
    setEditingClass(null);
    setForm({ name: '', form: 'Form 1', stream: 'General', student_count: 0, subjects: [] });
  };

  const handleDelete = async (id) => {
    await db.entities.SchoolClass.delete(id);
    queryClient.invalidateQueries({ queryKey: ['classes'] });
  };

  const openEdit = (cls) => {
    setEditingClass(cls);
    setForm({
      name: cls.name, form: cls.form, stream: cls.stream,
      student_count: cls.student_count || 0, subjects: cls.subjects || [],
      class_teacher_id: cls.class_teacher_id, class_teacher_name: cls.class_teacher_name
    });
    setShowForm(true);
  };

  const addSubject = () => {
    if (subjectInput.trim()) {
      setForm({ ...form, subjects: [...(form.subjects || []), subjectInput.trim()] });
      setSubjectInput('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">Marist Brothers Dete class structure</p>
        {canEdit && (
          <Button onClick={() => { setEditingClass(null); setForm({ name: '', form: 'Form 1', stream: 'General', student_count: 0, subjects: [] }); setShowForm(true); }} className="bg-primary hover:bg-primary/90">
            <Plus className="w-4 h-4 mr-2" /> Add Class
          </Button>
        )}
      </div>

      <Tabs defaultValue="Form 1">
        <TabsList className="flex-wrap h-auto">
          {FORMS.map(f => (
            <TabsTrigger key={f} value={f} className="text-xs">{f}</TabsTrigger>
          ))}
        </TabsList>
        {FORMS.map(f => (
          <TabsContent key={f} value={f}>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
              {classes.filter(c => c.form === f).map(cls => (
                <Card key={cls.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-bold text-foreground text-lg">{cls.name}</h3>
                        <Badge className={streamColors[cls.stream]}>{cls.stream}</Badge>
                      </div>
                      {canEdit && (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(cls)}>
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(cls.id)}>
                            <Trash2 className="w-3.5 h-3.5 text-red-400" />
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Users className="w-3 h-3" />{cls.student_count || 0} students</span>
                      <span className="flex items-center gap-1"><BookOpen className="w-3 h-3" />{cls.subjects?.length || 0} subjects</span>
                    </div>
                    {cls.class_teacher_name && (
                      <p className="text-xs text-muted-foreground mt-2">Teacher: {cls.class_teacher_name}</p>
                    )}
                    {cls.subjects?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-3">
                        {cls.subjects.map((s, i) => (
                          <span key={i} className="text-[10px] px-2 py-0.5 bg-muted rounded-full text-muted-foreground">{s}</span>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
              {classes.filter(c => c.form === f).length === 0 && (
                <p className="text-sm text-muted-foreground col-span-full text-center py-8">No classes for {f}</p>
              )}
            </div>
          </TabsContent>
        ))}
      </Tabs>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">{editingClass ? 'Edit' : 'Add'} Class</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Class Name</Label>
              <Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="e.g. 3A1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Form</Label>
                <Select value={form.form} onValueChange={v => setForm({...form, form: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{FORMS.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Stream</Label>
                <Select value={form.stream} onValueChange={v => setForm({...form, stream: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{STREAMS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Class Teacher</Label>
              <Select value={form.class_teacher_id || ''} onValueChange={v => {
                const t = teachers.find(t => t.id === v);
                setForm({...form, class_teacher_id: v, class_teacher_name: t?.full_name || ''});
              }}>
                <SelectTrigger><SelectValue placeholder="Select teacher" /></SelectTrigger>
                <SelectContent>{teachers.map(t => <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Student Count</Label>
              <Input type="number" value={form.student_count} onChange={e => setForm({...form, student_count: parseInt(e.target.value) || 0})} />
            </div>
            <div>
              <Label>Subjects</Label>
              <div className="flex gap-2">
                <Input value={subjectInput} onChange={e => setSubjectInput(e.target.value)} placeholder="Add subject" onKeyDown={e => e.key === 'Enter' && addSubject()} />
                <Button type="button" variant="outline" onClick={addSubject}>Add</Button>
              </div>
              <div className="flex flex-wrap gap-1 mt-2">
                {form.subjects?.map((s, i) => (
                  <span key={i} className="text-xs px-2 py-1 bg-muted rounded-full flex items-center gap-1">
                    {s}
                    <button onClick={() => setForm({...form, subjects: form.subjects.filter((_, j) => j !== i)})} className="text-muted-foreground hover:text-red-500">&times;</button>
                  </span>
                ))}
              </div>
            </div>
            <Button onClick={handleSave} className="w-full bg-primary hover:bg-primary/90">
              {editingClass ? 'Update' : 'Create'} Class
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}