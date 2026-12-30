'use client';

import { domains, type Domain } from '@/lib/domains';
import { DomainCard } from '@/components/domain-card';
import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import Link from 'next/link';
import { motion, useInView, useMotionValue, animate } from 'framer-motion';
import { Search, LayoutDashboard, Terminal, BrainCircuit, Code2, Rocket, Users, Trophy, Target } from 'lucide-react';
import { PrismFluxLoader } from '@/components/ui/prism-loader';
import { Hero3D } from '@/components/ui/hero-3d';
import { FeatureCard } from '@/components/ui/feature-card';

// ── Count-up number component ──────────────────────────────────────────────
function CountUp({ to, suffix = '' }: { to: number | string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const count = useMotionValue(0);
  const isNumeric = typeof to === 'number';

  useEffect(() => {
    if (!inView || !isNumeric) return;
    const controls = animate(count, to as number, {
      duration: 1.8,
      ease: 'easeOut',
      onUpdate(v) {
        if (ref.current) ref.current.textContent = Math.round(v).toString() + suffix;
      },
    });
    return controls.stop;
  }, [inView, to, suffix, count, isNumeric]);

  return <span ref={ref}>{isNumeric ? '0' + suffix : to}</span>;
}

const TECH_LANGS = [
  { name: 'JavaScript', emoji: '⚡' },
  { name: 'Python',     emoji: '🐍' },
  { name: 'Java',       emoji: '☕' },
  { name: 'C++',        emoji: '⚙️' },
  { name: 'SQL',        emoji: '🗄️' },
  { name: 'TypeScript', emoji: '🔷' },
  { name: 'Go',         emoji: '🐹' },
  { name: 'Rust',       emoji: '🦀' },
  { name: 'Ruby',       emoji: '💎' },
  { name: 'Swift',      emoji: '🍎' },
  { name: 'Kotlin',     emoji: '🎯' },
  { name: 'PHP',        emoji: '🐘' },
  { name: 'C#',         emoji: '🎮' },
  { name: 'Scala',      emoji: '🔴' },
  { name: 'Haskell',    emoji: '🔮' },
  { name: 'Dart',       emoji: '🎪' },
];

export default function HomePage() {
  const [search, setSearch]             = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const { user, loading }               = useAuth();
  const router                          = useRouter();
  const inputRef                        = useRef<HTMLInputElement>(null);
  const dropdownRef                     = useRef<HTMLUListElement>(null);

  const firstName = user ? (user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'Developer') : 'Developer';

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
        <div className="text-center">
          <PrismFluxLoader size={52} className="mx-auto mb-4" />
          <p className="text-[var(--muted-foreground)] text-sm">Loading…</p>
        </div>
      </div>
    );
  }

  const filterDomains = (domain: Domain) => {
    const q = search.toLowerCase();
    return (
      domain.name.toLowerCase().includes(q) ||
      domain.description.toLowerCase().includes(q) ||
      domain.slug.toLowerCase().includes(q) ||
      domain.roadmap.some((s: any) => s.title.toLowerCase().includes(q)) ||
      domain.resources.some((r: any) => r.title.toLowerCase().includes(q))
    );
  };

  const filteredDomains = search ? domains.filter(filterDomains) : domains;
  const dropdownDomains = search ? filteredDomains.slice(0, 8) : [];

  const handleBlur  = () => setTimeout(() => setDropdownOpen(false), 120);
  const handleFocus = () => {
    if (dropdownDomains.length > 0 && search.length > 0) setDropdownOpen(true);
  };

  return (
    <div className="min-h-screen bg-transparent text-[var(--foreground)] transition-colors duration-300 overflow-hidden">

      {/* ── 3D Animated Hero Background ── */}
      <div className="absolute inset-x-0 top-0 z-0" style={{ height: '100vh' }}>
        <Hero3D />
        <div
          className="absolute inset-x-0 bottom-0 pointer-events-none"
          style={{
            height: '35%',
            background: 'linear-gradient(to bottom, transparent 0%, var(--background) 100%)',
          }}
        />
      </div>

      <div className="relative z-10">

        {/* ══════════════ HERO ══════════════ */}
        <section
          className="relative flex flex-col items-center justify-center text-center px-4"
          style={{ minHeight: '100vh', paddingTop: '64px' }}
        >
          {/* Main heading — uses foreground so it's white in dark, dark in light */}
          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="text-5xl md:text-6xl lg:text-7xl font-black leading-tight tracking-tight text-[var(--foreground)]"
          >
            Master Programming with Devly
          </motion.h1>

          {/* Blue accent subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1, ease: 'easeOut' }}
            className="text-2xl md:text-3xl font-bold mt-3 text-zinc-600 dark:text-zinc-300 dark:text-zinc-300"
          >
            Empowering the Next Generation of Developers
          </motion.p>

          {/* Subtext */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.18, ease: 'easeOut' }}
            className="text-[var(--muted-foreground)] mt-4 text-base md:text-lg max-w-xl mx-auto"
          >
            Build, test, and deploy faster with AI-driven analysis, intelligent code completion, and real-world projects.
          </motion.p>
          {user && (
            <>
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.26, ease: 'easeOut' }}
                className="mt-6 text-base md:text-lg font-semibold text-zinc-600 dark:text-zinc-300 dark:text-zinc-300"
              >
                Welcome back, {user.displayName || firstName} 👋
              </motion.p>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.32 }}
                className="text-[var(--muted-foreground)] text-sm mt-1"
              >
                Here&apos;s a quick snapshot of your learning progress
              </motion.p>
            </>
          )}

          {/* CTA buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.38 }}
            className="flex items-center justify-center gap-3 mt-7 flex-wrap"
          >
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold text-white transition-all duration-200 hover:brightness-110 hover:-translate-y-0.5"
                  style={{ background: '#52525b', boxShadow: '0 0 20px rgba(113,113,122,0.4)' }}
                >
                  <LayoutDashboard className="h-4 w-4" /> Dashboard
                </Link>
                <Link
                  href="/compiler"
                  className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold text-zinc-800 dark:text-zinc-200 border border-blue-400 dark:border-zinc-500 hover:-translate-y-0.5 transition-all duration-200 bg-blue-50/60 dark:bg-blue-900/20"
                >
                  <Terminal className="h-4 w-4" /> Interactive Compiler
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold text-white transition-all duration-200 hover:brightness-110 hover:-translate-y-0.5"
                  style={{ background: '#52525b', boxShadow: '0 0 20px rgba(113,113,122,0.4)' }}
                >
                  <Rocket className="h-4 w-4" /> Get Started Free
                </Link>
                <button
                  onClick={() => {
                    document.getElementById('domain-search')?.scrollIntoView({ behavior: 'smooth' });
                    document.getElementById('domain-search')?.focus();
                  }}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold text-zinc-800 dark:text-zinc-200 border border-blue-400 dark:border-zinc-500 hover:-translate-y-0.5 transition-all duration-200 bg-blue-50/60 dark:bg-blue-900/20"
                >
                  <Search className="h-4 w-4" /> Explore Domains
                </button>
              </>
            )}
          </motion.div>
        </section>

        {/* ══════════════ LEARN IN YOUR FAVORITE LANGUAGE ══════════════ */}
        <section className="mb-24 overflow-hidden">
          <h2 className="text-2xl font-bold text-[var(--foreground)] text-center mb-8">
            Learn in Your Favorite Language
          </h2>
          <div className="relative">
            {/* Fade masks */}
            <div className="absolute left-0 top-0 bottom-0 w-24 z-10 pointer-events-none"
              style={{ background: 'linear-gradient(to right, var(--background), transparent)' }} />
            <div className="absolute right-0 top-0 bottom-0 w-24 z-10 pointer-events-none"
              style={{ background: 'linear-gradient(to left, var(--background), transparent)' }} />
            {/* Row 1 */}
            <div className="flex gap-3 mb-3" style={{ width: 'max-content', animation: 'marquee 30s linear infinite' }}>
              {[...TECH_LANGS, ...TECH_LANGS].map((lang, i) => (
                <Link
                  key={`r1-${i}`}
                  href="/compiler"
                  className="flex flex-col items-center gap-2 px-5 py-4 rounded-xl border border-blue-200 dark:border-blue-900/40 bg-blue-50/50 dark:bg-blue-950/20 hover:border-blue-400 dark:hover:border-zinc-500 hover:-translate-y-1 transition-all flex-shrink-0 min-w-[90px]"
                >
                  <span className="text-2xl">{lang.emoji}</span>
                  <span className="text-xs font-semibold text-[var(--muted-foreground)] whitespace-nowrap">{lang.name}</span>
                </Link>
              ))}
            </div>
            {/* Row 2 */}
            <div className="flex gap-3" style={{ width: 'max-content', animation: 'marquee-reverse 28s linear infinite' }}>
              {[...TECH_LANGS, ...TECH_LANGS].reverse().map((lang, i) => (
                <Link
                  key={`r2-${i}`}
                  href="/compiler"
                  className="flex flex-col items-center gap-2 px-5 py-4 rounded-xl border border-blue-200 dark:border-blue-900/40 bg-blue-50/50 dark:bg-blue-950/20 hover:border-blue-400 dark:hover:border-zinc-500 hover:-translate-y-1 transition-all flex-shrink-0 min-w-[90px]"
                >
                  <span className="text-2xl">{lang.emoji}</span>
                  <span className="text-xs font-semibold text-[var(--muted-foreground)] whitespace-nowrap">{lang.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ══════════════ QUICK STATS ══════════════ */}
        <section className="max-w-4xl mx-auto px-4 mb-28">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              { label: 'Domains Available',   value: domains.length, suffix: '', color: '#a1a1aa' },
              { label: 'AI Tools',            value: 3,              suffix: '', color: '#22d3ee' },
              { label: 'Languages Supported', value: '20+',          suffix: '', color: '#818cf8' },
            ].map(stat => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="relative text-center py-8 px-6 rounded-2xl border border-blue-200 dark:border-blue-900/40 bg-blue-50/40 dark:bg-blue-950/20 hover:border-blue-400 dark:hover:border-zinc-900 dark:border-zinc-200 transition-all group overflow-hidden"
              >
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl bg-zinc-400 dark:bg-zinc-300/5" />
                <p className="text-4xl font-black mb-1" style={{ color: stat.color }}>
                  <CountUp to={stat.value} suffix={stat.suffix} />
                </p>
                <p className="text-sm text-[var(--muted-foreground)] font-semibold tracking-wide uppercase">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ══════════════ PLATFORM FEATURES (Bento Grid) ══════════════ */}
        <section className="max-w-7xl mx-auto px-4 mb-28">
          <div className="text-center mb-14">
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-4xl md:text-5xl font-black text-[var(--foreground)] mb-4 tracking-tight"
            >
              Why Devly?
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-[var(--muted-foreground)] text-lg max-w-2xl mx-auto"
            >
              Experience a revolutionary approach to learning with our AI-powered ecosystem.
            </motion.p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <FeatureCard
              className="md:col-span-8"
              title="Real-time Compiler"
              description="Write, run, and test your code instantly in a professional-grade Monaco editor. No setup required."
              icon={<Terminal className="h-6 w-6" />}
              gradient="from-zinc-600 to-zinc-400"
              delay={0.1}
            />
            <FeatureCard
              className="md:col-span-4"
              title="AI Code Analysis"
              description="Get instant feedback, bug fixes, and optimization suggestions powered by AI."
              icon={<BrainCircuit className="h-6 w-6" />}
              gradient="from-indigo-500 to-zinc-500"
              delay={0.2}
            />
            <FeatureCard
              className="md:col-span-4"
              title="Gamified Learning"
              description="Earn achievements, level up your skills, and compete on leaderboards."
              icon={<Trophy className="h-6 w-6" />}
              gradient="from-zinc-400 to-cyan-400"
              delay={0.3}
            />
            <FeatureCard
              className="md:col-span-8"
              title="Career Roadmaps"
              description="Follow structured paths tailored to your goals, curated by industry experts and AI."
              icon={<Target className="h-6 w-6" />}
              gradient="from-sky-500 to-zinc-700"
              delay={0.4}
            />
            <FeatureCard
              className="md:col-span-6"
              title="Interactive Projects"
              description="Build real-world applications instead of just solving algorithm puzzles. Learn by doing."
              icon={<Code2 className="h-6 w-6" />}
              gradient="from-zinc-800 to-indigo-600"
              delay={0.5}
            />
            <FeatureCard
              className="md:col-span-6"
              title="Community Driven"
              description="Join a thriving community of learners. Share solutions, get help, and grow together."
              icon={<Users className="h-6 w-6" />}
              gradient="from-cyan-500 to-zinc-500"
              delay={0.6}
            />
          </div>
        </section>

        {/* ══════════════ HOW IT WORKS (Journey) ══════════════ */}
        <section className="max-w-7xl mx-auto px-4 mb-28 relative">
          <div className="absolute inset-0 -z-10 blur-[120px] rounded-full opacity-30 bg-zinc-400 dark:bg-zinc-300/10" />
          <h2 className="text-4xl md:text-5xl font-black text-[var(--foreground)] text-center mb-20 tracking-tight">
            Your Journey to Mastery
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12 md:gap-8 relative">
            {/* Connecting line */}
            <div className="hidden md:block absolute top-12 left-[calc(12.5%+40px)] right-[calc(12.5%+40px)] h-px z-0 bg-gradient-to-r from-transparent via-zinc-400/40 to-transparent" />

            {[
              { icon: <Target className="w-8 h-8 text-zinc-800 dark:text-zinc-200" />, glow: '#a1a1aa', title: '1. Pick a Path',    desc: 'Select a domain and follow an AI-curated roadmap.' },
              { icon: <Terminal className="w-8 h-8 text-zinc-800 dark:text-zinc-200" />, glow: '#a1a1aa', title: '2. Write Code',     desc: 'Practice directly in the browser with our IDE.' },
              { icon: <BrainCircuit className="w-8 h-8 text-zinc-800 dark:text-zinc-200" />, glow: '#a1a1aa', title: '3. Get Feedback',  desc: 'Our AI analyzes your code and suggests improvements.' },
              { icon: <Rocket className="w-8 h-8 text-zinc-800 dark:text-zinc-200" />, glow: '#d4d4d8', title: '4. Build Projects', desc: 'Apply your skills to real-world applications.' },
            ].map((step, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.12 }}
                className="relative z-10 flex flex-col items-center text-center group"
              >
                <div
                  className="relative w-24 h-24 rounded-3xl border border-blue-200 dark:border-blue-800/40 bg-blue-50/50 dark:bg-blue-950/20 flex items-center justify-center mb-8 group-hover:-translate-y-2 group-hover:shadow-xl transition-all duration-500"
                >
                  <div
                    className="absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                    style={{ background: `radial-gradient(circle at center, ${step.glow}22, transparent 70%)` }}
                  />
                  {step.icon}
                </div>
                <h3 className="text-xl font-bold text-[var(--foreground)] mb-3 tracking-tight">{step.title}</h3>
                <p className="text-base text-[var(--muted-foreground)] px-4 leading-relaxed">{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ══════════════ EXPLORE TECH DOMAINS ══════════════ */}
        <section className="max-w-7xl mx-auto px-4 pb-20">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl font-black text-[var(--foreground)]">Explore Tech Domains</h2>
              <p className="text-[var(--muted-foreground)] text-sm mt-1">
                Browse roadmaps, resources &amp; project ideas for every domain
              </p>
            </div>

            {/* Search */}
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted-foreground)]" />
              <input
                ref={inputRef}
                id="domain-search"
                type="text"
                value={search}
                onChange={e => {
                  setSearch(e.target.value);
                  setDropdownOpen(e.target.value.length > 0 && dropdownDomains.length > 0);
                }}
                onFocus={handleFocus}
                onBlur={handleBlur}
                placeholder="Search domains…"
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-blue-200 dark:border-blue-900/40 bg-[var(--card)] text-[var(--foreground)] text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 dark:focus:ring-blue-600 focus:border-blue-400 dark:focus:border-zinc-900 dark:border-zinc-200 transition-all placeholder:text-[var(--muted-foreground)] shadow-sm"
                autoComplete="off"
              />
              {dropdownOpen && dropdownDomains.length > 0 && (
                <ul
                  ref={dropdownRef}
                  className="absolute left-0 right-0 z-50 bg-[var(--card)] border border-[var(--border)] rounded-xl mt-1.5 shadow-xl max-h-64 overflow-auto animate-scale-in"
                >
                  {dropdownDomains.map(domain => (
                    <li
                      key={domain.slug}
                      className="px-4 py-3 cursor-pointer hover:bg-[var(--muted)] transition-colors"
                      onMouseDown={e => {
                        e.preventDefault();
                        setDropdownOpen(false);
                        setSearch('');
                        router.push(`/domain/${domain.slug}`);
                      }}
                    >
                      <span className="font-semibold text-[var(--foreground)] text-sm">{domain.name}</span>
                      <span className="block text-xs text-[var(--muted-foreground)] mt-0.5">{domain.description}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Domain grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredDomains.length > 0 ? (
              filteredDomains.map((domain, index) => (
                <div
                  key={domain.slug}
                  className="animate-fade-in-up"
                  style={{ animationDelay: `${0.04 * (index % 8)}s` }}
                >
                  <DomainCard domain={domain} />
                </div>
              ))
            ) : (
              <div className="col-span-full text-center text-[var(--muted-foreground)] py-16">
                <Search className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="font-medium">No domains found for &ldquo;{search}&rdquo;</p>
              </div>
            )}
          </div>
        </section>

      </div>
    </div>
  );
}
