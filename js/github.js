// ============================================================
// github.js — GitHub Contents API wrapper com retry anti-conflito
// ============================================================

async function ghGet(path) {
    const cfg = getConfig();
    const res = await fetch(`${getApiBase()}/${path}`, {
        headers: {
            'Authorization': `token ${cfg.githubToken}`,
            'Accept': 'application/vnd.github.v3+json'
        }
    });
    if (!res.ok) throw new Error(`GH GET ${path}: ${res.status}`);
    return res.json();
}

async function ghRawGet(path) {
    const res = await fetch(`${getRawBase()}/${path}?t=${Date.now()}`);
    if (!res.ok) throw new Error(`GH RAW ${path}: ${res.status}`);
    return res.text();
}

// Lê arquivo e retorna { content, sha }
async function ghReadFile(path) {
    try {
        const data = await ghGet(path);
        const content = atob(data.content.replace(/\n/g, ''));
        return { content, sha: data.sha };
    } catch (e) {
        if (e.message.includes('404')) return { content: '', sha: null };
        throw e;
    }
}

// Grava arquivo com retry em caso de conflito (409)
async function ghWriteFile(path, content, message, maxRetries = 5) {
    const cfg = getConfig();
    for (let i = 0; i < maxRetries; i++) {
        const { sha } = await ghReadFile(path);
        const body = {
            message,
            content: btoa(unescape(encodeURIComponent(content))),
            ...(sha ? { sha } : {})
        };
        const res = await fetch(`${getApiBase()}/${path}`, {
            method: 'PUT',
            headers: {
                'Authorization': `token ${cfg.githubToken}`,
                'Accept': 'application/vnd.github.v3+json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        });
        if (res.ok) return res.json();
        if (res.status === 409 || res.status === 422) {
            // Conflito de SHA — espera backoff e tenta de novo
            await new Promise(r => setTimeout(r, 300 + Math.random() * 500 * (i + 1)));
            continue;
        }
        const err = await res.json().catch(() => ({}));
        throw new Error(`GH WRITE ${path}: ${res.status} ${err.message || ''}`);
    }
    throw new Error('Limite de tentativas excedido ao gravar arquivo.');
}

// Apenda uma linha ao final de um CSV (operação atômica com retry)
async function ghAppendCsvLine(path, line) {
    for (let i = 0; i < 6; i++) {
        const { content, sha } = await ghReadFile(path);
        const updated = content.endsWith('\n') || content === ''
            ? content + line + '\n'
            : content + '\n' + line + '\n';
        const cfg = getConfig();
        const body = {
            message: `presença: ${line.split(',')[0]} ${new Date().toISOString()}`,
            content: btoa(unescape(encodeURIComponent(updated))),
            ...(sha ? { sha } : {})
        };
        const res = await fetch(`${getApiBase()}/${path}`, {
            method: 'PUT',
            headers: {
                'Authorization': `token ${cfg.githubToken}`,
                'Accept': 'application/vnd.github.v3+json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        });
        if (res.ok) return true;
        if (res.status === 409 || res.status === 422) {
            await new Promise(r => setTimeout(r, 200 + Math.random() * 400 * (i + 1)));
            continue;
        }
        throw new Error(`Erro ao gravar presença: ${res.status}`);
    }
    throw new Error('Não foi possível registrar a presença após várias tentativas.');
}
