import { db } from '@/api/base44Client';

import React, { useState, useRef, useEffect } from 'react';

import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { X, Bot, Send, Sparkles, User } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

const QUICK_QUESTIONS = [
  'Which teacher has the most lessons this week?',
  'Are there any scheduling conflicts?',
  'Which classes have free periods on Friday?',
  'Suggest improvements to the timetable',
  'How many periods does each subject have?',
];

const modeLabels = { lesson: 'Lesson Timetable', exam: 'Exam Timetable', sports: 'Sports Schedule', custom: 'Custom Events' };

export default function AIAssistantPanel({ open, onClose, currentMode }) {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: `Hello! I'm your **Timetable AI Assistant** for Marist Brothers Dete. I can help you understand, analyse, and improve the **${modeLabels[currentMode]}**.\n\nAsk me anything about scheduling, conflicts, teacher loads, or optimisations!` }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  const { data: slots = [] } = useQuery({ queryKey: ['timetable'], queryFn: () => db.entities.TimetableSlot.list('-created_date', 500) });
  const { data: teachers = [] } = useQuery({ queryKey: ['teachers'], queryFn: () => db.entities.User.list(), select: d => d.filter(u => u.role === 'teacher') });
  const { data: classes = [] } = useQuery({ queryKey: ['classes'], queryFn: () => db.entities.SchoolClass.list('name', 50) });

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const buildContext = () => {
    const typeMap = { lesson: 'lesson', exam: 'exam', sports: 'sports', custom: 'custom' };
    const relevantSlots = slots.filter(s => !s.timetable_type || s.timetable_type === typeMap[currentMode] || (currentMode === 'lesson' && !s.timetable_type));
    
    const teacherLoads = teachers.map(t => {
      const tSlots = relevantSlots.filter(s => s.teacher_id === t.id || s.teacher_name === t.full_name);
      return `${t.full_name}: ${tSlots.length} periods`;
    }).join(', ');

    return `SCHOOL: Marist Brothers Dete Secondary School, Zimbabwe
CURRENT VIEW: ${modeLabels[currentMode]}
TOTAL SLOTS: ${relevantSlots.length}
TEACHERS: ${teachers.map(t => t.full_name).join(', ')}
CLASSES: ${classes.map(c => c.name).join(', ')}
TEACHER LOADS: ${teacherLoads}
TIMETABLE DATA (sample):
${relevantSlots.slice(0, 50).map(s => `${s.day || s.date || ''} ${s.day ? 'P'+s.period : ''}: ${s.subject} | ${s.class_name} | ${s.teacher_name || 'TBA'} | ${s.room || ''}`).join('\n')}`;
  };

  const sendMessage = async (text = input) => {
    if (!text.trim() || loading) return;
    const userMsg = { role: 'user', content: text };
    setMessages(m => [...m, userMsg]);
    setInput('');
    setLoading(true);

    const context = buildContext();
    const history = [...messages, userMsg].slice(-8).map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n');

    const res = await db.integrations.Core.InvokeLLM({
      prompt: `You are an expert school timetable advisor for Marist Brothers Dete Secondary School in Zimbabwe.
You have full access to the school's timetable data.

TIMETABLE CONTEXT:
${context}

CONVERSATION:
${history}

Answer the user's latest question helpfully and concisely. If they ask for changes or suggestions, be specific.
Use bullet points and markdown for clarity. Keep responses focused and practical.`,
    });

    setMessages(m => [...m, { role: 'assistant', content: res }]);
    setLoading(false);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-sm h-full bg-white shadow-2xl flex flex-col border-l border-border">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1e3a5f] to-[#2a4f7a] text-white p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
            <Bot className="w-5 h-5 text-foreground" />
          </div>
          <div className="flex-1">
            <h3 className="font-bold text-sm">Timetable AI Assistant</h3>
            <p className="text-xs text-white/60">{modeLabels[currentMode]}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((msg, i) => (
            <div key={i} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                </div>
              )}
              <div className={`max-w-[85%] rounded-2xl px-3 py-2.5 ${msg.role === 'user' ? 'bg-primary text-white rounded-tr-sm' : 'bg-muted/50 text-foreground rounded-tl-sm'}`}>
                {msg.role === 'user' ? (
                  <p className="text-sm">{msg.content}</p>
                ) : (
                  <ReactMarkdown className="text-sm prose prose-sm max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 prose-p:my-1 prose-li:my-0">
                    {msg.content}
                  </ReactMarkdown>
                )}
              </div>
              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                  <User className="w-3.5 h-3.5 text-white" />
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex gap-2 items-center">
              <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
              </div>
              <div className="bg-muted/50 rounded-2xl rounded-tl-sm px-4 py-3">
                <div className="flex gap-1">
                  {[0, 1, 2].map(i => <div key={i} className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: `${i * 150}ms` }} />)}
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Quick Questions */}
        <div className="px-3 pb-2">
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {QUICK_QUESTIONS.map((q, i) => (
              <button key={i} onClick={() => sendMessage(q)} className="flex-shrink-0 text-xs px-2.5 py-1.5 bg-primary/5 hover:bg-primary/10 text-foreground rounded-full transition-colors whitespace-nowrap">
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Input */}
        <div className="p-3 border-t border-border/40">
          <div className="flex gap-2">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
              placeholder="Ask about the timetable..."
              className="flex-1 text-sm px-3 py-2.5 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/20 bg-muted/50"
            />
            <Button onClick={() => sendMessage()} disabled={loading || !input.trim()} size="icon" className="bg-primary hover:bg-primary/90 rounded-xl h-10 w-10 flex-shrink-0">
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}