import { createDependencies, readConfig } from '../../../lib/telegram/adapters';
import { handleTelegram, type TelegramDependencies } from '../../../lib/telegram/handler';

export const runtime = 'nodejs';
let dependencies: TelegramDependencies | undefined;

export async function POST(request: Request): Promise<Response> {
  if (!dependencies) {
    const config = readConfig();
    if (!config) return Response.json({ error: 'Integration is not configured' }, { status: 503 });
    dependencies = createDependencies(config);
  }
  return handleTelegram(request, dependencies);
}
