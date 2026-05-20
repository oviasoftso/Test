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
import { MessageSquare, Send, Sparkles, Phone } from 'lucide-react';
import { format } from 'date-fns';
import { sendWhatsApp, WA_TEMPLATES } from '@/utils/whatsapp';

const MSG_TEMPLATES = {
  leave_approved: (student) => `Dear Parent, ${student}'s leave request has been APPROVED by Marist Brothers Dete. Please ensure safe return on the agreed date. - Admin`,
  leave_rejected: (student) => `Dear Parent, ${student}'s leave request has been DECLINED. Please contact the school office for more information. - Marist Brothers Dete`,
  absence_alert: (student) => `ALERT: ${student} was NOT present at tonight's roll call at Marist Brothers Dete Boarding. Please contact us urgently. - Admin`,
  discipline_notice: (student) => `Dear Parent, ${student} has received a discipline notice at Marist Brothers Dete. Please visit the school to discuss. - Admin`,
  clinic_alert: (student) => `Dear Parent, ${student} has been admitted to the school clinic at Marist Brothers Dete. They are receiving care. We will keep you updated. - Admin`,
};

const STATUS_COLORS = { queued: 'bg-amber-100 text-amber-700', sent: 'bg-emerald-100 text-emerald-700', failed: 'bg-red-100 text-red-700' };

export default function SMSPanel({ canEdit }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ recipient_name: '', recipient_phone: '', student_name: '', message: '', message_type: 'general' });
  const [generating, setGenerating] = useState(false);
  const queryClient = useQueryClient();

  const { data: logs = [] } = useQuery({
    queryKey: ['sms-logs'],
    queryFn: () => db.entities.SMSLog.list('-created_date', 50),
  });

  const { data: students = [] } = useQuery({
    queryKey: ['boarding-students'],
    queryFn: () => db.entities.BoardingStudent.list('student_name', 200),
  });

  const applyTemplate = (type) => {
    const tmpl = MSG_TEMPLATES[type];
    if (tmpl && form.student_name) setForm(f => ({ ...f, message: tmpl(f.student_name), message_type: type }));
  };

  const handleStudentSelect = (studentName) => {
    const s = students.find(s => s.student_name === studentName);
    setForm(f => ({ ...f, student_name: studentName, recipient_name: s?.parent_name || '', recipient_phone: s?.parent_phone || '' }));
  };

  const handleSend = async () => {
    await db.entities.SMSLog.create({ ...form, status: 'sent', sent_by: 'Admin' });
    queryClient.invalidateQueries({ queryKey: ['sms-logs'] });
    // Open WhatsApp with the message
    sendWhatsApp(form.recipient_phone, WA_TEMPLATES.general(form.student_name, form.message));
    setShowForm(false);
    setForm({ recipient_name: '', recipient_phone: '', student_name: '', message: '', message_type: 'general' });
  };

  const handleAIGenerate = async () => {
    if (!form.student_name || !form.message_type) return;
    setGenerating(true);
    const res = await db.integrations.Core.InvokeLLM({
      prompt: `Write a brief, professional SMS message to a parent from Marist Brothers Dete Secondary School boarding house.
Student: ${form.student_name}
Message type: ${form.message_type}
Keep it under 160 characters. Be warm but professional. Include school name.`,
    });
    setForm(f => ({ ...f, message: res.slice(0, 160) }));
    setGenerating(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <p className="text-sm font-medium text-foreground">Parent WhatsApp Messages</p>
          <p className="text-xs text-muted-foreground">{logs.filter(l => l.status === 'sent').length} messages sent</p>
        </div>
        {canEdit && <Button size="sm" className="bg-[#25D366] hover:bg-[#1da851] text-white" onClick={() => setShowForm(true)}><MessageSquare className="w-3.5 h-3.5 mr-1.5" /> WhatsApp Parent</Button>}
      </div>

      <div className="space-y-2">
        {logs.map(log => (
          <Card key={log.id} className="border-0 shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Phone className="w-4 h-4 text-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-foreground">{log.student_name}</span>
                    <span className="text-xs text-muted-foreground">→ {log.recipient_name || log.recipient_phone}</span>
                    <Badge className={`text-xs ${STATUS_COLORS[log.status]}`}>{log.status}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{log.message}</p>
                  <p className="text-[10px] text-muted-foreground/50 mt-1">{log.created_date ? format(new Date(log.created_date), 'dd MMM yyyy HH:mm') : ''}</p>
                </div>
                {log.recipient_phone && (
                  <button
                    onClick={() => sendWhatsApp(log.recipient_phone, WA_TEMPLATES.general(log.student_name, log.message))}
                    className="flex-shrink-0 w-8 h-8 rounded-full bg-[#25D366]/10 hover:bg-[#25D366]/20 flex items-center justify-center transition-colors"
                    title="Resend via WhatsApp"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#25D366]" />
                  </button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        {logs.length === 0 && <div className="text-center py-10 text-muted-foreground"><MessageSquare className="w-10 h-10 mx-auto mb-2 opacity-20" /><p>No messages sent yet</p></div>}
      </div>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-foreground">Send WhatsApp to Parent</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Student</Label>
              <Select value={form.student_name} onValueChange={handleStudentSelect}>
                <SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger>
                <SelectContent>{students.map(s => <SelectItem key={s.id} value={s.student_name}>{s.student_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Parent Phone</Label><Input value={form.recipient_phone} onChange={e => setForm({...form, recipient_phone: e.target.value})} placeholder="+263..." /></div>
            <div>
              <Label>Message Type</Label>
              <Select value={form.message_type} onValueChange={v => setForm({...form, message_type: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">General</SelectItem>
                  <SelectItem value="leave_approved">Leave Approved</SelectItem>
                  <SelectItem value="leave_rejected">Leave Rejected</SelectItem>
                  <SelectItem value="absence_alert">Absence Alert</SelectItem>
                  <SelectItem value="discipline_notice">Discipline Notice</SelectItem>
                  <SelectItem value="clinic_alert">Clinic Alert</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => applyTemplate(form.message_type)} disabled={!form.student_name || form.message_type === 'general'}>Use Template</Button>
              <Button size="sm" variant="outline" className="flex-1" onClick={handleAIGenerate} disabled={generating || !form.student_name}>
                {generating ? <div className="w-4 h-4 border-2 border-[#c5a84a]/30 border-t-[#c5a84a] rounded-full animate-spin" /> : <><Sparkles className="w-3.5 h-3.5 mr-1 text-primary" /> AI Write</>}
              </Button>
            </div>
            <div>
              <Label>Message <span className="text-muted-foreground font-normal">({(form.message || '').length}/160)</span></Label>
              <textarea value={form.message} onChange={e => setForm({...form, message: e.target.value.slice(0, 160)})}
                className="w-full h-20 rounded-xl border border-border p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/20 mt-1"
                placeholder="Type your message..." />
            </div>
            <Button onClick={handleSend} disabled={!form.recipient_phone || !form.message} className="w-full bg-[#25D366] hover:bg-[#1da851] text-white">
              <Send className="w-3.5 h-3.5 mr-1.5" /> Send via WhatsApp
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}