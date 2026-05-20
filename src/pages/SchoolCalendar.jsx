import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus } from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isToday } from 'date-fns';

const typeColors = {
  exam: 'bg-red-50 text-red-600 border-red-200',
  meeting: 'bg-blue-50 text-blue-600 border-blue-200',
  holiday: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  event: 'bg-primary/10 text-primary border-[#c5a84a]/30',
  deadline: 'bg-violet-50 text-violet-600 border-violet-200',
};

export default function SchoolCalendar() {
  const [user, setUser] = useState(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', date: '', type: 'event', description: '', time: '', visible_to: 'all' });
  const queryClient = useQueryClient();

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: events = [] } = useQuery({
    queryKey: ['calendar-events'],
    queryFn: () => db.entities.CalendarEvent.list('date', 200),
  });

  const role = user?.role || 'teacher';
  const canCreate = role === 'secretary' || role === 'admin';

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  const startDay = monthStart.getDay();
  const paddingDays = Array(startDay).fill(null);

  const getEventsForDay = (date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return events.filter(e => e.date === dateStr);
  };

  const handleSave = async () => {
    await db.entities.CalendarEvent.create(form);
    queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
    setShowForm(false);
    setForm({ title: '', date: '', type: 'event', description: '', time: '', visible_to: 'all' });
  };

  const prevMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
  const nextMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));

  // Upcoming events list
  const upcomingEvents = events
    .filter(e => new Date(e.date) >= new Date(new Date().toDateString()))
    .slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={prevMonth}>&larr;</Button>
          <h3 className="text-lg font-bold text-foreground">
            {format(currentMonth, 'MMMM yyyy')}
          </h3>
          <Button variant="outline" size="sm" onClick={nextMonth}>&rarr;</Button>
        </div>
        {canCreate && (
          <Button onClick={() => setShowForm(true)} className="bg-primary hover:bg-primary/90">
            <Plus className="w-4 h-4 mr-2" /> Add Event
          </Button>
        )}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Calendar Grid */}
        <Card className="lg:col-span-2 border-0 shadow-sm overflow-hidden">
          <CardContent className="p-0">
            <div className="grid grid-cols-7">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                <div key={d} className="p-3 text-center text-xs font-medium text-muted-foreground bg-muted/50 border-b">{d}</div>
              ))}
              {paddingDays.map((_, i) => (
                <div key={`pad-${i}`} className="p-2 min-h-[80px] border-b border-r border-border/40 bg-muted/50/50" />
              ))}
              {days.map(day => {
                const dayEvents = getEventsForDay(day);
                return (
                  <div
                    key={day.toISOString()}
                    className={`p-2 min-h-[80px] border-b border-r border-border/40 ${isToday(day) ? 'bg-primary/5' : ''}`}
                  >
                    <span className={`text-xs font-medium ${isToday(day) ? 'bg-primary text-white px-1.5 py-0.5 rounded-full' : 'text-muted-foreground'}`}>
                      {format(day, 'd')}
                    </span>
                    <div className="mt-1 space-y-0.5">
                      {dayEvents.slice(0, 2).map(e => (
                        <div key={e.id} className={`text-[10px] px-1.5 py-0.5 rounded truncate ${typeColors[e.type]}`}>
                          {e.title}
                        </div>
                      ))}
                      {dayEvents.length > 2 && (
                        <span className="text-[10px] text-muted-foreground">+{dayEvents.length - 2} more</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Upcoming Events Sidebar */}
        <Card className="border-0 shadow-sm">
          <CardContent className="p-5">
            <h4 className="text-sm font-semibold text-foreground mb-4">Upcoming Events</h4>
            <div className="space-y-3">
              {upcomingEvents.length === 0 && <p className="text-xs text-muted-foreground">No upcoming events</p>}
              {upcomingEvents.map(e => (
                <div key={e.id} className="flex gap-3 items-start">
                  <div className="text-center min-w-[36px]">
                    <div className="text-lg font-bold text-foreground">{format(new Date(e.date), 'd')}</div>
                    <div className="text-[10px] text-muted-foreground">{format(new Date(e.date), 'MMM')}</div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{e.title}</p>
                    <Badge className={`${typeColors[e.type]} text-[10px]`}>{e.type}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Add Event Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="text-foreground">Add Calendar Event</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Title</Label>
              <Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="Event title" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Date</Label>
                <Input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} />
              </div>
              <div>
                <Label>Time</Label>
                <Input type="time" value={form.time} onChange={e => setForm({...form, time: e.target.value})} />
              </div>
            </div>
            <div>
              <Label>Type</Label>
              <Select value={form.type} onValueChange={v => setForm({...form, type: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="exam">Exam</SelectItem>
                  <SelectItem value="meeting">Meeting</SelectItem>
                  <SelectItem value="holiday">Holiday</SelectItem>
                  <SelectItem value="event">Event</SelectItem>
                  <SelectItem value="deadline">Deadline</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Optional details" />
            </div>
            <Button onClick={handleSave} disabled={!form.title || !form.date} className="w-full bg-primary hover:bg-primary/90">
              Save Event
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}