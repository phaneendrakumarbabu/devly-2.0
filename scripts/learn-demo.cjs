// Local-only placeholders let the existing shared layout initialise without live API keys.
const { spawn } = require('node:child_process');
async function start() {
  if (process.argv.includes('--db')) await require('./learning-db.cjs')(true);
  const child = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'dev', '-H', '127.0.0.1', '-p', '4000'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      NEXT_PUBLIC_LEARNING_DEMO: '1',
      DEVLY_DEMO_URL: process.argv.includes('--db') ? process.env.DEVLY_DEMO_URL : '',
      NEXT_PUBLIC_FIREBASE_API_KEY: 'local-demo',
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-devly',
      NEXT_PUBLIC_FIREBASE_APP_ID: 'demo-devly-app',
      GEMINI_API_KEY: 'local-demo',
    },
  });
  child.on('exit', code => { process.exitCode = code ?? 1; });
}
start().catch(err => { console.error(err.message); process.exitCode = 1; });
