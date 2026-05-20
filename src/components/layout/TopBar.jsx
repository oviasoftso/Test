import { db } from '@/api/base44Client';
import React from 'react';
import { LogOut, Menu, Moon, Sun } from 'lucide-react';
import LessonNotificationBell from '@/components/notifications/LessonNotificationBell';
import SmartNotificationCentre from '@/components/notifications/SmartNotificationCentre';
import { cn } from '@/lib/utils';

function IconBtn({ onClick, title, className, children }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={cn(
        "w-9 h-9 flex items-center justify-center rounded-xl",
        "text-muted-foreground hover:text-foreground hover:bg-muted/60",
        "transition-all duration-200",
        className
      )}
    >
      {children}
    </button>
  );
}

export default function TopBar({ user, pageTitle, onMobileMenuToggle, darkMode, onToggleDark }) {
  return (
    <header className="h-[60px] glass border-b border-border/40 flex items-center justify-between px-5 sticky top-0 z-30">

      <div className="flex items-center gap-3">
        <button
          onClick={onMobileMenuToggle}
          className="md:hidden w-9 h-9 flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all duration-200"
        >
          <Menu className="w-[18px] h-[18px]" />
        </button>
        <h1 className="text-[15px] font-semibold text-foreground tracking-tight">{pageTitle}</h1>
      </div>

      <div className="flex items-center gap-1">
        <LessonNotificationBell user={user} />
        <SmartNotificationCentre user={user} />

        <IconBtn
          onClick={onToggleDark}
          title={darkMode ? 'Light mode' : 'Dark mode'}
        >
          {darkMode
            ? <Sun  className="w-[16px] h-[16px] text-amber-400" />
            : <Moon className="w-[16px] h-[16px]" />
          }
        </IconBtn>

        <IconBtn
          onClick={() => db.auth.logout()}
          title="Sign out"
          className="hover:text-destructive hover:bg-destructive/8"
        >
          <LogOut className="w-[16px] h-[16px]" />
        </IconBtn>
      </div>
    </header>
  );
}
