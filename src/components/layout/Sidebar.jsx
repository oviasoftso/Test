import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import {
  LayoutDashboard, ClipboardList, Calendar, BookOpen,
  Wrench, MessageSquare, Users, Clock,
  FileText, ChevronLeft, ChevronRight,
  Megaphone, BarChart3, Zap, Home, Brain, Bot, UserX,
  Activity, ShieldAlert, CalendarDays, GraduationCap
} from 'lucide-react';
import { cn } from '@/lib/utils';

const adminMenu = [
  {
    group: 'Core',
    items: [
      { name: 'Dashboard',        icon: LayoutDashboard, page: 'Dashboard' },
      { name: 'Tasks',            icon: ClipboardList,   page: 'Tasks' },
      { name: 'Messages',         icon: MessageSquare,   page: 'Messages' },
      { name: 'Calendar',         icon: Calendar,        page: 'SchoolCalendar' },
      { name: 'Announcements',    icon: Megaphone,       page: 'Announcements' },
    ],
  },
  {
    group: 'Academic',
    items: [
      { name: 'Timetable',        icon: BookOpen,        page: 'Timetable' },
      { name: 'Classes',          icon: GraduationCap,   page: 'Classes' },
      { name: 'Timetable Intel',  icon: Brain,           page: 'TimetableIntelligence' },
      { name: 'Event Scheduler',  icon: Zap,             page: 'EventScheduler' },
    ],
  },
  {
    group: 'People',
    items: [
      { name: 'Staff',            icon: Users,           page: 'Staff' },
      { name: 'Attendance',       icon: Clock,           page: 'Attendance' },
      { name: 'Leave Requests',   icon: FileText,        page: 'LeaveRequests' },
      { name: 'Substitute',       icon: UserX,           page: 'SubstituteFinder' },
    ],
  },
  {
    group: 'Operations',
    items: [
      { name: 'Boarding',         icon: Home,            page: 'Boarding' },
      { name: 'Equipment',        icon: Wrench,          page: 'Equipment' },
      { name: 'Analytics',        icon: BarChart3,       page: 'Analytics' },
      { name: 'School Pulse',     icon: Activity,        page: 'SchoolPulse' },
    ],
  },
  {
    group: 'Intelligence',
    items: [
      { name: 'AI Assistant',     icon: Bot,             page: 'AIAssistant' },
      { name: 'At-Risk Radar',    icon: ShieldAlert,     page: 'AtRiskRadar' },
      { name: 'PT Consultation',  icon: Users,           page: 'ReportWriter' },
      { name: 'Daily Planner',    icon: CalendarDays,    page: 'DailyPlanner' },
    ],
  },
];

const secretaryMenu = [
  {
    group: 'Core',
    items: [
      { name: 'Dashboard',        icon: LayoutDashboard, page: 'Dashboard' },
      { name: 'Tasks',            icon: ClipboardList,   page: 'Tasks' },
      { name: 'Messages',         icon: MessageSquare,   page: 'Messages' },
      { name: 'Calendar',         icon: Calendar,        page: 'SchoolCalendar' },
      { name: 'Announcements',    icon: Megaphone,       page: 'Announcements' },
    ],
  },
  {
    group: 'Academic',
    items: [
      { name: 'Timetable',        icon: BookOpen,        page: 'Timetable' },
      { name: 'Classes',          icon: GraduationCap,   page: 'Classes' },
      { name: 'Event Scheduler',  icon: Zap,             page: 'EventScheduler' },
    ],
  },
  {
    group: 'People',
    items: [
      { name: 'Staff',            icon: Users,           page: 'Staff' },
      { name: 'Attendance',       icon: Clock,           page: 'Attendance' },
      { name: 'Leave Requests',   icon: FileText,        page: 'LeaveRequests' },
      { name: 'Substitute',       icon: UserX,           page: 'SubstituteFinder' },
    ],
  },
  {
    group: 'Operations',
    items: [
      { name: 'Boarding',         icon: Home,            page: 'Boarding' },
      { name: 'Equipment',        icon: Wrench,          page: 'Equipment' },
      { name: 'School Pulse',     icon: Activity,        page: 'SchoolPulse' },
      { name: 'At-Risk Radar',    icon: ShieldAlert,     page: 'AtRiskRadar' },
    ],
  },
];

const teacherMenu = [
  {
    group: null,
    items: [
      { name: 'Home',             icon: LayoutDashboard, page: 'Dashboard' },
      { name: 'My Tasks',         icon: ClipboardList,   page: 'Tasks' },
      { name: 'Timetable',        icon: BookOpen,        page: 'Timetable' },
      { name: 'Messages',         icon: MessageSquare,   page: 'Messages' },
      { name: 'Calendar',         icon: Calendar,        page: 'SchoolCalendar' },
      { name: 'Events',           icon: Zap,             page: 'EventScheduler' },
      { name: 'Leave Request',    icon: FileText,        page: 'LeaveRequests' },
      { name: 'Announcements',    icon: Megaphone,       page: 'Announcements' },
      { name: 'Equipment',        icon: Wrench,          page: 'Equipment' },
      { name: 'AI Assistant',     icon: Bot,             page: 'AIAssistant' },
      { name: 'School Pulse',     icon: Activity,        page: 'SchoolPulse' },
      { name: 'PT Consultation',  icon: Users,           page: 'ReportWriter' },
      { name: 'Daily Planner',    icon: CalendarDays,    page: 'DailyPlanner' },
    ],
  },
];

