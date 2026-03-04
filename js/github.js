// ============================================================
// github.js — GitHub Contents API (leitura e escrita autenticadas)
// Suporta repositórios PÚBLICOS e PRIVADOS
// ============================================================

const _ghCache = new Map();
const CACHE_TTL = 30000; // 30 segundos de cache para leitura

function ghHeaders() {
    return {
        'Authorization': `token ${getToken()}`,
        'Accept': 'application/vnd.github.v3+json'
    };
}

// Lê um arquivo via API (autenticado — funciona em repos privados)
async function ghReadFile(path) {
    const now = Date.now();
    if (_ghCache.has(path)) {
        const entry = _ghCache.get(path);
        if (now - entry.time < CACHE_TTL) return entry.data;
    }

    const res = await fetch(`${getApiBase()}/${path}`, { headers: ghHeaders() });
    if (res.status === 404) return { content: '', sha: null };
    if (!res.ok) throw new Error(`GH GET ${path}: ${res.status}`);
    const data = await res.json();
    const content = atob(data.content.replace(/\n/g, ''));
    const result = { content, sha: data.sha };

    _ghCache.set(path, { time: now, data: result });
    return result;
}

// Lê conteúdo bruto via API autenticada (OTIMIZADO)
async function ghRawGet(path, ignoreCache = false) {
    const now = Date.now();
    if (!ignoreCache && _ghCache.has(path + '_raw')) {
        const entry = _ghCache.get(path + '_raw');
        if (now - entry.time < CACHE_TTL) return entry.data;
    }

    // Usar raw media type é mais rápido (evita JSON + Base64)
    const res = await fetch(`${getApiBase()}/${path}`, {
        headers: { ...ghHeaders(), 'Accept': 'application/vnd.github.v3.raw' }
    });
    if (res.status === 404) return '';
    if (!res.ok) throw new Error(`GH RAW GET ${path}: ${res.status}`);
    const content = await res.text();

    _ghCache.set(path + '_raw', { time: now, data: content });
    return content;
}

// Limpa cache de um arquivo específico (usar após escrita)
function ghClearCache(path) {
    _ghCache.delete(path);
    _ghCache.delete(path + '_raw');
}

// Grava arquivo com retry em caso de conflito de SHA (409/422)
async function ghWriteFile(path, content, message, maxRetries = 5) {
    for (let i = 0; i < maxRetries; i++) {
        const { sha } = await ghReadFile(path);
        const body = {
            message: message + ' [skip ci]',
            content: btoa(unescape(encodeURIComponent(content))),
            ...(sha ? { sha } : {})
        };
        const res = await fetch(`${getApiBase()}/${path}`, {
            method: 'PUT',
            headers: { ...ghHeaders(), 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        if (res.ok) {
            ghClearCache(path);
            return res.json();
        }
        if (res.status === 409 || res.status === 422) {
            // Conflito de SHA — espera backoff exponencial e tenta de novo
            await new Promise(r => setTimeout(r, 300 + Math.random() * 500 * (i + 1)));
            continue;
        }
        const err = await res.json().catch(() => ({}));
        throw new Error(`GH WRITE ${path}: ${res.status} — ${err.message || 'erro desconhecido'}`);
    }
    throw new Error('Limite de tentativas excedido ao gravar o arquivo.');
}

// Apenda uma linha ao final do CSV de forma segura (anti-conflito)
async function ghAppendCsvLine(path, line) {
    for (let i = 0; i < 6; i++) {
        const { content, sha } = await ghReadFile(path);
        const updated = content === '' || content.endsWith('\n')
            ? content + line + '\n'
            : content + '\n' + line + '\n';
        const body = {
            message: `presença: ${line.split(',')[0]} ${new Date().toISOString()} [skip ci]`,
            content: btoa(unescape(encodeURIComponent(updated))),
            ...(sha ? { sha } : {})
        };
        const res = await fetch(`${getApiBase()}/${path}`, {
            method: 'PUT',
            headers: { ...ghHeaders(), 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        if (res.ok) {
            ghClearCache(path);
            return true;
        }
        if (res.status === 409 || res.status === 422) {
            await new Promise(r => setTimeout(r, 200 + Math.random() * 400 * (i + 1)));
            continue;
        }
        throw new Error(`Erro ao gravar presença: ${res.status}`);
    }
    throw new Error('Não foi possível registrar a presença após várias tentativas. Tente novamente.');
}
