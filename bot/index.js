// Telegram-бот Ценомера «цена упала»: отдельный процесс, без зависимостей (Node 20+).
// Привязывает чаты к подпискам с сайта (/start <id>), раз в CHECK_MINUTES проверяет цены
// через публичный /api/search и присылает уведомление в привязанный чат.
import {
  buildDropMessage, candidateQueries, formatMoney, formatPct, shouldNotify,
  listText, listKeyboard, startKeyboard, notifyKeyboard,
} from './lib.js';
import { loadEnv } from './env.js';

loadEnv(new URL('./.env', import.meta.url));

const TOKEN = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
const KEY = String(process.env.ALERTS_API_KEY || '').trim();
const SITE = String(process.env.SITE_URL || 'https://cenomer.bothosting.win').replace(/\/+$/, '');
// API_URL — внутренний адрес сайта (на общем хостинге бот ходит на 127.0.0.1, чтобы не гонять трафик через прокси).
const API = String(process.env.API_URL || SITE).replace(/\/+$/, '');
const PUBLIC_URL = String(process.env.PUBLIC_URL || SITE).replace(/\/+$/, '');
const CHECK_MINUTES = Math.max(5, Number(process.env.CHECK_MINUTES) || 30);
const CHECK_MS = CHECK_MINUTES * 60 * 1000;
const TG_API = String(process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/+$/, '');

if (!TOKEN || !KEY) {
  console.error('Не настроен bot/.env: нужны TELEGRAM_BOT_TOKEN (от @BotFather) и ALERTS_API_KEY (тот же ключ, что на сайте).');
  console.error('Скопируйте bot/.env.example в bot/.env и заполните значения — подробности в bot/README.md.');
  process.exit(1);
}

const log = (...args) => console.log(new Date().toLocaleTimeString('ru-RU'), ...args);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function tg(method, payload = {}) {
  const response = await fetch(`${TG_API}/bot${TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(method === 'getUpdates' ? 40000 : 15000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok) {
    const error = new Error(data?.description || `Telegram ответил ${response.status}`);
    error.statusCode = response.status;
    throw error;
  }
  return data.result;
}

async function site(pathname, body) {
  const response = await fetch(`${API}${pathname}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ key: KEY, ...body }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || `сайт ответил ${response.status}`);
  return data;
}

const alertsForChat = async (chatId) => (await site('/api/bot/alerts', { chatId })).alerts;

