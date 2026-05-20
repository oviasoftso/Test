import React, { useState, useEffect } from 'react';
import { db } from '@/api/base44Client';
import Sidebar from './components/layout/Sidebar';
import TopBar from './components/layout/TopBar';
import MobileTeacherNav from './components/layout/MobileTeacherNav';
import MobileTeacherHeader from './components/layout/MobileTeacherHeader';

const pageTitles = {
  Dashboard: 'Dashboard',
  Tasks: 'My Tasks',
  Timetable: 'Timetable Studio',
  Classes: 'Class Structure',
  Equipment: 'Equipment & Quotations',
  Messages: 'Messages',
  SchoolCalendar: 'School Calendar',
  Attendance: 'Staff Attendance',
  LeaveRequests: 'Leave Requests',
  Announcements: 'Announcements',
  Analytics: 'Analytics',
  Staff: 'Staff Directory',
  EventScheduler: 'Event Scheduler',
  EventBuilder: 'New Event',
  EventDetail: 'Event Details',
  TeacherMobile: 'Home',
  Boarding: 'Boarding Manager',
  TimetableIntelligence: 'Timetable Intelligence',
  AtRiskRadar: 'At-Risk Radar',
  DailyPlanner: 'Daily Planner',
  AIAssistant: 'AI Assistant',
  SubstituteFinder: 'Substitute Finder',
  SchoolPulse: 'School Pulse',
  ReportWriter: 'PT Consultation',
};

export default function Layout({ children, currentPageName }) {
  const [user, setUser] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return (
        localStorage.getItem('theme') === 'dark' ||
        (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches)
      );
    }
    return false;
  });

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) { root.classList.add('dark'); localStorage.setItem('theme', 'dark'); }
    else          { root.classList.remove('dark'); localStorage.setItem('theme', 'light'); }
  }, [darkMode]);

  const pageTitle = pageTitles[currentPageName] || currentPageName;
  const isTeacher = user?.role === 'teacher';

  return (
    <div className="app-bg">
      {/* Desktop sidebar */}
      <div className="hidden md:block">
        <Sidebar
          user={user}
          currentPage={currentPageName}
          collapsed={collapsed}
          onToggle={() => setCollapsed(c => !c)}
        />
      </div>

      {/* Mobile: teacher has special PWA layout */}
      {isTeacher ? (
        <>
          <MobileTeacherHeader
            user={user}
            pageTitle={pageTitle}
            showBack={['EventDetail', 'EventBuilder'].includes(currentPageName)}
          />
          <main className="md:hidden p-4 pb-24 animate-fade-up">{children}</main>
          <MobileTeacherNav currentPage={currentPageName} />
        </>
      ) : (
        <>
          {/* Mobile overlay sidebar */}
          {mobileOpen && (
            <div className="md:hidden fixed inset-0 z-50">
              <div
                className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                onClick={() => setMobileOpen(false)}
              />
              <div className="relative z-10 animate-slide-left">
                <Sidebar
                  user={user}
                  currentPage={currentPageName}
                  collapsed={false}
                  onToggle={() => setMobileOpen(false)}
                />
              </div>
            </div>
          )}
          <div className="md:hidden">
            <TopBar
              user={user}
              pageTitle={pageTitle}
              onMobileMenuToggle={() => setMobileOpen(true)}
              darkMode={darkMode}
              onToggleDark={() => setDarkMode(d => !d)}
            />
            <main className="p-4 animate-fade-up">{children}</main>
          </div>
        </>
      )}

      {/* Desktop content area */}
      <div
        className="hidden md:block transition-[margin-left] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{ marginLeft: collapsed ? 68 : 232 }}
      >
        <TopBar
          user={user}
          pageTitle={pageTitle}
          onMobileMenuToggle={() => setMobileOpen(true)}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode(d => !d)}
        />
        <main className="p-6 animate-fade-up">{children}</main>
      </div>
    </div>
  );
}
