'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from './ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetClose, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import {
  Lightbulb, CodeXml, Route, Sparkles, Book, Languages, Database, Wrench, Menu,
  LogOut, LogIn, BarChart2, Terminal, BrainCircuit, ChevronDown,
  WifiLow, WifiOff, Waypoints, GraduationCap
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '@/components/theme-toggle';
import { AdminSettings } from '@/components/admin-settings';
import { CommandPalette } from '@/components/command-palette';
import { useAuth } from '@/contexts/auth-context';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';

// ── Devly professional logo mark ──────────────────────────────────────────
function DevlyMark({ size = 36 }: { size?: number }) {
  return (
    <div
      className="devly-mark select-none shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="devly"
      >
        {/* Top diamond */}
        <path
          d="M 12 3 L 16 7 L 12 11 L 8 7 Z"
          className="fill-gray-900 dark:fill-white"
        />
        {/* Connecting line */}
        <line
          x1="12"
          y1="11"
          x2="12"
          y2="15"
          strokeWidth="1.5"
          className="stroke-gray-500 dark:stroke-gray-400"
        />
        {/* Bottom diamond */}
        <path
          d="M 12 15 L 14 17 L 12 19 L 10 17 Z"
          className="fill-gray-500 dark:fill-gray-400"
        />
      </svg>
    </div>
  );
}

// ── Devly brand wordmark ───────────────────────────────────────────────────
function DevlyWordmark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const isSmall = size === 'sm';
  return (
    <div
      className="devly-wordmark select-none flex items-baseline gap-[1px]"
      style={{
        fontFamily: '"Space Grotesk", ui-sans-serif, sans-serif',
      }}
    >
      <span
        className="font-bold text-gray-900 dark:text-white"
        style={{
          fontSize: isSmall ? '1.2rem' : '1.45rem',
          letterSpacing: '-0.02em',
        }}
      >
        dev
      </span>
      <span
        className="font-light text-gray-500 dark:text-gray-400"
        style={{
          fontSize: isSmall ? '1.2rem' : '1.45rem',
          letterSpacing: '-0.02em',
        }}
      >
        ly
      </span>
    </div>
  );
}

const primaryNav = [
  { href: '/dashboard', label: 'Dashboard', icon: BarChart2 },
  { href: '/learn',     label: 'Learn',     icon: BrainCircuit },
  { href: '/compiler',  label: 'Compiler',  icon: Terminal },
  { href: '/mentor',    label: 'Mentor',    icon: Lightbulb },
  { href: '/tutor',     label: 'Tutor',     icon: Sparkles },
  { href: '/classroom', label: 'Classroom', icon: GraduationCap },
];

const toolsNav = [
  { href: '/placement',         label: 'Placement prep', desc: 'Match résumés & mock interviews', icon: Route },
  { href: '/code-analysis',     label: 'AI Analysis',    desc: 'Review quality & Big-O',          icon: BrainCircuit },
  { href: '/explore',           label: 'Explore',        desc: 'Interactive domain roadmaps',     icon: Waypoints },
  { href: '/project-generator', label: 'Projects',       desc: 'AI project ideas',                icon: Sparkles },
  { href: '/summarizer',        label: 'Summarizer',     desc: 'Summarize learning resources',    icon: Book },
  { href: '/career-paths',      label: 'Career paths',   desc: 'Map your tech journey',           icon: Route },
  { href: '/languages',         label: 'Languages',      desc: 'Explore programming languages',   icon: Languages },
  { href: '/databases',         label: 'Databases',      desc: 'Learn about databases',           icon: Database },
  { href: '/tools',             label: 'Tools',          desc: 'Developer utilities',             icon: Wrench },
];

const allNav = [...primaryNav, ...toolsNav];

