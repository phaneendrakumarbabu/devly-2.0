'use client';

import React, { useRef } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion';

interface FeatureCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  gradient?: string;
  delay?: number;
  className?: string;
}

export function FeatureCard({
  title,
  description,
  icon,
  gradient = 'from-zinc-600 to-zinc-400',
  delay = 0,
  className = '',
}: FeatureCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  // 3D rotation motion values
  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);

  // Smooth springs for 3D rotation values
  const springConfig = { damping: 25, stiffness: 180 };
  const rotateXSpring = useSpring(rotateX, springConfig);
  const rotateYSpring = useSpring(rotateY, springConfig);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const { left, top, width, height } = ref.current.getBoundingClientRect();
    
    // Set mouse coordinates for Spotlight radial gradient
    mouseX.set(e.clientX - left);
    mouseY.set(e.clientY - top);

    // Calculate rotation based on center of card
    const centerX = left + width / 2;
    const centerY = top + height / 2;
    const offsetX = e.clientX - centerX;
    const offsetY = e.clientY - centerY;

    const maxRotation = 10; // Max rotation degrees
    const rX = -(offsetY / (height / 2)) * maxRotation;
    const rY = (offsetX / (width / 2)) * maxRotation;

    rotateX.set(rX);
    rotateY.set(rY);
  };

  const handleMouseLeave = () => {
    // Reset rotations to 0 on mouse leave
    rotateX.set(0);
    rotateY.set(0);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.6, delay }}
      className={`relative h-full w-full rounded-3xl glass-panel glass-panel-hover p-8 group overflow-hidden ${className}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      ref={ref}
      style={{
        rotateX: rotateXSpring,
        rotateY: rotateYSpring,
        transformStyle: 'preserve-3d',
        perspective: '1000px',
      }}
    >
      {/* ── Spotlight Hover Effect ── */}
      <motion.div
        className="pointer-events-none absolute -inset-px rounded-3xl opacity-0 transition duration-300 group-hover:opacity-100"
        style={{
          background: useMotionTemplate`
            radial-gradient(
              400px circle at ${mouseX}px ${mouseY}px,
              rgba(161,161,170, 0.15),
              transparent 80%
            )
          `,
        }}
      />
      
      {/* ── Inner gradient glow ── */}
      <div className={`absolute -right-10 -top-10 h-32 w-32 rounded-full blur-3xl transition-all duration-500 group-hover:scale-150 bg-gradient-to-br ${gradient} opacity-10 dark:opacity-20`} />

      {/* ── Content ── */}
      <div className="relative z-10 flex flex-col h-full" style={{ transformStyle: 'preserve-3d' }}>
        <div
          className={`mb-6 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-lg shadow-black/25`}
          style={{ transform: 'translateZ(30px)' }}
        >
          {icon}
        </div>
        
        <h3 className="mb-3 text-2xl font-bold text-[var(--foreground)] tracking-tight" style={{ transform: 'translateZ(20px)' }}>
          {title}
        </h3>
        
        <p className="text-base text-[var(--muted-foreground)] leading-relaxed flex-1" style={{ transform: 'translateZ(15px)' }}>
          {description}
        </p>
      </div>
    </motion.div>
  );
}
