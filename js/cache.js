// ============================================================
// cache.js — Utilitário de Cache em Memória
// ============================================================

class CacheManager {
    constructor(options = {}) {
        this.ttl = options.ttl || 5 * 60 * 1000; // 5 min padrao
        this.maxSize = options.maxSize || 100;
        this.cache = new Map();
    }

    set(key, value, ttl) {
        if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
            const firstKey = this.cache.keys().next().value;
            this.cache.delete(firstKey);
        }
        this.cache.set(key, {
            value,
            expires: Date.now() + (ttl || this.ttl)
        });
    }

    get(key) {
        const entry = this.cache.get(key);
        if (!entry) return null;
        if (Date.now() > entry.expires) {
            this.cache.delete(key);
            return null;
        }
        return entry.value;
    }

    has(key) {
        return this.get(key) !== null;
    }

    delete(key) {
        this.cache.delete(key);
    }

    clear() {
        this.cache.clear();
    }

    keys() {
        return [...this.cache.keys()];
    }

    size() {
        return this.cache.size;
    }
}

const _cache = new CacheManager();

function cacheSet(key, value, ttl) {
    _cache.set(key, value, ttl);
}

function cacheGet(key) {
    return _cache.get(key);
}

function cacheHas(key) {
    return _cache.has(key);
}

function cacheDelete(key) {
    _cache.delete(key);
}

function cacheClear() {
    _cache.clear();
}

function cacheKeys() {
    return _cache.keys();
}

function cacheSize() {
    return _cache.size();
}

// Helper para cache com loading
async function cacheOrLoad(key, loader, ttl) {
    let data = cacheGet(key);
    if (data) return data;
    data = await loader();
    cacheSet(key, data, ttl);
    return data;
}