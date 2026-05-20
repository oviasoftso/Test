import { db } from '@/api/base44Client';
import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ClipboardList, Wrench, CheckCircle2, AlertTriangle,
  Megaphone, BedDouble, Brain, ArrowRight,
  TrendingUp, ShieldCheck, Activity, Zap, UserX
} from 'lucide-react';
import StatCard from '../components/dashboard/StatCard';
import RecentTasks from '../components/dashboard/RecentTasks';
import UpcomingEvents from '../components/dashboard/UpcomingEvents';
import OperationsHeartbeat from '../components/dashboard/OperationsHeartbeat';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

function SectionHeading({ icon: Icon, label, action }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center">
          <Icon className="w-3.5 h-3.5 text-muted-foreground" />
        </div>
        <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-muted-foreground">
          {label}
        </span>
      </div>
      {action}
    </div>
  );
}

function MetricTile({ label, value, colorClass, borderClass }) {
  return (
    <div className={cn(
      'text-center py-4 px-3 rounded-2xl border bg-card card-hover',
      borderClass
    )}>
      <p className={cn('text-2xl font-extrabold tracking-tight leading-none', colorClass)}>{value}</p>
      <p className="text-[10px] text-muted-foreground mt-1.5 font-medium leading-tight">{label}</p>
    </div>
  );
}

const QUICK_LINKS = [
  { to: '/Timetable',             label: 'Timetable Studio',    sub: 'AI scheduling engine',      icon: Brain,       bg: 'bg-gradient-to-br from-indigo-500 to-indigo-600',   text: 'text-white',       sub2: 'text-white/50' },
  { to: '/TimetableIntelligence', label: 'Timetable Intel',     sub: 'Analytics & exports',       icon: TrendingUp,  bg: 'bg-gradient-to-br from-amber-400 to-amber-500',   text: 'text-amber-950',   sub2: 'text-amber-900/50' },
  { to: '/Boarding',              label: 'Boarding Manager',     sub: 'Dormitory operations',      icon: BedDouble,   bg: 'bg-gradient-to-br from-emerald-500 to-emerald-600', text: 'text-white',       sub2: 'text-white/50' },
  { to: '/AtRiskRadar',           label: 'At-Risk Radar',        sub: 'Early warning system',      icon: ShieldCheck, bg: 'bg-gradient-to-br from-rose-500 to-rose-600',    text: 'text-white',       sub2: 'text-white/50' },
  { to: '/SubstituteFinder',      label: 'Substitute Finder',    sub: 'Cover lesson planner',      icon: UserX,       bg: 'bg-gradient-to-br from-violet-500 to-violet-600',  text: 'text-white',       sub2: 'text-white/50' },
  { to: '/EventScheduler',        label: 'Event Scheduler',      sub: 'School events & programs',  icon: Zap,         bg: 'bg-gradient-to-br from-orange-500 to-orange-600',  text: 'text-white',       sub2: 'text-white/50' },
];

