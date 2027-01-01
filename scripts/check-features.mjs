// Самопроверка новых функций: история цен, сравнение городов, подписки «цена упала» и Bot-API.
// Запуск: node scripts/check-features.mjs (npm run check:features). Сеть не нужна.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'cenomer-check-'));
process.env.CENOMER_DATA_DIR = tmp;
process.env.ALERTS_API_KEY = 'test-bot-key';

const { dayKey, historySeries, saveHistory } = await import('../src/history.js');
const { getPriceHistory, compareCities } = await import('../src/aggregator.js');
const {
  createAlert, getAlertsPayload, deleteAlert,
  botRegister, botGetAlerts, botLinkAlert, botUnlinkAlerts, botSetMuted, botReport,
} = await import('../src/alerts.js');
const {
  dropPercent, shouldNotify, candidateQueries, buildDropMessage,
  listText, listKeyboard, startKeyboard, notifyKeyboard,
} = await import('../bot/lib.js');

const now = new Date();
const day = (offset) => dayKey(new Date(now.getTime() - offset * 86400000));
const KEY = 'test-bot-key';

try {
  // 1. История: минимум по набору товаров за день и ряд одного товара.
  const history = {
    days: {
      [day(2)]: { p_aaaaaaaaaa: 100, p_bbbbbbbbbb: 80 },
      [day(1)]: { p_aaaaaaaaaa: 90, p_bbbbbbbbbb: 95 },
      [day(0)]: { p_aaaaaaaaaa: 85 },
      [day(40)]: { p_aaaaaaaaaa: 50 },
    },
  };
  const series = historySeries(history, ['p_aaaaaaaaaa', 'p_bbbbbbbbbb'], { days: 30, now });
  assert.deepEqual(series, [
    { date: day(2), price: 80, count: 2 },
    { date: day(1), price: 90, count: 2 },
    { date: day(0), price: 85, count: 1 },
  ]);
  assert.deepEqual(historySeries(history, ['p_cccccccccc'], { days: 30, now }), []);
  await saveHistory('kemerovo', history);
  const productHistory = await getPriceHistory({ productId: 'p_aaaaaaaaaa', cityId: 'kemerovo', days: 30 });
  assert.deepEqual(productHistory.series.map((point) => point.price), [100, 90, 85]);
  await assert.rejects(() => getPriceHistory({ cityId: 'kemerovo' }), /Укажите q или product/);

  // 2. Сравнение городов: совпадение по id, знак разницы и сортировка.
  const fakeSearch = (q, { cityId }) => ({
    products: cityId === 'kemerovo'
      ? [{ id: 'p_aaaaaaaaaa', name: 'Молоко 1 л', priceMin: 80 }, { id: 'p_bbbbbbbbbb', name: 'Сыр 200 г', priceMin: 100 }, { id: 'p_cccccccccc', name: 'Только Кемерово', priceMin: 50 }]
      : [{ id: 'p_aaaaaaaaaa', name: 'Молоко 1 л', priceMin: 100 }, { id: 'p_bbbbbbbbbb', name: 'Сыр 200 г', priceMin: 90 }],
    errors: [],
  });
  const compared = await compareCities('молоко', 'kemerovo', 'moskva', { search: fakeSearch });
  assert.equal(compared.matched, 2);
  assert.equal(compared.rows[0].id, 'p_aaaaaaaaaa');
  assert.equal(compared.rows[0].diff, 20);
  assert.equal(compared.rows[0].diffPct, 25);
  assert.equal(compared.rows[0].cheaper, 'a');
  assert.equal(compared.rows[1].cheaper, 'b');
  await assert.rejects(() => compareCities('', 'kemerovo', 'moskva', { search: fakeSearch }), /Укажите q/);

  // 3. Подписка и Bot-API: регистрация бота, привязка чата через /start, отчёт о цене, удаление.
  const created = await createAlert({ cityId: 'kemerovo', productId: 'p_aaaaaaaaaa', name: 'Молоко 1 л', price: 100, thresholdPct: 5 });
  assert.equal(created.telegramConfigured, false, 'пока бот не зарегистрировался, ссылки на бота нет');
  assert.equal(created.alert.linked, false);
  const id = created.alert.id;

  await assert.rejects(() => botRegister({ key: 'wrong', username: 'cenomer_test_bot' }), /Неверный ключ/);
  const savedKey = process.env.ALERTS_API_KEY;
  delete process.env.ALERTS_API_KEY;
  await assert.rejects(() => botRegister({ key: 'x', username: 'cenomer_test_bot' }), /ALERTS_API_KEY/);
  process.env.ALERTS_API_KEY = savedKey;
  await botRegister({ key: KEY, username: '@cenomer_test_bot' });
  const beforeLink = await getAlertsPayload(id);
  assert.equal(beforeLink.botUsername, 'cenomer_test_bot');
  assert.equal(beforeLink.telegramConfigured, true);
  assert.equal(beforeLink.alerts[0].chatId, undefined, 'chatId не отдаётся в публичный API');

  assert.deepEqual((await botGetAlerts({ key: KEY })).alerts, [], 'непривязанные подписки боту для проверки не отдаются');
  const linked = await botLinkAlert({ key: KEY, id, chatId: 42 });
  assert.equal(linked.alert.linked, true);
  assert.equal(linked.city, 'Кемерово');
  assert.equal((await getAlertsPayload(id)).alerts[0].linked, true);

  const botList = await botGetAlerts({ key: KEY });
  assert.equal(botList.alerts.length, 1);
  assert.equal(botList.alerts[0].chatId, 42);
  assert.equal(botList.alerts[0].cityName, 'Кемерово');
  assert.equal((await botGetAlerts({ key: KEY, chatId: 42 })).alerts.length, 1);
  assert.equal((await botGetAlerts({ key: KEY, chatId: 7 })).alerts.length, 0);

  // Повторный /start тем же чатом на тот же товар не плодит дубли.
  const second = await createAlert({ cityId: 'kemerovo', productId: 'p_aaaaaaaaaa', name: 'Молоко 1 л', price: 99, thresholdPct: 3 });
  await botLinkAlert({ key: KEY, id: second.alert.id, chatId: 42 });
  assert.equal((await botGetAlerts({ key: KEY, chatId: 42 })).alerts.length, 1);
  assert.equal((await getAlertsPayload(`${id},${second.alert.id}`)).alerts.length, 1, 'старый дубль удалён');
  const activeId = second.alert.id;

  // Решение об уведомлении и текст сообщения (чистые функции бота).
  assert.equal(dropPercent(100, 80), 20);
  assert.equal(shouldNotify({ baseline: 100, thresholdPct: 5 }, 96), false);
  assert.equal(shouldNotify({ baseline: 100, thresholdPct: 5 }, 95), true);
  assert.equal(shouldNotify({ baseline: 100, thresholdPct: 5 }, 120), false);
  assert.deepEqual(candidateQueries('Молоко «Домик в деревне» 2,5% 1 л'), ['Молоко «Домик в деревне» 2,5% 1 л', 'Молоко']);
  const text = buildDropMessage({ ...botList.alerts[0], baseline: 100, name: 'Молоко 1 л' }, 76, 'https://cenomer.bothosting.win/');
  assert.match(text, /ниже на 24%/);
  assert.match(text, /76,00\s₽ \(было 100,00\s₽\)/);
  assert.match(text, /https:\/\/cenomer\.bothosting\.win\/\?city=kemerovo&product=p_aaaaaaaaaa/);

  // Кнопки и списки: номера, подписи и callback_data.
  const twoAlerts = [
    { ...botList.alerts[0], id: 'sub_111111111111111111', name: 'Молоко 1 л', muted: false, thresholdPct: 5, baseline: 100, cityName: 'Кемерово' },
    { ...botList.alerts[0], id: 'sub_222222222222222222', name: 'Сыр 200 г', muted: true, thresholdPct: 3, baseline: 90, cityName: 'Кемерово' },
  ];
  const listed = listText(twoAlerts);
  assert.match(listed, /^Ваши подписки \(2\):/);
  assert.match(listed, /1\. Молоко 1 л\n\s+100,00\s₽ · Кемерово · 🔔 порог 5%/);
  assert.match(listed, /2\. Сыр 200 г\n\s+90,00\s₽ · Кемерово · 🔕 уведомления выключены/);
  const kb = listKeyboard(twoAlerts).inline_keyboard;
  assert.deepEqual(kb[0], [
    { text: '🔕 Выкл №1', callback_data: 'mute:sub_111111111111111111' },
    { text: '🗑 Удалить №1', callback_data: 'del:sub_111111111111111111' },
  ]);
  assert.deepEqual(kb[1][0], { text: '🔔 Вкл №2', callback_data: 'mute:sub_222222222222222222' });
  assert.deepEqual(kb[2], [{ text: '🔕 Выключить все', callback_data: 'muteall' }]);
  assert.deepEqual(listKeyboard([twoAlerts[1]]).inline_keyboard, [[{ text: '🔔 Вкл №1', callback_data: 'mute:sub_222222222222222222' }, { text: '🗑 Удалить №1', callback_data: 'del:sub_222222222222222222' }]]);
  assert.match(listText([]), /Подписок пока нет/);
  assert.deepEqual(listKeyboard([]).inline_keyboard, []);
  assert.ok(startKeyboard(twoAlerts[0]).inline_keyboard.flat().some((b) => b.callback_data === 'mute:sub_111111111111111111'));
  const notifyKb = notifyKeyboard(twoAlerts[0], 'https://cenomer.bothosting.win/').inline_keyboard;
  assert.deepEqual(notifyKb[0], [{ text: '🌐 Открыть на сайте', url: 'https://cenomer.bothosting.win/?city=kemerovo&product=p_aaaaaaaaaa' }]);
  assert.equal(notifyKb[1][0].callback_data, 'mute:sub_111111111111111111');
  assert.equal(notifyKb[1][1].callback_data, 'del:sub_111111111111111111');

  // Уведомления вкл/выкл: чужой чат не может менять подписку, свой — может; флаг хранится на сайте.
  assert.equal((await botSetMuted({ key: KEY, chatId: 7, id: activeId, muted: true })).updated, 0);
  assert.equal((await getAlertsPayload(activeId)).alerts[0].muted, false);
  assert.equal((await botSetMuted({ key: KEY, chatId: 42, id: activeId, muted: true })).updated, 1);
  assert.equal((await getAlertsPayload(activeId)).alerts[0].muted, true);
  assert.equal((await botGetAlerts({ key: KEY, chatId: 42 })).alerts[0].muted, true);
  assert.equal((await botSetMuted({ key: KEY, chatId: 42, muted: false })).updated, 1);
  assert.equal((await getAlertsPayload(activeId)).alerts[0].muted, false);
  await assert.rejects(() => botSetMuted({ key: KEY }), /Укажите id/);

  // Отчёт бота: база и время уведомления обновляются; неверные цены игнорируются.
  const reported = await botReport({ key: KEY, results: [{ id: activeId, price: 76, notified: true }, { id: activeId, price: -5 }, { id: 'sub_000000000000000000', price: 10 }] });
  assert.equal(reported.updated, 1);
  const afterReport = (await getAlertsPayload(activeId)).alerts[0];
  assert.equal(afterReport.baseline, 76);
  assert.equal(afterReport.lastPrice, 76);
  assert.ok(afterReport.notifiedAt);
  assert.ok(afterReport.lastCheckedAt);

  // /stop без id удаляет все подписки чата; повторный /stop ничего не находит.
  assert.equal((await botUnlinkAlerts({ key: KEY, chatId: 42 })).removed, 1);
  assert.deepEqual((await botGetAlerts({ key: KEY })).alerts, []);
  assert.deepEqual((await getAlertsPayload(activeId)).alerts, []);
  assert.equal((await botUnlinkAlerts({ key: KEY, chatId: 42 })).removed, 0);

  // Удаление подписки по id из браузера.
  const third = await createAlert({ cityId: 'kemerovo', productId: 'p_bbbbbbbbbb', name: 'Сыр 200 г', price: 90, thresholdPct: 1 });
  assert.equal((await deleteAlert(third.alert.id)).deleted, true);
  assert.deepEqual((await getAlertsPayload(third.alert.id)).alerts, []);
  console.log('OK: история цен, сравнение городов, подписки и Bot-API работают как ожидается.');
} finally {
  await fs.rm(tmp, { recursive: true, force: true });
}
