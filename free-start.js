// Запуск сайта и Telegram-бота одним процессом для хостинга с 256 МБ памяти (Bothosting Spark):
// node --max-old-space-size=110 free-start.js
// Сайт слушает SERVER_PORT на 0.0.0.0, бот ходит к нему на 127.0.0.1 (API_URL), ссылки в сообщениях — SITE_URL.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = process.env.SERVER_PORT || process.env.PORT || '3210';

process.env.API_URL ||= `http://127.0.0.1:${port}`;

let bot;
let stopping = false;

function startBot() {
  bot = spawn(process.execPath, ['--max-old-space-size=32', path.join(root, 'bot', 'index.js')], {
    cwd: path.join(root, 'bot'),
    env: process.env,
    stdio: 'inherit',
  });
  bot.on('exit', (code) => {
    if (stopping) return;
    console.error(`[bot] процесс завершился (код ${code}), перезапуск через 5 с`);
    setTimeout(startBot, 5000);
  });
}

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    stopping = true;
    bot?.kill(signal);
    process.exit(0);
  });
}

await import('./server.js');

for (let attempt = 0; attempt < 40; attempt += 1) {
  try {
    const res = await fetch(`${process.env.API_URL}/api/health`);
    if (res.ok) break;
  } catch { /* сервер ещё поднимается */ }
  await new Promise((resolve) => setTimeout(resolve, 250));
}
startBot();
