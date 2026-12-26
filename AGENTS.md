# NovaSkill

Интерактивный отчёт о продажах на Next.js и Telegram-бот, который записывает адреса в Google Sheets. Сейчас и дальше: [docs/STATUS.md](docs/STATUS.md).

## Команды

- Node.js 24, npm. Установка: `npm ci`.
- Разработка: `npm run dev`. Перед полной проверкой остановить.
- Всё сразу: `npm run check` (ESLint, TypeScript, Vitest, сборка, Playwright в Chromium).
- Firefox и WebKit: `npm run test:compat` при запущенном `npm run start`.
- Локальная проверка настроек бота, без сети: `npm run doctor:telegram`.

## Правила

- Исходные данные только в `src/data/novaskill.ts`. Ничего не придумывать, тёплые контакты и горячие заявки не складывать.
- Расчёты в `src/lib/calculations.ts` и `src/lib/scenario.ts`, чистые функции. Минимальная смена и общий штат: разные величины.
- Отчёт работает без переменных окружения. Ключи читают только серверный код (`src/lib/telegram`) и локальные скрипты в `scripts/`.
- Для проверки бота использовать `test@example.com`: таблица видна читателям.
- Без GitHub Actions и платных API.
- Репозиторий публичный: ключи, личные данные и рабочие заметки сюда не добавлять.
- Публикация и отправка в GitHub только после явного согласия владельца.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
