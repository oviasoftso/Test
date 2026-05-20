import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { LayoutDashboard, ClipboardList, BookOpen, MessageSquare, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';

const teacherBottomNav = [
  { name: 'Home', icon: LayoutDashboard, page: 'Dashboard' },
  { name: 'Tasks', icon: ClipboardList, page: 'Tasks' },
  { name: 'Timetable', icon: BookOpen, page: 'Timetable' },
  { name: 'Messages', icon: MessageSquare, page: 'Messages' },
  { name: 'Calendar', icon: Calendar, page: 'SchoolCalendar' },
];

export default function MobileTeacherNav({ currentPage }) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/80 backdrop-blur-xl border-t border-border/40 md:hidden safe-area-pb">
      <div className="flex items-center justify-around px-2 py-1.5">
        {teacherBottomNav.map((item) => {
          const isActive = currentPage === item.page;
          return (
            <Link
              key={item.page}
              to={createPageUrl(item.page)}
              className={cn(
                'relative flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl transition-all min-w-[56px]',
                isActive
                  ? 'text-primary'
                  : 'text-muted-foreground/60'
              )}
            >
              <item.icon className={cn('w-5 h-5', isActive && 'stroke-[2.5px]')} />
              <span className={cn('text-[10px] font-medium', isActive ? 'text-primary' : 'text-muted-foreground/60')}>
                {item.name}
              </span>
              {isActive && (
                <div className="absolute -bottom-1.5 w-5 h-1 rounded-full bg-primary/30" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