const accountantMenu = [
  {
    group: null,
    items: [
      { name: 'Dashboard',        icon: LayoutDashboard, page: 'Dashboard' },
      { name: 'Equipment',        icon: Wrench,          page: 'Equipment' },
      { name: 'Messages',         icon: MessageSquare,   page: 'Messages' },
      { name: 'Calendar',         icon: Calendar,        page: 'SchoolCalendar' },
      { name: 'Announcements',    icon: Megaphone,       page: 'Announcements' },
    ],
  },
];

const menuMap = {
  admin: adminMenu,
  secretary: secretaryMenu,
  teacher: teacherMenu,
  head_accountant: accountantMenu,
};

const LogoMark = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="28" height="28" rx="8" fill="url(#logo-grad)" />
    <path d="M7 20V8l7 5 7-5v12l-7-4-7 4z" fill="white" opacity="0.95" />
    <defs>
      <linearGradient id="logo-grad" x1="0" y1="0" x2="28" y2="28">
        <stop stopColor="#6366f1" />
        <stop offset="1" stopColor="#818cf8" />
      </linearGradient>
    </defs>
  </svg>
);

export default function Sidebar({ user, currentPage, collapsed, onToggle }) {
  const role = user?.role || 'teacher';
  const groups = menuMap[role] || menuMap.teacher;

  return (
    <aside className={cn(
      "fixed left-0 top-0 h-full z-40 flex flex-col",
      "transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
      "bg-[var(--sidebar-background)]",
      "border-r border-[var(--sidebar-border)]",
      collapsed ? "w-[68px]" : "w-[232px]"
    )}>

      {/* Header */}
      <div className={cn(
        "flex items-center h-[60px] border-b border-[var(--sidebar-border)]",
        collapsed ? "justify-center px-0" : "gap-3 px-5"
      )}>
        <div className="flex-shrink-0">
          <LogoMark />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <p className="text-[14px] font-bold text-white tracking-tight leading-none">Ovisware</p>
            <p className="text-[10px] text-white/30 mt-1 tracking-wider uppercase font-medium">School Intelligence</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 overflow-x-hidden">
        {groups.map((group, gi) => (
          <div key={gi} className={cn("mb-2", gi > 0 && "mt-1")}>
            {group.group && !collapsed && (
              <p className="px-5 pb-2 pt-2 text-[10px] font-semibold tracking-[0.12em] uppercase text-white/20 select-none">
                {group.group}
              </p>
            )}
            {group.group && collapsed && gi > 0 && (
              <div className="mx-4 my-2 h-px bg-white/[0.06]" />
            )}

            {group.items.map((item) => {
              const isActive = currentPage === item.page;
              return (
                <Link
                  key={item.page}
                  to={createPageUrl(item.page)}
                  title={collapsed ? item.name : undefined}
                  className={cn(
                    "relative flex items-center h-9 mx-2.5 px-3 rounded-lg text-[13px] font-medium",
                    "transition-all duration-200 ease-out group",
                    isActive
                      ? "bg-white/[0.09] text-white"
                      : "text-white/40 hover:text-white/75 hover:bg-white/[0.05]"
                  )}
                >
                  {isActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-primary" />
                  )}

                  <item.icon className={cn(
                    "flex-shrink-0 transition-colors duration-200",
                    collapsed ? "w-[19px] h-[19px]" : "w-[16px] h-[16px] mr-3",
                    isActive ? "text-primary" : ""
                  )} />

                  {!collapsed && (
                    <span className="truncate leading-none">{item.name}</span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t border-[var(--sidebar-border)] p-3">
        {!collapsed && user && (
          <div className="flex items-center gap-2.5 px-2 py-2 mb-2 rounded-lg">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0">
              {user.full_name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="overflow-hidden min-w-0">
              <p className="text-[12px] font-semibold text-white/80 truncate leading-none">{user.full_name}</p>
              <p className="text-[10px] text-white/25 mt-1 capitalize">{role.replace(/_/g, ' ')}</p>
            </div>
          </div>
        )}
        <button
          onClick={onToggle}
          className={cn(
            "w-full flex items-center justify-center h-8 rounded-lg",
            "text-white/25 hover:text-white/60 hover:bg-white/[0.05]",
            "transition-all duration-200"
          )}
        >
          {collapsed
            ? <ChevronRight className="w-4 h-4" />
            : <ChevronLeft  className="w-4 h-4" />
          }
        </button>
      </div>
    </aside>
  );
}
