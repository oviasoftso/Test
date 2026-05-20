import { db } from '@/api/base44Client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Mail, Phone, User, Upload } from 'lucide-react';
import BulkImportDialog from '@/components/import/BulkImportDialog';

const TEACHER_SCHEMA = {
  type: 'object',
  properties: {
    full_name: { type: 'string', description: 'Full name of teacher' },
    email: { type: 'string', description: 'Email address' },
    phone: { type: 'string', description: 'Phone number' },
    department: { type: 'string', description: 'Department or subject area' },
  },
};

const TEACHER_PREVIEW_COLS = [
  { key: 'full_name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'department', label: 'Department' },
];

const roleColors = {
  admin: 'bg-violet-50 text-violet-700 dark:bg-violet-900/20 dark:text-violet-400',
  secretary: 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400',
  head_accountant: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400',
  teacher: 'bg-primary/10 text-primary',
};

export default function Staff() {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [showImport, setShowImport] = useState(false);
  const queryClient = useQueryClient();

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => db.entities.User.list(),
  });

  const filtered = users
    .filter(u => roleFilter === 'all' || u.role === roleFilter)
    .filter(u => !search || u.full_name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase()));

  const handleTeacherImport = async (records) => {
    for (const rec of records) {
      if (rec.full_name) {
        await db.users.inviteUser(rec.email || `${rec.full_name.replace(/\s+/g, '.').toLowerCase()}@school.local`, 'teacher');
      }
    }
    queryClient.invalidateQueries({ queryKey: ['users'] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <Button onClick={() => setShowImport(true)} variant="outline" className="flex-shrink-0 rounded-xl">
          <Upload className="w-4 h-4 mr-2" /> Bulk Import Teachers
        </Button>
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search staff..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-10 rounded-xl"
          />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-44 rounded-xl">
            <SelectValue placeholder="Filter role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="secretary">Secretary</SelectItem>
            <SelectItem value="head_accountant">Head Accountant</SelectItem>
            <SelectItem value="teacher">Teacher</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 stagger-children">
        {filtered.map(u => (
          <Card key={u.id} className="border-border/40 shadow-sm hover:shadow-card-hover transition-all duration-200 rounded-2xl">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                  {u.full_name?.[0] || 'U'}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13px] font-semibold text-foreground">{u.full_name || 'Unknown'}</h3>
                  <Badge className={roleColors[u.role] || roleColors.teacher}>
                    {u.role?.replace('_', ' ')}
                  </Badge>
                  {u.department && <p className="text-xs text-muted-foreground mt-1">{u.department}</p>}
                  <div className="flex flex-col gap-1 mt-2 text-[11px] text-muted-foreground">
                    {u.email && (
                      <span className="flex items-center gap-1 truncate">
                        <Mail className="w-3 h-3" /> {u.email}
                      </span>
                    )}
                    {u.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {u.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            <User className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-sm">No staff members found</p>
          </div>
        )}
      </div>

      <BulkImportDialog
        open={showImport}
        onOpenChange={setShowImport}
        title="Bulk Import Teachers"
        description="Upload a PDF or DOCX containing teacher information (name, email, phone, department). The AI will extract the records for you to review before importing."
        extractionSchema={TEACHER_SCHEMA}
        onImport={handleTeacherImport}
        previewColumns={TEACHER_PREVIEW_COLS}
      />
    </div>
  );
}
