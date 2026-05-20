import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BookOpen, GraduationCap, Trophy, Calendar, Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import LessonTimetable from '@/components/timetable/LessonTimetable';
import ExamTimetable from '@/components/timetable/ExamTimetable';
import SportsTimetable from '@/components/timetable/SportsTimetable';
import CustomEventTimetable from '@/components/timetable/CustomEventTimetable';
import AIAssistantPanel from '@/components/timetable/AIAssistantPanel';

export default function Timetable() {
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState('lesson');
  const [aiOpen, setAiOpen] = useState(false);

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const canEdit = user?.role === 'secretary' || user?.role === 'admin';

  return (
    <div className="space-y-4 relative">
      {/* Mode Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Tabs value={mode} onValueChange={setMode}>
          <TabsList className="bg-white border border-border shadow-sm">
            <TabsTrigger value="lesson" className="flex items-center gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-white">
              <BookOpen className="w-3.5 h-3.5" /> Lessons
            </TabsTrigger>
            <TabsTrigger value="exam" className="flex items-center gap-1.5 data-[state=active]:bg-red-600 data-[state=active]:text-white">
              <GraduationCap className="w-3.5 h-3.5" /> Exams
            </TabsTrigger>
            <TabsTrigger value="sports" className="flex items-center gap-1.5 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
              <Trophy className="w-3.5 h-3.5" /> Sports
            </TabsTrigger>
            <TabsTrigger value="custom" className="flex items-center gap-1.5 data-[state=active]:bg-purple-600 data-[state=active]:text-white">
              <Calendar className="w-3.5 h-3.5" /> Custom
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Button
          onClick={() => setAiOpen(true)}
          className="bg-gradient-to-r from-[#c5a84a] to-amber-500 text-foreground font-semibold shadow-sm"
          size="sm"
        >
          <Bot className="w-4 h-4 mr-1.5" /> AI Assistant
        </Button>
      </div>

      {/* Mode Views */}
      {mode === 'lesson' && <LessonTimetable user={user} canEdit={canEdit} />}
      {mode === 'exam' && <ExamTimetable user={user} canEdit={canEdit} />}
      {mode === 'sports' && <SportsTimetable user={user} canEdit={canEdit} />}
      {mode === 'custom' && <CustomEventTimetable user={user} canEdit={canEdit} />}

      {/* AI Assistant Panel */}
      <AIAssistantPanel open={aiOpen} onClose={() => setAiOpen(false)} currentMode={mode} />
    </div>
  );
}