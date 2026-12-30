'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, Download, RefreshCw,
  ShieldAlert, ShieldCheck, Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  proctorEventTypes,
  type Action,
  type Dashboard,
  type ProctorEventType,
  type Room,
} from '@/lib/classroom';

type Props = {
  room: Room;
  state: Dashboard;
  busy: boolean;
  submit: (action: Action) => Promise<boolean>;
  refresh: () => void;
};

const EVENT_LABEL: Record<ProctorEventType, string> = {
  start: 'Started',
  tab_switch: 'Tab switch',
  window_blur: 'Window blur',
  fullscreen_exit: 'Fullscreen exit',
  copy_attempt: 'Copy/cut blocked',
  paste_attempt: 'Paste blocked',
  context_menu: 'Right-click',
  shortcut_blocked: 'Shortcut blocked',
  auto_submit: 'Auto-submitted',
  completed: 'Completed',
  disqualified: 'Disqualified',
};

const EVENT_BADGE: Record<ProctorEventType, string> = {
  start: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300',
  tab_switch: 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300',
  window_blur: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  fullscreen_exit: 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300',
  copy_attempt: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  paste_attempt: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  context_menu: 'border-zinc-500/35 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300',
  shortcut_blocked: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  auto_submit: 'border-zinc-500/40 bg-zinc-500/15 text-foreground',
  completed: 'border-zinc-400/40 bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950',
  disqualified: 'border-red-500/60 bg-red-500/15 text-red-700 dark:text-red-300 font-bold',
};

