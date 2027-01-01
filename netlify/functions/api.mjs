import { gzipSync } from 'node:zlib';
import { APP_NAME, CITY } from '../../src/config.js';
import { getMeta, searchAll, getPriceHistory, compareCities } from '../../src/aggregator.js';
import {
  createAlert, deleteAlert, getAlertsPayload,
  botRegister, botGetAlerts, botLinkAlert, botUnlinkAlerts, botSetMuted, botReport,
} from '../../src/alerts.js';

const BOT_HANDLERS = {
  '/api/bot/register': botRegister,
  '/api/bot/alerts': botGetAlerts,
  '/api/bot/link': botLinkAlert,
  '/api/bot/unlink': botUnlinkAlerts,
  '/api/bot/mute': botSetMuted,
  '/api/bot/report': botReport,
};

const CORS = { 'Access-Control-Allow-Origin': '*' };

function json(req, status, payload) {
  const text = JSON.stringify(payload);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...CORS,
  };
  // Большой ответ каталога сжимаем, чтобы уложиться в лимит ответа функции 6 МБ.
  if (text.length > 8192 && /\bgzip\b/i.test(req.headers.get('accept-encoding') || '')) {
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
    return new Response(gzipSync(text), { status, headers });
  }
  return new Response(text, { status, headers });
}

function httpError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

export default async (req) => {
  const url = new URL(req.url);
  try {
    if (req.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...CORS,
          'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Accept',
          'Access-Control-Max-Age': '86400',
        },
      });
    }
    if (url.pathname === '/api/health') {
      return json(req, 200, { ok: true, app: APP_NAME, city: CITY, time: new Date().toISOString() });
    }
    if (url.pathname === '/api/meta') {
      return json(req, 200, getMeta(url.searchParams.get('city') || undefined));
    }
    if (url.pathname === '/api/search') {
      const q = url.searchParams.get('q') || '';
      const fresh = url.searchParams.get('fresh') === '1';
      const city = url.searchParams.get('city') || undefined;
      const result = await searchAll(q, { fresh, cityId: city });
      return json(req, 200, result);
    }
    if (url.pathname === '/api/history') {
      const result = await getPriceHistory({
        query: url.searchParams.get('q') || '',
        productId: url.searchParams.get('product') || '',
        cityId: url.searchParams.get('city') || undefined,
        days: url.searchParams.get('days') || 30,
      });
      return json(req, 200, result);
    }
    if (url.pathname === '/api/compare') {
      const result = await compareCities(
        url.searchParams.get('q') || '',
        url.searchParams.get('a') || undefined,
        url.searchParams.get('b') || 'moskva',
      );
      return json(req, 200, result);
    }
    if (url.pathname === '/api/alerts') {
      if (req.method === 'GET') {
        return json(req, 200, await getAlertsPayload(url.searchParams.get('ids') || ''));
      }
      if (req.method === 'POST') {
        let body;
        try {
          body = await req.json();
        } catch {
          throw httpError(400, 'Некорректный JSON в теле запроса');
        }
        return json(req, 201, await createAlert(body || {}));
      }
      if (req.method === 'DELETE') {
        return json(req, 200, await deleteAlert(url.searchParams.get('id') || ''));
      }
      return json(req, 405, { error: 'Метод не поддерживается' });
    }
    if (url.pathname.startsWith('/api/bot/')) {
      const handler = BOT_HANDLERS[url.pathname];
      if (!handler) return json(req, 404, { error: 'API-метод не найден' });
      if (req.method !== 'POST') return json(req, 405, { error: 'Метод не поддерживается' });
      let body;
      try {
        body = await req.json();
      } catch {
        throw httpError(400, 'Некорректный JSON в теле запроса');
      }
      return json(req, 200, await handler(body || {}));
    }
    return json(req, 404, { error: 'API-метод не найден' });
  } catch (error) {
    const status = Number(error?.statusCode) || 500;
    if (status >= 500) console.error('[api]', error);
    return json(req, status, { error: error?.message || 'Внутренняя ошибка сервера' });
  }
};

export const config = {
  path: '/api/*',
  method: ['GET', 'POST', 'DELETE', 'OPTIONS'],
};
