// Чистые помощники бота (без сети и env) — их же проверяет scripts/check-features.mjs.

export function dropPercent(baseline, price) {
  const base = Number(baseline);
  const now = Number(price);
  if (!(base > 0) || !(now > 0)) return 0;
  return ((base - now) / base) * 100;
}

/** Пора ли слать уведомление: цена упала на порог подписки или сильнее. */
export function shouldNotify(alert, price) {
  return dropPercent(alert?.baseline, price) >= Number(alert?.thresholdPct || 0);
}

export function formatPct(value) {
  const rounded = Math.round(Number(value) * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',');
}

const moneyFormatter = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatMoney(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return `${moneyFormatter.format(number).replace(/\s/g, '\u00A0')}\u00A0₽`;
}

/** Запросы для поиска товара на сайте: полное название, затем первое слово (категория). */
export function candidateQueries(name) {
  const clean = String(name || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const queries = [clean.slice(0, 80)];
  const first = clean.split(' ')[0].slice(0, 80);
  if (first && !queries.includes(first)) queries.push(first);
  return queries;
}

export function productUrl(alert, publicUrl) {
  const base = String(publicUrl || '').replace(/\/+$/, '');
  return `${base}/?city=${encodeURIComponent(alert.cityId)}&product=${encodeURIComponent(alert.productId)}`;
}

export function buildDropMessage(alert, price, publicUrl) {
  const pct = formatPct(dropPercent(alert.baseline, price));
  return `🔻 Цена упала: ${alert.name}\n${formatMoney(price)} (было ${formatMoney(alert.baseline)}) — ниже на ${pct}%\nГород: ${alert.cityName || alert.cityId}\n${productUrl(alert, publicUrl)}`;
}

/** Нумерованный список подписок для /list. */
export function listText(alerts) {
  if (!alerts.length) {
    return 'Подписок пока нет.\n\nНайдите товар на сайте, нажмите «Следить за ценой» и перейдите по ссылке «Открыть бота».';
  }
  const lines = alerts.map((alert, index) => {
    const status = alert.muted ? '🔕 уведомления выключены' : `🔔 порог ${formatPct(alert.thresholdPct)}%`;
    return `${index + 1}. ${alert.name}\n   ${formatMoney(alert.baseline)} · ${alert.cityName || alert.cityId} · ${status}`;
  });
  return `Ваши подписки (${alerts.length}):\n\n${lines.join('\n\n')}\n\nКнопки под списком: выключить/включить уведомления или удалить по номеру.`;
}

/** Клавиатура под списком: по строке на товар (выкл/вкл + удалить) и общая кнопка для всех. */
export function listKeyboard(alerts) {
  const rows = alerts.map((alert, index) => ([
    { text: `${alert.muted ? '🔔 Вкл' : '🔕 Выкл'} №${index + 1}`, callback_data: `mute:${alert.id}` },
    { text: `🗑 Удалить №${index + 1}`, callback_data: `del:${alert.id}` },
  ]));
  if (alerts.length > 1) {
    const allMuted = alerts.every((alert) => alert.muted);
    rows.push([{ text: allMuted ? '🔔 Включить все' : '🔕 Выключить все', callback_data: 'muteall' }]);
  }
  return { inline_keyboard: rows };
}

/** Клавиатура под сообщением «Готово! Слежу за ценой…». */
export function startKeyboard(alert) {
  return {
    inline_keyboard: [
      [
        { text: alert.muted ? '🔔 Включить уведомления' : '🔕 Выключить уведомления', callback_data: `mute:${alert.id}` },
        { text: '🗑 Отписаться', callback_data: `del:${alert.id}` },
      ],
      [{ text: '📋 Мои подписки', callback_data: 'list' }],
    ],
  };
}

/** Клавиатура под уведомлением о снижении цены. */
export function notifyKeyboard(alert, publicUrl) {
  return {
    inline_keyboard: [
      [{ text: '🌐 Открыть на сайте', url: productUrl(alert, publicUrl) }],
      [
        { text: alert.muted ? '🔔 Включить уведомления' : '🔕 Выключить уведомления', callback_data: `mute:${alert.id}` },
        { text: '🗑 Отписаться', callback_data: `del:${alert.id}` },
      ],
      [{ text: '📋 Мои подписки', callback_data: 'list' }],
    ],
  };
}
