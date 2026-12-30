'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

export function Hero3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState({ x: 0.5, y: 0.5 });
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const checkDark = () => setIsDark(document.documentElement.classList.contains('dark'));
    checkDark();
    const observer = new MutationObserver(checkDark);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      setMousePos({
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
      });
    };
    window.addEventListener('mousemove', handler);
    return () => window.removeEventListener('mousemove', handler);
  }, []);

  const gridColor = isDark ? 'rgba(161,161,170,0.18)' : 'rgba(161,161,170,0.12)';
  const bg        = isDark
    ? 'linear-gradient(180deg, #0a0d14 0%, #080b10 60%, #060810 100%)'
    : 'linear-gradient(180deg, #f0f4ff 0%, #e8f0fe 60%, #dce8fd 100%)';
  const orb1      = isDark ? 'rgba(161,161,170,0.32)'  : 'rgba(161,161,170,0.18)';
  const orb2      = isDark ? 'rgba(99,102,241,0.25)'  : 'rgba(99,102,241,0.12)';
  const nodeBg    = isDark ? 'rgba(161,161,170,0.9)'   : 'rgba(113,113,122,0.8)';
  const nodeGlow  = isDark ? 'rgba(161,161,170,0.6)'   : 'rgba(113,113,122,0.4)';
  const ringColor = isDark ? 'rgba(161,161,170,0.7)'   : 'rgba(113,113,122,0.5)';
  const stemColor = isDark ? 'rgba(161,161,170,0.5)'   : 'rgba(113,113,122,0.4)';
  const maskEnd   = isDark ? '#080b10'                : 'var(--background)';

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden transition-all duration-700"
      style={{ background: bg }}
    >
      {/* ── CSS Grid Lines ── */}
      <div
        className="absolute inset-0 transition-all duration-700"
        style={{
          opacity: 1,
          backgroundImage: `
            linear-gradient(${gridColor} 1px, transparent 1px),
            linear-gradient(90deg, ${gridColor} 1px, transparent 1px)
          `,
          backgroundSize: '60px 60px',
        }}
      />

      {/* ── Perspective-skewed grid (bottom half for depth) ── */}
      <div
        className="absolute inset-x-0 bottom-0 transition-all duration-700"
        style={{
          height: '55%',
          backgroundImage: `
            linear-gradient(${gridColor} 1px, transparent 1px),
            linear-gradient(90deg, ${gridColor} 1px, transparent 1px)
          `,
          backgroundSize: '60px 60px',
          maskImage: 'linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 100%)',
        }}
      />

      {/* ── Large Blue Glow (top-left) ── */}
      <motion.div
        animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0.75, 0.5] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute pointer-events-none"
        style={{
          top: '-15%', left: '-5%',
          width: '55%', height: '70%',
          background: `radial-gradient(ellipse at center, ${orb1} 0%, transparent 70%)`,
          borderRadius: '50%',
          filter: 'blur(60px)',
        }}
      />

      {/* ── Secondary glow (top-right) ── */}
      <motion.div
        animate={{ scale: [1, 1.2, 1], opacity: [0.35, 0.6, 0.35] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut', delay: 3 }}
        className="absolute pointer-events-none"
        style={{
          top: '-10%', right: '-8%',
          width: '45%', height: '60%',
          background: `radial-gradient(ellipse at center, ${orb2} 0%, transparent 70%)`,
          borderRadius: '50%',
          filter: 'blur(80px)',
        }}
      />

      {/* ── Mouse-reactive spotlight ── */}
      <div
        className="absolute inset-0 pointer-events-none transition-all duration-300"
        style={{
          background: `radial-gradient(600px circle at ${mousePos.x * 100}% ${mousePos.y * 100}%, rgba(161,161,170,0.06) 0%, transparent 70%)`,
        }}
      />

      {/* ── Network / WiFi icon (top-center) ── */}
      <div className="absolute top-[8%] left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none">
        {/* Signal rings */}
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            animate={{ opacity: [0.15, 0.65, 0.15], scale: [0.95, 1.05, 0.95] }}
            transition={{ duration: 2.5, repeat: Infinity, delay: i * 0.4, ease: 'easeInOut' }}
            style={{
              width: `${28 + i * 18}px`,
              height: `${14 + i * 9}px`,
              borderRadius: '50% 50% 0 0',
              borderTop: `2px solid ${ringColor}`,
              borderLeft: `2px solid ${ringColor}`,
              borderRight: `2px solid ${ringColor}`,
              borderBottom: 'none',
              position: 'absolute',
              top: `${-2 - i * 10}px`,
            }}
          />
        ))}
        {/* Center dot */}
        <motion.div
          animate={{ opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            width: '8px', height: '8px',
            borderRadius: '50%',
            background: nodeBg,
            boxShadow: `0 0 10px ${nodeGlow}`,
            marginTop: '12px',
          }}
        />
        {/* Stem */}
        <div style={{ width: '2px', height: '18px', background: stemColor, marginTop: '2px' }} />
        {/* Base */}
        <div style={{ width: '14px', height: '3px', borderRadius: '2px', background: stemColor }} />
      </div>

      {/* ── Floating network nodes ── */}
      {[
        { x: '12%', y: '30%', size: 3, delay: 0 },
        { x: '25%', y: '18%', size: 2, delay: 0.5 },
        { x: '78%', y: '22%', size: 3, delay: 1.2 },
        { x: '88%', y: '42%', size: 2, delay: 0.8 },
        { x: '68%', y: '60%', size: 2, delay: 1.8 },
        { x: '20%', y: '62%', size: 2, delay: 2.1 },
      ].map((dot, i) => (
        <motion.div
          key={i}
          animate={{ opacity: [0.2, 0.8, 0.2], scale: [0.8, 1.3, 0.8] }}
          transition={{ duration: 3 + i * 0.5, repeat: Infinity, delay: dot.delay }}
          className="absolute rounded-full pointer-events-none"
          style={{
            left: dot.x, top: dot.y,
            width: `${dot.size * 2}px`, height: `${dot.size * 2}px`,
            background: nodeBg,
            boxShadow: `0 0 8px ${nodeGlow}`,
          }}
        />
      ))}

      {/* ── Bottom masking gradient ── */}
      <div
        className="absolute inset-x-0 bottom-0 pointer-events-none"
        style={{
          height: '40%',
          background: `linear-gradient(to bottom, transparent 0%, ${maskEnd} 100%)`,
        }}
      />
    </div>
  );
}
