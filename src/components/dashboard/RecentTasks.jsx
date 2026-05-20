import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { Clock, AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const priorityStyles = {
  low: 'bg-muted text-muted-foreground',
  medium: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400',
  urgent: 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400',
};

const statusConfig = {
  pending:     { icon: Clock,         color: 'text-muted-foreground/50', dot: 'bg-muted-foreground/30' },
  acknowledged:{ icon: Clock,         color: 'text-blue-500',  dot: 'bg-blue-400' },
  in_progress: { icon: AlertTriangle, color: 'text-amber-500', dot: 'bg-amber-400' },
  completed:   { icon: CheckCircle2,  color: 'text-emerald-500',dot: 'bg-emerald-400' },
  overdue:     { icon: AlertTriangle, color: 'text-rose-500',   dot: 'bg-rose-400' },
};

export default function RecentTasks({ tasks }) {
  const items = tasks.slice(0, 5);
  return (
    <Card className="border-border/40 shadow-sm rounded-2xl overflow-hidden">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-[15px] font-semibold tracking-tight">Recent Tasks</CardTitle>
        <Link to="/Tasks" className="text-xs text-primary font-semibold hover:underline flex items-center gap-1">
          All tasks <ArrowRight className="w-3 h-3" />
        </Link>
      </CardHeader>
      <CardContent className="space-y-1 pt-1">
        {items.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">No tasks yet</p>
        )}
        {items.map((task) => {
          const cfg = statusConfig[task.status] || statusConfig.pending;
          return (
            <div key={task.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/40 transition-colors duration-200">
              <div className={`w-2 h-2 rounded-full shrink-0 ${cfg.dot}`} />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-foreground truncate">{task.title}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {task.deadline ? format(new Date(task.deadline), 'MMM d, yyyy') : 'No deadline'}
                </p>
              </div>
              <Badge variant="secondary" className={`text-[10px] shrink-0 ${priorityStyles[task.priority]}`}>
                {task.priority}
              </Badge>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
