import { createDependencies, readConfig, setupOnly } from '../../../lib/telegram/adapters';
import { handleTelegram, type TelegramDependencies } from '../../../lib/telegram/handler';

export const runtime = 'nodejs';
let dependencies: TelegramDependencies | undefined;

export async function POST(request: Request): Promise<Response> {
  if (!dependencies) {
    const config = readConfig();
    const resolved = config ? createDependencies(config) : setupOnly();
    if (!resolved) return Response.json({ error: 'Integration is not configured' }, { status: 503 });
    dependencies = resolved;
  }
  return handleTelegram(request, dependencies);
}