/** Минимальная цена товара подписки через /api/search (сначала полное название, потом первое слово). */
async function findPrice(alert, cache) {
  for (const query of candidateQueries(alert.name)) {
    const cacheKey = `${alert.cityId}|${query}`;
    let data = cache.get(cacheKey);
    if (!data) {
      const params = new URLSearchParams({ q: query, city: alert.cityId });
      const response = await fetch(`${SITE}/api/search?${params.toString()}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(120000),
      });
      data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.error || `поиск ответил ${response.status}`);
      cache.set(cacheKey, data);
    }
    const product = (data.products || []).find((item) => item.id === alert.productId);
    if (product && Number(product.priceMin) > 0) return { price: Number(product.priceMin), name: product.name || alert.name };
  }
  return null;
}

let checking = false;

async function checkPrices() {
  if (checking) return;
  checking = true;
  try {
    const { alerts } = await site('/api/bot/alerts', {});
    if (!alerts.length) return;
    log(`Проверяю цены: подписок ${alerts.length}`);
    const cache = new Map();
    const results = [];
    for (const alert of alerts) {
      try {
        const found = await findPrice(alert, cache);
        if (!found) {
          log(`  ${alert.id}: товар не нашёлся в поиске (${alert.name})`);
          continue;
        }
        let notified = false;
        if (!alert.muted && shouldNotify(alert, found.price)) {
          try {
            await tg('sendMessage', {
              chat_id: alert.chatId,
              text: buildDropMessage(alert, found.price, PUBLIC_URL),
              reply_markup: notifyKeyboard(alert, PUBLIC_URL),
              disable_web_page_preview: true,
            });
            notified = true;
            log(`  ${alert.id}: уведомил чат ${alert.chatId} — ${alert.name}: ${alert.baseline} → ${found.price}`);
          } catch (error) {
            // Базу не меняем: при следующей проверке попробуем отправить снова.
            log(`  ${alert.id}: Telegram не принял сообщение (${error.message}) — повторю позже`);
            continue;
          }
        }
        results.push({ id: alert.id, price: found.price, notified, name: found.name });
      } catch (error) {
        log(`  ${alert.id}: ошибка проверки — ${error.message}`);
      }
    }
    for (let i = 0; i < results.length; i += 100) {
      await site('/api/bot/report', { results: results.slice(i, i + 100) });
    }
  } catch (error) {
    log(`Проверка цен не удалась: ${error.message}`);
  } finally {
    checking = false;
  }
}

const HELP = 'Я бот Ценомера — слежу за ценами на товары и пишу, когда они падают.\n\n'
  + 'Как подписаться: найдите товар на сайте, нажмите «Следить за ценой» и перейдите по ссылке «Открыть бота».\n\n'
  + '/list — мои подписки: цены, статус уведомлений и кнопки «выключить» / «удалить» по номеру\n'
  + '/stop 1 — удалить подписку №1 (или /stop — все)\n'
  + '/mute 1 — выключить уведомления по подписке №1 (или /mute — по всем)\n'
  + '/unmute 1 — включить уведомления (или /unmute — по всем)\n'
  + '/help — эта справка';

async function sendList(chatId) {
  const alerts = await alertsForChat(chatId);
  await tg('sendMessage', {
    chat_id: chatId,
    text: listText(alerts),
    ...(alerts.length ? { reply_markup: listKeyboard(alerts) } : {}),
    disable_web_page_preview: true,
  });
}

/** После кнопки на сообщении-списке обновляем его на месте, иначе присылаем новый список. */
async function editOrResendList(chatId, messageId, originalText) {
  const alerts = await alertsForChat(chatId);
  if (originalText && originalText.startsWith('Ваши подписки')) {
    try {
      await tg('editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        text: listText(alerts),
        reply_markup: alerts.length ? listKeyboard(alerts) : { inline_keyboard: [] },
        disable_web_page_preview: true,
      });
    } catch (error) {
      if (!/not modified/i.test(error.message)) log(`editMessageText: ${error.message}`);
    }
    return;
  }
  await sendList(chatId);
}

async function handleCallback(query) {
  const chatId = query?.message?.chat?.id;
  const messageId = query?.message?.message_id;
  const data = String(query?.data || '');
  if (!chatId) return;
  const originalText = query?.message?.text || '';
  const answer = (text) => tg('answerCallbackQuery', { callback_query_id: query.id, text }).catch(() => {});

  try {
    if (data === 'list') {
      await answer();
      await sendList(chatId);
      return;
    }
    if (data === 'muteall') {
      const alerts = await alertsForChat(chatId);
      const muted = !alerts.every((alert) => alert.muted);
      const result = await site('/api/bot/mute', { chatId, muted });
      await answer(muted ? `🔕 Уведомления выключены: ${result.updated}` : `🔔 Уведомления включены: ${result.updated}`);
      await editOrResendList(chatId, messageId, originalText);
      return;
    }
    const [action, id] = data.split(':');
    if (action === 'mute' && id) {
      const alerts = await alertsForChat(chatId);
      const alert = alerts.find((item) => item.id === id);
      if (!alert) {
        await answer('Подписка не найдена');
        return;
      }
      const muted = !alert.muted;
      await site('/api/bot/mute', { chatId, id, muted });
      await answer(muted ? '🔕 Уведомления по товару выключены' : '🔔 Уведомления по товару включены');
      log(`Чат ${chatId}: уведомления «${alert.name}» ${muted ? 'выключены' : 'включены'}`);
      if (originalText.startsWith('Ваши подписки')) {
        await editOrResendList(chatId, messageId, originalText);
      } else {
        const updated = (await alertsForChat(chatId)).find((item) => item.id === id);
        const markup = updated
          ? (originalText.startsWith('🔻') ? notifyKeyboard(updated, PUBLIC_URL) : startKeyboard(updated))
          : { inline_keyboard: [] };
        try {
          await tg('editMessageReplyMarkup', { chat_id: chatId, message_id: messageId, reply_markup: markup });
        } catch (error) {
          log(`editMessageReplyMarkup: ${error.message}`);
        }
      }
      return;
    }
    if (action === 'del' && id) {
      const result = await site('/api/bot/unlink', { chatId, id });
      await answer(result.removed ? '🗑 Подписка удалена' : 'Подписка уже удалена');
      log(`Чат ${chatId} удалил подписку ${id} (${result.removed})`);
      if (originalText.startsWith('Ваши подписки')) {
        await editOrResendList(chatId, messageId, originalText);
      } else {
        try {
          await tg('editMessageReplyMarkup', { chat_id: chatId, message_id: messageId, reply_markup: { inline_keyboard: [] } });
        } catch (error) {
          log(`editMessageReplyMarkup: ${error.message}`);
        }
      }
      return;
    }
    await answer('Неизвестное действие');
  } catch (error) {
    log(`Ошибка кнопки «${data}»: ${error.message}`);
    await answer('Не получилось — попробуйте ещё раз');
  }
}

/** Находит подписку по номеру из /list (1, 2, …) или по id; возвращает { id, name } либо ошибку. */
async function resolveTarget(chatId, arg) {
  const alerts = await alertsForChat(chatId);
  if (!arg) return { alerts };
  if (/^\d+$/.test(arg)) {
    const target = alerts[Number(arg) - 1];
    return target ? { alerts, id: target.id, name: target.name } : { alerts, missing: Number(arg) };
  }
  const target = alerts.find((item) => item.id === arg);
  return { alerts, id: arg, name: target?.name || arg };
}

async function handleUpdate(update) {
  if (update?.callback_query) {
    await handleCallback(update.callback_query);
    return;
  }
  const message = update?.message;
  if (!message?.chat || typeof message.text !== 'string') return;
  const chatId = message.chat.id;
  const [rawCommand, ...rest] = message.text.trim().split(/\s+/);
  const command = (rawCommand || '').toLowerCase().replace(/@.*$/, '');
  const arg = (rest[0] || '').trim();

  if (command === '/start' && arg) {
    try {
      const data = await site('/api/bot/link', { id: arg, chatId });
      await tg('sendMessage', {
        chat_id: chatId,
        text: `Готово! Слежу за ценой: ${data.alert.name} (${data.city}).\n`
          + `Текущая цена: ${formatMoney(data.alert.baseline)}. Порог — снижение на ${formatPct(data.alert.thresholdPct)}% и больше.\n`
          + 'Пришлю сообщение, когда подешевеет. Кнопки ниже помогут выключить уведомления или отписаться.',
        reply_markup: startKeyboard(data.alert),
        disable_web_page_preview: true,
      });
      log(`Чат ${chatId} привязан к ${data.alert.id} (${data.alert.name})`);
      // Сразу проверяем цену: если она уже ниже базы, уведомление придёт через пару секунд.
      setTimeout(() => { void checkPrices(); }, 2000);
    } catch (error) {
      await tg('sendMessage', { chat_id: chatId, text: `Не получилось подключить подписку: ${error.message}` });
    }
    return;
  }

  if (command === '/list') {
    await sendList(chatId);
    return;
  }

  if (command === '/stop') {
    try {
      const target = await resolveTarget(chatId, arg);
      if (target.missing) {
        await tg('sendMessage', { chat_id: chatId, text: `Подписки №${target.missing} нет. /list покажет актуальные номера.` });
        return;
      }
      const data = await site('/api/bot/unlink', { chatId, ...(target.id ? { id: target.id } : {}) });
      let text;
      if (!data.removed) text = target.name ? 'Подписка уже удалена.' : 'Активных подписок для отписки не нашлось.';
      else if (target.name) text = `🗑 Отписался: ${target.name}`;
      else text = `Готово, отписал от подписок: ${data.removed}.`;
      await tg('sendMessage', { chat_id: chatId, text, ...(data.removed && arg ? {} : {}) });
      log(`Чат ${chatId}: /stop ${arg || '(все)'} → удалено ${data.removed}`);
    } catch (error) {
      await tg('sendMessage', { chat_id: chatId, text: `Не получилось отписаться: ${error.message}` });
    }
    return;
  }

  if (command === '/mute' || command === '/unmute') {
    try {
      const muted = command === '/mute';
      const target = await resolveTarget(chatId, arg);
      if (target.missing) {
        await tg('sendMessage', { chat_id: chatId, text: `Подписки №${target.missing} нет. /list покажет актуальные номера.` });
        return;
      }
      const result = await site('/api/bot/mute', { chatId, muted, ...(target.id ? { id: target.id } : {}) });
      const icon = muted ? '🔕' : '🔔';
      let text;
      if (!result.updated) text = 'Подписка не найдена.';
      else if (target.name) text = `${icon} Уведомления ${muted ? 'выключены' : 'включены'}: ${target.name}`;
      else text = `${icon} Уведомления ${muted ? 'выключены' : 'включены'} для всех подписок (${result.updated}).`;
      await tg('sendMessage', { chat_id: chatId, text });
      log(`Чат ${chatId}: ${command} ${arg || '(все)'} → обновлено ${result.updated}`);
    } catch (error) {
      await tg('sendMessage', { chat_id: chatId, text: `Не получилось изменить настройку: ${error.message}` });
    }
    return;
  }

  await tg('sendMessage', { chat_id: chatId, text: HELP });
}

async function pollLoop() {
  let offset = 0;
  for (;;) {
    try {
      const updates = await tg('getUpdates', { offset, timeout: 25, allowed_updates: ['message', 'callback_query'] });
      for (const update of updates || []) {
        offset = Math.max(offset, Number(update.update_id) + 1);
        try {
          await handleUpdate(update);
        } catch (error) {
          log(`Не удалось обработать обновление: ${error.message}`);
        }
      }
    } catch (error) {
      if (error.statusCode === 401) log('Telegram отклонил токен бота (401) — проверьте TELEGRAM_BOT_TOKEN в bot/.env');
      else if (error.statusCode === 409) log('getUpdates: 409 — этот токен уже опрашивает другой запущенный бот');
      else log(`Ожидание Telegram: ${error.message}`);
      await sleep(5000);
    }
  }
}

const me = await tg('getMe');
const username = me.username;
try {
  await tg('deleteWebhook');
} catch { /* вебхук не был установлен или уже удалён */ }
await site('/api/bot/register', { username });
log(`Бот @${username} запущен. Сайт: ${SITE}. Проверка цен каждые ${CHECK_MINUTES} мин.`);
log(`Ссылка на бота: https://t.me/${username}`);
log('Остановить бота: Ctrl+C');

void pollLoop();
// Первая проверка — с небольшой задержкой, чтобы успеть обработать команды, пришедшие пока бот запускался.
setTimeout(() => { void checkPrices(); }, 5000);
setInterval(() => { void checkPrices(); }, CHECK_MS);
