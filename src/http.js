const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(url, { method = 'GET', headers = {}, body, timeout = 12000, retries = 1, label = '' } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(url, {
        method,
        headers: { 'User-Agent': DEFAULT_UA, ...headers },
        body,
        signal: controller.signal,
        redirect: 'follow',
      });
      const text = await res.text();
      if (!res.ok) {
        const err = new Error(`${label || 'HTTP'} ${res.status}`);
        err.httpStatus = res.status;
        err.bodyPreview = text.slice(0, 160);
        // 4xx (кроме 408/429) повторять бессмысленно.
        if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
          err.noRetry = true;
        }
        throw err;
      }
      return { res, text };
    } catch (error) {
      lastError = error;
      if (error?.noRetry || attempt === retries) break;
      await sleep(250 + attempt * 350);
    } finally {
      clearTimeout(timer);
    }
  }
  if (lastError?.message === 'fetch failed' && lastError.cause) {
    const detail = lastError.cause.code || lastError.cause.message;
    if (detail) lastError.message = `fetch failed (${detail})`;
  }
  throw lastError || new Error('Network error');
}

export async function fetchJson(url, options = {}) {
  const { res, text } = await request(url, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  try {
    return JSON.parse(text);
  } catch {
    const err = new Error(`${options.label || 'Ответ'} — некорректный JSON`);
    err.bodyPreview = text.slice(0, 160);
    throw err;
  }
}

export async function fetchText(url, options = {}) {
  const { res, text } = await request(url, options);
  return { text, res };
}

export { DEFAULT_UA, sleep };
