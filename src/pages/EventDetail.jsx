import { db } from '@/api/base44Client';

import React from 'react';

import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Download, Users, MapPin, Clock, Calendar } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { format } from 'date-fns';

const slotTypeColors = {
  activity: 'border-l-[#1e3a5f]',
  break: 'border-l-slate-300',
  ceremony: 'border-l-[#c5a84a]',
  exam: 'border-l-red-400',
  transition: 'border-l-slate-200',
};

const slotTypeBg = {
  activity: 'bg-white',
  break: 'bg-muted/50',
  ceremony: 'bg-primary/5',
  exam: 'bg-red-50/50',
  transition: 'bg-muted/50',
};

export default function EventDetail() {
  const urlParams = new URLSearchParams(window.location.search);
  const eventId = urlParams.get('id');

  const { data: events = [] } = useQuery({
    queryKey: ['school-events'],
    queryFn: () => db.entities.SchoolEvent.list('-created_date', 50),
  });

  const { data: slots = [] } = useQuery({
    queryKey: ['event-slots', eventId],
    queryFn: () => db.entities.EventScheduleSlot.list('start_time', 200),
    enabled: !!eventId,
  });

  const event = events.find(e => e.id === eventId);
  const eventSlots = slots.filter(s => s.event_id === eventId).sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.start_time.localeCompare(b.start_time);
  });

  // Group by date
  const slotsByDate = eventSlots.reduce((acc, slot) => {
    const d = slot.date || 'Unscheduled';
    if (!acc[d]) acc[d] = [];
    acc[d].push(slot);
    return acc;
  }, {});

  const handlePrint = () => window.print();

  if (!event) return (
    <div className="text-center py-16 text-muted-foreground">
      <p>Event not found.</p>
      <Link to={createPageUrl('EventScheduler')}><Button variant="outline" className="mt-4">Back to Events</Button></Link>
    </div>
  );

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link to={createPageUrl('EventScheduler')}>
          <Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" /> Events</Button>
        </Link>
        <Button variant="outline" size="sm" onClick={handlePrint}>
          <Download className="w-4 h-4 mr-2" /> Print / Export
        </Button>
      </div>

      {/* Event Header */}
      <Card className="border-0 shadow-sm bg-gradient-to-br from-[#1e3a5f] to-[#2a4f7a] text-white overflow-hidden">
        <CardContent className="p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Badge className="bg-white/20 text-white border-0 mb-3">{event.type?.replace('_', ' ')}</Badge>
              <h1 className="text-2xl font-bold">{event.name}</h1>
              <div className="flex flex-wrap gap-4 mt-3 text-white/70 text-sm">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  {format(new Date(event.start_date), 'MMM d')}
                  {event.end_date && event.end_date !== event.start_date && ` – ${format(new Date(event.end_date), 'MMM d, yyyy')}`}
                </span>
                {event.classes_involved?.length > 0 && (
                  <span className="flex items-center gap-1.5"><Users className="w-4 h-4" />{event.classes_involved.length} classes</span>
                )}
                {event.teacher_names?.length > 0 && (
                  <span className="flex items-center gap-1.5"><Users className="w-4 h-4" />{event.teacher_names.length} teachers</span>
                )}
              </div>
            </div>
            <Badge className={event.status === 'published' ? 'bg-emerald-400/20 text-emerald-200' : 'bg-white/10 text-white/70'}>
              {event.status}
            </Badge>
          </div>
          {event.description && <p className="mt-4 text-white/60 text-sm">{event.description}</p>}

          {/* Classes & Venues Tags */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {event.classes_involved?.map(c => (
              <span key={c} className="text-xs px-2 py-1 bg-white/10 rounded-full">{c}</span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Summary Row */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-foreground">{eventSlots.length}</p>
            <p className="text-xs text-muted-foreground mt-1">Total Slots</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-foreground">{[...new Set(eventSlots.map(s => s.venue).filter(Boolean))].length}</p>
            <p className="text-xs text-muted-foreground mt-1">Venues Used</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-foreground">{[...new Set(eventSlots.map(s => s.supervisor_name).filter(Boolean))].length}</p>
            <p className="text-xs text-muted-foreground mt-1">Supervisors</p>
          </CardContent>
        </Card>
      </div>

      {/* Schedule by Date */}
      {Object.keys(slotsByDate).length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="p-8 text-center text-muted-foreground">
            <Clock className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>No schedule slots yet</p>
          </CardContent>
        </Card>
      ) : (
        Object.entries(slotsByDate).map(([date, daySlots]) => (
          <Card key={date} className="border-0 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold text-foreground">
                {date !== 'Unscheduled' ? format(new Date(date), 'EEEE, MMMM d yyyy') : 'Unscheduled'}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              {daySlots.map((slot, i) => (
                <div key={slot.id || i} className={`flex gap-3 p-3 rounded-lg border-l-4 ${slotTypeColors[slot.slot_type] || slotTypeColors.activity} ${slotTypeBg[slot.slot_type] || 'bg-white'}`}>
                  <div className="min-w-[80px] text-right">
                    <p className="text-xs font-bold text-foreground">{slot.start_time}</p>
                    <p className="text-[10px] text-muted-foreground">{slot.end_time}</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">{slot.activity}</p>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {slot.venue && (
                        <span className="text-[10px] flex items-center gap-1 text-muted-foreground">
                          <MapPin className="w-2.5 h-2.5" />{slot.venue}
                        </span>
                      )}
                      {slot.supervisor_name && (
                        <span className="text-[10px] flex items-center gap-1 text-muted-foreground">
                          <Users className="w-2.5 h-2.5" />{slot.supervisor_name}
                        </span>
                      )}
                      {slot.slot_type !== 'activity' && (
                        <Badge className="text-[10px] bg-muted text-muted-foreground h-4">{slot.slot_type}</Badge>
                      )}
                    </div>
                    {slot.notes && <p className="text-[10px] text-muted-foreground mt-1 italic">{slot.notes}</p>}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ))
      )}

      {/* Teachers Involved */}
      {event.teacher_names?.length > 0 && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-3"><CardTitle className="text-sm text-foreground">Assigned Staff</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {event.teacher_names.map(n => (
                <div key={n} className="flex items-center gap-2 px-3 py-1.5 bg-muted/50 rounded-full">
                  <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center text-white text-[10px] font-bold">{n[0]}</div>
                  <span className="text-xs text-foreground">{n}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}