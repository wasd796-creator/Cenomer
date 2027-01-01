// Оформление бота одним запуском: описание, краткое описание, команды и аватарка (bot/avatar.jpg).
// Запуск: cd bot && npm run profile   (или node profile.js)
import fs from 'node:fs/promises';
import { loadEnv } from './env.js';

loadEnv(new URL('./.env', import.meta.url));

const TOKEN = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
const SITE = String(process.env.SITE_URL || 'https://cenomer.bothosting.win').replace(/\/+$/, '');
const TG_API = String(process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/+$/, '');

if (!TOKEN) {
  console.error('TELEGRAM_BOT_TOKEN пуст — вставьте токен от @BotFather в bot/.env');
  process.exit(1);
}

const siteLabel = /^https?:\/\/(localhost|127\.)/.test(SITE) ? 'cenomer.bothosting.win' : SITE.replace(/^https?:\/\//, '');
const SHORT_DESCRIPTION = 'Слежу за ценами на продукты в магазинах России и пишу, когда товар дешевеет. Ценомер';
const DESCRIPTION = 'Ценомер помогает узнать, где продукты дешевле.\n\n'
  + `Найдите товар на сайте ${siteLabel}, нажмите «Следить за ценой» и перейдите по ссылке «Открыть бота». `
  + 'Я проверяю цену несколько раз в час и пришлю сообщение, когда она снизится на выбранный порог.\n\n'
  + '/list — подписки и кнопки: выключить уведомления или удалить подписку по номеру. '
  + '/stop — отписаться, /mute и /unmute — управлять уведомлениями.';
const COMMANDS = [
  { command: 'start', description: 'Подключить подписку с сайта' },
  { command: 'list', description: 'Мои подписки и кнопки управления' },
  { command: 'stop', description: 'Отписаться: по номеру или от всех' },
  { command: 'mute', description: 'Выключить уведомления' },
  { command: 'unmute', description: 'Включить уведомления' },
  { command: 'help', description: 'Справка' },
];

async function call(method, payload) {
  const response = await fetch(`${TG_API}/bot${TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok) throw new Error(data?.description || `HTTP ${response.status}`);
  return data.result;
}

let failed = false;
async function step(title, fn) {
  try {
    await fn();
    console.log(`OK  ${title}`);
  } catch (error) {
    failed = true;
    console.error(`ОШИБКА  ${title}: ${error.message}`);
  }
}

if (DESCRIPTION.length > 512) throw new Error(`Описание длиннее 512 символов: ${DESCRIPTION.length}`);
if (SHORT_DESCRIPTION.length > 120) throw new Error(`Краткое описание длиннее 120 символов: ${SHORT_DESCRIPTION.length}`);

await step('краткое описание («О боте»)', () => call('setMyShortDescription', { short_description: SHORT_DESCRIPTION }));
await step('описание до нажатия Start', () => call('setMyDescription', { description: DESCRIPTION }));
await step('меню команд', () => call('setMyCommands', { commands: COMMANDS }));

const avatarPath = new URL('./avatar.jpg', import.meta.url);
await step('аватарка bot/avatar.jpg', async () => {
  const bytes = await fs.readFile(avatarPath);
  const form = new FormData();
  form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://avatar' }));
  form.append('avatar', new Blob([bytes], { type: 'image/jpeg' }), 'avatar.jpg');
  const response = await fetch(`${TG_API}/bot${TOKEN}/setMyProfilePhoto`, { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok) throw new Error(data?.description || `HTTP ${response.status}`);
});

if (failed) {
  console.error('\nЧто-то не применилось. Аватарку при желании можно поставить вручную: @BotFather → /setuserpic → отправить bot/avatar.jpg');
  process.exit(1);
}
console.log('\nПрофиль бота обновлён: описание, команды и аватарка.');
