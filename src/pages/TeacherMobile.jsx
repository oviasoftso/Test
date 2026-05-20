import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { CheckCircle2, Clock, AlertTriangle, LogIn, LogOut, ChevronRight, Megaphone, Calendar } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Badge } from '@/components/ui/badge';

const priorityColors = {
  low: 'bg-muted text-muted-foreground',
  medium: 'bg-amber-50 text-amber-700',
  urgent: 'bg-red-50 text-red-600',
};

export default function TeacherMobile() {
  const [user, setUser] = useState(null);
  const queryClient = useQueryClient();
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => db.entities.Task.list('-created_date', 50),
  });

  const { data: attendance = [] } = useQuery({
    queryKey: ['attendance'],
    queryFn: () => db.entities.AttendanceLog.list('-created_date', 50),
  });

  const { data: announcements = [] } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => db.entities.Announcement.list('-created_date', 3),
  });

  const { data: events = [] } = useQuery({
    queryKey: ['calendar-events'],
    queryFn: () => db.entities.CalendarEvent.list('date', 30),
  });

  const myTasks = tasks.filter(t => t.assigned_to_ids?.includes(user?.id));
  const pendingTasks = myTasks.filter(t => t.status !== 'completed');
  const urgentTasks = myTasks.filter(t => t.priority === 'urgent' && t.status !== 'completed');
  const myTodayLog = attendance.find(l => l.teacher_id === user?.id && l.date === todayStr);

  const upcomingEvents = events.filter(e => e.date >= todayStr).slice(0, 3);

  const handleCheckIn = async () => {
    const now = format(new Date(), 'HH:mm');
    const isLate = new Date().getHours() >= 8;
    if (myTodayLog && !myTodayLog.check_out_time) {
      await db.entities.AttendanceLog.update(myTodayLog.id, { check_out_time: now });
    } else if (!myTodayLog) {
      await db.entities.AttendanceLog.create({
        teacher_id: user.id, teacher_name: user.full_name,
        date: todayStr, check_in_time: now, status: isLate ? 'late' : 'present'
      });
    }
    queryClient.invalidateQueries({ queryKey: ['attendance'] });
  };

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className="space-y-5 pb-4">
      {/* Greeting Card */}
      <div className="bg-gradient-to-br from-[#1e3a5f] to-[#2a4f7a] rounded-2xl p-5 text-white mx-1">
        <p className="text-white/60 text-sm">{greeting()},</p>
        <h1 className="text-2xl font-bold mt-0.5">{user?.full_name?.split(' ')[0] || 'Teacher'}</h1>
        <p className="text-white/50 text-xs mt-1">{format(new Date(), 'EEEE, MMMM d')}</p>

        {urgentTasks.length > 0 && (
          <div className="mt-3 flex items-center gap-2 bg-red-500/20 rounded-xl px-3 py-2">
            <AlertTriangle className="w-4 h-4 text-red-300 flex-shrink-0" />
            <span className="text-xs text-red-200">{urgentTasks.length} urgent task{urgentTasks.length > 1 ? 's' : ''} need attention</span>
          </div>
        )}
      </div>

      {/* Check-in Card */}
      <button
        onClick={handleCheckIn}
        disabled={myTodayLog?.check_out_time}
        className="w-full mx-0"
      >
        <div className={`rounded-2xl p-5 flex items-center justify-between mx-1 active:scale-[0.98] transition-transform ${
          myTodayLog?.check_out_time
            ? 'bg-muted'
            : myTodayLog
            ? 'bg-red-50 border-2 border-red-200'
            : 'bg-primary/10 border-2 border-[#c5a84a]/30'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
              myTodayLog?.check_out_time ? 'bg-muted' : myTodayLog ? 'bg-red-100' : 'bg-primary/20'
            }`}>
              {myTodayLog?.check_out_time
                ? <CheckCircle2 className="w-6 h-6 text-muted-foreground" />
                : myTodayLog
                ? <LogOut className="w-6 h-6 text-red-500" />
                : <LogIn className="w-6 h-6 text-primary" />
              }
            </div>
            <div className="text-left">
              <p className="font-semibold text-foreground">
                {myTodayLog?.check_out_time ? 'Signed out' : myTodayLog ? 'Tap to Sign Out' : 'Tap to Sign In'}
              </p>
              <p className="text-xs text-muted-foreground">
                {myTodayLog?.check_in_time ? `In: ${myTodayLog.check_in_time}` : 'Not yet checked in'}
                {myTodayLog?.check_out_time ? ` · Out: ${myTodayLog.check_out_time}` : ''}
              </p>
            </div>
          </div>
          {!myTodayLog?.check_out_time && (
            <ChevronRight className="w-5 h-5 text-muted-foreground" />
          )}
        </div>
      </button>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 gap-3 px-1">
        <Link to={createPageUrl('Tasks')}>
          <div className="bg-white rounded-2xl p-4 shadow-sm active:scale-[0.97] transition-transform">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground font-medium">PENDING TASKS</span>
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Clock className="w-4 h-4 text-foreground" />
              </div>
            </div>
            <p className="text-3xl font-bold text-foreground">{pendingTasks.length}</p>
          </div>
        </Link>
        <Link to={createPageUrl('Timetable')}>
          <div className="bg-white rounded-2xl p-4 shadow-sm active:scale-[0.97] transition-transform">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground font-medium">UPCOMING</span>
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Calendar className="w-4 h-4 text-primary" />
              </div>
            </div>
            <p className="text-3xl font-bold text-foreground">{upcomingEvents.length}</p>
          </div>
        </Link>
      </div>

      {/* My Tasks */}
      {pendingTasks.length > 0 && (
        <section className="px-1">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-foreground">My Tasks</h2>
            <Link to={createPageUrl('Tasks')} className="text-xs text-primary font-medium">See all</Link>
          </div>
          <div className="space-y-2">
            {pendingTasks.slice(0, 3).map(task => (
              <Link key={task.id} to={createPageUrl('Tasks')}>
                <div className="bg-white rounded-2xl p-4 shadow-sm flex items-center gap-3 active:scale-[0.98] transition-transform mb-2">
                  <div className={`w-1 h-10 rounded-full flex-shrink-0 ${
                    task.priority === 'urgent' ? 'bg-red-400' : task.priority === 'medium' ? 'bg-amber-400' : 'bg-muted'
                  }`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{task.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {task.deadline ? format(new Date(task.deadline), 'MMM d') : 'No deadline'}
                    </p>
                  </div>
                  <Badge className={priorityColors[task.priority]}>{task.priority}</Badge>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Announcements */}
      {announcements.length > 0 && (
        <section className="px-1">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-foreground">Announcements</h2>
            <Link to={createPageUrl('Announcements')} className="text-xs text-primary font-medium">See all</Link>
          </div>
          <div className="space-y-2">
            {announcements.map(a => (
              <div key={a.id} className="bg-white rounded-2xl p-4 shadow-sm">
                <div className="flex gap-2 items-center mb-1">
                  <Megaphone className="w-3.5 h-3.5 text-primary" />
                  <span className="text-xs font-semibold text-foreground">{a.title}</span>
                  {a.priority === 'urgent' && <Badge className="bg-red-50 text-red-600 text-[10px] ml-auto">Urgent</Badge>}
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">{a.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Events */}
      {upcomingEvents.length > 0 && (
        <section className="px-1">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-foreground">Upcoming Events</h2>
            <Link to={createPageUrl('SchoolCalendar')} className="text-xs text-primary font-medium">Calendar</Link>
          </div>
          <div className="space-y-2">
            {upcomingEvents.map(e => (
              <div key={e.id} className="bg-white rounded-2xl p-4 shadow-sm flex items-center gap-4">
                <div className="text-center min-w-[40px]">
                  <div className="text-xl font-bold text-foreground">{format(new Date(e.date), 'd')}</div>
                  <div className="text-[10px] text-muted-foreground uppercase">{format(new Date(e.date), 'MMM')}</div>
                </div>
                <div className="w-px h-10 bg-muted" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">{e.title}</p>
                  <p className="text-xs text-muted-foreground capitalize">{e.type}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}