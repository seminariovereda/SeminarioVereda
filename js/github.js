// ============================================================
// github.js — GitHub Contents API (leitura e escrita autenticadas)
// Suporta repositórios PÚBLICOS e PRIVADOS
// ============================================================

function ghHeaders() {
    return {
        'Authorization': `token ${getToken()}`,
        'Accept': 'application/vnd.github.v3+json'
    };
}

// Lê um arquivo via API (autenticado — funciona em repos privados)
async function ghReadFile(path) {
    const res = await fetch(`${getApiBase()}/${path}`, { headers: ghHeaders() });
    if (res.status === 404) return { content: '', sha: null };
    if (!res.ok) throw new Error(`GH GET ${path}: ${res.status}`);
    const data = await res.json();
    const content = atob(data.content.replace(/\n/g, ''));
    return { content, sha: data.sha };
}

// Lê conteúdo bruto via API autenticada (substitui raw.githubusercontent.com)
async function ghRawGet(path) {
    const { content } = await ghReadFile(path);
    return content;
}

// Grava arquivo com retry em caso de conflito de SHA (409/422)
async function ghWriteFile(path, content, message, maxRetries = 5) {
    for (let i = 0; i < maxRetries; i++) {
        const { sha } = await ghReadFile(path);
        const body = {
            message,
            content: btoa(unescape(encodeURIComponent(content))),
            ...(sha ? { sha } : {})
        };
        const res = await fetch(`${getApiBase()}/${path}`, {
            method: 'PUT',
            headers: { ...ghHeaders(), 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        if (res.ok) return res.json();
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
            message: `presença: ${line.split(',')[0]} ${new Date().toISOString()}`,
            content: btoa(unescape(encodeURIComponent(updated))),
            ...(sha ? { sha } : {})
        };
        const res = await fetch(`${getApiBase()}/${path}`, {
            method: 'PUT',
            headers: { ...ghHeaders(), 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        if (res.ok) return true;
        if (res.status === 409 || res.status === 422) {
            await new Promise(r => setTimeout(r, 200 + Math.random() * 400 * (i + 1)));
            continue;
        }
        throw new Error(`Erro ao gravar presença: ${res.status}`);
    }
    throw new Error('Não foi possível registrar a presença após várias tentativas. Tente novamente.');
}
