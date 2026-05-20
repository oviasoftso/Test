import { db } from '@/api/base44Client';

import React, { useState, useEffect } from 'react';

import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { 
  Home, Heart, ShieldAlert, LogOut, ClipboardCheck, Bed,
  Utensils, Shield, MessageSquare, CheckCircle2
} from 'lucide-react';
import BoardingStudents from '@/components/boarding/BoardingStudents';
import RollCallPanel from '@/components/boarding/RollCallPanel';
import ClinicPanel from '@/components/boarding/ClinicPanel';
import DisciplinePanel from '@/components/boarding/DisciplinePanel';
import LeavePanel from '@/components/boarding/LeavePanel';
import DiningPanel from '@/components/boarding/DiningPanel';
import SecurityPanel from '@/components/boarding/SecurityPanel';
import SMSPanel from '@/components/boarding/SMSPanel';

export default function Boarding() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState('overview');

  useEffect(() => { db.auth.me().then(setUser).catch(() => {}); }, []);

  const { data: students = [] } = useQuery({
    queryKey: ['boarding-students'],
    queryFn: () => db.entities.BoardingStudent.list('student_name', 200),
  });

  const { data: clinicLogs = [] } = useQuery({
    queryKey: ['clinic-logs'],
    queryFn: () => db.entities.ClinicLog.filter({ status: 'active' }, '-date', 20),
  });

  const { data: disciplineLogs = [] } = useQuery({
    queryKey: ['discipline-logs'],
    queryFn: () => db.entities.DisciplineLog.filter({ status: 'open' }, '-date', 20),
  });

  const { data: leaveRequests = [] } = useQuery({
    queryKey: ['boarding-leave'],
    queryFn: () => db.entities.BoardingLeave.filter({ status: 'pending' }, '-created_date', 20),
  });

  const canEdit = user?.role === 'admin' || user?.role === 'secretary';
  const presentCount = students.filter(s => s.status === 'present').length;
  const onLeaveCount = students.filter(s => s.status === 'on_leave').length;
  const sickCount = students.filter(s => s.status === 'sick').length;

  const dormGroups = students.reduce((acc, s) => {
    if (!acc[s.dormitory]) acc[s.dormitory] = 0;
    acc[s.dormitory]++;
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Boarding Manager</h2>
          <p className="text-xs text-muted-foreground">{students.length} boarders registered</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Present', value: presentCount, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'On Leave', value: onLeaveCount, icon: LogOut, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'In Clinic', value: sickCount, icon: Heart, color: 'text-red-500', bg: 'bg-red-50' },
          { label: 'Pending Leave', value: leaveRequests.length, icon: ClipboardCheck, color: 'text-amber-600', bg: 'bg-amber-50' },
        ].map(stat => (
          <Card key={stat.label} className="border-0 shadow-sm">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl ${stat.bg} flex items-center justify-center flex-shrink-0`}>
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Dormitory Summary */}
      {Object.keys(dormGroups).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(dormGroups).map(([dorm, count]) => (
            <div key={dorm} className="flex items-center gap-2 bg-white rounded-xl px-3 py-2 shadow-sm border border-border/40">
              <Bed className="w-3.5 h-3.5 text-foreground" />
              <span className="text-xs font-medium text-foreground">{dorm}</span>
              <span className="text-xs text-muted-foreground">{count} students</span>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-white border border-border shadow-sm flex-wrap h-auto">
          <TabsTrigger value="overview" className="flex items-center gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-white">
            <Home className="w-3.5 h-3.5" /> Students
          </TabsTrigger>
          <TabsTrigger value="rollcall" className="flex items-center gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-white">
            <ClipboardCheck className="w-3.5 h-3.5" /> Roll Call
          </TabsTrigger>
          <TabsTrigger value="leave" className="flex items-center gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-white">
            <LogOut className="w-3.5 h-3.5" /> Leave
          </TabsTrigger>
          <TabsTrigger value="clinic" className="flex items-center gap-1.5 data-[state=active]:bg-red-600 data-[state=active]:text-white">
            <Heart className="w-3.5 h-3.5" /> Clinic
          </TabsTrigger>
          <TabsTrigger value="discipline" className="flex items-center gap-1.5 data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <ShieldAlert className="w-3.5 h-3.5" /> Discipline
          </TabsTrigger>
          <TabsTrigger value="dining" className="flex items-center gap-1.5 data-[state=active]:bg-purple-600 data-[state=active]:text-white">
            <Utensils className="w-3.5 h-3.5" /> Dining
          </TabsTrigger>
          <TabsTrigger value="security" className="flex items-center gap-1.5 data-[state=active]:bg-slate-700 data-[state=active]:text-white">
            <Shield className="w-3.5 h-3.5" /> Security
          </TabsTrigger>
          <TabsTrigger value="sms" className="flex items-center gap-1.5 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <MessageSquare className="w-3.5 h-3.5" /> SMS
          </TabsTrigger>
        </TabsList>

        <div className="mt-4">
          <TabsContent value="overview"><BoardingStudents canEdit={canEdit} /></TabsContent>
          <TabsContent value="rollcall"><RollCallPanel canEdit={canEdit} /></TabsContent>
          <TabsContent value="leave"><LeavePanel canEdit={canEdit} /></TabsContent>
          <TabsContent value="clinic"><ClinicPanel canEdit={canEdit} /></TabsContent>
          <TabsContent value="discipline"><DisciplinePanel canEdit={canEdit} /></TabsContent>
          <TabsContent value="dining"><DiningPanel canEdit={canEdit} /></TabsContent>
          <TabsContent value="security"><SecurityPanel canEdit={canEdit} /></TabsContent>
          <TabsContent value="sms"><SMSPanel canEdit={canEdit} /></TabsContent>
        </div>
      </Tabs>
    </div>
  );
}