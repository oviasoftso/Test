import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Mail, MailOpen, Send } from 'lucide-react';
import { format } from 'date-fns';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

export default function Messages() {
  const [user, setUser] = useState(null);
  const [showCompose, setShowCompose] = useState(false);
  const [selectedMsg, setSelectedMsg] = useState(null);
  const [form, setForm] = useState({ to_id: '', to_name: '', subject: '', body: '' });
  const [sending, setSending] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: allMessages = [] } = useQuery({
    queryKey: ['messages'],
    queryFn: () => db.entities.Message.list('-created_date', 200),
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => db.entities.User.list(),
  });

  const inbox = allMessages.filter(m => m.to_id === user?.id);
  const sent = allMessages.filter(m => m.from_id === user?.id);

  const handleSend = async () => {
    setSending(true);
    await db.entities.Message.create({
      ...form,
      from_id: user.id,
      from_name: user.full_name,
      is_read: false
    });
    setSending(false);
    queryClient.invalidateQueries({ queryKey: ['messages'] });
    setShowCompose(false);
    setForm({ to_id: '', to_name: '', subject: '', body: '' });
  };

  const handleOpen = async (msg) => {
    setSelectedMsg(msg);
    if (!msg.is_read && msg.to_id === user?.id) {
      await db.entities.Message.update(msg.id, { is_read: true });
      queryClient.invalidateQueries({ queryKey: ['messages'] });
    }
  };

  const otherUsers = users.filter(u => u.id !== user?.id);

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button onClick={() => setShowCompose(true)} className="bg-primary hover:bg-primary/90">
          <Plus className="w-4 h-4 mr-2" /> Compose
        </Button>
      </div>

      <Tabs defaultValue="inbox">
        <TabsList>
          <TabsTrigger value="inbox">
            Inbox {inbox.filter(m => !m.is_read).length > 0 && (
              <span className="ml-1.5 bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">
                {inbox.filter(m => !m.is_read).length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="sent">Sent</TabsTrigger>
        </TabsList>

        <TabsContent value="inbox">
          <div className="space-y-2 mt-4">
            {inbox.length === 0 && <p className="text-center py-12 text-muted-foreground text-sm">No messages</p>}
            {inbox.map(msg => (
              <Card key={msg.id} className={`border-0 shadow-sm cursor-pointer hover:shadow-md transition-shadow ${!msg.is_read ? 'bg-blue-50/30' : ''}`} onClick={() => handleOpen(msg)}>
                <CardContent className="p-4 flex items-center gap-3">
                  {msg.is_read ? <MailOpen className="w-4 h-4 text-muted-foreground/50" /> : <Mail className="w-4 h-4 text-foreground" />}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-sm ${msg.is_read ? 'text-muted-foreground' : 'font-semibold text-foreground'}`}>{msg.from_name}</span>
                      <span className="text-xs text-muted-foreground">{format(new Date(msg.created_date), 'MMM d, h:mm a')}</span>
                    </div>
                    <p className={`text-xs ${msg.is_read ? 'text-muted-foreground' : 'text-muted-foreground font-medium'} truncate`}>
                      {msg.subject || '(No subject)'} — {msg.body}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="sent">
          <div className="space-y-2 mt-4">
            {sent.length === 0 && <p className="text-center py-12 text-muted-foreground text-sm">No sent messages</p>}
            {sent.map(msg => (
              <Card key={msg.id} className="border-0 shadow-sm cursor-pointer hover:shadow-md transition-shadow" onClick={() => setSelectedMsg(msg)}>
                <CardContent className="p-4 flex items-center gap-3">
                  <Send className="w-4 h-4 text-muted-foreground/50" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">To: {msg.to_name}</span>
                      <span className="text-xs text-muted-foreground">{format(new Date(msg.created_date), 'MMM d, h:mm a')}</span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{msg.subject || '(No subject)'} — {msg.body}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Compose Dialog */}
      <Dialog open={showCompose} onOpenChange={setShowCompose}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle className="text-foreground">Compose Message</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>To</Label>
              <Select value={form.to_id} onValueChange={v => {
                const u = otherUsers.find(u => u.id === v);
                setForm({...form, to_id: v, to_name: u?.full_name || ''});
              }}>
                <SelectTrigger><SelectValue placeholder="Select recipient" /></SelectTrigger>
                <SelectContent>
                  {otherUsers.map(u => <SelectItem key={u.id} value={u.id}>{u.full_name} ({u.role})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Subject</Label>
              <Input value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} placeholder="Subject" />
            </div>
            <div>
              <Label>Message</Label>
              <Textarea value={form.body} onChange={e => setForm({...form, body: e.target.value})} placeholder="Write your message..." className="min-h-[120px]" />
            </div>
            <Button onClick={handleSend} disabled={!form.to_id || !form.body || sending} className="w-full bg-primary hover:bg-primary/90">
              {sending ? 'Sending...' : 'Send Message'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Message Detail */}
      <Dialog open={!!selectedMsg} onOpenChange={() => setSelectedMsg(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle className="text-foreground">{selectedMsg?.subject || '(No subject)'}</DialogTitle></DialogHeader>
          {selectedMsg && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>From: <span className="text-muted-foreground font-medium">{selectedMsg.from_name}</span></span>
                <span>{format(new Date(selectedMsg.created_date), 'PPp')}</span>
              </div>
              <div className="flex items-center text-xs text-muted-foreground">
                <span>To: <span className="text-muted-foreground font-medium">{selectedMsg.to_name}</span></span>
              </div>
              <div className="border-t pt-4">
                <p className="text-sm text-foreground whitespace-pre-wrap">{selectedMsg.body}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}