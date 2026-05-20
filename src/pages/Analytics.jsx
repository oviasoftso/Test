import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import StatCard from '../components/dashboard/StatCard';
import { ClipboardList, Clock, AlertTriangle, TrendingUp } from 'lucide-react';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

export default function Analytics() {
  const [user, setUser] = useState(null);
  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: tasks = [] } = useQuery({ queryKey: ['tasks'], queryFn: () => db.entities.Task.list('-created_date', 500) });
  const { data: attendance = [] } = useQuery({ queryKey: ['attendance'], queryFn: () => db.entities.AttendanceLog.list('-created_date', 500) });
  const { data: equipment = [] } = useQuery({ queryKey: ['equipment'], queryFn: () => db.entities.EquipmentReport.list('-created_date', 200) });
  const { data: users = [] } = useQuery({ queryKey: ['users'], queryFn: () => db.entities.User.list() });

  const teachers = users.filter(u => u.role === 'teacher');
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.status === 'completed').length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const overdueTasks = tasks.filter(t => t.status === 'overdue' || (t.deadline && new Date(t.deadline) < new Date() && t.status !== 'completed')).length;
  const lateLogs = attendance.filter(a => a.status === 'late').length;

  const statusData = [
    { name: 'Pending', value: tasks.filter(t => t.status === 'pending').length },
    { name: 'In Progress', value: tasks.filter(t => t.status === 'in_progress').length },
    { name: 'Completed', value: tasks.filter(t => t.status === 'completed').length },
    { name: 'Overdue', value: overdueTasks },
  ].filter(d => d.value > 0);

  const teacherWorkload = teachers.map(t => ({
    name: t.full_name?.split(' ')[0] || 'Unknown',
    tasks: tasks.filter(task => task.assigned_to_ids?.includes(t.id)).length,
    completed: tasks.filter(task => task.assigned_to_ids?.includes(t.id) && task.status === 'completed').length,
  })).filter(t => t.tasks > 0).sort((a, b) => b.tasks - a.tasks).slice(0, 8);

  const equipmentStatus = [
    { name: 'Submitted', value: equipment.filter(e => e.status === 'submitted').length },
    { name: 'Under Review', value: equipment.filter(e => e.status === 'under_review').length },
    { name: 'Approved', value: equipment.filter(e => e.status === 'approved').length },
    { name: 'Completed', value: equipment.filter(e => e.status === 'completed').length },
  ].filter(d => d.value > 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 stagger-children">
        <StatCard title="Completion Rate" value={`${completionRate}%`} icon={TrendingUp} color="green" />
        <StatCard title="Total Tasks" value={totalTasks} icon={ClipboardList} color="blue" />
        <StatCard title="Overdue" value={overdueTasks} icon={AlertTriangle} color="red" />
        <StatCard title="Late Arrivals" value={lateLogs} icon={Clock} color="orange" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="border-border/40 shadow-sm rounded-2xl">
          <CardHeader><CardTitle className="text-[15px]">Task Status Distribution</CardTitle></CardHeader>
          <CardContent>
            {statusData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={statusData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={4} dataKey="value">
                    {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center py-12 text-muted-foreground text-sm">No task data available</p>
            )}
            <div className="flex flex-wrap gap-3 justify-center mt-2">
              {statusData.map((d, i) => (
                <div key={d.name} className="flex items-center gap-1.5 text-[11px]">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                  {d.name} ({d.value})
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/40 shadow-sm rounded-2xl">
          <CardHeader><CardTitle className="text-[15px]">Teacher Workload</CardTitle></CardHeader>
          <CardContent>
            {teacherWorkload.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={teacherWorkload} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="name" width={70} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="tasks" fill="#6366f1" name="Assigned" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="completed" fill="#10b981" name="Completed" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center py-12 text-muted-foreground text-sm">No workload data available</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/40 shadow-sm rounded-2xl lg:col-span-2">
          <CardHeader><CardTitle className="text-[15px]">Equipment Report Status</CardTitle></CardHeader>
          <CardContent>
            {equipmentStatus.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={equipmentStatus}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center py-12 text-muted-foreground text-sm">No equipment reports</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
