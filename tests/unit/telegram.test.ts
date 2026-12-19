import { describe, expect, it, vi } from 'vitest';
import { EMAIL_PROMPT, handleTelegram, MAX_BODY_BYTES, normalizeEmail, type TelegramDependencies } from '../../src/lib/telegram/handler';
import { createDependencies, readConfig } from '../../src/lib/telegram/adapters';
import { generateKeyPairSync } from 'node:crypto';

function deps(): TelegramDependencies {
  return { secret: 'test-webhook-secret', hasUpdate: vi.fn(async () => false), append: vi.fn(async () => {}), send: vi.fn(async () => {}), now: () => new Date('2026-08-31T12:00:00Z') };
}
function update(text: string, id = 1) {
  return { update_id: id, message: { message_id: 10, chat: { id: 123, type: 'private' }, text, reply_to_message: { text: EMAIL_PROMPT, from: { is_bot: true } } } };
}
function request(body: unknown, secret = 'test-webhook-secret') {
  return new Request('http://localhost/api/telegram', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': secret }, body: JSON.stringify(body) });
}

describe('email validation', () => {
  it.each(['test@example.com', 'first.last+demo@example.co.uk', '=demo@example.com'])( 'accepts safe RAW input %s', (email) => expect(normalizeEmail(email)).toBe(email));
  it('normalizes domain and surrounding whitespace', () => expect(normalizeEmail(' Test@EXAMPLE.COM ')).toBe('Test@example.com'));
  it.each(['', 'hello', 'a@@b.com', '.x@example.com', 'x..y@example.com', 'x@-bad.com', 'x@example', 'x@y.c', 'x@exa mple.com', '=SUM(A1)', `${'a'.repeat(65)}@example.com`])('rejects %s', (email) => expect(normalizeEmail(email)).toBeNull());
});

describe('Telegram webhook', () => {
  it('rejects unsupported media types and malformed JSON without side effects', async () => {
    const d = deps();
    const headers = { 'X-Telegram-Bot-Api-Secret-Token': d.secret };
    expect((await handleTelegram(new Request('http://localhost/api/telegram', { method: 'POST', headers: { ...headers, 'Content-Type': 'text/plain' }, body: '{}' }), d)).status).toBe(415);
    expect((await handleTelegram(new Request('http://localhost/api/telegram', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{' }), d)).status).toBe(400);
    expect(d.hasUpdate).not.toHaveBeenCalled();
    expect(d.append).not.toHaveBeenCalled();
    expect(d.send).not.toHaveBeenCalled();
  });
  it('rejects wrong or absent secret before persistence', async () => {
    const d = deps();
    expect((await handleTelegram(request(update('test@example.com'), 'wrong'), d)).status).toBe(401);
    expect(d.append).not.toHaveBeenCalled();
  });
  it('rejects invalid update schema', async () => expect((await handleTelegram(request({ update_id: '1' }), deps())).status).toBe(400));
  it('bounds streamed body even without content length', async () => expect((await handleTelegram(request('x'.repeat(MAX_BODY_BYTES)), deps())).status).toBe(413));
  it('explains public demo privacy on /start and /help', async () => {
    const d = deps();
    await handleTelegram(request(update('/start')), d);
    await handleTelegram(request(update('/help')), d);
    expect(d.send).toHaveBeenCalledWith(123, EMAIL_PROMPT, true);
    expect(d.append).not.toHaveBeenCalled();
  });
  it('requires a reply to privacy prompt before saving a direct email', async () => {
    const d = deps(); const u = update('test@example.com');
    u.message.reply_to_message.text = 'unrelated';
    await handleTelegram(request(u), d);
    expect(d.send).toHaveBeenCalledWith(123, EMAIL_PROMPT, true);
    expect(d.append).not.toHaveBeenCalled();
  });
  it('writes before confirming success', async () => {
    const d = deps();
    expect((await handleTelegram(request(update('test@example.com')), d)).status).toBe(200);
    expect(d.append).toHaveBeenCalledWith('test@example.com', '2026-08-31T12:00:00.000Z', 1);
    expect(vi.mocked(d.append).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(d.send).mock.invocationCallOrder[0]);
  });
  it('skips a previously saved update but resends confirmation', async () => {
    const d = deps(); d.hasUpdate = vi.fn(async () => true);
    expect((await handleTelegram(request(update('test@example.com')), d)).status).toBe(200);
    expect(d.append).not.toHaveBeenCalled(); expect(d.send).toHaveBeenCalled();
  });
  it('retries after failure without claiming success', async () => {
    const d = deps(); vi.mocked(d.append).mockRejectedValueOnce(new Error('private upstream detail'));
    expect((await handleTelegram(request(update('test@example.com')), d)).status).toBe(503);
    expect(vi.mocked(d.send).mock.calls[0][1]).not.toContain('Email сохранён');
    expect((await handleTelegram(request(update('test@example.com')), d)).status).toBe(200);
  });
  it('does not append again when confirmation failed after a confirmed save', async () => {
    const d = deps(); let saved = false;
    d.hasUpdate = vi.fn(async () => saved);
    d.append = vi.fn(async () => { saved = true; });
    vi.mocked(d.send).mockRejectedValueOnce(new Error('Telegram unavailable'));
    expect((await handleTelegram(request(update('test@example.com', 42)), d)).status).toBe(503);
    expect((await handleTelegram(request(update('test@example.com', 42)), d)).status).toBe(200);
    expect(d.append).toHaveBeenCalledTimes(1);
  });
  it('coalesces simultaneous updates within the same process', async () => {
    const d = deps();
    const results = await Promise.all([handleTelegram(request(update('test@example.com', 99)), d), handleTelegram(request(update('test@example.com', 99)), d)]);
    expect(results.map((result) => result.status)).toEqual([200, 200]);
    expect(d.append).toHaveBeenCalledTimes(1);
  });
  it('ignores group chats and unrelated updates', async () => {
    const d = deps(); const u = update('test@example.com'); u.message.chat.type = 'group';
    expect((await handleTelegram(request(u), d)).status).toBe(200);
    expect((await handleTelegram(request({ update_id: 11, edited_message: {} }), d)).status).toBe(200);
    expect(d.append).not.toHaveBeenCalled(); expect(d.send).not.toHaveBeenCalled();
  });
  it('validates non-text messages without persisting', async () => {
    const d = deps(); await handleTelegram(request(update('')), d);
    expect(d.append).not.toHaveBeenCalled(); expect(d.send).toHaveBeenCalled();
  });
  it('reopens the privacy reply prompt after an invalid email and saves a corrected reply', async () => {
    const d = deps();
    expect((await handleTelegram(request(update('invalid-address', 210)), d)).status).toBe(200);
    expect(d.append).not.toHaveBeenCalled();
    expect(d.send).toHaveBeenLastCalledWith(123, EMAIL_PROMPT, true);
    expect((await handleTelegram(request(update('corrected@example.com', 211)), d)).status).toBe(200);
    expect(d.append).toHaveBeenCalledWith('corrected@example.com', '2026-08-31T12:00:00.000Z', 211);
  });
});

describe('Google Sheets adapter', () => {
  it('treats an omitted values array as an empty sheet, but rejects malformed row cells', async () => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const mockedFetch = vi.fn().mockResolvedValueOnce(Response.json({ access_token: 'test-token', expires_in: 3600 })).mockResolvedValueOnce(Response.json({})).mockResolvedValueOnce(Response.json({ values: [[{ value: '4' }]] }));
    vi.stubGlobal('fetch', mockedFetch);
    try {
      const d = createDependencies({ botToken: 'test', webhookSecret: 'test', spreadsheetId: 'sheet', serviceAccount: 'demo@example.com', privateKey: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString() });
      expect(await d.hasUpdate(4)).toBe(false);
      await expect(d.hasUpdate(4)).rejects.toThrow('Invalid Sheets response');
    } finally { vi.unstubAllGlobals(); }
  });
  it.each([null, [], false])('rejects non-object upstream response %j with a generic error', async (body) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body)));
    try {
      const d = createDependencies({ botToken: 'test', webhookSecret: 'test', spreadsheetId: 'sheet', serviceAccount: 'demo@example.com', privateKey: 'unused' });
      await expect(d.send(123, 'test message')).rejects.toThrow('Invalid upstream response');
    } finally { vi.unstubAllGlobals(); }
  });
  it('rejects malformed dedup rows instead of claiming a stored update', async () => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const mockedFetch = vi.fn().mockResolvedValueOnce(Response.json({ access_token: 'test-token', expires_in: 3600 })).mockResolvedValueOnce(Response.json({ values: ['42'] }));
    vi.stubGlobal('fetch', mockedFetch);
    try {
      const d = createDependencies({ botToken: 'test', webhookSecret: 'test', spreadsheetId: 'sheet', serviceAccount: 'demo@example.com', privateKey: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString() });
      await expect(d.hasUpdate(4)).rejects.toThrow('Invalid Sheets response');
    } finally { vi.unstubAllGlobals(); }
  });
  it.each([
    { access_token: '', expires_in: 3600 },
    { access_token: 'test-token', expires_in: 0 },
    { access_token: 'test-token', expires_in: -1 },
  ])('rejects unusable OAuth response before any Sheets request: %j', async (body) => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const mockedFetch = vi.fn().mockImplementation(async () => Response.json(body));
    vi.stubGlobal('fetch', mockedFetch);
    try {
      const d = createDependencies({ botToken: 'test', webhookSecret: 'test', spreadsheetId: 'sheet', serviceAccount: 'demo@example.com', privateKey: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString() });
      await expect(d.hasUpdate(1)).rejects.toThrow('Invalid OAuth response');
      expect(mockedFetch).toHaveBeenCalledTimes(1);
    } finally { vi.unstubAllGlobals(); }
  });
  it('exchanges service-account token and appends email with RAW interpretation', async () => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const mockedFetch = vi.fn().mockResolvedValueOnce(Response.json({ access_token: 'test-token', expires_in: 3600 })).mockResolvedValueOnce(Response.json({ values: [['1']] })).mockResolvedValueOnce(Response.json({ updates: { updatedRows: 1 } }));
    vi.stubGlobal('fetch', mockedFetch);
    try {
      const d = createDependencies({ botToken: 'test', webhookSecret: 'test', spreadsheetId: 'sheet', serviceAccount: 'demo@example.com', privateKey: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString() });
      expect(await d.hasUpdate(1)).toBe(true);
      await d.append('=demo@example.com', '2026-08-31T12:00:00Z', 2);
      expect(mockedFetch.mock.calls[2][0]).toContain('valueInputOption=RAW');
      expect(JSON.parse(mockedFetch.mock.calls[2][1].body).values[0]).toEqual(['=demo@example.com', '2026-08-31T12:00:00Z', '2']);
    } finally { vi.unstubAllGlobals(); }
  });
});

