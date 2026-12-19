import { timingSafeEqual } from 'node:crypto';

export const MAX_BODY_BYTES = 16_384;
export const EMAIL_PROMPT = 'Это демонстрационный бот NovaSkill. Email и время записи будут видны всем, у кого есть ссылка на итоговую Google Таблицу. Используйте тестовый адрес, например test@example.com. Ответьте на это сообщение одним email, чтобы сохранить его.';

export interface TelegramDependencies {
  secret: string;
  storageUnavailable?: boolean;
  hasUpdate: (updateId: number) => Promise<boolean>;
  append: (email: string, timestamp: string, updateId: number) => Promise<void>;
  send: (chatId: number, text: string, prompt?: boolean) => Promise<void>;
  now?: () => Date;
}

export function normalizeEmail(value: string): string | null {
  const email = value.trim();
  if (email.length > 254 || /\s/.test(email)) return null;
  const parts = email.split('@');
  if (parts.length !== 2) return null;
  const [local, domain] = parts;
  if (!local || local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return null;
  if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return null;
  if (!domain || domain.length > 253) return null;
  const labels = domain.split('.');
  if (labels.length < 2 || !labels.every((label) => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label))) return null;
  if (!/^[A-Za-z]{2,63}$/.test(labels.at(-1)!)) return null;
  return `${local}@${domain.toLowerCase()}`;
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function authorized(actual: string | null, expected: string): boolean {
  if (!actual || !expected || actual.length > 256) return false;
  const left = Buffer.from(actual);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

async function boundedJson(request: Request): Promise<unknown> {
  const length = request.headers.get('content-length');
  if (length && (!/^\d+$/.test(length) || Number(length) > MAX_BODY_BYTES)) throw new RangeError();
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError();
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) { await reader.cancel(); throw new RangeError(); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const inFlight = new Map<number, Promise<Response>>();

export async function handleTelegram(request: Request, deps: TelegramDependencies): Promise<Response> {
  if (!deps.secret) return Response.json({ error: 'Integration is not configured' }, { status: 503 });
  if (!authorized(request.headers.get('x-telegram-bot-api-secret-token'), deps.secret)) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return Response.json({ error: 'Expected JSON' }, { status: 415 });
  let update: unknown;
  try { update = await boundedJson(request); }
  catch (error) { return Response.json({ error: error instanceof RangeError ? 'Request too large' : 'Invalid JSON' }, { status: error instanceof RangeError ? 413 : 400 }); }
  if (!object(update) || !Number.isSafeInteger(update.update_id) || (update.update_id as number) < 0) return Response.json({ error: 'Invalid update' }, { status: 400 });
  const updateId = update.update_id as number;
  const message = update.message;
  if (!object(message)) return Response.json({ ok: true });
  if (!object(message.chat) || !Number.isSafeInteger(message.chat.id) || !Number.isSafeInteger(message.message_id)) return Response.json({ error: 'Invalid message' }, { status: 400 });
  if (message.chat.type !== 'private') return Response.json({ ok: true });
  const existing = inFlight.get(updateId);
  if (existing) return (await existing).clone();
  const task = processMessage(message, updateId, deps);
  inFlight.set(updateId, task);
  try { return await task; } finally { inFlight.delete(updateId); }
}

async function processMessage(message: Record<string, unknown>, updateId: number, deps: TelegramDependencies): Promise<Response> {
  const chatId = (message.chat as { id: number }).id;
  try {
    const text = typeof message.text === 'string' ? message.text.trim() : '';
    if (deps.storageUnavailable) {
      const status = text.startsWith('/') ? 'NovaSkill • Демонстрационный бот' : 'Адрес не сохранён.';
      await deps.send(chatId, status + ' Сейчас запись в Google Таблицу недоступна. Попробуйте /start позже. Записи будут видны всем по ссылке, поэтому используйте только тестовый адрес test@example.com.');
      return Response.json({ ok: true });
    }
    if (/^\/(start|help)(?:@\w+)?(?:\s|$)/i.test(text)) {
      await deps.send(chatId, EMAIL_PROMPT, true);
      return Response.json({ ok: true });
    }
    const email = normalizeEmail(text);
    if (!email) {
      await deps.send(chatId, 'Отправьте один email, например test@example.com. Для инструкции — /help.');
      await deps.send(chatId, EMAIL_PROMPT, true);
      return Response.json({ ok: true });
    }
    const reply = message.reply_to_message;
    if (!object(reply) || reply.text !== EMAIL_PROMPT || !object(reply.from) || reply.from.is_bot !== true) {
      await deps.send(chatId, EMAIL_PROMPT, true);
      return Response.json({ ok: true });
    }
    if (!(await deps.hasUpdate(updateId))) {
      await deps.append(email, (deps.now?.() ?? new Date()).toISOString(), updateId);
    }
    await deps.send(chatId, 'Email сохранён в Google Таблицу на лист «Задача 2».');
    return Response.json({ ok: true });
  } catch {
    // Do not log API responses: they can contain tokens or submitted addresses.
    try { await deps.send(chatId, 'Не удалось подтвердить запись. Сервис повторит попытку автоматически. Если подтверждение не придёт, используйте /help и повторите позже.'); } catch { /* Telegram will retry the update. */ }
    return Response.json({ error: 'Integration temporarily unavailable' }, { status: 503, headers: { 'Retry-After': '10' } });
  }
}
