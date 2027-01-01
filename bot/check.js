// Проверка настройки бота без запуска рассылки: токен, сайт, ключ ALERTS_API_KEY.
// Запуск: cd bot && npm run check   (или node check.js)
import { loadEnv } from './env.js';

loadEnv(new URL('./.env', import.meta.url));

const TOKEN = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
const KEY = String(process.env.ALERTS_API_KEY || '').trim();
const SITE = String(process.env.SITE_URL || 'https://cenomer.bothosting.win').replace(/\/+$/, '');
const TG_API = String(process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/+$/, '');

let failed = false;
let botUsername = '';
const ok = (text) => console.log(`OK  ${text}`);
const fail = (text) => { failed = true; console.error(`ОШИБКА  ${text}`); };

if (!TOKEN) {
  fail('TELEGRAM_BOT_TOKEN пуст — вставьте токен от @BotFather в bot/.env');
} else {
  try {
    const response = await fetch(`${TG_API}/bot${TOKEN}/getMe`, { signal: AbortSignal.timeout(15000) });
    const data = await response.json().catch(() => null);
    if (response.ok && data?.ok) {
      botUsername = data.result.username || '';
      ok(`токен рабочий, бот @${botUsername} (${data.result.first_name}) — ссылка https://t.me/${botUsername}`);
    } else {
      fail(`Telegram не принял токен: ${data?.description || `HTTP ${response.status}`}`);
    }
  } catch (error) {
    fail(`нет связи с api.telegram.org: ${error.message}`);
  }
}

if (!KEY) {
  fail('ALERTS_API_KEY пуст — впишите тот же ключ, что на сайте');
} else {
  try {
    const health = await fetch(`${SITE}/api/health`, { signal: AbortSignal.timeout(15000) });
    if (health.ok) ok(`сайт доступен: ${SITE}`);
    else fail(`сайт ответил ${health.status} на /api/health (${SITE})`);
  } catch (error) {
    fail(`сайт недоступен (${SITE}): ${error.message}`);
  }
  if (!botUsername) {
    console.log('—   проверка ключа на сайте пропущена: сначала нужен рабочий токен бота');
  } else {
    try {
      const response = await fetch(`${SITE}/api/bot/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: KEY, username: botUsername }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await response.json().catch(() => null);
      if (response.status === 404) fail('на сайте ещё нет Bot-API (/api/bot/*) — перевыложите сайт с новой версией');
      else if (response.status === 503) fail('на сайте не задан ALERTS_API_KEY — добавьте переменную окружения на сайте и перевыложите');
      else if (response.status === 403) fail('ALERTS_API_KEY в bot/.env не совпадает с ключом на сайте');
      else if (!response.ok) fail(`/api/bot/register ответил ${response.status}: ${data?.error || 'без текста'}`);
      else ok(`ключ ALERTS_API_KEY совпадает с сайтом, бот @${botUsername} записан на сайте`);
    } catch (error) {
      fail(`не удалось проверить ключ на сайте: ${error.message}`);
    }
  }
}

if (failed) {
  console.error('\nИсправьте ошибки выше и запустите проверку снова.');
  process.exit(1);
}
console.log('\nВсё настроено. Запустите бота (npm start или start.bat), откройте https://t.me/<username>,');
console.log('подпишитесь на товар на сайте и нажмите Start — бот пришлёт подтверждение.');
