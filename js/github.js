// ============================================================
// github.js — Versão Ultra-Estável (Estratégia de Diretório)
// ============================================================

function getHeaders(tipo) {
    const token = getToken();
    const headers = { 'Authorization': `token ${token}` };
    if (tipo === 'json') headers['Accept'] = 'application/vnd.github.v3+json';
    else headers['Accept'] = 'application/vnd.github.v3.raw';
    return headers;
}

// LÊ METADATA (SHA) — Técnica de Listar Diretório para evitar erro de JSON
async function ghReadFile(path) {
    const url = `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/contents/?t=${Date.now()}`;

    // Pedimos a lista da pasta raiz para achar o SHA do arquivo desejado
    const res = await fetch(url, { headers: getHeaders('json'), cache: 'no-store' });
    if (!res.ok) throw new Error(`Erro ao conectar ao GitHub (${res.status})`);

    let files = [];
    try {
        files = await res.json();
        if (!Array.isArray(files)) files = [];
    } catch (e) {
        console.warn("Resposta não-JSON na raiz do repositório", e);
    }

    const fileInfo = files.find(f => f.path === path);

    const sha = fileInfo ? fileInfo.sha : null;
    const content = await ghRawGet(path); // O conteúdo buscamos como texto puro sempre

    return { content, sha };
}

// LÊ CONTEÚDO BRUTO (RAW) — Sempre como texto puro
async function ghRawGet(path) {
    const url = `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/contents/${path}?t=${Date.now()}`;
    const res = await fetch(url, {
        headers: getHeaders('raw'),
        cache: 'no-store'
    });
    if (res.status === 404) return '';
    if (!res.ok) throw new Error(`Erro ao ler conteúdo de ${path}`);
    return await res.text();
}

// Compatibilidade
function ghClearCache(path) { }

// GRAVAÇÃO DE ARQUIVO
async function ghWriteFile(path, content, message, maxRetries = 2) {
    for (let i = 0; i < maxRetries; i++) {
        const { sha } = await ghReadFile(path);
        var body = {
            message: message + ' [skip ci]',
            content: btoa(unescape(encodeURIComponent(content)))
        };
        if (sha) body.sha = sha;

        // Usa ?_req=put para evitar que proxies transparentes retornem o cache do GET (CSV) para a requisição PUT
        const urlReq = `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/contents/${path}?_req=put&t=${Date.now()}`;
        var reqHeaders = getHeaders('json');
        reqHeaders['Content-Type'] = 'application/json';
        const res = await fetch(urlReq, {
            method: 'PUT',
            headers: reqHeaders,
            body: JSON.stringify(body)
        });

        if (res.ok) {
            try { return await res.json(); } catch (e) { return true; } // Ignora erro de JSON se o status for OK
        }

        if (res.status === 409) {
            await new Promise(r => setTimeout(r, 1000));
            continue;
        }

        let errMessage = 'Erro ao gravar';
        try { const errObj = await res.json(); errMessage = errObj.message || errMessage; } catch (e) { }
        throw new Error(errMessage);
    }
}

// APENDA LINHA
async function ghAppendCsvLine(path, line) {
    const { content, sha } = await ghReadFile(path);
    const updated = content === '' || content.endsWith('\n') ? content + line + '\n' : content + '\n' + line + '\n';
    await ghWriteFile(path, updated, `update: ${path}`);
    return true;
}
