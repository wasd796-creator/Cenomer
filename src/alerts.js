import { randomBytes, timingSafeEqual } from 'node:crypto';
import { DEFAULT_CITY_ID, getCity } from './config.js';
import { getStore } from './storage.js';
import { roundMoney } from './normalize.js';

// Подписки «цена упала». Сайт хранит подписки в cenomer-price-alerts, а Telegram-бот
// (отдельный проект в папке bot/) привязывает чаты и присылает уведомления через bot-API ниже.
// shortcut: все подписки лежат одной записью без транзакций — при большом числе одновременных подписок нужна БД.
const STORE_NAME = 'cenomer-price-alerts';
const DATA_KEY = 'data';
const MAX_SUBS = 5000;
const MAX_IDS = 50;
const PRODUCT_ID_RE = /^p_[0-9a-f]{6,40}$/;
const SUB_ID_RE = /^sub_[0-9a-f]{8,40}$/;
const USERNAME_RE = /^[A-Za-z][A-Za-z0-9_]{3,31}$/;

let queue = Promise.resolve();

/** Сериализует чтение-изменение-запись подписок внутри процесса. */
function serial(fn) {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

function httpError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

function cleanName(value) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Товар';
}

/** Ключ, которым бот подтверждает, что он «свой». На сайте задаётся ALERTS_API_KEY. */
function assertBotKey(key) {
  const expected = String(process.env.ALERTS_API_KEY || '').trim();
  if (!expected) throw httpError(503, 'Bot-API не настроен: задайте ALERTS_API_KEY на сайте (в .env или переменных Netlify)');
  const given = Buffer.from(String(key || ''));
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) throw httpError(403, 'Неверный ключ бота');
}

function sanitizeSubs(raw) {
  const subs = {};
  if (!raw || typeof raw !== 'object') return subs;
  for (const [id, sub] of Object.entries(raw)) {
    if (!SUB_ID_RE.test(id) || !sub || typeof sub !== 'object') continue;
    if (!getCity(sub.cityId) || !PRODUCT_ID_RE.test(String(sub.productId || ''))) continue;
    const price = Number(sub.baseline);
    if (!Number.isFinite(price) || price <= 0) continue;
    const threshold = Number(sub.thresholdPct);
    const chatId = Number(sub.chatId);
    subs[id] = {
      id,
      cityId: sub.cityId,
      productId: sub.productId,
      name: cleanName(sub.name),
      thresholdPct: Number.isFinite(threshold) ? Math.min(Math.max(threshold, 0.5), 50) : 1,
      baseline: roundMoney(price),
      chatId: Number.isFinite(chatId) && chatId !== 0 ? chatId : null,
      muted: Boolean(sub.muted),
      linkedAt: sub.linkedAt || null,
      lastPrice: Number.isFinite(Number(sub.lastPrice)) ? roundMoney(Number(sub.lastPrice)) : null,
      lastCheckedAt: sub.lastCheckedAt || null,
      notifiedAt: sub.notifiedAt || null,
      createdAt: sub.createdAt || null,
    };
  }
  return subs;
}

export function publicAlert(sub) {
  return {
    id: sub.id,
    cityId: sub.cityId,
    productId: sub.productId,
    name: sub.name,
    thresholdPct: sub.thresholdPct,
    baseline: sub.baseline,
    lastPrice: sub.lastPrice,
    linked: Boolean(sub.chatId),
    muted: Boolean(sub.muted),
    lastCheckedAt: sub.lastCheckedAt,
    notifiedAt: sub.notifiedAt,
    createdAt: sub.createdAt,
  };
}

function publicBotAlert(sub) {
  return {
    ...publicAlert(sub),
    chatId: sub.chatId,
    cityName: getCity(sub.cityId)?.name || sub.cityId,
  };
}

async function loadData() {
  // Ошибку чтения не глотаем: иначе последующая запись затёрла бы все подписки.
  const text = await (await getStore(STORE_NAME)).getText(DATA_KEY);
  if (!text) return { subs: {}, botUsername: '' };
  const parsed = JSON.parse(text);
  return {
    subs: sanitizeSubs(parsed?.subs),
    botUsername: USERNAME_RE.test(String(parsed?.botUsername || '')) ? String(parsed.botUsername) : '',
  };
}

