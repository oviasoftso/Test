import { db } from '@/api/base44Client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Bell, AlertTriangle, CheckCircle2,
  Heart, Zap, X, ClipboardList, FileText, Megaphone
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function SmartNotificationCentre({ user }) {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try { return JSON.parse(localStorage.getItem('dismissed_notifs') || '[]'); } catch { return []; }
  });

  const todayStr = new Date().toISOString().split('T')[0];

  const { data: tasks = [] } = useQuery({ queryKey: ['tasks'], queryFn: () => db.entities.Task.list('-created_date', 100) });
  const { data: leaves = [] } = useQuery({ queryKey: ['leaves'], queryFn: () => db.entities.LeaveRequest.filter({ status: 'pending' }, '-created_date', 20) });
  const { data: clinic = [] } = useQuery({ queryKey: ['clinic-logs'], queryFn: () => db.entities.ClinicLog.filter({ status: 'active' }, '-date', 20) });
  const { data: discipline = [] } = useQuery({ queryKey: ['discipline'], queryFn: () => db.entities.DisciplineLog.filter({ status: 'open' }, '-date', 20) });
  const { data: announcements = [] } = useQuery({ queryKey: ['announcements'], queryFn: () => db.entities.Announcement.list('-created_date', 5) });
  const { data: equipment = [] } = useQuery({ queryKey: ['equipment'], queryFn: () => db.entities.EquipmentReport.filter({ status: 'submitted' }, '-created_date', 20) });

  const isAdmin = user?.role === 'admin' || user?.role === 'secretary';
  const isTeacher = user?.role === 'teacher';

  const notifications = [];

  const myTasks = isTeacher ? tasks.filter(t => t.assigned_to_ids?.includes(user?.id)) : tasks;
  const overdueTasks = myTasks.filter(t => t.status !== 'completed' && t.deadline && new Date(t.deadline) < new Date());
  if (overdueTasks.length > 0) {
    notifications.push({ id: 'overdue_tasks', type: 'danger', icon: ClipboardList, title: `${overdueTasks.length} Overdue Task${overdueTasks.length > 1 ? 's' : ''}`, body: overdueTasks.slice(0, 2).map(t => t.title).join(', '), link: '/Tasks', time: overdueTasks[0]?.deadline });
  }

  const urgentTasks = myTasks.filter(t => t.priority === 'urgent' && t.status !== 'completed' && !overdueTasks.find(o => o.id === t.id));
  if (urgentTasks.length > 0) {
    notifications.push({ id: 'urgent_tasks', type: 'warning', icon: Zap, title: `${urgentTasks.length} Urgent Task${urgentTasks.length > 1 ? 's' : ''}`, body: urgentTasks.slice(0, 2).map(t => t.title).join(', '), link: '/Tasks', time: urgentTasks[0]?.created_date });
  }

  if (isTeacher) {
    const unacknowledged = myTasks.filter(t => t.require_acknowledgment && !t.acknowledged_by?.includes(user?.id) && t.status !== 'completed');
    if (unacknowledged.length > 0) {
      notifications.push({ id: 'unack_tasks', type: 'info', icon: CheckCircle2, title: `${unacknowledged.length} Task${unacknowledged.length > 1 ? 's' : ''} Need Acknowledgment`, body: unacknowledged[0]?.title, link: '/Tasks', time: unacknowledged[0]?.created_date });
    }
  }

  if (isAdmin && leaves.length > 0) {
    notifications.push({ id: 'pending_leaves', type: 'info', icon: FileText, title: `${leaves.length} Leave Request${leaves.length > 1 ? 's' : ''} Awaiting Approval`, body: leaves.slice(0, 2).map(l => l.teacher_name).join(', '), link: '/LeaveRequests', time: leaves[0]?.created_date });
  }

  if (isAdmin && clinic.length > 0) {
    const followUp = clinic.filter(c => c.follow_up_date && c.follow_up_date <= todayStr);
    if (followUp.length > 0) {
      notifications.push({ id: 'clinic_followup', type: 'warning', icon: Heart, title: `${followUp.length} Clinic Follow-up${followUp.length > 1 ? 's' : ''} Due Today`, body: followUp.map(c => c.student_name).slice(0, 2).join(', '), link: '/Boarding', time: todayStr });
    } else {
      notifications.push({ id: 'clinic_active', type: 'info', icon: Heart, title: `${clinic.length} Student${clinic.length > 1 ? 's' : ''} Currently in Clinic`, body: clinic.map(c => c.student_name).slice(0, 2).join(', '), link: '/Boarding', time: clinic[0]?.created_date });
    }
  }

  if (isAdmin) {
    const serious = discipline.filter(d => d.severity === 'serious');
    if (serious.length > 0) {
      notifications.push({ id: 'serious_discipline', type: 'danger', icon: AlertTriangle, title: `${serious.length} Serious Discipline Case${serious.length > 1 ? 's' : ''} Open`, body: serious.slice(0, 2).map(d => d.student_name).join(', '), link: '/Boarding', time: serious[0]?.created_date });
    }
  }

  if (isAdmin && equipment.length > 0) {
    notifications.push({ id: 'pending_equipment', type: 'info', icon: ClipboardList, title: `${equipment.length} Equipment Report${equipment.length > 1 ? 's' : ''} Pending Review`, body: equipment.slice(0, 2).map(e => e.title).join(', '), link: '/Equipment', time: equipment[0]?.created_date });
  }

  const urgentAnnouncements = announcements.filter(a => a.priority === 'urgent' && (a.visible_to === 'all' || (isAdmin && a.visible_to === 'admin_only') || a.visible_to === 'teachers'));
  if (urgentAnnouncements.length > 0) {
    notifications.push({ id: 'urgent_annc', type: 'danger', icon: Megaphone, title: `Urgent: ${urgentAnnouncements[0]?.title}`, body: urgentAnnouncements[0]?.body?.slice(0, 80) + '...', link: '/Announcements', time: urgentAnnouncements[0]?.created_date });
  }

  const visible = notifications.filter(n => !dismissed.includes(n.id));
  const count = visible.length;

  const dismiss = (id, e) => {
    e.preventDefault();
    e.stopPropagation();
    const newDismissed = [...dismissed, id];
    setDismissed(newDismissed);
    localStorage.setItem('dismissed_notifs', JSON.stringify(newDismissed));
  };

  const clearAll = () => {
    const newDismissed = [...dismissed, ...visible.map(n => n.id)];
    setDismissed(newDismissed);
    localStorage.setItem('dismissed_notifs', JSON.stringify(newDismissed));
    setOpen(false);
  };

  const typeStyles = {
    danger: { bg: 'bg-rose-50 dark:bg-rose-900/15 border-rose-100 dark:border-rose-800/30', icon: 'text-rose-500', title: 'text-rose-700 dark:text-rose-400', body: 'text-rose-500 dark:text-rose-400' },
    warning: { bg: 'bg-amber-50 dark:bg-amber-900/15 border-amber-100 dark:border-amber-800/30', icon: 'text-amber-500', title: 'text-amber-700 dark:text-amber-400', body: 'text-amber-500 dark:text-amber-400' },
    info: { bg: 'bg-blue-50 dark:bg-blue-900/15 border-blue-100 dark:border-blue-800/30', icon: 'text-blue-500', title: 'text-blue-700 dark:text-blue-400', body: 'text-blue-500 dark:text-blue-400' },
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative w-9 h-9 rounded-xl hover:bg-muted flex items-center justify-center transition-all"
      >
        <Bell className="w-[16px] h-[16px] text-muted-foreground" />
        {count > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 w-80 bg-card rounded-2xl shadow-xl border border-border/40 z-50 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border/30">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-primary" />
                <span className="font-bold text-sm text-foreground">Notifications</span>
                {count > 0 && <Badge className="text-[10px] bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400">{count}</Badge>}
              </div>
              {count > 0 && (
                <Button variant="ghost" size="sm" className="text-xs h-7 text-muted-foreground hover:text-foreground" onClick={clearAll}>
                  Clear all
                </Button>
              )}
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-border/20">
              {visible.length === 0 ? (
                <div className="text-center py-10">
                  <CheckCircle2 className="w-8 h-8 text-emerald-300 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground font-medium">All clear!</p>
                  <p className="text-xs text-muted-foreground/60">No active notifications</p>
                </div>
              ) : (
                visible.map(notif => {
                  const s = typeStyles[notif.type];
                  return (
                    <Link key={notif.id} to={notif.link} onClick={() => setOpen(false)} className={`flex items-start gap-3 px-4 py-3 hover:bg-muted/40 transition-colors group relative`}>
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${s.bg} border`}>
                        <notif.icon className={`w-4 h-4 ${s.icon}`} />
                      </div>
                      <div className="flex-1 min-w-0 pr-6">
                        <p className={`text-xs font-bold leading-snug ${s.title}`}>{notif.title}</p>
                        {notif.body && <p className={`text-[10px] mt-0.5 truncate ${s.body} opacity-80`}>{notif.body}</p>}
                        {notif.time && <p className="text-[10px] text-muted-foreground/40 mt-0.5">{timeAgo(notif.time)}</p>}
                      </div>
                      <button onClick={(e) => dismiss(notif.id, e)} className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 w-5 h-5 rounded-full hover:bg-muted flex items-center justify-center transition-all">
                        <X className="w-3 h-3 text-muted-foreground" />
                      </button>
                    </Link>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-border/30 bg-muted/30">
              <p className="text-[10px] text-muted-foreground/50 text-center">
                Smart alerts · Auto-refreshed · Click to navigate
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
