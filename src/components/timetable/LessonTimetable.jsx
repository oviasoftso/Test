import { db } from '@/api/base44Client';

import React, { useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, Sparkles, AlertTriangle, BookOpen, GripVertical } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import AIGeneratorWizard from './AIGeneratorWizard';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
export const PERIODS = [
  { num: 1, start: '7:30', end: '8:10' },
  { num: 2, start: '8:10', end: '8:50' },
  { num: 3, start: '8:50', end: '9:30' },
  { num: 4, start: '9:50', end: '10:30' },
  { num: 5, start: '10:30', end: '11:10' },
  { num: 6, start: '11:10', end: '11:50' },
  { num: 7, start: '12:30', end: '13:10' },
  { num: 8, start: '13:10', end: '13:50' },
  { num: 9, start: '13:50', end: '14:30' },
  { num: 10, start: '14:30', end: '15:10' },
];

const SUBJECT_COLORS = ['#1e3a5f','#7c3aed','#0369a1','#065f46','#9a3412','#6b21a8','#0e7490','#4338ca','#b45309','#0f766e'];

export default function LessonTimetable({ user, canEdit }) {
  const [viewMode, setViewMode] = useState('class');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedTeacher, setSelectedTeacher] = useState('');
  const [showSlotForm, setShowSlotForm] = useState(false);
  const [showAIWizard, setShowAIWizard] = useState(false);
  const [editSlot, setEditSlot] = useState({ day: 'Monday', period: 1, subject: '', class_id: '', class_name: '', teacher_id: '', teacher_name: '', room: '', timetable_type: 'lesson' });
  const queryClient = useQueryClient();

  const { data: slots = [] } = useQuery({ queryKey: ['timetable'], queryFn: () => db.entities.TimetableSlot.list('-created_date', 500) });
  const { data: classes = [] } = useQuery({ queryKey: ['classes'], queryFn: () => db.entities.SchoolClass.list('name', 50) });
  const { data: teachers = [] } = useQuery({ queryKey: ['teachers'], queryFn: () => db.entities.User.list(), select: d => d.filter(u => u.role === 'teacher') });

  const lessonSlots = slots.filter(s => !s.timetable_type || s.timetable_type === 'lesson');

  const filteredSlots = lessonSlots.filter(s => {
    if (viewMode === 'class') return s.class_name === selectedClass;
    if (viewMode === 'teacher') return s.teacher_id === selectedTeacher;
    return false;
  });

  const getSlot = (day, period) => filteredSlots.find(s => s.day === day && s.period === period);

  const subjects = [...new Set(filteredSlots.map(s => s.subject).filter(Boolean))];
  const colorMap = subjects.reduce((acc, sub, i) => ({ ...acc, [sub]: SUBJECT_COLORS[i % SUBJECT_COLORS.length] }), {});

  // Conflict detection
  const conflicts = [];
  DAYS.forEach(day => {
    PERIODS.forEach(p => {
      const atTime = lessonSlots.filter(s => s.day === day && s.period === p.num);
      const tMap = {};
      atTime.forEach(s => {
        if (s.teacher_id) {
          if (tMap[s.teacher_id]) conflicts.push(`${s.teacher_name} — ${day} P${p.num}`);
          tMap[s.teacher_id] = true;
        }
      });
    });
  });

  const handleSaveSlot = async () => {
    const existing = lessonSlots.find(s => s.day === editSlot.day && s.period === editSlot.period && s.class_name === editSlot.class_name);
    if (existing) await db.entities.TimetableSlot.update(existing.id, { ...editSlot, timetable_type: 'lesson' });
    else await db.entities.TimetableSlot.create({ ...editSlot, timetable_type: 'lesson' });
    queryClient.invalidateQueries({ queryKey: ['timetable'] });
    setShowSlotForm(false);
  };

  const handleDeleteSlot = async () => {
    const existing = lessonSlots.find(s => s.day === editSlot.day && s.period === editSlot.period && s.class_name === editSlot.class_name);
    if (existing) { await db.entities.TimetableSlot.delete(existing.id); queryClient.invalidateQueries({ queryKey: ['timetable'] }); }
    setShowSlotForm(false);
  };

  const openSlotEditor = (day, period) => {
    if (!canEdit) return;
    const existing = getSlot(day, period);
    setEditSlot(existing || { day, period, subject: '', class_id: '', class_name: viewMode === 'class' ? selectedClass : '', teacher_id: viewMode === 'teacher' ? selectedTeacher : '', teacher_name: '', room: '', timetable_type: 'lesson' });
    setShowSlotForm(true);
  };

  // Drag-and-drop: move a slot to a different day/period
  const onDragEnd = async (result) => {
    if (!result.destination || !canEdit) return;
    const { draggableId, destination } = result;
    // draggableId = slotId, destination.droppableId = "day-period"
    const [newDay, newPeriodStr] = destination.droppableId.split('||');
    const newPeriod = parseInt(newPeriodStr);
    const slotToMove = filteredSlots.find(s => s.id === draggableId);
    if (!slotToMove) return;

    // Check if destination already has a slot
    const existingAtDest = getSlot(newDay, newPeriod);
    if (existingAtDest && existingAtDest.id !== slotToMove.id) {
      // Swap: move existing slot to slotToMove's position
      await db.entities.TimetableSlot.update(existingAtDest.id, { day: slotToMove.day, period: slotToMove.period });
    }
    await db.entities.TimetableSlot.update(slotToMove.id, { day: newDay, period: newPeriod });
    queryClient.invalidateQueries({ queryKey: ['timetable'] });
  };

  const isReady = (viewMode === 'class' && selectedClass) || (viewMode === 'teacher' && selectedTeacher);

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={viewMode} onValueChange={setViewMode}>
          <TabsList>
            <TabsTrigger value="class">Class View</TabsTrigger>
            <TabsTrigger value="teacher">Teacher View</TabsTrigger>
          </TabsList>
        </Tabs>

        {viewMode === 'class' && (
          <Select value={selectedClass} onValueChange={setSelectedClass}>
            <SelectTrigger className="w-44"><SelectValue placeholder="Select class" /></SelectTrigger>
            <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
        )}
        {viewMode === 'teacher' && (
          <Select value={selectedTeacher} onValueChange={setSelectedTeacher}>
            <SelectTrigger className="w-48"><SelectValue placeholder="Select teacher" /></SelectTrigger>
            <SelectContent>{teachers.map(t => <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>)}</SelectContent>
          </Select>
        )}

        {canEdit && (
          <Button onClick={() => setShowAIWizard(true)} className="bg-gradient-to-r from-[#1e3a5f] to-[#2a4f7a] ml-auto" size="sm">
            <Sparkles className="w-3.5 h-3.5 mr-1.5" /> AI Generate
          </Button>
        )}
      </div>

      {/* Legend */}
      {subjects.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {subjects.map(sub => (
            <span key={sub} className="text-xs px-2 py-0.5 rounded-full text-white font-medium" style={{ backgroundColor: colorMap[sub] + 'cc' }}>{sub}</span>
          ))}
        </div>
      )}

      {/* Conflicts */}
      {conflicts.length > 0 && (
        <Card className="border-red-200 bg-red-50 border shadow-none">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-1">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              <span className="text-sm font-semibold text-red-700">Teacher Conflicts Detected</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {conflicts.map((c, i) => <Badge key={i} className="bg-red-100 text-red-700 text-xs">{c}</Badge>)}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Drag hint */}
      {isReady && canEdit && (
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <GripVertical className="w-3 h-3" /> Drag slots to swap them. Click empty cells to add. Click filled cells to edit.
        </p>
      )}

      {/* Grid with DnD */}
      {!isReady ? (
        <div className="text-center py-16 text-muted-foreground">
          <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-20" />
          <p>Select a {viewMode === 'class' ? 'class' : 'teacher'} to view their timetable</p>
        </div>
      ) : (
        <Card className="border-0 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <DragDropContext onDragEnd={onDragEnd}>
              <table className="w-full min-w-[700px]">
                <thead>
                  <tr className="bg-primary text-white">
                    <th className="p-3 text-xs font-medium text-left w-[72px]">Period</th>
                    {DAYS.map(day => <th key={day} className="p-3 text-xs font-medium text-center">{day}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {PERIODS.map((p, idx) => (
                    <tr key={p.num} className={idx % 2 === 0 ? 'bg-white' : 'bg-muted/50/50'}>
                      <td className="p-2 border-r border-border/40">
                        <div className="text-xs font-bold text-foreground">P{p.num}</div>
                        <div className="text-[10px] text-muted-foreground">{p.start}–{p.end}</div>
                      </td>
                      {DAYS.map(day => {
                        const slot = getSlot(day, p.num);
                        const color = slot ? (colorMap[slot.subject] || '#1e3a5f') : null;
                        const dropId = `${day}||${p.num}`;
                        return (
                          <td key={day} className="p-1 border-r border-border/40 align-top">
                            <Droppable droppableId={dropId} direction="vertical">
                              {(provided, snapshot) => (
                                <div
                                  ref={provided.innerRef}
                                  {...provided.droppableProps}
                                  className={`min-h-[56px] rounded-lg transition-colors ${snapshot.isDraggingOver ? 'bg-primary/10 border-2 border-dashed border-[#1e3a5f]/30' : ''}`}
                                  onClick={() => !slot && openSlotEditor(day, p.num)}
                                >
                                  {slot ? (
                                    <Draggable draggableId={slot.id} index={0} isDragDisabled={!canEdit}>
                                      {(drag, dragSnap) => (
                                        <div
                                          ref={drag.innerRef}
                                          {...drag.draggableProps}
                                          className={`p-2 rounded-lg text-center flex flex-col justify-center cursor-pointer relative select-none transition-all ${dragSnap.isDragging ? 'shadow-xl rotate-1 scale-105 z-50' : 'hover:opacity-90'}`}
                                          style={{
                                            backgroundColor: color + '18',
                                            borderLeft: `3px solid ${color}`,
                                            ...drag.draggableProps.style
                                          }}
                                          onClick={(e) => { e.stopPropagation(); openSlotEditor(day, p.num); }}
                                        >
                                          {canEdit && (
                                            <div {...drag.dragHandleProps} className="absolute top-1 left-1 text-muted-foreground/50 hover:text-muted-foreground cursor-grab active:cursor-grabbing">
                                              <GripVertical className="w-2.5 h-2.5" />
                                            </div>
                                          )}
                                          <span className="text-xs font-bold pl-2" style={{ color }}>{slot.subject}</span>
                                          {viewMode === 'class' && slot.teacher_name && <span className="text-[10px] text-muted-foreground mt-0.5">{slot.teacher_name}</span>}
                                          {viewMode === 'teacher' && slot.class_name && <span className="text-[10px] text-muted-foreground mt-0.5">{slot.class_name}</span>}
                                          {slot.room && <span className="text-[10px] text-muted-foreground">{slot.room}</span>}
                                          {slot.ai_generated && <span className="absolute top-1 right-1 text-[8px] text-primary">✦AI</span>}
                                        </div>
                                      )}
                                    </Draggable>
                                  ) : (
                                    <div className="min-h-[52px] rounded-lg hover:bg-muted/60 transition-colors flex items-center justify-center group cursor-pointer">
                                      {canEdit && <Plus className="w-3 h-3 text-slate-200 group-hover:text-muted-foreground transition-colors" />}
                                    </div>
                                  )}
                                  {provided.placeholder}
                                </div>
                              )}
                            </Droppable>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </DragDropContext>
          </div>
        </Card>
      )}

      {/* Slot Editor */}
      <Dialog open={showSlotForm} onOpenChange={setShowSlotForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-foreground">{editSlot.day} — Period {editSlot.period}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label>Subject</Label><Input value={editSlot.subject} onChange={e => setEditSlot({...editSlot, subject: e.target.value})} placeholder="e.g. Mathematics" /></div>
            <div>
              <Label>Teacher</Label>
              <Select value={editSlot.teacher_id} onValueChange={v => {
                const t = teachers.find(t => t.id === v);
                setEditSlot({...editSlot, teacher_id: v, teacher_name: t?.full_name || ''});
              }}>
                <SelectTrigger><SelectValue placeholder="Select teacher" /></SelectTrigger>
                <SelectContent>{teachers.map(t => <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Class</Label>
              <Select value={editSlot.class_name} onValueChange={v => {
                const c = classes.find(c => c.name === v);
                setEditSlot({...editSlot, class_id: c?.id || '', class_name: v});
              }}>
                <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Room</Label><Input value={editSlot.room || ''} onChange={e => setEditSlot({...editSlot, room: e.target.value})} placeholder="e.g. Room 12" /></div>
            <div><Label>Notes</Label><Input value={editSlot.notes || ''} onChange={e => setEditSlot({...editSlot, notes: e.target.value})} placeholder="Optional notes" /></div>
            <div className="flex gap-2 pt-1">
              {editSlot.id && <Button variant="destructive" onClick={handleDeleteSlot} size="sm"><Trash2 className="w-3.5 h-3.5" /></Button>}
              <Button onClick={handleSaveSlot} className="flex-1 bg-primary hover:bg-primary/90">Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Generator */}
      <AIGeneratorWizard
        open={showAIWizard}
        onClose={() => setShowAIWizard(false)}
        classes={classes}
        teachers={teachers}
        existingSlots={lessonSlots}
      />
    </div>
  );
}