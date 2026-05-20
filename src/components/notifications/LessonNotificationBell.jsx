import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BookOpen, X, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const PERIODS = [
  { num: 1, start: '7:30', end: '8:10' }, { num: 2, start: '8:10', end: '8:50' },
  { num: 3, start: '8:50', end: '9:30' }, { num: 4, start: '9:50', end: '10:30' },
  { num: 5, start: '10:30', end: '11:10' }, { num: 6, start: '11:10', end: '11:50' },
  { num: 7, start: '12:30', end: '13:10' }, { num: 8, start: '13:10', end: '13:50' },
  { num: 9, start: '13:50', end: '14:30' }, { num: 10, start: '14:30', end: '15:10' },
];

export default function LessonNotificationBell({ user }) {
  const [open, setOpen] = useState(false);
  const [currentPeriod, setCurrentPeriod] = useState(null);
  const [nextPeriod, setNextPeriod] = useState(null);
  const queryClient = useQueryClient();

  const { data: notifications = [] } = useQuery({
    queryKey: ['lesson-notifications', user?.id],
    queryFn: () => user?.id ? db.entities.LessonNotification.filter({ teacher_id: user.id, is_read: false }, '-created_date', 20) : [],
    enabled: !!user?.id,
    refetchInterval: 60000,
  });

  const { data: slots = [] } = useQuery({
    queryKey: ['timetable'],
    queryFn: () => db.entities.TimetableSlot.list('-created_date', 500),
  });

  useEffect(() => {
    if (!user?.id || !slots.length) return;
    const now = new Date();
    const dayName = DAYS[now.getDay()];
    const timeStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    const teacherSlots = slots.filter(s => (s.timetable_type === 'lesson' || !s.timetable_type) && s.teacher_id === user.id && s.day === dayName);
    let curr = null, nxt = null;
    PERIODS.forEach(p => {
      const slot = teacherSlots.find(s => s.period === p.num);
      if (slot && timeStr >= p.start && timeStr < p.end) curr = { ...slot, ...p };
      if (!nxt && slot && timeStr < p.start) nxt = { ...slot, ...p };
    });
    setCurrentPeriod(curr);
    setNextPeriod(nxt);
  }, [slots, user]);

  const markAllRead = async () => {
    for (const n of notifications) {
      await db.entities.LessonNotification.update(n.id, { is_read: true });
    }
    queryClient.invalidateQueries({ queryKey: ['lesson-notifications', user?.id] });
  };

  if (!user || user.role !== 'teacher') return null;

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="relative p-2 rounded-xl hover:bg-muted transition-colors">
        <Bell className="w-[16px] h-[16px] text-muted-foreground" />
        {notifications.length > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center min-w-[16px] min-h-[16px]">
            {notifications.length}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-10 w-80 bg-card rounded-2xl shadow-xl border border-border/40 z-50 overflow-hidden">
            <div className="bg-gradient-to-r from-indigo-600 to-indigo-500 text-white p-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Lesson Notifications</h3>
                <p className="text-xs text-white/60">{format(new Date(), 'EEEE, MMMM d')}</p>
              </div>
              <button onClick={() => setOpen(false)} className="p-1 hover:bg-white/10 rounded-lg"><X className="w-4 h-4" /></button>
            </div>

            {currentPeriod && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-900/15 border-b border-emerald-100 dark:border-emerald-800/30">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">NOW — Period {currentPeriod.num}</span>
                </div>
                <p className="text-sm font-bold text-foreground">{currentPeriod.subject}</p>
                <p className="text-xs text-muted-foreground">{currentPeriod.class_name} · {currentPeriod.room || 'Room TBA'} · {currentPeriod.start}–{currentPeriod.end}</p>
              </div>
            )}

            {nextPeriod && (
              <div className="p-3 bg-amber-50 dark:bg-amber-900/15 border-b border-amber-100 dark:border-amber-800/30">
                <div className="flex items-center gap-2 mb-1">
                  <ChevronRight className="w-3 h-3 text-amber-600" />
                  <span className="text-xs font-bold text-amber-700 dark:text-amber-400">NEXT — Period {nextPeriod.num} at {nextPeriod.start}</span>
                </div>
                <p className="text-sm font-bold text-foreground">{nextPeriod.subject}</p>
                <p className="text-xs text-muted-foreground">{nextPeriod.class_name} · {nextPeriod.room || 'Room TBA'}</p>
              </div>
            )}

            <div className="max-h-60 overflow-y-auto">
              {notifications.length === 0 && !currentPeriod && !nextPeriod && (
                <div className="p-6 text-center text-muted-foreground">
                  <Bell className="w-8 h-8 mx-auto mb-2 opacity-20" />
                  <p className="text-xs">No new notifications</p>
                </div>
              )}
              {notifications.map(n => (
                <div key={n.id} className="p-3 border-b border-border/30 hover:bg-muted/40 transition-colors">
                  <div className="flex items-start gap-2">
                    <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <BookOpen className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-bold text-foreground">Period {n.period} — {n.subject}</p>
                      <p className="text-xs text-muted-foreground">{n.class_name} · {n.room || 'TBA'}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {notifications.length > 0 && (
              <div className="p-3 border-t border-border/30">
                <button onClick={markAllRead} className="w-full text-xs text-primary hover:underline">Mark all as read</button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
