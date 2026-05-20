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
import { Plus, Megaphone, Trash2 } from 'lucide-react';
import { format } from 'date-fns';

const priorityColors = {
  normal: 'bg-muted text-muted-foreground',
  important: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400',
  urgent: 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400',
};

export default function Announcements() {
  const [user, setUser] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', body: '', priority: 'normal', visible_to: 'all' });
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: announcements = [] } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => db.entities.Announcement.list('-created_date', 100),
  });

  const role = user?.role || 'teacher';
  const canCreate = role === 'secretary' || role === 'admin';

  const handleSubmit = async () => {
    setSaving(true);
    await db.entities.Announcement.create({ ...form, author_name: user?.full_name || '' });
    setSaving(false);
    queryClient.invalidateQueries({ queryKey: ['announcements'] });
    setShowForm(false);
    setForm({ title: '', body: '', priority: 'normal', visible_to: 'all' });
  };

  const handleDelete = async (id) => {
    await db.entities.Announcement.delete(id);
    queryClient.invalidateQueries({ queryKey: ['announcements'] });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        {canCreate && (
          <Button onClick={() => setShowForm(true)} className="rounded-xl">
            <Plus className="w-4 h-4 mr-2" /> New Announcement
          </Button>
        )}
      </div>

      {announcements.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Megaphone className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No announcements</p>
        </div>
      ) : (
        <div className="space-y-3 stagger-children">
          {announcements.map(a => (
            <Card key={a.id} className="border-border/40 shadow-sm rounded-2xl">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className={priorityColors[a.priority]}>{a.priority}</Badge>
                      {a.visible_to !== 'all' && <Badge variant="outline">{a.visible_to}</Badge>}
                    </div>
                    <h3 className="text-[15px] font-bold text-foreground">{a.title}</h3>
                    <p className="text-sm text-muted-foreground mt-2 whitespace-pre-wrap leading-relaxed">{a.body}</p>
                    <div className="mt-3 flex items-center gap-3 text-[11px] text-muted-foreground/60">
                      <span className="font-medium">{a.author_name}</span>
                      <span>{format(new Date(a.created_date), 'MMM d, yyyy h:mm a')}</span>
                    </div>
                  </div>
                  {canCreate && (
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(a.id)} className="rounded-xl">
                      <Trash2 className="w-4 h-4 text-rose-400" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader><DialogTitle>New Announcement</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Title</Label>
              <Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="Announcement title" className="rounded-xl" />
            </div>
            <div>
              <Label>Content</Label>
              <Textarea value={form.body} onChange={e => setForm({...form, body: e.target.value})} placeholder="Write your announcement..." className="min-h-[120px] rounded-xl" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Priority</Label>
                <Select value={form.priority} onValueChange={v => setForm({...form, priority: v})}>
                  <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="important">Important</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Visible To</Label>
                <Select value={form.visible_to} onValueChange={v => setForm({...form, visible_to: v})}>
                  <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Everyone</SelectItem>
                    <SelectItem value="teachers">Teachers Only</SelectItem>
                    <SelectItem value="admin_only">Admin Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button onClick={handleSubmit} disabled={!form.title || !form.body || saving} className="w-full rounded-xl">
              {saving ? 'Publishing...' : 'Publish Announcement'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
