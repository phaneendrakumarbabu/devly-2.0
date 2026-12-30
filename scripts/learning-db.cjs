const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { Client } = require('pg');
const { loadEnvConfig } = require('@next/env');

async function setup(demo) {
  if (demo) {
    const file = '.env.learn-demo';
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, 'DEVLY_DEMO_PASSWORD=' + randomBytes(32).toString('hex') + '\n',
        { mode: 0o600, flag: 'wx' });
    }
    const password = /^DEVLY_DEMO_PASSWORD=([a-f0-9]{64})$/.exec(fs.readFileSync(file, 'utf8').trim())?.[1];
    if (!password) throw new Error('Invalid demo database configuration');
    const url = 'postgresql://devly:' + password + '@127.0.0.1:15439/devly_demo';
    process.env.DEVLY_DEMO_URL = url;
    execFileSync('docker', ['compose', '-f', 'db/compose.yaml', 'up', '-d', '--wait'], {
      stdio: 'inherit', env: { ...process.env, DEVLY_DEMO_PASSWORD: password },
    });
  } else {
    loadEnvConfig(process.cwd(), true);
  }
  const connectionString = demo ? process.env.DEVLY_DEMO_URL : process.env.LEARNING_DATABASE_URL;
  if (!connectionString) throw new Error('Set LEARNING_DATABASE_URL in .env.local');
  const client = new Client({ connectionString, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    await client.query(fs.readFileSync('db/learning.sql', 'utf8'));
    console.log('Devly learning tables are ready.');
  } finally { await client.end(); }
}

module.exports = setup;
if (require.main === module) {
  setup(process.argv.includes('--demo')).catch(err => { console.error(err.message); process.exitCode = 1; });
}
