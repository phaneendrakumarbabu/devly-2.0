import { NextRequest, NextResponse } from 'next/server';
import { checkCompilerLimit, recordCompilerRun } from '@/lib/server/compiler-quota';

// ─────────────────────────────────────────────────────────────────────────────
// JDoodle Compiler API  (free tier: 200 runs/day — no credit card needed)
//  1. Sign up at https://www.jdoodle.com/compiler-api/
//  2. Copy your clientId & clientSecret
//  3. Add to your .env.local:
//       JDOODLE_CLIENT_ID=your_client_id
//       JDOODLE_CLIENT_SECRET=your_client_secret
// ─────────────────────────────────────────────────────────────────────────────

const JDOODLE_API = 'https://api.jdoodle.com/v1/execute';

interface JDoodleLang {
  language:     string;
  versionIndex: string;
}

// Full language list: https://api.jdoodle.com/v1/info
const LANG_MAP: Record<string, JDoodleLang> = {
  python:     { language: 'python3',    versionIndex: '4' },
  javascript: { language: 'nodejs',     versionIndex: '4' },
  typescript: { language: 'typescript', versionIndex: '1' },
  java:       { language: 'java',       versionIndex: '4' },
  cpp:        { language: 'cpp17',      versionIndex: '1' },
  c:          { language: 'c',          versionIndex: '5' },
  go:         { language: 'go',         versionIndex: '4' },
  rust:       { language: 'rust',       versionIndex: '4' },
  ruby:       { language: 'ruby',       versionIndex: '4' },
  php:        { language: 'php',        versionIndex: '4' },
  csharp:     { language: 'csharp',     versionIndex: '4' },
  swift:      { language: 'swift',      versionIndex: '4' },
  kotlin:     { language: 'kotlinc',    versionIndex: '3' },
  scala:      { language: 'scala',      versionIndex: '4' },
  haskell:    { language: 'haskell',    versionIndex: '4' },
  bash:       { language: 'bash',       versionIndex: '4' },
  lua:        { language: 'lua',        versionIndex: '2' },
  r:          { language: 'r',          versionIndex: '4' },
  dart:       { language: 'dart',       versionIndex: '3' },
  elixir:     { language: 'elixir',     versionIndex: '0' },
};

export async function POST(req: NextRequest) {
  try {
    const clientId     = process.env.JDOODLE_CLIENT_ID;
    const clientSecret = process.env.JDOODLE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      return NextResponse.json(
        {
          error:
            '⚙️ Compiler not configured yet.\n\n' +
            'To enable code execution:\n' +
            '1. Sign up FREE at https://www.jdoodle.com/compiler-api/\n' +
            '2. Copy your Client ID & Secret\n' +
            '3. Add to your .env.local file:\n' +
            '   JDOODLE_CLIENT_ID=your_id\n' +
            '   JDOODLE_CLIENT_SECRET=your_secret\n' +
            '4. Restart the dev server',
        },
        { status: 503 },
      );
    }

    const forwarded = req.headers.get('x-forwarded-for');
    const clientIp = (forwarded ? forwarded.split(',')[0].trim() : '') || req.headers.get('x-real-ip') || 'local';
    const limit = checkCompilerLimit(clientIp);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error:
            limit.reason === 'daily_quota'
              ? `Daily JDoodle compile limit reached (${limit.dailyUsed}/${limit.dailyLimit}). Toggle "Local Pyodide" for offline Python or try again after midnight UTC.`
              : `Too many compile requests. Please wait ${limit.retryAfterSec}s before running again.`,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(limit.retryAfterSec),
            'X-JDoodle-Daily-Used': String(limit.dailyUsed),
          },
        },
      );
    }

    const { code, language, stdin } = await req.json();

    if (!code || !language || typeof code !== 'string' || typeof language !== 'string') {
      return NextResponse.json(
        { error: 'code and language are required' },
        { status: 400 },
      );
    }

    if (code.length > 20_000) {
      return NextResponse.json(
        { error: 'Code exceeds the 20,000 character limit.' },
        { status: 413 },
      );
    }

    if (typeof stdin === 'string' && stdin.length > 5_000) {
      return NextResponse.json(
        { error: 'Standard input exceeds the 5,000 character limit.' },
        { status: 413 },
      );
    }

    const lang = language.toLowerCase();
    const runtime = LANG_MAP[lang];

    if (!runtime) {
      return NextResponse.json(
        {
          error: `"${language}" is not supported yet. Available: ${Object.keys(LANG_MAP).join(', ')}`,
        },
        { status: 400 },
      );
    }

    const payload = {
      clientId,
      clientSecret,
      script:       code,
      language:     runtime.language,
      versionIndex: runtime.versionIndex,
      ...(stdin ? { stdin } : {}),
    };

    const response = await fetch(JDOODLE_API, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
    });

    const result = await response.json();

    // JDoodle error handling
    if (!response.ok || result.error) {
      const msg = result.error || `JDoodle API error: ${response.status}`;
      // Quota exceeded
      if (msg.includes('Quota') || msg.includes('limit')) {
        throw new Error('Daily compile limit reached (200/day). Resets at midnight UTC.');
      }
      throw new Error(msg);
    }

    recordCompilerRun();

    const output   = result.output ?? '';
    const exitCode = (result.statusCode === 200) ? 0 : 1;

    // JDoodle puts everything in result.output — stderr is mixed in
    // Detect common error patterns to split stdout vs stderr
    const isError =
      output.includes('error:') ||
      output.includes('Error:') ||
      output.includes('Exception') ||
      output.includes('Traceback') ||
      exitCode !== 0;

    return NextResponse.json(
      {
        stdout:   isError ? '' : output,
        stderr:   isError ? output : '',
        exitCode,
        language: lang,
        version:  `${runtime.language} v${runtime.versionIndex}`,
        memory:   result.memory,
        cpuTime:  result.cpuTime,
      },
      {
        headers: {
          'X-RateLimit-Remaining': String(limit.remainingWindow),
          'X-JDoodle-Daily-Used': String(limit.dailyUsed + 1),
        },
      },
    );

  } catch (err: any) {
    console.error('[Compiler API]', err);
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 },
    );
  }
}
