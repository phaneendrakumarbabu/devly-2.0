'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import type { Domain } from '@/lib/domains';
import * as Icons from 'lucide-react';

type DomainCardProps = {
  domain: Omit<Domain, 'icon'> & { icon?: any };
  progress?: number; // 0–100, optional
};

const FALLBACK_ICONS: Record<string, React.ComponentType<any>> = {
  'web-development': Icons.Code2,
  'app-development': Icons.Smartphone,
  'machine-learning': Icons.BrainCircuit,
  'cloud-devops': Icons.Cloud,
  'ui-ux-design': Icons.PenTool,
  'video-editing': Icons.Film,
  'content-creation': Icons.Megaphone,
  'graphic-design': Icons.Paintbrush,
  'blockchain': Icons.Blocks,
  'cybersecurity': Icons.ShieldCheck,
  'kubernetes': Icons.Box,
  'apache-kafka': Icons.Waypoints,
  'generative-ai': Icons.Sparkles,
  'llms': Icons.Bot,
  'game-development': Icons.Gamepad2,
  'data-engineering': Icons.DatabaseZap,
  'ar-vr-development': Icons.View,
  'internet-of-things': Icons.Cpu,
  'quality-assurance': Icons.ClipboardCheck,
  'product-management': Icons.GanttChartSquare,
  'data-analytics': Icons.BarChart,
  'technical-writing': Icons.FileText,
  'linux': Icons.Terminal,
  'aws': Icons.Cloud,
  'azure': Icons.Cloud,
};

const ACCENTS = [
  { lightBg: 'rgba(24, 24, 27, 0.08)', lightIcon: '#18181b', darkBg: 'rgba(255, 255, 255, 0.11)', darkIcon: '#f4f4f5' },
  { lightBg: 'rgba(39, 39, 42, 0.09)', lightIcon: '#27272a', darkBg: 'rgba(244, 244, 245, 0.10)', darkIcon: '#e4e4e7' },
  { lightBg: 'rgba(63, 63, 70, 0.09)', lightIcon: '#18181b', darkBg: 'rgba(228, 228, 231, 0.11)', darkIcon: '#fafafa' },
  { lightBg: 'rgba(24, 24, 27, 0.07)', lightIcon: '#09090b', darkBg: 'rgba(255, 255, 255, 0.12)', darkIcon: '#f4f4f5' },
];

function useIsDark() {
  const [isDark, setIsDark] = useState(false);
  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
    const obs = new MutationObserver(() =>
      setIsDark(document.documentElement.classList.contains('dark'))
    );
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return isDark;
}

export function DomainCard({ domain, progress }: DomainCardProps) {
  const [hovered, setHovered] = useState(false);
  const isDark = useIsDark();
  const Icon = (domain.icon && (typeof domain.icon === 'function' || typeof domain.icon === 'object'))
    ? domain.icon
    : (FALLBACK_ICONS[domain.slug] || Icons.Code2);
  const accent = ACCENTS[Math.abs(domain.name.charCodeAt(0)) % ACCENTS.length];

  const iconBg    = isDark ? accent.darkBg   : accent.lightBg;
  const iconColor = isDark ? accent.darkIcon : accent.lightIcon;

  const statusLabel =
    progress === undefined ? null
    : progress === 0       ? { text: 'New',         bg: 'bg-zinc-500/10',  color: 'text-zinc-700 dark:text-zinc-300'  }
    : progress === 100     ? { text: 'Completed',    bg: 'bg-zinc-900/10 dark:bg-white/15', color: 'text-zinc-900 dark:text-zinc-100' }
    :                        { text: 'In Progress',  bg: 'bg-amber-500/10',   color: 'text-amber-700 dark:text-amber-300'   };

  return (
    <Link href={`/domain/${domain.slug}`} className="group block h-full">
      <div
        className={`h-full flex flex-col gap-3 p-5 rounded-2xl glass-panel glass-panel-hover ${
          hovered ? '-translate-y-1' : ''
        }`}
        style={{ borderColor: hovered ? iconColor + '66' : undefined }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Icon + optional status chip */}
        <div className="flex items-start justify-between">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110"
            style={{ background: iconBg }}
          >
            <Icon className="h-6 w-6 transition-colors" style={{ color: iconColor }} />
          </div>
          {statusLabel && (
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${statusLabel.bg} ${statusLabel.color}`}>
              {statusLabel.text}
            </span>
          )}
        </div>

        {/* Title */}
        <h3
          className="font-bold text-base text-[var(--foreground)] leading-tight transition-colors"
          style={{ color: hovered ? iconColor : undefined }}
        >
          {domain.name}
        </h3>

        {/* Description */}
        <p className="text-sm text-[var(--muted-foreground)] leading-relaxed flex-1 line-clamp-2">
          {domain.description}
        </p>

        {/* Progress bar (when progress prop is provided) */}
        {progress !== undefined && (
          <div className="space-y-1">
            <div className="w-full h-1.5 rounded-full bg-[var(--border)]">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progress}%`,
                  background: `linear-gradient(90deg, ${iconColor}, ${iconColor}99)`,
                }}
              />
            </div>
            <p className="text-[10px] text-[var(--muted-foreground)] font-medium">{progress}% complete</p>
          </div>
        )}

        {/* Explore arrow */}
        <div
          className="flex items-center gap-1 text-xs font-semibold mt-1 transition-colors"
          style={{ color: iconColor }}
        >
          Explore
          <svg
            className="h-3 w-3 transition-transform group-hover:translate-x-0.5"
            fill="none" stroke="currentColor" viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    </Link>
  );
}
