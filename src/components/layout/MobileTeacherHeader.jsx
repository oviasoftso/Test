import { db } from '@/api/base44Client';
import React from 'react';
import { Bell, LogOut, ChevronLeft } from 'lucide-react';

export default function MobileTeacherHeader({ user, pageTitle, showBack = false }) {
  return (
    <header className="sticky top-0 z-40 bg-card/80 backdrop-blur-xl border-b border-border/40 px-4 pt-safe-top md:hidden">
      <div className="flex items-center justify-between h-14">
        <div className="flex items-center gap-3">
          {showBack ? (
            <button onClick={() => window.history.back()} className="p-2 -ml-2 rounded-xl active:bg-muted transition-colors">
              <ChevronLeft className="w-5 h-5" />
            </button>
          ) : (
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-white font-bold text-sm">
              {user?.full_name?.[0]?.toUpperCase() || 'M'}
            </div>
          )}
          <span className="text-base font-semibold tracking-tight">{pageTitle}</span>
        </div>
        <div className="flex items-center gap-1">
          <button className="p-2 rounded-xl active:bg-muted transition-colors">
            <Bell className="w-5 h-5 text-muted-foreground" />
          </button>
          <button className="p-2 rounded-xl active:bg-muted transition-colors" onClick={() => db.auth.logout()}>
            <LogOut className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>
      </div>
    </header>
  );
}
