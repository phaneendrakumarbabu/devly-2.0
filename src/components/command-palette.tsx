'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search, BarChart2, Waypoints, Terminal, BrainCircuit, Route, Sparkles,
  Book, Languages, Database, Wrench, Lightbulb, GraduationCap, Compass,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const COMMANDS = [
  { href: '/dashboard', label: 'Dashboard', group: 'Core', desc: 'KPIs, heatmap, streaks & quick launch', icon: BarChart2 },
  { href: '/learn', label: 'Adaptive Practice', group: 'Core', desc: 'Python track & mastery forecasting', icon: BrainCircuit },
  { href: '/compiler', label: 'Compiler IDE', group: 'Core', desc: '20-language sandbox + Local Pyodide + collab', icon: Terminal },
  { href: '/mentor', label: 'Coding Mentor', group: 'Core', desc: 'Progressive hints with trace verification', icon: Lightbulb },
  { href: '/tutor', label: 'AI Tutor', group: 'Core', desc: 'Conversational lessons & verified math checks', icon: Sparkles },
  { href: '/classroom', label: 'Classroom / Admin', group: 'Core', desc: 'Classes, assignments, reports & admin', icon: GraduationCap },
  { href: '/placement', label: 'Placement Prep', group: 'AI Tools', desc: 'PDF résumé match & mock interviews', icon: Route },
  { href: '/code-analysis', label: 'AI Code Analysis', group: 'AI Tools', desc: 'Review code quality & Big-O complexity', icon: BrainCircuit },
  { href: '/explore', label: 'Explore Constellation', group: 'AI Tools', desc: 'Interactive domain roadmaps & quizzes', icon: Compass },
  { href: '/project-generator', label: 'Project Generator', group: 'AI Tools', desc: 'Tailored project ideas by level & stack', icon: Sparkles },
  { href: '/summarizer', label: 'Summarizer', group: 'AI Tools', desc: 'Summarize technical docs & articles', icon: Book },
  { href: '/career-paths', label: 'Career Paths', group: 'Reference', desc: 'Guided career tracks & skill maps', icon: Waypoints },
  { href: '/languages', label: 'Languages', group: 'Reference', desc: 'Explore programming languages', icon: Languages },
  { href: '/databases', label: 'Databases', group: 'Reference', desc: 'Compare database technologies', icon: Database },
  { href: '/tools', label: 'Developer Tools', group: 'Reference', desc: 'Frameworks, cloud & utility guides', icon: Wrench },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMANDS;
    return COMMANDS.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.desc.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    setActive(0);
  }, [query, open]);

  const go = (href: string) => {
    setOpen(false);
    setQuery('');
    router.push(href);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden sm:flex items-center gap-2 h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--muted)]/70 hover:bg-[var(--accent)] text-xs text-[var(--muted-foreground)] transition-colors"
        aria-label="Quick search (Ctrl+K)"
      >
        <Search className="h-3.5 w-3.5" />
        <span className="hidden xl:inline">Search…</span>
        <kbd className="rounded border border-[var(--border)] bg-[var(--background)] px-1.5 py-0.5 text-[10px] font-mono">
          Ctrl K
        </kbd>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden gap-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Quick Jump</DialogTitle>
          </DialogHeader>
          <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-3.5 py-3">
            <Search className="h-4 w-4 text-muted-foreground shrink-0" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActive((i) => Math.min(filtered.length - 1, i + 1));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActive((i) => Math.max(0, i - 1));
                } else if (e.key === 'Enter' && filtered[active]) {
                  e.preventDefault();
                  go(filtered[active].href);
                }
              }}
              placeholder="Jump to a page or tool…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div className="max-h-80 overflow-y-auto p-2 space-y-1">
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">No matching pages.</p>
            ) : (
              filtered.map((item, idx) => (
                <button
                  key={item.href}
                  type="button"
                  onMouseEnter={() => setActive(idx)}
                  onClick={() => go(item.href)}
                  className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                    idx === active ? 'bg-zinc-400 dark:bg-zinc-300/10 text-zinc-800 dark:text-zinc-300' : 'hover:bg-[var(--accent)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <item.icon className="h-4 w-4 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.label}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{item.desc}</p>
                    </div>
                  </div>
                  <span className="text-[10px] text-muted-foreground shrink-0">{item.group}</span>
                </button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
