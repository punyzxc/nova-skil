import { createPrivateKey } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { readConfig } from '../src/lib/telegram/adapters.ts';

export const requiredVariables = [
  'TELEGRAM_BOT_TOKEN', 'TELEGRAM_WEBHOOK_SECRET', 'GOOGLE_SPREADSHEET_ID',
  'GOOGLE_SERVICE_ACCOUNT_EMAIL', 'GOOGLE_PRIVATE_KEY',
];

/** Local-only preflight. The returned output never includes environment values or parser errors. */
export function runDoctor({ root = process.cwd(), telegram = false, envFile = '.env.local' } = {}) {
  const lines = ['NovaSkill — локальная проверка окружения (без сети)'];
  let exitCode = 0;
  if (Number(process.versions.node.split('.')[0]) !== 24) {
    lines.push('ОШИБКА: нужен Node.js 24. Установите версию из .node-version.');
    exitCode = 1;
  } else lines.push('OK: Node.js 24.');

  try {
    const project = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    if (project.name !== 'novaskill-sales-intelligence') throw new Error();
    const packages = Object.keys({ ...project.dependencies, ...project.devDependencies });
    const missing = packages.filter(name => !existsSync(join(root, 'node_modules', name, 'package.json')));
    if (!existsSync(join(root, 'src', 'app', 'page.tsx')) || !existsSync(join(root, 'package-lock.json'))) throw new Error();
    if (missing.length) {
      lines.push('ОШИБКА: зависимости установлены не полностью. Выполните npm ci.');
      exitCode = 1;
    } else lines.push('OK: файлы проекта и установленные зависимости найдены.');
  } catch {
    lines.push('ОШИБКА: запустите команду из корня NovaSkill с package.json, lockfile и src/app/page.tsx.');
    exitCode = 1;
  }

  try { loadEnvFile(resolve(root, envFile)); }
  catch (error) {
    if (error?.code !== 'ENOENT') {
      lines.push('ОШИБКА: локальный env-файл не удалось прочитать. Проверьте доступ и синтаксис, не публикуя содержимое.');
      if (telegram) exitCode = 1;
    }
  }
  const missingVariables = requiredVariables.filter(name => !process.env[name]);
  if (missingVariables.length) {
    lines.push(`Telegram не настроен: отсутствуют ${missingVariables.join(', ')}.`);
    if (telegram) exitCode = 1;
  } else {
    const config = readConfig();
    if (!config) {
      lines.push(`Telegram: неверный формат конфигурации. Проверьте ${requiredVariables.join(', ')}.`);
      if (telegram) exitCode = 1;
    } else {
      try {
        if (createPrivateKey(config.privateKey).asymmetricKeyType !== 'rsa') throw new Error();
        lines.push('OK: формат Telegram/Google переменных и приватного RSA PEM проверен локально.');
      } catch {
        lines.push('Telegram: GOOGLE_PRIVATE_KEY не является читаемым приватным RSA PEM. Перенесите private_key из JSON-ключа Google, сохранив переносы строк.');
        if (telegram) exitCode = 1;
      }
    }
  }
  lines.push('Эта проверка не подтверждает действительность токена, права таблицы, наличие листа или webhook.');
  lines.push('Дальше: npm run check; настройка бота — docs/QUICKSTART-TELEGRAM.md.');
  if (!telegram) lines.push('Отчёт не зависит от Telegram. Для строгой проверки интеграции: node scripts/doctor.mjs --telegram.');
  return { lines, exitCode };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('Использование: node scripts/doctor.mjs [--telegram]. Только локальные проверки; сеть и запись не выполняются.');
  } else if (args.some(arg => arg !== '--telegram')) {
    console.error('Неизвестный параметр. Используйте --help или --telegram.');
    process.exitCode = 1;
  } else {
    const result = runDoctor({ telegram: args.includes('--telegram') });
    console.log(result.lines.join('\n'));
    process.exitCode = result.exitCode;
  }
}
