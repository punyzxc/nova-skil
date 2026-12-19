import { createSign } from 'node:crypto';
import type { TelegramDependencies } from './handler';

type IntegrationConfig = {
  botToken: string;
  webhookSecret: string;
  spreadsheetId: string;
  serviceAccount: string;
  privateKey: string;
};

export function readConfig(): IntegrationConfig | null {
  const { TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, GOOGLE_SPREADSHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY } = process.env;
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_WEBHOOK_SECRET || !GOOGLE_SPREADSHEET_ID || !GOOGLE_SERVICE_ACCOUNT_EMAIL || !GOOGLE_PRIVATE_KEY) return null;
  // Credentials are configuration, but malformed tokens must not become URL path/query syntax.
  if (!/^\d+:[A-Za-z0-9_-]+$/.test(TELEGRAM_BOT_TOKEN) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(GOOGLE_SERVICE_ACCOUNT_EMAIL) || !GOOGLE_PRIVATE_KEY.trim()) return null;
  if (!/^[A-Za-z0-9_-]{16,256}$/.test(TELEGRAM_WEBHOOK_SECRET) || !/^[A-Za-z0-9_-]+$/.test(GOOGLE_SPREADSHEET_ID)) return null;
  return { botToken: TELEGRAM_BOT_TOKEN, webhookSecret: TELEGRAM_WEBHOOK_SECRET, spreadsheetId: GOOGLE_SPREADSHEET_ID, serviceAccount: GOOGLE_SERVICE_ACCOUNT_EMAIL, privateKey: GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n') };
}

async function apiJson(url: string, init: RequestInit): Promise<Record<string, unknown>> {
  const result = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(10_000) });
  if (!result.ok) throw new Error('Upstream request failed');
  const body: unknown = await result.json();
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new Error('Invalid upstream response');
  return body as Record<string, unknown>;
}

export function createDependencies(config: IntegrationConfig): TelegramDependencies {
  let token: { value: string; expires: number } | undefined;
  async function accessToken(): Promise<string> {
    if (token && token.expires > Date.now() + 60_000) return token.value;
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const claims = Buffer.from(JSON.stringify({ iss: config.serviceAccount, scope: 'https://www.googleapis.com/auth/spreadsheets', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })).toString('base64url');
    const unsigned = `${header}.${claims}`;
    const signer = createSign('RSA-SHA256');
    signer.update(unsigned);
    signer.end();
    const assertion = `${unsigned}.${signer.sign(config.privateKey).toString('base64url')}`;
    const result = await apiJson('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) });
    if (typeof result.access_token !== 'string' || !result.access_token || /\s/.test(result.access_token) || typeof result.expires_in !== 'number' || !Number.isFinite(result.expires_in) || result.expires_in <= 0) throw new Error('Invalid OAuth response');
    token = { value: result.access_token, expires: Date.now() + result.expires_in * 1000 };
    return token.value;
  }
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${config.spreadsheetId}/values/`;
  async function sheets(range: string, suffix = '', init: RequestInit = {}) {
    const access = await accessToken();
    return apiJson(`${base}${encodeURIComponent(range)}${suffix}`, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access}` } });
  }
  return {
    secret: config.webhookSecret,
    async hasUpdate(updateId) {
      const result = await sheets("'Задача 2'!C2:C");
      if (result.values !== undefined && !Array.isArray(result.values)) throw new Error('Invalid Sheets response');
      const rows: unknown[] = result.values ?? [];
      // ValueRange is an array of rows. A bare string row must never count as a saved ID.
      if (rows.some(row => !Array.isArray(row) || row.some(cell => typeof cell !== 'string' && typeof cell !== 'boolean' && !(typeof cell === 'number' && Number.isFinite(cell))))) throw new Error('Invalid Sheets response');
      return (rows as (string | boolean | number)[][]).some(row => String(row[0]) === String(updateId));
    },
    async append(email, timestamp, updateId) {
      const result = await sheets("'Задача 2'!A:C", ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', { method: 'POST', body: JSON.stringify({ majorDimension: 'ROWS', values: [[email, timestamp, String(updateId)]] }) });
      if (!result.updates || typeof result.updates !== 'object' || (result.updates as { updatedRows?: number }).updatedRows !== 1) throw new Error('Unconfirmed Sheets write');
    },
    send: telegramSender(config.botToken),
  };
}

function telegramSender(botToken: string): TelegramDependencies["send"] {
  return async (chatId, text, prompt = false) => {
      const result = await apiJson(`https://api.telegram.org/bot${botToken}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, text, ...(prompt ? { reply_markup: { force_reply: true, input_field_placeholder: 'test@example.com' } } : {}) }) });
      if (result.ok !== true) throw new Error('Telegram message not confirmed');
    };
}

// Keep the bot reachable during setup, but never accept an email without storage.
export function setupOnly(): TelegramDependencies | null {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_WEBHOOK_SECRET: secret } = process.env;
  if (!token || !secret || !/^\d+:[A-Za-z0-9_-]+$/.test(token) || !/^[A-Za-z0-9_-]{16,256}$/.test(secret)) return null;
  async function unavailable(): Promise<never> { throw new Error("Storage unavailable"); }
  return { secret, storageUnavailable: true, send: telegramSender(token), hasUpdate: unavailable, append: unavailable };
}