describe('server integration configuration', () => {
  it('accepts valid token syntax and normalizes escaped PEM line breaks', () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '123456:demo-token');
    vi.stubEnv('TELEGRAM_WEBHOOK_SECRET', 'a-valid-secret-value');
    vi.stubEnv('GOOGLE_SPREADSHEET_ID', 'sheet');
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL', 'demo@example.com');
    vi.stubEnv('GOOGLE_PRIVATE_KEY', String.raw`line1\nline2`);
    try { expect(readConfig()?.privateKey).toBe('line1\nline2'); } finally { vi.unstubAllEnvs(); }
  });
  it('rejects invalid bot-token URL characters before upstream access', () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '123:test/../bad');
    vi.stubEnv('TELEGRAM_WEBHOOK_SECRET', 'a-valid-secret-value');
    vi.stubEnv('GOOGLE_SPREADSHEET_ID', 'sheet');
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL', 'demo@example.com');
    vi.stubEnv('GOOGLE_PRIVATE_KEY', 'test');
    try { expect(readConfig()).toBeNull(); } finally { vi.unstubAllEnvs(); }
  });
});

it('warns users without collecting email when Sheets credentials are absent', async () => {
  const d = deps();
  d.storageUnavailable = true;
  for (const [i, text] of ['/start', '/help', 'test@example.com'].entries()) {
    expect((await handleTelegram(request(update(text, i + 1)), d)).status).toBe(200);
  }
  expect(d.send).toHaveBeenCalledTimes(3);
  expect(d.send).toHaveBeenLastCalledWith(123, expect.stringContaining('Адрес не сохранён'));
  expect(d.hasUpdate).not.toHaveBeenCalled();
  expect(d.append).not.toHaveBeenCalled();
});
