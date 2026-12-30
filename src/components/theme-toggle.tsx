'use client';

import { useState, useCallback, useRef, useEffect, type CSSProperties } from 'react';

type Phase = 'idle' | 'covering' | 'revealing';

const DURATION = 480; // ms per half

function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <line x1="12" y1="1"  x2="12" y2="3"  />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22"  y1="4.22"  x2="5.64"  y2="5.64"  />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1"  y1="12" x2="3"  y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22"  y1="19.78" x2="5.64"  y2="18.36" />
      <line x1="18.36" y1="5.64"  x2="19.78" y2="4.22"  />
    </svg>
  );
}

/**
 * ThemeToggle with full-screen curtain wipe.
 *
 * Animation sequence:
 * 1. "covering"  → curtain slides DOWN from top (scaleY 0→1, origin=top)
 * 2. Theme swaps mid-curtain
 * 3. "revealing" → curtain slides UP from bottom (scaleY 1→0, origin=bottom)
 */
export function ThemeToggle() {
  const [isDark, setIsDark]   = useState(false);
  const [mounted, setMounted] = useState(false);
  const [phase, setPhase]     = useState<Phase>('idle');
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const bgColor               = useRef('');

  // Read saved/system theme on mount
  useEffect(() => {
    const saved = localStorage.getItem('theme');
    const sysDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = saved === 'dark' || (!saved && sysDark);
    setIsDark(dark);
    document.documentElement.classList.toggle('dark', dark);
    setMounted(true);
  }, []);

  const toggle = useCallback(() => {
    if (phase !== 'idle') return;
    const next = !isDark;
    // Destination background colour — what the page will look like after switch
    bgColor.current = next ? '#0a0a0a' : '#ffffff';

    // Step 1: slide curtain DOWN (covering)
    setPhase('covering');

    setTimeout(() => {
      // Step 2: swap theme while screen is hidden
      setIsDark(next);
      document.documentElement.classList.toggle('dark', next);
      localStorage.setItem('theme', next ? 'dark' : 'light');

      // Step 3: slide curtain UP (revealing)
      setPhase('revealing');

      setTimeout(() => {
        // Step 4: reset
        setPhase('idle');
      }, DURATION + 60);
    }, DURATION);
  }, [phase, isDark]);

  // ── Curtain style per phase ────────────────────────────────────────────
  //
  // "covering"  → scaleY goes 0→1 from the TOP   (slides down)
  // "revealing" → scaleY goes 1→0 from the BOTTOM (slides up, reveals from top)
  //
  const getCurtainStyle = (): CSSProperties => {
    const base: CSSProperties = {
      position:      'fixed',
      inset:         0,
      background:    bgColor.current || 'transparent',
      zIndex:        99999,
      pointerEvents: 'none',
      willChange:    'transform',
    };

    if (phase === 'covering') {
      return {
        ...base,
        transformOrigin: 'top',
        transform:       'scaleY(1)',
        transition:      `transform ${DURATION}ms cubic-bezier(0.76, 0, 0.24, 1)`,
        // starts at scaleY(0) — but since we just mounted covering we need it
        // to animate FROM 0. We handle this via the animation below.
      };
    }

    if (phase === 'revealing') {
      return {
        ...base,
        transformOrigin: 'bottom',
        transform:       'scaleY(0)',
        transition:      `transform ${DURATION}ms cubic-bezier(0.76, 0, 0.24, 1)`,
      };
    }

    // idle — fully hidden, no transition
    return {
      ...base,
      transform:  'scaleY(0)',
      transition: 'none',
    };
  };

  if (!mounted) {
    return (
      <button
        className="w-9 h-9 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--muted)] text-[var(--muted-foreground)]"
        disabled aria-hidden
      >
        <MoonIcon />
      </button>
    );
  }

  return (
    <>
      <CurtainOverlay phase={phase} style={getCurtainStyle()} />

      <button
        id="theme-toggle-btn"
        onClick={toggle}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => { setHovered(false); setPressed(false); }}
        onMouseDown={() => setPressed(true)}
        onMouseUp={() => setPressed(false)}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        aria-pressed={isDark}
        className="w-9 h-9 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)] shadow-sm"
        style={{
          transform:  `scale(${pressed ? 0.88 : hovered ? 1.12 : 1})`,
          transition: 'transform 0.14s ease',
        }}
      >
        {isDark ? <SunIcon /> : <MoonIcon />}
      </button>
    </>
  );
}

// ── Curtain sub-component ─────────────────────────────────────────────────
// Separate component so the 'covering' phase mounts fresh at scaleY(0)
// and React sees a real style change → triggers CSS transition
function CurtainOverlay({ phase, style }: { phase: Phase; style: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // When covering starts, element is freshly mounted at scaleY(0).
    // Force a reflow so the browser registers the starting state
    // BEFORE the transition to scaleY(1) begins.
    if (phase === 'covering' && ref.current) {
      // Snap to 0 without transition
      ref.current.style.transition = 'none';
      ref.current.style.transform  = 'scaleY(0)';
      // Force reflow
      void ref.current.getBoundingClientRect();
      // Now apply the transition
      ref.current.style.transition = `transform ${DURATION}ms cubic-bezier(0.76, 0, 0.24, 1)`;
      ref.current.style.transform  = 'scaleY(1)';
    }
  }, [phase]);

  if (phase === 'idle') return null;

  return <div ref={ref} aria-hidden="true" style={style} />;
}