function csvCell(value: unknown) {
  const s = String(value ?? '');
  return '"' + (/^\s*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"';
}

function formatTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function ProctorPanel({ room, state, busy, submit, refresh }: Props) {
  const summary = useMemo(() => state.proctorSummary ?? [], [state.proctorSummary]);
  const events = useMemo(() => state.proctorEvents ?? [], [state.proctorEvents]);

  const [eventFilter, setEventFilter] = useState<'all' | ProctorEventType>('all');
  const [studentFilter, setStudentFilter] = useState<string>('all');

  const kpis = useMemo(() => {
    const attempts = summary.reduce((acc, r) => acc + r.attempts, 0);
    const totalViolations = summary.reduce((acc, r) => acc + r.totalFlags, 0);
    const disqualified = summary.reduce((acc, r) => acc + r.disqualifiedCount, 0);
    const cleanSubmissions = events.filter(
      (e) => (e.eventType === 'completed' || e.eventType === 'auto_submit') && e.violations === 0
    ).length;
    return { attempts, totalViolations, disqualified, cleanSubmissions };
  }, [summary, events]);

  const aliases = useMemo(
    () => Array.from(new Set(events.map((e) => e.alias))).sort(),
    [events]
  );

  const filteredEvents = useMemo(
    () =>
      events.filter((e) => {
        if (eventFilter !== 'all' && e.eventType !== eventFilter) return false;
        if (studentFilter !== 'all' && e.alias !== studentFilter) return false;
        return true;
      }),
    [events, eventFilter, studentFilter]
  );

  const exportCsv = () => {
    const rows = [
      ['Timestamp (ISO)', 'Student', 'Event Type', 'Assignment', 'Detail', 'Score', 'Total', 'Violations'],
      ...filteredEvents.map((e) => [
        e.recordedAt,
        e.alias,
        e.eventType,
        e.assignmentTitle ?? '',
        e.detail,
        e.score ?? '',
        e.total ?? '',
        e.violations,
      ]),
    ];
    const csv = rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devly-proctor-${room.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl glass-panel p-4 space-y-1">
          <p className="text-xs text-muted-foreground font-medium">Quiz attempts</p>
          <p className="text-2xl font-bold tabular-nums">{kpis.attempts}</p>
        </div>
        <div className="rounded-2xl glass-panel p-4 space-y-1">
          <p className="text-xs text-muted-foreground font-medium">Total violations</p>
          <p className={`text-2xl font-bold tabular-nums ${kpis.totalViolations > 0 ? 'text-amber-600 dark:text-amber-400' : ''}`}>
            {kpis.totalViolations}
          </p>
        </div>
        <div className="rounded-2xl glass-panel p-4 space-y-1">
          <p className="text-xs text-muted-foreground font-medium">Auto-disqualified</p>
          <p className={`text-2xl font-bold tabular-nums ${kpis.disqualified > 0 ? 'text-red-600 dark:text-red-400' : ''}`}>
            {kpis.disqualified}
          </p>
        </div>
        <div className="rounded-2xl glass-panel p-4 space-y-1">
          <p className="text-xs text-muted-foreground font-medium">Clean submissions</p>
          <p className="text-2xl font-bold tabular-nums">{kpis.cleanSubmissions}</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl glass-panel px-4 py-3">
        <p className="text-xs text-muted-foreground flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-foreground" />
          Browser-level integrity logging only: tab switches, window blurs, fullscreen exits, clipboard &amp; shortcuts. No webcam, audio, screen recording, or raw code.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={busy} onClick={refresh}>
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Refresh
          </Button>
          <Button variant="outline" size="sm" disabled={!filteredEvents.length} onClick={exportCsv}>
            <Download className="h-3.5 w-3.5 mr-1.5" /> Export Proctor CSV
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={busy || (!events.length && !summary.length)}
            className="text-red-500 hover:text-red-400"
            onClick={() => {
              if (confirm(`Clear all proctoring logs for "${room.title}"? This cannot be undone.`)) {
                void submit({ action: 'clear_proctor_logs', classId: room.id });
              }
            }}
          >
            <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Clear logs
          </Button>
        </div>
      </div>

      {/* Student integrity summary */}
      <section className="rounded-2xl glass-panel overflow-hidden">
        <div className="px-5 py-3.5 border-b flex items-center justify-between gap-2">
          <h2 className="font-semibold text-sm">Student integrity summary</h2>
          <span className="text-xs text-muted-foreground">{summary.length} {summary.length === 1 ? 'learner' : 'learners'}</span>
        </div>
        {!summary.length ? (
          <p className="p-5 text-sm text-muted-foreground">
            No proctored quiz activity recorded yet. Start an Intermediate or Hard assignment from the Assignments tab to test live event logging.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">Student</th>
                  <th className="text-right px-3 py-2.5 font-semibold">Attempts</th>
                  <th className="text-right px-3 py-2.5 font-semibold">Best</th>
                  <th className="text-right px-3 py-2.5 font-semibold">Tabs</th>
                  <th className="text-right px-3 py-2.5 font-semibold">FS Exits</th>
                  <th className="text-right px-3 py-2.5 font-semibold">Blurs</th>
                  <th className="text-right px-3 py-2.5 font-semibold">Copy/Paste</th>
                  <th className="text-right px-3 py-2.5 font-semibold">Shortcuts</th>
                  <th className="text-right px-3 py-2.5 font-semibold">DQ</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {summary.map((row) => {
                  const isFlagged = row.disqualifiedCount > 0 || row.totalFlags >= 3;
                  const isWatch = !isFlagged && row.totalFlags > 0;
                  return (
                    <tr key={row.alias} className="hover:bg-muted/20">
                      <td className="px-4 py-2.5 font-medium whitespace-nowrap">{row.alias}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{row.attempts}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                        {row.bestScore !== null && row.bestTotal ? `${row.bestScore}/${row.bestTotal}` : '—'}
                      </td>
                      <td className={`px-3 py-2.5 text-right tabular-nums ${row.tabSwitches > 0 ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-muted-foreground'}`}>
                        {row.tabSwitches}
                      </td>
                      <td className={`px-3 py-2.5 text-right tabular-nums ${row.fullscreenExits > 0 ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-muted-foreground'}`}>
                        {row.fullscreenExits}
                      </td>
                      <td className={`px-3 py-2.5 text-right tabular-nums ${row.windowBlurs > 0 ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-muted-foreground'}`}>
                        {row.windowBlurs}
                      </td>
                      <td className={`px-3 py-2.5 text-right tabular-nums ${row.copyPasteAttempts > 0 ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-muted-foreground'}`}>
                        {row.copyPasteAttempts}
                      </td>
                      <td className={`px-3 py-2.5 text-right tabular-nums ${row.shortcutsBlocked > 0 ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-muted-foreground'}`}>
                        {row.shortcutsBlocked}
                      </td>
                      <td className={`px-3 py-2.5 text-right tabular-nums ${row.disqualifiedCount > 0 ? 'text-red-600 dark:text-red-400 font-bold' : 'text-muted-foreground'}`}>
                        {row.disqualifiedCount}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {isFlagged ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-300">
                            <ShieldAlert className="h-3 w-3" /> Flagged
                          </span>
                        ) : isWatch ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            <AlertTriangle className="h-3 w-3" /> Watch
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-zinc-500/30 bg-zinc-500/10 px-2 py-0.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                            <CheckCircle2 className="h-3 w-3" /> Clean
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Live event timeline */}
      <section className="rounded-2xl glass-panel overflow-hidden">
        <div className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-sm">Live event timeline</h2>
            <span className="text-xs text-muted-foreground">({filteredEvents.length} shown · latest 120 stored)</span>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <select
              aria-label="Filter by event type"
              className="rounded-lg border bg-background px-2.5 py-1.5"
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value as 'all' | ProctorEventType)}
            >
              <option value="all">All events</option>
              {proctorEventTypes.map((t) => (
                <option key={t} value={t}>{EVENT_LABEL[t]}</option>
              ))}
            </select>
            <select
              aria-label="Filter by student"
              className="rounded-lg border bg-background px-2.5 py-1.5"
              value={studentFilter}
              onChange={(e) => setStudentFilter(e.target.value)}
            >
              <option value="all">All students</option>
              {aliases.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>

        {!filteredEvents.length ? (
          <p className="p-5 text-sm text-muted-foreground">No matching events.</p>
        ) : (
          <div className="max-h-[420px] overflow-y-auto divide-y">
            {filteredEvents.map((e) => (
              <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-sm hover:bg-muted/20">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border whitespace-nowrap ${EVENT_BADGE[e.eventType]}`}>
                    {EVENT_LABEL[e.eventType]}
                  </span>
                  <span className="font-medium truncate">{e.alias}</span>
                  {e.assignmentTitle && (
                    <span className="text-xs text-muted-foreground truncate">· {e.assignmentTitle}</span>
                  )}
                  {e.detail && (
                    <span className="text-xs text-muted-foreground">— {e.detail}</span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground shrink-0 tabular-nums">
                  {e.score !== null && e.total !== null && (
                    <span className="font-semibold text-foreground">{e.score}/{e.total}</span>
                  )}
                  {e.violations > 0 && (
                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                      {e.violations} {e.violations === 1 ? 'strike' : 'strikes'}
                    </span>
                  )}
                  <span>{formatTime(e.recordedAt)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
