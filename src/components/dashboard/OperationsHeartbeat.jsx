import { db } from '@/api/base44Client';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity, AlertTriangle, CheckCircle2, Clock, Users, Heart, BookOpen, ArrowRight, Zap
} from 'lucide-react';

const PERIODS = [
  { num: 1, start: '7:30', end: '8:10' }, { num: 2, start: '8:10', end: '8:50' },
  { num: 3, start: '8:50', end: '9:30' }, { num: 4, start: '9:50', end: '10:30' },
  { num: 5, start: '10:30', end: '11:10' }, { num: 6, start: '11:10', end: '11:50' },
  { num: 7, start: '12:30', end: '13:10' }, { num: 8, start: '13:10', end: '13:50' },
  { num: 9, start: '13:50', end: '14:30' }, { num: 10, start: '14:30', end: '15:10' },
];

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function getCurrentPeriod() {
  const now = new Date();
  const h = now.getHours(), m = now.getMinutes();
  const totalMins = h * 60 + m;
  for (const p of PERIODS) {
    const [sh, sm] = p.start.split(':').map(Number);
    const [eh, em] = p.end.split(':').map(Number);
    if (totalMins >= sh * 60 + sm && totalMins < eh * 60 + em) return p;
  }
  return null;
}

export default function OperationsHeartbeat() {
  const today = DAYS[new Date().getDay()];
  const currentPeriod = getCurrentPeriod();
  const todayStr = new Date().toISOString().split('T')[0];

  const { data: slots = [] } = useQuery({ queryKey: ['timetable'], queryFn: () => db.entities.TimetableSlot.list('-created_date', 500) });
  const { data: attendance = [] } = useQuery({ queryKey: ['attendance'], queryFn: () => db.entities.AttendanceLog.list('-created_date', 50) });
  const { data: clinic = [] } = useQuery({ queryKey: ['clinic-logs'], queryFn: () => db.entities.ClinicLog.filter({ status: 'active' }, '-date', 20) });
  const { data: tasks = [] } = useQuery({ queryKey: ['tasks'], queryFn: () => db.entities.Task.list('-created_date', 50) });
  const { data: leaves = [] } = useQuery({ queryKey: ['leaves'], queryFn: () => db.entities.LeaveRequest.filter({ status: 'pending' }, '-created_date', 20) });
  const { data: discipline = [] } = useQuery({ queryKey: ['discipline'], queryFn: () => db.entities.DisciplineLog.filter({ status: 'open' }, '-date', 20) });

  const todayAttendance = attendance.filter(a => a.date === todayStr);
  const absentTeachers = todayAttendance.filter(a => a.status === 'absent');
  const latTeachers = todayAttendance.filter(a => a.status === 'late');

  const nowLessons = currentPeriod
    ? slots.filter(s => s.day === today && s.period === currentPeriod.num && (!s.timetable_type || s.timetable_type === 'lesson'))
    : [];

  const overdueTasks = tasks.filter(t => {
    if (t.status === 'completed') return false;
    if (!t.deadline) return false;
    return new Date(t.deadline) < new Date();
  });

  const urgentDiscipline = discipline.filter(d => d.severity === 'serious');

  const alerts = [
    absentTeachers.length > 0 && { type: 'warning', icon: Users, msg: `${absentTeachers.length} teacher${absentTeachers.length > 1 ? 's' : ''} absent today`, link: '/Attendance' },
    clinic.length > 0 && { type: 'warning', icon: Heart, msg: `${clinic.length} student${clinic.length > 1 ? 's' : ''} in clinic`, link: '/Boarding' },
    overdueTasks.length > 0 && { type: 'danger', icon: AlertTriangle, msg: `${overdueTasks.length} overdue task${overdueTasks.length > 1 ? 's' : ''}`, link: '/Tasks' },
    leaves.length > 0 && { type: 'info', icon: Clock, msg: `${leaves.length} leave request${leaves.length > 1 ? 's' : ''} pending`, link: '/LeaveRequests' },
    urgentDiscipline.length > 0 && { type: 'danger', icon: Zap, msg: `${urgentDiscipline.length} serious discipline case${urgentDiscipline.length > 1 ? 's' : ''}`, link: '/Boarding' },
  ].filter(Boolean);

  return (
    <div className="bg-card rounded-2xl border border-border/40 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-border/40 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[14px] font-semibold tracking-tight">Operations Heartbeat</span>
          </div>
          <span className="text-[11px] text-muted-foreground">Live · {new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
        <Activity className="w-4 h-4 text-muted-foreground/40" />
      </div>

      <div className="p-4 space-y-4">
        {/* Current lesson */}
        <div>
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
            {currentPeriod ? `Now — Period ${currentPeriod.num} (${currentPeriod.start}–${currentPeriod.end})` : 'No lesson in progress'}
          </p>
          {nowLessons.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {nowLessons.slice(0, 6).map((s, i) => (
                <div key={i} className="flex items-center gap-1.5 px-2.5 py-1.5 bg-primary/5 rounded-lg">
                  <BookOpen className="w-3 h-3 text-primary" />
                  <span className="text-xs font-semibold text-primary">{s.subject}</span>
                  <span className="text-[10px] text-muted-foreground">{s.class_name}</span>
                </div>
              ))}
              {nowLessons.length > 6 && <span className="text-xs text-muted-foreground self-center">+{nowLessons.length - 6} more</span>}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic">
              {today === 'Saturday' || today === 'Sunday' ? 'Weekend — no classes' : 'Between periods or school day ended'}
            </p>
          )}
        </div>

        {/* Alerts */}
        {alerts.length > 0 && (
          <div className="space-y-2">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Alerts</p>
            {alerts.map((alert, i) => (
              <Link key={i} to={alert.link} className={`flex items-center justify-between gap-2 p-2.5 rounded-xl transition-all hover:shadow-sm ${
                alert.type === 'danger' ? 'bg-rose-50 border border-rose-100 dark:bg-rose-900/15 dark:border-rose-800/30' :
                alert.type === 'warning' ? 'bg-amber-50 border border-amber-100 dark:bg-amber-900/15 dark:border-amber-800/30' :
                'bg-blue-50 border border-blue-100 dark:bg-blue-900/15 dark:border-blue-800/30'
              }`}>
                <div className="flex items-center gap-2">
                  <alert.icon className={`w-3.5 h-3.5 flex-shrink-0 ${
                    alert.type === 'danger' ? 'text-rose-500' :
                    alert.type === 'warning' ? 'text-amber-500' : 'text-blue-500'
                  }`} />
                  <span className={`text-xs font-medium ${
                    alert.type === 'danger' ? 'text-rose-700 dark:text-rose-300' :
                    alert.type === 'warning' ? 'text-amber-700 dark:text-amber-300' : 'text-blue-700 dark:text-blue-300'
                  }`}>{alert.msg}</span>
                </div>
                <ArrowRight className="w-3 h-3 text-muted-foreground/30" />
              </Link>
            ))}
          </div>
        )}

        {alerts.length === 0 && (
          <div className="flex items-center gap-2 p-3 bg-emerald-50 rounded-xl border border-emerald-100 dark:bg-emerald-900/15 dark:border-emerald-800/30">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">All systems clear — no active alerts</span>
          </div>
        )}

        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/40">
          <div className="text-center">
            <p className="text-xl font-extrabold text-foreground">{todayAttendance.length}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Checked in</p>
          </div>
          <div className="text-center">
            <p className={`text-xl font-extrabold ${absentTeachers.length > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>{absentTeachers.length}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Absent</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-extrabold text-amber-500">{latTeachers.length}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Late</p>
          </div>
        </div>
      </div>
    </div>
  );
}
