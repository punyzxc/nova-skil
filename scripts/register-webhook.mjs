// Load server credentials without printing them. Requires Node 22+.
import { loadEnvFile } from 'node:process';
try { loadEnvFile('.env.local'); } catch { /* Deployment environments inject variables directly. */ }

const origin = process.argv[2];
const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
if (!origin || !token || !/^\d+:[A-Za-z0-9_-]+$/.test(token) || !secret || !/^[A-Za-z0-9_-]{16,256}$/.test(secret)) {
  console.error('Usage: node scripts/register-webhook.mjs https://your-domain.example (set server credentials in .env.local)');
  process.exit(1);
}
let url;
try {
  const parsed = new URL(origin);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error();
  url = new URL('/api/telegram', parsed).href;
} catch {
  console.error('Supply a valid public HTTPS origin.');
  process.exit(1);
}
try {
  const response = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({ url, secret_token: secret, allowed_updates: ['message'], max_connections: 1, drop_pending_updates: false }),
  });
  const result = await response.json();
  if (!response.ok || result.ok !== true) throw new Error();
  console.log('Webhook registered. Send /start and reply with test@example.com; verify the row in Google Sheets.');
} catch {
  console.error('Webhook registration failed. Check credentials, public HTTPS URL and Telegram connectivity. Secrets and upstream response were omitted.');
  process.exitCode = 1;
}
