import { db } from '@/api/base44Client';

import React, { useState, useRef, useEffect } from 'react';

import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Bot, Send, Sparkles, BookOpen, FileText, Brain, Lightbulb,
  GraduationCap, ClipboardList, RotateCcw, Copy
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';

const QUICK_PROMPTS = [
  { icon: Lightbulb, label: 'Lesson Plan', prompt: 'Create a detailed 45-minute lesson plan for {subject} for {class}. Include objectives, activities, and assessment.' },
  { icon: ClipboardList, label: 'Quiz Generator', prompt: 'Generate a 10-question quiz for {subject} appropriate for {class} students. Include answer key.' },
  { icon: FileText, label: 'Mark Scheme', prompt: 'Create a comprehensive mark scheme for a {subject} exam for {class} level.' },
  { icon: Brain, label: 'Explain Concept', prompt: 'Explain a difficult concept in {subject} in a simple way suitable for {class} students.' },
  { icon: GraduationCap, label: 'Exam Tips', prompt: 'Give 10 targeted exam preparation tips for {subject} for {class} students about to sit their exams.' },
  { icon: BookOpen, label: 'Reading List', prompt: 'Suggest a reading list and resources for {subject} for {class} level, including free online resources available in Zimbabwe.' },
];

function MessageBubble({ msg }) {
  const isUser = msg.role === 'user';
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(msg.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#1e3a5f] to-[#2a4f7a] flex items-center justify-center flex-shrink-0 mt-1">
          <Bot className="w-4 h-4 text-primary" />
        </div>
      )}
      <div className={`max-w-[80%] group relative ${isUser ? 'items-end' : 'items-start'} flex flex-col`}>
        <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'bg-primary text-white rounded-tr-sm'
            : 'bg-white border border-border/40 shadow-sm text-foreground rounded-tl-sm'
        }`}>
          {isUser ? (
            <p>{msg.content}</p>
          ) : (
            <ReactMarkdown
              className="prose prose-sm max-w-none prose-headings:text-foreground prose-strong:text-foreground prose-code:text-foreground prose-code:bg-muted prose-code:px-1 prose-code:rounded"
            >{msg.content}</ReactMarkdown>
          )}
        </div>
        {!isUser && (
          <button onClick={handleCopy} className="mt-1 ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-xs text-muted-foreground hover:text-muted-foreground flex items-center gap-1">
            <Copy className="w-3 h-3" /> {copied ? 'Copied!' : 'Copy'}
          </button>
        )}
      </div>
    </div>
  );
}

export default function AIAssistant() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [user, setUser] = useState(null);
  const bottomRef = useRef();

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: slots = [] } = useQuery({
    queryKey: ['timetable'],
    queryFn: () => db.entities.TimetableSlot.list('-created_date', 500),
  });
  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: () => db.entities.SchoolClass.list('name', 50),
  });

  // Get subjects taught by this teacher
  const mySubjects = user
    ? [...new Set(slots.filter(s => s.teacher_id === user.id).map(s => s.subject).filter(Boolean))]
    : [...new Set(slots.map(s => s.subject).filter(Boolean))];

  const myClasses = user
    ? [...new Set(slots.filter(s => s.teacher_id === user.id).map(s => s.class_name).filter(Boolean))]
    : classes.map(c => c.name);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (text) => {
    const userMsg = text || input.trim();
    if (!userMsg) return;
    setInput('');

    const newMessages = [...messages, { role: 'user', content: userMsg }];
    setMessages(newMessages);
    setLoading(true);

    const context = `You are an expert educational assistant for Marist Brothers Dete Secondary School in Zimbabwe. 
