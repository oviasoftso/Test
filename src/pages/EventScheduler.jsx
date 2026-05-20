import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Plus, Zap, Library, Calendar, Eye, Trash2, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';

const typeColors = {
  sports_day: 'bg-emerald-50 text-emerald-700',
  exam_week: 'bg-red-50 text-red-700',
  prize_giving: 'bg-primary/10 text-primary',
  assembly: 'bg-blue-50 text-blue-700',
  cultural: 'bg-purple-50 text-purple-700',
  trip: 'bg-sky-50 text-sky-700',
  camp: 'bg-orange-50 text-orange-700',
  other: 'bg-muted text-muted-foreground',
};

const statusColors = {
  draft: 'bg-muted text-muted-foreground',
  published: 'bg-emerald-50 text-emerald-600',
  completed: 'bg-blue-50 text-blue-600',
};

const typeLabels = {
  sports_day: 'Sports Day', exam_week: 'Exam Week', prize_giving: 'Prize Giving',
  assembly: 'Assembly', cultural: 'Cultural', trip: 'School Trip', camp: 'Academic Camp', other: 'Other',
};

export default function EventScheduler() {
  const [user, setUser] = useState(null);
  const queryClient = useQueryClient();
  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: events = [] } = useQuery({
    queryKey: ['school-events'],
    queryFn: () => db.entities.SchoolEvent.list('-created_date', 50),
  });

  const { data: templates = [] } = useQuery({
    queryKey: ['event-templates'],
    queryFn: () => db.entities.EventTemplate.list('-used_count', 20),
  });

  const role = user?.role || 'teacher';
  const canManage = role === 'secretary' || role === 'admin';

  const handleDeleteEvent = async (id) => {
    await db.entities.SchoolEvent.delete(id);
    queryClient.invalidateQueries({ queryKey: ['school-events'] });
  };

  const handlePublish = async (event) => {
    await db.entities.SchoolEvent.update(event.id, { status: 'published' });
    queryClient.invalidateQueries({ queryKey: ['school-events'] });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">AI-powered event scheduling for Marist Brothers Dete</p>
        </div>
        {canManage && (
          <Link to={createPageUrl('EventBuilder')}>
            <Button className="bg-primary hover:bg-primary/90">
              <Plus className="w-4 h-4 mr-2" /> Create Event
            </Button>
          </Link>
        )}
      </div>

      <Tabs defaultValue="events">
        <TabsList>
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
        </TabsList>

        <TabsContent value="events">
          {events.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Calendar className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No events yet</p>
              {canManage && (
                <Link to={createPageUrl('EventBuilder')}>
                  <Button className="mt-4 bg-primary hover:bg-primary/90">
                    <Zap className="w-4 h-4 mr-2" /> Create First Event
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-3 mt-4">
              {events.map(ev => (
                <Card key={ev.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h3 className="text-base font-bold text-foreground">{ev.name}</h3>
                          <Badge className={typeColors[ev.type]}>{typeLabels[ev.type]}</Badge>
                          <Badge className={statusColors[ev.status]}>{ev.status}</Badge>
                        </div>
                        <div className="flex gap-4 text-xs text-muted-foreground mt-2">
                          <span>📅 {format(new Date(ev.start_date), 'MMM d')} {ev.end_date && ev.end_date !== ev.start_date ? `→ ${format(new Date(ev.end_date), 'MMM d, yyyy')}` : `, ${format(new Date(ev.start_date), 'yyyy')}`}</span>
                          {ev.classes_involved?.length > 0 && <span>🏫 {ev.classes_involved.length} classes</span>}
                          {ev.teacher_names?.length > 0 && <span>👥 {ev.teacher_names.length} teachers</span>}
                        </div>
                        {ev.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{ev.description}</p>}
                      </div>
                      <div className="flex gap-1.5">
                        <Link to={createPageUrl(`EventDetail?id=${ev.id}`)}>
                          <Button variant="outline" size="sm"><Eye className="w-3.5 h-3.5" /></Button>
                        </Link>
                        {canManage && ev.status === 'draft' && (
                          <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handlePublish(ev)}>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        {canManage && (
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteEvent(ev.id)}>
                            <Trash2 className="w-3.5 h-3.5 text-red-400" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="templates">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
            {templates.map(t => (
              <Card key={t.id} className="border-0 shadow-sm hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <Badge className={typeColors[t.event_type]}>{typeLabels[t.event_type]}</Badge>
                      <h3 className="text-sm font-bold text-foreground mt-2">{t.name}</h3>
                      {t.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{t.description}</p>}
                    </div>
                    <Library className="w-4 h-4 text-muted-foreground/50" />
                  </div>
                  <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{t.slots?.length || 0} time blocks</span>
                    <span>Used {t.used_count || 0}×</span>
                  </div>
                  {canManage && (
                    <Link to={createPageUrl(`EventBuilder?template=${t.id}`)}>
                      <Button className="w-full mt-3 bg-primary hover:bg-primary/90" size="sm">
                        <Zap className="w-3.5 h-3.5 mr-1.5" /> Use Template
                      </Button>
                    </Link>
                  )}
                </CardContent>
              </Card>
            ))}
            {templates.length === 0 && (
              <p className="text-muted-foreground text-sm col-span-full text-center py-8">No templates yet</p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}