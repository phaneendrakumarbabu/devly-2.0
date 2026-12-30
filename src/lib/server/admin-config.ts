import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';

export type PersistedAdminSettings = {
  showModelIndicator: boolean;
  preferredOllamaModel?: string;
};

export const ADMIN_SETTINGS_FILE = path.join(process.cwd(), 'db', 'admin-settings.json');
const DEFAULT_SETTINGS: PersistedAdminSettings = { showModelIndicator: false };

export function readAdminSettingsSync(): PersistedAdminSettings {
  try {
    const raw = fs.readFileSync(ADMIN_SETTINGS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    const model =
      typeof parsed?.preferredOllamaModel === 'string' &&
      /^[a-z0-9_.:-]+$/i.test(parsed.preferredOllamaModel) &&
      !/cloud/i.test(parsed.preferredOllamaModel)
        ? parsed.preferredOllamaModel
        : undefined;
    return {
      showModelIndicator: Boolean(parsed?.showModelIndicator),
      ...(model ? { preferredOllamaModel: model } : {}),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function writeAdminSettings(next: PersistedAdminSettings): Promise<void> {
  await fs.promises.mkdir(path.dirname(ADMIN_SETTINGS_FILE), { recursive: true });
  await fs.promises.writeFile(ADMIN_SETTINGS_FILE, JSON.stringify(next, null, 2) + '\n', 'utf8');
}

export async function probePostgres(): Promise<{ configured: boolean; reachable: boolean; target: string }> {
  const url = process.env.LEARNING_DATABASE_URL || '';
  if (!url) return { configured: false, reachable: false, target: 'not set' };
  try {
    const parsed = new URL(url);
    const host = parsed.hostname || '127.0.0.1';
    const port = Number(parsed.port) || 5432;
    const reachable = await new Promise<boolean>((resolve) => {
      const sock = new net.Socket();
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        sock.destroy();
        resolve(ok);
      };
      sock.setTimeout(1000);
      sock.once('connect', () => done(true));
      sock.once('timeout', () => done(false));
      sock.once('error', () => done(false));
      sock.connect(port, host);
    });
    return { configured: true, reachable, target: `${host}:${port}` };
  } catch {
    return { configured: true, reachable: false, target: 'invalid URL' };
  }
}