export function Header() {
  const pathname = usePathname();
  const { user, signOut, loading } = useAuth();
  const [toolsOpen, setToolsOpen] = useState(false);
  const [networkStatus, setNetworkStatus] = useState<'strong' | 'weak' | 'offline'>('strong');

  // Network connection monitor
  useEffect(() => {
    const updateNetworkStatus = () => {
      if (!navigator.onLine) {
        setNetworkStatus('offline');
        return;
      }
      
      const conn = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
      if (conn) {
        // Evaluate based on effective connection type or downlink speed
        if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.downlink < 1) {
          setNetworkStatus('weak');
        } else {
          setNetworkStatus('strong');
        }
      } else {
        // Fallback if Network Information API is not supported
        setNetworkStatus('strong');
      }
    };

    updateNetworkStatus();
    window.addEventListener('online', updateNetworkStatus);
    window.addEventListener('offline', updateNetworkStatus);
    
    const conn = (navigator as any).connection;
    if (conn) {
      conn.addEventListener('change', updateNetworkStatus);
    }

    return () => {
      window.removeEventListener('online', updateNetworkStatus);
      window.removeEventListener('offline', updateNetworkStatus);
      if (conn) {
        conn.removeEventListener('change', updateNetworkStatus);
      }
    };
  }, []);

  const handleSignOut = async () => {
    try { await signOut(); } catch (e) { console.error(e); }
  };

  const isActive = (href: string) => pathname === href;
  const isToolsActive = toolsNav.some(t => pathname === t.href);

  return (
    <header className="sticky top-0 z-50 glass-header">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">

        {/* ── Devly Logo ── */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
          <motion.div
            whileHover={{ scale: 1.08, rotate: 6 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 400, damping: 17 }}
          >
            <DevlyMark size={36} />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          >
            <DevlyWordmark size="md" />
          </motion.div>
        </Link>

        {/* ── Desktop Nav ── */}
        <nav className="hidden lg:flex items-center gap-1 flex-1 justify-center">
          {primaryNav.map(link => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
                isActive(link.href)
                  ? 'text-zinc-900 dark:text-zinc-200'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--accent)]'
              )}
            >
              <link.icon className="h-3.5 w-3.5" />
              {link.label}
              {isActive(link.href) && (
                <motion.div
                  layoutId="nav-pill"
                  className="absolute inset-0 rounded-lg glass-pill bg-zinc-900/[0.08] dark:bg-white/[0.11] border-zinc-500/30 dark:border-white/15 -z-10"
                  transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }}
                />
              )}
            </Link>
          ))}

          {/* Tools Dropdown */}
          <DropdownMenu open={toolsOpen} onOpenChange={setToolsOpen}>
            <DropdownMenuTrigger asChild>
              <button
                className={cn(
                  'flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors outline-none',
                  isToolsActive
                    ? 'text-zinc-800 dark:text-zinc-300 bg-zinc-400 dark:bg-zinc-300/10'
                    : 'text-gray-700 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5'
                )}
              >
                <Wrench className="h-3.5 w-3.5" />
                Tools
                <motion.div animate={{ rotate: toolsOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
                  <ChevronDown className="h-3 w-3" />
                </motion.div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-[460px] p-2.5 grid grid-cols-2 gap-1">
              {toolsNav.map(tool => (
                <DropdownMenuItem key={tool.href} asChild className="rounded-lg p-0 focus:bg-transparent">
                  <Link
                    href={tool.href}
                    onClick={() => setToolsOpen(false)}
                    className={cn(
                      'flex items-start gap-2.5 px-2.5 py-2 rounded-lg w-full transition-colors',
                      isActive(tool.href)
                        ? 'bg-zinc-400 dark:bg-zinc-300/10 text-zinc-900 dark:text-zinc-200'
                        : 'hover:bg-[var(--accent)] text-[var(--foreground)]'
                    )}
                  >
                    <tool.icon className="h-4 w-4 mt-0.5 shrink-0 text-zinc-800 dark:text-zinc-300" />
                    <div className="min-w-0">
                      <p className="font-medium text-xs truncate">{tool.label}</p>
                      <p className="text-[11px] text-[var(--muted-foreground)] truncate">{tool.desc}</p>
                    </div>
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>

        {/* ── Right Side ── */}
        <div className="flex items-center gap-2 shrink-0">
          
          <CommandPalette />

          {/* Quiet network indicator — shown only when degraded or offline */}
          {networkStatus !== 'strong' && (
            <div
              className={cn(
                'hidden sm:flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium border',
                networkStatus === 'weak'
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  : 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400'
              )}
              title={`Network: ${networkStatus}`}
            >
              {networkStatus === 'weak' ? <WifiLow className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span>{networkStatus === 'weak' ? 'Slow' : 'Offline'}</span>
            </div>
          )}

          <AdminSettings />
          <ThemeToggle />
          {!loading && (
            <>
              {user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                      <Avatar className="h-8 w-8 ring-2" style={{ '--tw-ring-color': 'rgba(161,161,170,0.4)' } as any}>
                        <AvatarImage src={user.photoURL || ''} alt={user.displayName || 'User'} />
                        <AvatarFallback className="text-xs font-bold text-zinc-800 dark:text-zinc-200" style={{ background: 'rgba(161,161,170,0.2)' }}>
                          {user.displayName?.charAt(0) || user.email?.charAt(0) || 'U'}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56" align="end">
                    <div className="flex items-center gap-2 p-3">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={user.photoURL || ''} />
                        <AvatarFallback className="text-xs text-zinc-800 dark:text-zinc-200" style={{ background: 'rgba(161,161,170,0.2)' }}>
                          {user.displayName?.charAt(0) || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col leading-none">
                        {user.displayName && <p className="font-semibold text-sm">{user.displayName}</p>}
                        {user.email && <p className="text-xs text-[var(--muted-foreground)] truncate max-w-[160px]">{user.email}</p>}
                      </div>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={handleSignOut}
                      className="text-red-500 focus:text-red-500 focus:bg-red-500/10 cursor-pointer"
                    >
                      <LogOut className="mr-2 h-4 w-4" />
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Button
                  asChild size="sm"
                  className="text-white"
                  style={{ background: 'linear-gradient(135deg, #52525b, #a1a1aa)' }}
                >
                  <Link href="/login" className="flex items-center gap-2">
                    <LogIn className="h-4 w-4" /> Sign In
                  </Link>
                </Button>
              )}
            </>
          )}

          {/* Mobile Hamburger */}
          <div className="lg:hidden">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon">
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">Open menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="bg-[var(--card)] border-[var(--border)] w-72">
                <SheetHeader>
                  <SheetTitle className="flex items-center gap-2.5">
                    <DevlyMark size={32} />
                    <DevlyWordmark size="sm" />
                  </SheetTitle>
                </SheetHeader>
                <nav className="flex flex-col gap-1 mt-6">
                  <p className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider px-3 mb-1">Main</p>
                  {primaryNav.map((link, i) => (
                    <SheetClose key={link.href} asChild>
                      <Link
                        href={link.href}
                        className={cn(
                          'flex items-center gap-3 rounded-xl p-3 text-sm font-medium transition-all',
                          isActive(link.href)
                            ? 'bg-zinc-400 dark:bg-zinc-300/10 text-zinc-900 dark:text-zinc-200'
                            : 'text-gray-400 hover:text-white hover:bg-white/5'
                        )}
                        style={{ animationDelay: `${i * 0.05}s` }}
                      >
                        <link.icon className="h-4 w-4" />
                        {link.label}
                      </Link>
                    </SheetClose>
                  ))}

                  <p className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider px-3 mt-4 mb-1">Tools</p>
                  {toolsNav.map((link, i) => (
                    <SheetClose key={link.href} asChild>
                      <Link
                        href={link.href}
                        className={cn(
                          'flex items-center gap-3 rounded-xl p-3 text-sm font-medium transition-all',
                          isActive(link.href)
                            ? 'bg-zinc-400 dark:bg-zinc-300/10 text-zinc-900 dark:text-zinc-200'
                            : 'text-gray-400 hover:text-white hover:bg-white/5'
                        )}
                      >
                        <link.icon className="h-4 w-4" />
                        {link.label}
                      </Link>
                    </SheetClose>
                  ))}

                  {user && (
                    <div className="border-t border-[var(--border)] pt-4 mt-4">
                      <div className="flex items-center gap-3 px-3 py-2 mb-2">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={user.photoURL || ''} />
                          <AvatarFallback className="text-xs text-zinc-800 dark:text-zinc-200" style={{ background: 'rgba(161,161,170,0.2)' }}>
                            {user.displayName?.charAt(0) || 'U'}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          {user.displayName && <p className="font-semibold text-sm">{user.displayName}</p>}
                          {user.email && <p className="text-xs text-[var(--muted-foreground)] truncate max-w-[160px]">{user.email}</p>}
                        </div>
                      </div>
                      <SheetClose asChild>
                        <Button
                          variant="ghost"
                          onClick={handleSignOut}
                          className="w-full justify-start gap-3 text-sm text-red-500 hover:text-red-500 hover:bg-red-500/10"
                        >
                          <LogOut className="h-4 w-4" /> Sign out
                        </Button>
                      </SheetClose>
                    </div>
                  )}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>

      </div>
    </header>
  );
}
