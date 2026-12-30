import type { Metadata } from 'next';
import { Inter, Space_Grotesk, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { Header } from '@/components/header';
import { cn } from '@/lib/utils';
import { TechNewsBot } from '@/components/tech-news-bot';
import { AuthProvider } from '@/contexts/auth-context';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-space-grotesk' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains-mono' });

export const metadata: Metadata = {
  title: 'Devly – AI Learning Platform for Developers',
  description: 'Code, create, and ship faster with local-first AI mentoring, adaptive Python practice, collaborative coding, and classroom analytics.',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-48x48.png', sizes: '48x48', type: 'image/png' },
      { url: '/favicon-64x64.png', sizes: '64x64', type: 'image/png' },
      { url: '/favicon-128x128.png', sizes: '128x128', type: 'image/png' },
      { url: '/favicon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/favicon-256x256.png', sizes: '256x256', type: 'image/png' },
      { url: '/favicon-512x512.png', sizes: '512x512', type: 'image/png' },
      { url: '/favicon.ico', type: 'image/x-icon' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(inter.variable, spaceGrotesk.variable, jetbrainsMono.variable)}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                const theme = localStorage.getItem('theme');
                const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                if (theme === 'dark' || (!theme && prefersDark)) {
                  document.documentElement.classList.add('dark');
                }
              })();
            `,
          }}
        />
      </head>
      <body className={cn('font-sans antialiased min-h-screen flex flex-col relative overflow-x-hidden bg-background text-foreground selection:bg-zinc-400 dark:selection:bg-zinc-300/20 selection:text-zinc-900 dark:selection:text-zinc-200')}>
        {/* Ambient monochrome light fields so frosted glass panels have rich optical depth */}
        <div className="pointer-events-none fixed inset-0 -z-10 ambient-glass-bg" aria-hidden="true">
          <div className="absolute inset-0 ambient-glass-grid opacity-70" />
          <div className="absolute -top-40 -left-32 h-[30rem] w-[30rem] rounded-full bg-zinc-300/40 dark:bg-white/[0.055] blur-[120px] animate-float" />
          <div className="absolute top-1/3 -right-40 h-[34rem] w-[34rem] rounded-full bg-zinc-400/25 dark:bg-zinc-400/[0.06] blur-[130px] animate-float-delayed" />
          <div className="absolute -bottom-44 left-1/3 h-[28rem] w-[28rem] rounded-full bg-zinc-300/30 dark:bg-zinc-500/[0.055] blur-[120px]" />
        </div>
        <AuthProvider>
          <Header />
          <main className="flex-1">{children}</main>
          <Toaster />
          <TechNewsBot />
        </AuthProvider>
      </body>
    </html>
  );
}
