import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Home } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function PageNotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center app-bg p-6">
      <div className="text-center">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center mx-auto mb-6">
          <span className="text-2xl font-bold text-white">M</span>
        </div>
        <h1 className="text-6xl font-extrabold text-foreground tracking-tight">404</h1>
        <p className="text-muted-foreground mt-2 mb-6">Page not found</p>
        <Link to={createPageUrl('Dashboard')}>
          <Button className="rounded-xl">
            <Home className="w-4 h-4 mr-2" /> Back to Dashboard
          </Button>
        </Link>
      </div>
    </div>
  );
}