async function saveData(data) {
  await (await getStore(STORE_NAME)).setText(DATA_KEY, JSON.stringify(data));
}

function botInfo(data) {
  const username = String(data?.botUsername || process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, '').trim();
  return { botUsername: USERNAME_RE.test(username) ? username : '', telegramConfigured: USERNAME_RE.test(username) };
}

/** Новая подписка на товар. Цена сейчас становится базой для сравнения. */
export async function createAlert(input = {}) {
  const city = getCity(String(input.cityId || DEFAULT_CITY_ID));
  if (!city) throw httpError(400, 'Неизвестный город');
  const productId = String(input.productId || '');
  if (!PRODUCT_ID_RE.test(productId)) throw httpError(400, 'Некорректный id товара');
  const price = roundMoney(Number(input.price));
  if (!Number.isFinite(price) || price <= 0 || price > 10_000_000) throw httpError(400, 'Некорректная цена');
  const threshold = Number(input.thresholdPct ?? 1);
  if (!Number.isFinite(threshold)) throw httpError(400, 'Некорректный порог');
  const thresholdPct = Math.min(Math.max(threshold, 0.5), 50);
  const name = cleanName(input.name);

  return serial(async () => {
    const data = await loadData();
    if (Object.keys(data.subs).length >= MAX_SUBS) throw httpError(507, 'Слишком много подписок — попробуйте позже');
    const id = `sub_${randomBytes(9).toString('hex')}`;
    data.subs[id] = {
      id,
      cityId: city.id,
      productId,
      name,
      thresholdPct,
      baseline: price,
      chatId: null,
      muted: false,
      linkedAt: null,
      lastPrice: price,
      lastCheckedAt: null,
      notifiedAt: null,
      createdAt: new Date().toISOString(),
    };
    await saveData(data);
    return { alert: publicAlert(data.subs[id]), ...botInfo(data) };
  });
}

/** Статусы подписок по их id (id — случайный секрет, он же ключ управления из браузера). */
export async function getAlertsPayload(idsParam = '') {
  const ids = String(idsParam || '').split(',').map((id) => id.trim()).filter((id) => SUB_ID_RE.test(id)).slice(0, MAX_IDS);
  const data = await loadData();
  return {
    alerts: ids.map((id) => data.subs[id]).filter(Boolean).map(publicAlert),
    ...botInfo(data),
  };
}

export async function deleteAlert(id) {
  if (!SUB_ID_RE.test(String(id || ''))) throw httpError(400, 'Некорректный id подписки');
  return serial(async () => {
    const data = await loadData();
    const existed = Boolean(data.subs[id]);
    delete data.subs[id];
    if (existed) await saveData(data);
    return { ok: true, deleted: existed };
  });
}

/* ---------- Bot-API: вызовы только от Telegram-бота с ключом ALERTS_API_KEY ---------- */

/** Бот при запуске сообщает свой @username — сайт показывает ссылку «Открыть бота». */
export async function botRegister(body = {}) {
  assertBotKey(body.key);
  const username = String(body.username || '').replace(/^@/, '').trim();
  if (!USERNAME_RE.test(username)) throw httpError(400, 'Некорректное имя бота');
  return serial(async () => {
    const data = await loadData();
    if (data.botUsername !== username) {
      data.botUsername = username;
      await saveData(data);
    }
    return { ok: true, botUsername: username };
  });
}

/** Подписки для бота: без chatId — все привязанные (для проверки цен), с chatId — подписки этого чата. */
export async function botGetAlerts(body = {}) {
  assertBotKey(body.key);
  const data = await loadData();
  const chatId = Number(body.chatId);
  const filterChat = body.chatId !== undefined && Number.isFinite(chatId) && chatId !== 0;
  const alerts = Object.values(data.subs)
    .filter((sub) => (filterChat ? sub.chatId === chatId : Boolean(sub.chatId)))
    .map(publicBotAlert);
  return { alerts, ...botInfo(data) };
}

