import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CheckCircle2, LogIn, LogOut } from 'lucide-react';
import { format } from 'date-fns';

const statusColors = {
  present: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400',
  late: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400',
  absent: 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400',
};

export default function Attendance() {
  const [user, setUser] = useState(null);
  const [dateFilter, setDateFilter] = useState(format(new Date(), 'yyyy-MM-dd'));
  const queryClient = useQueryClient();

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: logs = [] } = useQuery({
    queryKey: ['attendance'],
    queryFn: () => db.entities.AttendanceLog.list('-created_date', 200),
  });

  const role = user?.role || 'teacher';
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const myTodayLog = logs.find(l => l.teacher_id === user?.id && l.date === todayStr);

  const handleCheckIn = async () => {
    const now = format(new Date(), 'HH:mm');
    const isLate = new Date().getHours() >= 8;
    if (myTodayLog) {
      await db.entities.AttendanceLog.update(myTodayLog.id, { check_out_time: now });
    } else {
      await db.entities.AttendanceLog.create({
        teacher_id: user.id, teacher_name: user.full_name,
        date: todayStr, check_in_time: now, status: isLate ? 'late' : 'present'
      });
    }
    queryClient.invalidateQueries({ queryKey: ['attendance'] });
  };

  const filteredLogs = logs.filter(l => l.date === dateFilter);

  return (
    <div className="space-y-6">
      {role === 'teacher' && (
        <Card className="border-0 shadow-md overflow-hidden rounded-2xl" style={{ background: 'linear-gradient(135deg, #312e81 0%, #4338ca 40%, #6366f1 100%)' }}>
          <CardContent className="p-6 flex items-center justify-between text-white">
            <div>
              <h3 className="text-lg font-bold">Today's Attendance</h3>
              <p className="text-white/50 text-sm">{format(new Date(), 'EEEE, MMMM d yyyy')}</p>
              {myTodayLog && (
                <div className="mt-2 flex items-center gap-3 text-sm text-white/70">
                  <span>Checked in: {myTodayLog.check_in_time}</span>
                  {myTodayLog.check_out_time && <span>· Out: {myTodayLog.check_out_time}</span>}
                </div>
              )}
            </div>
            <Button
              onClick={handleCheckIn}
              variant={myTodayLog && !myTodayLog.check_out_time ? 'destructive' : 'default'}
              className={myTodayLog && !myTodayLog.check_out_time ? '' : 'bg-white text-primary hover:bg-white/90'}
              disabled={myTodayLog?.check_out_time}
            >
              {myTodayLog?.check_out_time ? (
                <><CheckCircle2 className="w-4 h-4 mr-2" /> Done</>
              ) : myTodayLog ? (
                <><LogOut className="w-4 h-4 mr-2" /> Check Out</>
              ) : (
                <><LogIn className="w-4 h-4 mr-2" /> Check In</>
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {(role === 'secretary' || role === 'admin') && (
        <>
          <div className="flex items-center gap-3">
            <Input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} className="w-44 rounded-xl" />
            <p className="text-sm text-muted-foreground">{filteredLogs.length} records</p>
          </div>

          <Card className="border-border/40 shadow-sm rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Teacher</TableHead>
                    <TableHead>Check In</TableHead>
                    <TableHead>Check Out</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-8">No attendance records for this date</TableCell>
                    </TableRow>
                  )}
                  {filteredLogs.map(log => (
                    <TableRow key={log.id}>
                      <TableCell className="font-medium">{log.teacher_name}</TableCell>
                      <TableCell>{log.check_in_time || '—'}</TableCell>
                      <TableCell>{log.check_out_time || '—'}</TableCell>
                      <TableCell>
                        <Badge className={statusColors[log.status]}>{log.status}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
