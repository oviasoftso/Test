import React from 'react';
import { cn } from '@/lib/utils';

const palette = {
  blue: {
    bg: 'bg-gradient-to-br from-indigo-500 to-indigo-600',
    border: 'border-indigo-400/20',
    iconBg: 'bg-white/15',
    iconColor: 'text-white/90',
    label: 'text-white/60',
    value: 'text-white',
    sub: 'text-white/45',
    accent: 'bg-white/20',
  },
  gold: {
    bg: 'bg-gradient-to-br from-amber-400 to-amber-500',
    border: 'border-amber-300/20',
    iconBg: 'bg-black/10',
    iconColor: 'text-amber-900/80',
    label: 'text-amber-900/50',
    value: 'text-amber-950',
    sub: 'text-amber-900/40',
    accent: 'bg-black/10',
  },
  green: {
    bg: 'bg-gradient-to-br from-emerald-500 to-emerald-600',
    border: 'border-emerald-400/20',
    iconBg: 'bg-white/15',
    iconColor: 'text-white/90',
    label: 'text-white/60',
    value: 'text-white',
    sub: 'text-white/45',
    accent: 'bg-white/20',
  },
  red: {
    bg: 'bg-gradient-to-br from-rose-500 to-rose-600',
    border: 'border-rose-400/20',
    iconBg: 'bg-white/15',
    iconColor: 'text-white/90',
    label: 'text-white/60',
    value: 'text-white',
    sub: 'text-white/45',
    accent: 'bg-white/20',
  },
  purple: {
    bg: 'bg-gradient-to-br from-violet-500 to-violet-600',
    border: 'border-violet-400/20',
    iconBg: 'bg-white/15',
    iconColor: 'text-white/90',
    label: 'text-white/60',
    value: 'text-white',
    sub: 'text-white/45',
    accent: 'bg-white/20',
  },
  orange: {
    bg: 'bg-gradient-to-br from-orange-500 to-orange-600',
    border: 'border-orange-400/20',
    iconBg: 'bg-white/15',
    iconColor: 'text-white/90',
    label: 'text-white/60',
    value: 'text-white',
    sub: 'text-white/45',
    accent: 'bg-white/20',
  },
};

export default function StatCard({ title, value, icon: Icon, color = 'blue', subtitle }) {
  const p = palette[color] || palette.blue;

  return (
    <div className={cn(
      'relative overflow-hidden rounded-2xl p-5 card-hover cursor-default',
      'shadow-md',
      p.bg,
    )}>
      {/* Corner geometry */}
      <div className="absolute top-0 right-0 w-24 h-24 rounded-bl-[60px] bg-black/[0.06] pointer-events-none" />

      {/* Bottom accent */}
      <div className={cn('absolute bottom-0 left-0 right-0 h-[2px]', p.accent, 'opacity-50')} />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={cn('text-[10px] font-semibold tracking-[0.1em] uppercase leading-none mb-3', p.label)}>
            {title}
          </p>
          <p className={cn('text-[34px] font-extrabold leading-none tracking-tight', p.value)}>
            {value}
          </p>
          {subtitle && (
            <p className={cn('text-[11px] mt-2.5 font-medium', p.sub)}>{subtitle}</p>
          )}
        </div>

        <div className={cn('p-2.5 rounded-xl flex-shrink-0', p.iconBg)}>
          <Icon className={cn('w-[18px] h-[18px]', p.iconColor)} />
        </div>
      </div>
    </div>
  );
}