You help teachers with lesson planning, quiz creation, exam prep, and pedagogical advice.
${selectedSubject ? `Current subject context: ${selectedSubject}` : ''}
${selectedClass ? `Current class context: ${selectedClass}` : ''}
Teacher: ${user?.full_name || 'Teacher'}
Respond in markdown format. Be practical, specific to Zimbabwe's O/A Level curriculum where relevant.`;

    const conversationPrompt = `${context}\n\nConversation so far:\n${newMessages.map(m => `${m.role === 'user' ? 'Teacher' : 'Assistant'}: ${m.content}`).join('\n\n')}\n\nAssistant:`;

    const res = await db.integrations.Core.InvokeLLM({ prompt: conversationPrompt });
    setMessages([...newMessages, { role: 'assistant', content: res }]);
    setLoading(false);
  };

  const handleQuickPrompt = (prompt) => {
    const filled = prompt
      .replace('{subject}', selectedSubject || 'your subject')
      .replace('{class}', selectedClass || 'your class');
    sendMessage(filled);
  };

  const clearChat = () => setMessages([]);

  return (
    <div className="flex flex-col h-[calc(100vh-120px)] max-h-[800px]">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#1e3a5f] to-[#2a4f7a] flex items-center justify-center">
            <Bot className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">AI Teaching Assistant</h2>
            <p className="text-xs text-muted-foreground">Lesson plans · Quizzes · Exam prep · Pedagogical support</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={selectedSubject} onValueChange={setSelectedSubject}>
            <SelectTrigger className="w-36 h-8 text-xs"><SelectValue placeholder="Subject context" /></SelectTrigger>
            <SelectContent>{mySubjects.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={selectedClass} onValueChange={setSelectedClass}>
            <SelectTrigger className="w-32 h-8 text-xs"><SelectValue placeholder="Class context" /></SelectTrigger>
            <SelectContent>{myClasses.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
          {messages.length > 0 && (
            <Button size="sm" variant="ghost" onClick={clearChat} className="text-muted-foreground h-8">
              <RotateCcw className="w-3.5 h-3.5 mr-1" /> Clear
            </Button>
          )}
        </div>
      </div>

      {/* Quick Prompts */}
      {messages.length === 0 && (
        <div className="mb-4">
          <p className="text-xs text-muted-foreground mb-2 font-medium">Quick actions:</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp.label}
                onClick={() => handleQuickPrompt(qp.prompt)}
                className="flex items-center gap-2.5 p-3 bg-white rounded-xl border border-border/40 shadow-sm hover:border-[#1e3a5f]/30 hover:shadow-md transition-all text-left group"
              >
                <div className="w-7 h-7 rounded-lg bg-primary/8 flex items-center justify-center flex-shrink-0 group-hover:bg-primary/15 transition-colors">
                  <qp.icon className="w-3.5 h-3.5 text-foreground" />
                </div>
                <span className="text-xs font-medium text-foreground">{qp.label}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 p-4 bg-gradient-to-br from-[#1e3a5f]/5 to-[#c5a84a]/5 rounded-2xl border border-[#1e3a5f]/10 text-center">
            <Sparkles className="w-6 h-6 text-primary mx-auto mb-2" />
            <p className="text-sm text-foreground font-semibold">Ask me anything about teaching</p>
            <p className="text-xs text-muted-foreground mt-1">Set a subject & class above for more relevant answers</p>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        {messages.map((msg, i) => <MessageBubble key={i} msg={msg} />)}
        {loading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#1e3a5f] to-[#2a4f7a] flex items-center justify-center flex-shrink-0">
              <Bot className="w-4 h-4 text-primary" />
            </div>
            <div className="bg-white border border-border/40 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
              <div className="flex gap-1 items-center h-5">
                <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="mt-3 flex gap-2 items-end">
        <Input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
          placeholder="Ask about lesson planning, quizzes, exam strategies..."
          className="flex-1 rounded-xl border-border shadow-sm"
          disabled={loading}
        />
        <Button
          onClick={() => sendMessage()}
          disabled={loading || !input.trim()}
          className="bg-primary hover:bg-primary/90 rounded-xl h-9 px-4"
        >
          <Send className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}