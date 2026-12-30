/** Простой TTL-кэш в памяти с ограничением числа записей. */
export class TTLCache {
  constructor({ ttlMs, max = 100 } = {}) {
    this.ttlMs = ttlMs;
    this.max = max;
    this.map = new Map();
  }

  get(key) {
    const hit = this.map.get(key);
    if (!hit) return undefined;
    if (hit.expires <= Date.now()) {
      this.map.delete(key);
      return undefined;
    }
    // Освежаем порядок для LRU-вытеснения.
    this.map.delete(key);
    this.map.set(key, hit);
    return hit.value;
  }

  peek(key) {
    const hit = this.map.get(key);
    return hit && hit.expires > Date.now() ? hit.value : undefined;
  }

  set(key, value, ttlMs = this.ttlMs) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { value, expires: Date.now() + ttlMs });
    while (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
    return value;
  }

  delete(key) {
    this.map.delete(key);
  }

  clear() {
    this.map.clear();
  }

  get size() {
    return this.map.size;
  }
}

/** Кэш с объединением одновременных одинаковых запросов (in-flight dedupe). */
export class SingleFlight {
  constructor() {
    this.pending = new Map();
  }

  run(key, fn) {
    if (this.pending.has(key)) return this.pending.get(key);
    const promise = Promise.resolve()
      .then(fn)
      .finally(() => this.pending.delete(key));
    this.pending.set(key, promise);
    return promise;
  }
}
