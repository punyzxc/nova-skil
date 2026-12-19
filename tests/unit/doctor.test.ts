import { afterAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const folders: string[] = [];
const script = resolve('scripts/doctor.mjs');
const names = ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_WEBHOOK_SECRET', 'GOOGLE_SPREADSHEET_ID', 'GOOGLE_SERVICE_ACCOUNT_EMAIL', 'GOOGLE_PRIVATE_KEY'];
const privateKey = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ format: 'pem', type: 'pkcs8' }).toString();
const fakeValues: Record<string, string> = {
  TELEGRAM_BOT_TOKEN: '123456:unique-doctor-demo-token',
  TELEGRAM_WEBHOOK_SECRET: 'unique-doctor-demo-secret',
  GOOGLE_SPREADSHEET_ID: 'unique-doctor-demo-sheet',
  GOOGLE_SERVICE_ACCOUNT_EMAIL: 'unique-doctor-demo@example.com',
  GOOGLE_PRIVATE_KEY: privateKey,
};
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'novaskill-doctor-'));
  folders.push(root);
  mkdirSync(join(root, 'src', 'app'), { recursive: true });
  mkdirSync(join(root, 'node_modules', 'next'), { recursive: true });
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'novaskill-sales-intelligence', dependencies: { next: '16.5.3' } }));
  writeFileSync(join(root, 'package-lock.json'), '{}');
  writeFileSync(join(root, 'src', 'app', 'page.tsx'), '');
  writeFileSync(join(root, 'node_modules', 'next', 'package.json'), '{}');
  return root;
}
function run(root: string, args: string[] = [], values: Record<string, string> = {}) {
  const env = { ...process.env };
  for (const name of names) delete env[name];
  Object.assign(env, values);
  return spawnSync(process.execPath, [script, ...args], { cwd: root, env, encoding: 'utf8' });
}
afterAll(() => {
  // Delete only test-created exact directories under the OS temp directory.
  for (const folder of folders) {
    if (!resolve(folder).startsWith(resolve(tmpdir()) + '\\') && !resolve(folder).startsWith(resolve(tmpdir()) + '/')) throw new Error('Unexpected test temp path');
    rmSync(folder, { recursive: true, force: true });
  }
});

describe('local release doctor', () => {
  it('allows the report with no integration credentials and names missing inputs', () => {
    const result = run(fixture());
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Отчёт не зависит от Telegram');
    for (const name of names) expect(result.stdout).toContain(name);
    expect(result.stderr).toBe('');
  });
  it('fails strict Telegram preflight when credentials are absent', () => {
    const result = run(fixture(), ['--telegram']);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('Telegram не настроен');
  });
  it('accepts a valid local PEM and never prints any credential values', () => {
    const result = run(fixture(), ['--telegram'], fakeValues);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('RSA PEM проверен локально');
    const output = result.stdout + result.stderr;
    for (const value of Object.values(fakeValues)) expect(output).not.toContain(value);
    expect(output).not.toContain('BEGIN PRIVATE KEY');
  });
  it('loads .env.local and safely reports malformed key data', () => {
    const root = fixture();
    const values = { ...fakeValues, GOOGLE_PRIVATE_KEY: 'unique-invalid-sensitive-key' };
    writeFileSync(join(root, '.env.local'), Object.entries(values).map(([key, value]) => `${key}=${value}`).join('\n'));
    const result = run(root, ['--telegram']);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('GOOGLE_PRIVATE_KEY не является');
    for (const value of Object.values(values)) expect(result.stdout + result.stderr).not.toContain(value);
  });
  it('rejects malformed token configuration without echoing it or a stack', () => {
    const values = { ...fakeValues, TELEGRAM_BOT_TOKEN: 'unique-bad-token/secret?invalid' };
    const result = run(fixture(), ['--telegram'], values);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('неверный формат конфигурации');
    expect(result.stdout + result.stderr).not.toContain(values.TELEGRAM_BOT_TOKEN);
    expect(result.stderr).toBe('');
  });
  it('flags incomplete dependencies and an incorrect working directory', () => {
    const root = fixture();
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'novaskill-sales-intelligence', dependencies: { absent: '1.0.0' } }));
    expect(run(root).stdout).toContain('npm ci');
    expect(run(root).status).toBe(1);
    writeFileSync(join(root, 'package.json'), '{}');
    expect(run(root).stdout).toContain('из корня NovaSkill');
  });
  it('prints usage without accepting or echoing arbitrary arguments', () => {
    expect(run(fixture(), ['--help']).status).toBe(0);
    const result = run(fixture(), ['unique-untrusted-secret-argument']);
    expect(result.status).toBe(1);
    expect(result.stdout + result.stderr).not.toContain('unique-untrusted-secret-argument');
  });
});