export default function Dashboard() {
  const [user, setUser] = useState(null);
  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: tasks         = [] } = useQuery({ queryKey: ['tasks'],              queryFn: () => db.entities.Task.list('-created_date', 50) });
  const { data: events        = [] } = useQuery({ queryKey: ['events'],             queryFn: () => db.entities.CalendarEvent.list('-date', 10) });
  const { data: equipment     = [] } = useQuery({ queryKey: ['equipment'],          queryFn: () => db.entities.EquipmentReport.list('-created_date', 50) });
  const { data: announcements = [] } = useQuery({ queryKey: ['announcements'],      queryFn: () => db.entities.Announcement.list('-created_date', 5) });
  const { data: attendance    = [] } = useQuery({ queryKey: ['attendance'],         queryFn: () => db.entities.AttendanceLog.list('-created_date', 50) });
  const { data: boarders      = [] } = useQuery({ queryKey: ['boarding-students'],  queryFn: () => db.entities.BoardingStudent.list('student_name', 200) });
  const { data: clinicActive  = [] } = useQuery({ queryKey: ['clinic-active'],      queryFn: () => db.entities.ClinicLog.filter({ status: 'active' }, '-date', 20) });

  const role    = user?.role || 'teacher';
  const isAdmin = role === 'admin' || role === 'secretary';

  const myTasks        = role === 'teacher' ? tasks.filter(t => t.assigned_to_ids?.includes(user?.id)) : tasks;
  const pendingTasks   = myTasks.filter(t => t.status === 'pending' || t.status === 'acknowledged').length;
  const completedTasks = myTasks.filter(t => t.status === 'completed').length;
  const urgentTasks    = myTasks.filter(t => t.priority === 'urgent' && t.status !== 'completed').length;
  const pendingReports = equipment.filter(e => e.status === 'submitted' || e.status === 'under_review').length;

  const today           = new Date().toISOString().split('T')[0];
  const todayAttendance = attendance.filter(a => a.date === today).length;
  const boardingPresent = boarders.filter(s => s.status === 'present').length;
  const boardingOnLeave = boarders.filter(s => s.status === 'on_leave').length;
  const boardingSick    = boarders.filter(s => s.status === 'sick').length + clinicActive.length;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.full_name?.split(' ')[0] || 'there';

  return (
    <div className="space-y-6 pb-10">

      {/* ── Hero Banner ──────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl animate-fade-up"
        style={{ background: 'linear-gradient(135deg, #312e81 0%, #4338ca 40%, #6366f1 100%)' }}>

        <div className="absolute top-0 right-0 w-72 h-full opacity-[0.06]"
          style={{ background: 'radial-gradient(ellipse at 80% 50%, #a78bfa, transparent 60%)' }} />
        <div className="absolute bottom-0 left-0 w-[240px] h-[240px] rounded-full bg-white/[0.03] -translate-x-1/2 translate-y-1/2 blur-3xl pointer-events-none" />

        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />

        <div className="relative p-6 md:p-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.1em] uppercase text-white/25 mb-2">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
              <h1 className="text-2xl md:text-[28px] font-bold text-white tracking-tight leading-tight">
                {greeting}, {firstName}
              </h1>
              <p className="text-[13px] text-white/35 mt-1 font-medium">
                Marist Brothers Dete — Ovisware Intelligence System
              </p>
            </div>

            {/* Alert chips */}
            <div className="flex flex-wrap gap-2">
              {urgentTasks > 0 && (
                <Link to="/Tasks" className="flex items-center gap-2 bg-white/10 border border-white/10 rounded-xl px-3 py-2 hover:bg-white/15 transition-colors backdrop-blur-sm">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-300" />
                  <span className="text-[12px] font-semibold text-rose-200">
                    {urgentTasks} urgent {urgentTasks === 1 ? 'task' : 'tasks'}
                  </span>
                </Link>
              )}
              {clinicActive.length > 0 && (
                <Link to="/Boarding" className="flex items-center gap-2 bg-white/10 border border-white/10 rounded-xl px-3 py-2 hover:bg-white/15 transition-colors backdrop-blur-sm">
                  <Activity className="w-3.5 h-3.5 text-orange-300" />
                  <span className="text-[12px] font-semibold text-orange-200">
                    {clinicActive.length} in clinic
                  </span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Stat Cards ───────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 stagger-children">
        <StatCard title="Pending Tasks"    value={pendingTasks}   icon={ClipboardList} color="blue"   subtitle={`${completedTasks} completed`} />
        <StatCard title="Urgent Tasks"     value={urgentTasks}    icon={AlertTriangle} color="red"    subtitle="Needs attention" />
        <StatCard title="Equipment"        value={pendingReports} icon={Wrench}        color="orange" subtitle="Pending review" />
        <StatCard title="Tasks Completed"  value={completedTasks} icon={CheckCircle2}  color="green"  subtitle="All time" />
      </div>

      {/* ── Boarding Overview ────────────────────────────── */}
      {isAdmin && boarders.length > 0 && (
        <div className="animate-fade-up" style={{ animationDelay: '80ms' }}>
          <SectionHeading
            icon={BedDouble}
            label="Boarding Overview"
            action={
              <Link to="/Boarding" className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:opacity-75 transition-opacity">
                Manage <ArrowRight className="w-3 h-3" />
              </Link>
            }
          />
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 stagger-children">
            <MetricTile label="Total Boarders"     value={boarders.length}    colorClass="text-foreground"          borderClass="border-border/40" />
            <MetricTile label="Present Tonight"    value={boardingPresent}    colorClass="text-emerald-600"         borderClass="border-emerald-200 dark:border-emerald-800/40" />
            <MetricTile label="On Leave"           value={boardingOnLeave}    colorClass="text-blue-600 dark:text-blue-400" borderClass="border-blue-200 dark:border-blue-800/40" />
            <MetricTile label="Sick / Clinic"      value={boardingSick}       colorClass="text-rose-600"            borderClass="border-rose-200 dark:border-rose-800/40" />
            <MetricTile label="Attendance Today"   value={todayAttendance}    colorClass="text-violet-600 dark:text-violet-400" borderClass="border-violet-200 dark:border-violet-800/40" />
          </div>
        </div>
      )}

      {/* ── Quick Actions ────────────────────────────────── */}
      {isAdmin && (
        <div className="animate-fade-up" style={{ animationDelay: '120ms' }}>
          <SectionHeading icon={Zap} label="Quick Actions" />
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 stagger-children">
            {QUICK_LINKS.map(({ to, label, sub, icon: Icon, bg, text, sub2 }) => (
              <Link
                key={to}
                to={to}
                className={cn(
                  'relative overflow-hidden p-4 rounded-2xl card-hover shimmer-container',
                  'shadow-md',
                  bg
                )}
              >
                <div className="absolute top-0 right-0 w-14 h-14 rounded-bl-[40px] bg-black/[0.06] pointer-events-none" />
                <div className={cn('w-8 h-8 rounded-xl bg-black/10 flex items-center justify-center mb-3', text)}>
                  <Icon className="w-4 h-4" />
                </div>
                <p className={cn('text-[12px] font-bold leading-snug', text)}>{label}</p>
                <p className={cn('text-[10px] mt-0.5 font-medium', sub2)}>{sub}</p>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* ── Operations + Tasks ───────────────────────────── */}
      {isAdmin && (
        <div className="grid lg:grid-cols-2 gap-4 animate-fade-up" style={{ animationDelay: '160ms' }}>
          <OperationsHeartbeat />
          <RecentTasks tasks={myTasks} />
        </div>
      )}

      {!isAdmin && (
        <div className="grid lg:grid-cols-2 gap-4 animate-fade-up" style={{ animationDelay: '120ms' }}>
          <RecentTasks tasks={myTasks} />
          <UpcomingEvents events={events} />
        </div>
      )}

      {isAdmin && <UpcomingEvents events={events} />}

      {/* ── Announcements ────────────────────────────────── */}
      {announcements.length > 0 && (
        <div className="animate-fade-up" style={{ animationDelay: '200ms' }}>
          <SectionHeading
            icon={Megaphone}
            label="Latest Announcements"
            action={
              <Link to="/Announcements" className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:opacity-75 transition-opacity">
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            }
          />
          <div className="grid md:grid-cols-2 gap-2.5 stagger-children">
            {announcements.map((a) => (
              <div key={a.id} className="surface p-4 card-hover">
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <h4 className="text-[13px] font-semibold text-foreground leading-snug">{a.title}</h4>
                  {a.priority === 'urgent' && (
                    <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400 border border-rose-100 dark:border-rose-800/30">
                      URGENT
                    </span>
                  )}
                  {a.priority === 'important' && (
                    <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400 border border-amber-100 dark:border-amber-800/30">
                      IMPORTANT
                    </span>
                  )}
                </div>
                <p className="text-[12px] text-muted-foreground line-clamp-2 leading-relaxed">{a.body}</p>
                {a.author_name && (
                  <p className="text-[10px] text-muted-foreground/50 mt-2 font-semibold tracking-wide uppercase">
                    {a.author_name}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