function validChatId(value) {
  const chatId = Number(value);
  if (!Number.isFinite(chatId) || chatId === 0 || Math.abs(chatId) > 1e15) throw httpError(400, 'Некорректный chatId');
  return chatId;
}

/** Привязка чата к подписке (бот получил /start <id>). */
export async function botLinkAlert(body = {}) {
  assertBotKey(body.key);
  const id = String(body.id || '');
  if (!SUB_ID_RE.test(id)) throw httpError(400, 'Некорректный код подписки');
  const chatId = validChatId(body.chatId);
  return serial(async () => {
    const data = await loadData();
    const sub = data.subs[id];
    if (!sub) throw httpError(404, 'Код подписки не найден — создайте подписку на сайте заново');
    // Один чат — одна подписка на товар: старые дубли убираем.
    for (const other of Object.values(data.subs)) {
      if (other.id !== id && other.chatId === chatId && other.cityId === sub.cityId && other.productId === sub.productId) {
        delete data.subs[other.id];
      }
    }
    sub.chatId = chatId;
    sub.linkedAt = new Date().toISOString();
    await saveData(data);
    return { alert: publicAlert(sub), city: getCity(sub.cityId)?.name || sub.cityId, ...botInfo(data) };
  });
}

/** /stop в боте: удалить одну подписку чата (id) или все его подписки. */
export async function botUnlinkAlerts(body = {}) {
  assertBotKey(body.key);
  const chatId = validChatId(body.chatId);
  const id = body.id ? String(body.id) : '';
  if (id && !SUB_ID_RE.test(id)) throw httpError(400, 'Некорректный id подписки');
  return serial(async () => {
    const data = await loadData();
    let removed = 0;
    for (const sub of Object.values(data.subs)) {
      if (sub.chatId !== chatId) continue;
      if (id && sub.id !== id) continue;
      delete data.subs[sub.id];
      removed += 1;
    }
    if (removed) await saveData(data);
    return { ok: true, removed };
  });
}

/** Включить/выключить уведомления: по одной подписке (id + chatId) или по всем подпискам чата (chatId). */
export async function botSetMuted(body = {}) {
  assertBotKey(body.key);
  const chatId = body.chatId !== undefined ? validChatId(body.chatId) : null;
  const id = body.id ? String(body.id) : '';
  if (id && !SUB_ID_RE.test(id)) throw httpError(400, 'Некорректный id подписки');
  if (!id && chatId === null) throw httpError(400, 'Укажите id подписки или chatId');
  const muted = Boolean(body.muted);
  return serial(async () => {
    const data = await loadData();
    let updated = 0;
    for (const sub of Object.values(data.subs)) {
      if (id && sub.id !== id) continue;
      // Менять можно только подписки своего чата.
      if (chatId !== null && sub.chatId !== chatId) continue;
      if (!id && chatId === null) continue;
      sub.muted = muted;
      updated += 1;
    }
    if (updated) await saveData(data);
    return { ok: true, updated, muted };
  });
}

/** Бот сообщает результат проверки цен: новая база, последняя цена, время уведомления. */
export async function botReport(body = {}) {
  assertBotKey(body.key);
  const results = Array.isArray(body.results) ? body.results.slice(0, 1000) : [];
  const now = new Date().toISOString();
  return serial(async () => {
    const data = await loadData();
    let updated = 0;
    for (const item of results) {
      const sub = data.subs[String(item?.id || '')];
      if (!sub) continue;
      const price = roundMoney(Number(item.price));
      if (!Number.isFinite(price) || price <= 0 || price > 10_000_000) continue;
      sub.baseline = price;
      sub.lastPrice = price;
      sub.lastCheckedAt = now;
      if (item.name) sub.name = cleanName(item.name);
      if (item.notified) sub.notifiedAt = now;
      updated += 1;
    }
    if (updated) await saveData(data);
    return { ok: true, updated };
  });
}
