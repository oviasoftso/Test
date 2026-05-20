import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, CheckCircle2, Clock, ClipboardList } from 'lucide-react';
import { format } from 'date-fns';
import TaskForm from '../components/tasks/TaskForm';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

const priorityStyles = {
  low: 'bg-muted text-muted-foreground border-border',
  medium: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800/30',
  urgent: 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-900/20 dark:text-rose-400 dark:border-rose-800/30',
};

const statusStyles = {
  pending: 'bg-muted text-muted-foreground',
  acknowledged: 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400',
  in_progress: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400',
  completed: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400',
  overdue: 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400',
};

export default function Tasks() {
  const [user, setUser] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState('all');
  const [detailTask, setDetailTask] = useState(null);
  const [completionNote, setCompletionNote] = useState('');
  const queryClient = useQueryClient();

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => db.entities.Task.list('-created_date', 100),
  });

  const role = user?.role || 'teacher';
  const canCreate = role === 'secretary' || role === 'admin';

  const filteredTasks = tasks
    .filter(t => {
      if (role === 'teacher') return t.assigned_to_ids?.includes(user?.id);
      return true;
    })
    .filter(t => filter === 'all' || t.status === filter);

  const handleAcknowledge = async (task) => {
    const acked = [...(task.acknowledged_by || [])];
    if (!acked.includes(user.id)) acked.push(user.id);
    await db.entities.Task.update(task.id, {
      acknowledged_by: acked,
      status: 'acknowledged'
    });
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    setDetailTask(null);
  };

  const handleComplete = async (task) => {
    await db.entities.Task.update(task.id, {
      status: 'completed',
      completion_note: completionNote
    });
    setCompletionNote('');
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    setDetailTask(null);
  };

  const handleStatusChange = async (task, status) => {
    await db.entities.Task.update(task.id, { status });
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-40 rounded-xl">
              <SelectValue placeholder="Filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Tasks</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="acknowledged">Acknowledged</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {canCreate && (
          <Button onClick={() => setShowForm(true)} className="rounded-xl">
            <Plus className="w-4 h-4 mr-2" /> Create Task
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-3">
          {[1,2,3].map(i => <Card key={i} className="h-24 animate-pulse bg-muted rounded-2xl" />)}
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No tasks found</p>
        </div>
      ) : (
        <div className="space-y-2.5 stagger-children">
          {filteredTasks.map(task => (
            <Card
              key={task.id}
              className="border-border/40 shadow-sm hover:shadow-card-hover transition-all duration-200 cursor-pointer rounded-2xl"
              onClick={() => setDetailTask(task)}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[13px] font-semibold text-foreground">{task.title}</h3>
                      <Badge className={priorityStyles[task.priority]} variant="outline">{task.priority}</Badge>
                      <Badge className={statusStyles[task.status]}>{task.status?.replace('_', ' ')}</Badge>
                    </div>
                    {task.description && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{task.description}</p>
                    )}
                    <div className="flex items-center gap-4 mt-2 text-[11px] text-muted-foreground">
                      {task.deadline && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {format(new Date(task.deadline), 'MMM d, h:mm a')}
                        </span>
                      )}
                      {task.assigned_to_names?.length > 0 && (
                        <span>{task.assigned_to_names.join(', ')}</span>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {canCreate && <TaskForm open={showForm} onClose={() => setShowForm(false)} onSaved={() => queryClient.invalidateQueries({ queryKey: ['tasks'] })} />}

      {/* Task Detail Dialog */}
      <Dialog open={!!detailTask} onOpenChange={() => setDetailTask(null)}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>{detailTask?.title}</DialogTitle>
          </DialogHeader>
          {detailTask && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <Badge className={priorityStyles[detailTask.priority]} variant="outline">{detailTask.priority}</Badge>
                <Badge className={statusStyles[detailTask.status]}>{detailTask.status?.replace('_', ' ')}</Badge>
              </div>
              {detailTask.description && <p className="text-sm text-muted-foreground">{detailTask.description}</p>}
              {detailTask.deadline && (
                <p className="text-xs text-muted-foreground">Deadline: {format(new Date(detailTask.deadline), 'PPp')}</p>
              )}
              {detailTask.assigned_to_names?.length > 0 && (
                <p className="text-xs text-muted-foreground">Assigned to: {detailTask.assigned_to_names.join(', ')}</p>
              )}
              {detailTask.attachment_url && (
                <a href={detailTask.attachment_url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline">View Attachment</a>
              )}

              {role === 'teacher' && detailTask.status === 'pending' && detailTask.require_acknowledgment && (
                <Button onClick={() => handleAcknowledge(detailTask)} className="w-full rounded-xl">
                  Acknowledge Task
                </Button>
              )}
              {role === 'teacher' && (detailTask.status === 'acknowledged' || detailTask.status === 'pending') && (
                <Button onClick={() => handleStatusChange(detailTask, 'in_progress')} variant="outline" className="w-full rounded-xl">
                  Mark In Progress
                </Button>
              )}
              {role === 'teacher' && detailTask.status !== 'completed' && (
                <div className="space-y-2">
                  <Textarea
                    placeholder="Completion note (optional)"
                    value={completionNote}
                    onChange={e => setCompletionNote(e.target.value)}
                    className="rounded-xl"
                  />
                  <Button onClick={() => handleComplete(detailTask)} className="w-full bg-emerald-600 hover:bg-emerald-700 rounded-xl">
                    <CheckCircle2 className="w-4 h-4 mr-2" /> Mark Complete
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
