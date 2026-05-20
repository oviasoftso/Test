import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { format } from 'date-fns';
import { Calendar, BookOpen, Users, Star, Flag, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const typeConfig = {
  exam:     { icon: BookOpen, color: 'text-rose-500',     bg: 'bg-rose-50 dark:bg-rose-900/20',        label: 'Exam' },
  meeting:  { icon: Users,    color: 'text-blue-500',     bg: 'bg-blue-50 dark:bg-blue-900/20',        label: 'Meeting' },
  holiday:  { icon: Star,     color: 'text-emerald-500',  bg: 'bg-emerald-50 dark:bg-emerald-900/20',  label: 'Holiday' },
  event:    { icon: Flag,     color: 'text-primary',      bg: 'bg-primary/10',                          label: 'Event' },
  deadline: { icon: Calendar, color: 'text-violet-500',   bg: 'bg-violet-50 dark:bg-violet-900/20',    label: 'Deadline' },
};

const monthColors = [
  'bg-gradient-to-br from-indigo-500 to-indigo-600',
  'bg-gradient-to-br from-emerald-500 to-emerald-600',
  'bg-gradient-to-br from-violet-500 to-violet-600',
  'bg-gradient-to-br from-amber-500 to-amber-600',
  'bg-gradient-to-br from-rose-500 to-rose-600',
];

export default function UpcomingEvents({ events }) {
  const items = events.slice(0, 5);
  return (
    <Card className="border-border/40 shadow-sm rounded-2xl overflow-hidden">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-[15px] font-semibold tracking-tight">Upcoming Events</CardTitle>
        <Link to="/SchoolCalendar" className="text-xs text-primary font-semibold hover:underline flex items-center gap-1">
          Calendar <ArrowRight className="w-3 h-3" />
        </Link>
      </CardHeader>
      <CardContent className="space-y-1 pt-1">
        {items.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">No upcoming events</p>
        )}
        {items.map((event, i) => {
          const cfg = typeConfig[event.type] || typeConfig.event;
          const Icon = cfg.icon;
          const d = new Date(event.date);
          return (
            <div key={event.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/40 transition-colors duration-200">
              <div className={`shrink-0 w-11 rounded-xl text-center py-1.5 ${monthColors[i % monthColors.length]} text-white shadow-sm`}>
                <p className="text-[10px] font-medium leading-none uppercase opacity-80">{format(d, 'MMM')}</p>
                <p className="text-lg font-bold leading-tight">{format(d, 'd')}</p>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-foreground truncate">{event.title}</p>
                <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${cfg.color}`}>
                  <Icon className="w-3 h-3" />{cfg.label}
                </span>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
