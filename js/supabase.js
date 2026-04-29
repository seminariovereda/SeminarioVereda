// ============================================================
// supabase.js — Camada de acesso ao Supabase (substitui github.js)
// Projeto: SeminarioVereda  |  Project ID: vzzwrapjvfciqqbqzwbb
// ============================================================

const SUPABASE_URL  = 'https://vzzwrapjvfciqqbqzwbb.supabase.co';
const SUPABASE_KEY  = 'sb_publishable_C4ctLTdi2OMhmWqoQUXFeg_GJge2fRG';

// Mapa de tabelas do Supabase (nome lógico → nome real na tabela)
const SB_TABLES = {
    'alunos.csv':           'alunos',
    'admins.csv':           'admins',
    'modulos.csv':          'modulos',
    'aulas.csv':            'aulas',
    'presencas.csv':        'presencas',
    'presencas_fila.csv':   'presencas_fila',
    'notas.csv':            'notas',
    'pagamentos.csv':       'pagamentos',
    'anuncios.csv':         'anuncios',
    'questionarios.csv':    'questionarios',
    'respostas.csv':        'respostas',
    'turmas.csv':           'turmas',
    'professores.csv':      'professores',
};

// ── Cabeçalho padrão para todas as requisições ──────────────
function sbHeaders(extras = {}) {
    return {
        'Content-Type':  'application/json',
        'apikey':        SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Prefer':        'return=representation',
        ...extras
    };
}

// ── Resolve nome da tabela a partir do path CSV ──────────────
function sbTable(path) {
    const t = SB_TABLES[path];
    if (!t) throw new Error(`Tabela não mapeada para: ${path}`);
    return t;
}

// ── URL base de uma tabela ───────────────────────────────────
function sbUrl(table, query = '') {
    return `${SUPABASE_URL}/rest/v1/${table}${query ? '?' + query : ''}`;
}

// ============================================================
// API PÚBLICA — compatível com a interface antiga do github.js
// ============================================================

/**
 * Lê todos os registros de uma tabela.
 * Retorna { content: [array de objetos], sha: null }
 * (sha mantido por compatibilidade mas não usado no Supabase)
 */
async function ghReadFile(path) {
    const table = sbTable(path);
    const res = await fetch(sbUrl(table, 'order=id'), {
        headers: sbHeaders({ 'Prefer': '' })
    });
    if (!res.ok) {
        const err = await res.text();
        throw new Error(`Supabase READ ${table}: ${res.status} ${err}`);
    }
    const rows = await res.json();
    return { content: rows, sha: null };
}

/**
 * Lê registros como array de objetos (atalho direto, sem wrapper).
 */
async function ghRawGet(path) {
    const { content } = await ghReadFile(path);
    // Retorna array JSON — os módulos que chamavam parseCsv() precisaram ser
    // adaptados para receber array diretamente (veja nota no final do arquivo).
    return content;
}

/**
 * Substitui COMPLETAMENTE o conteúdo de uma tabela pelos novos dados.
 * Equivalente ao antigo "sobrescrever o CSV inteiro".
 * rows deve ser um array de objetos.
 */
async function ghWriteFile(path, rows, _message) {
    if (!Array.isArray(rows)) {
        // Compatibilidade: se vier string CSV, ignoramos (não deve acontecer pós-migração)
        console.warn('ghWriteFile: esperava array, recebeu string. Ignorando.', path);
        return;
    }
    const table = sbTable(path);

    // 1. Apaga todos os registros da tabela
    const delRes = await fetch(sbUrl(table, 'id=neq.___none___'), {
        method: 'DELETE',
        headers: sbHeaders({ 'Prefer': '' })
    });
    if (!delRes.ok && delRes.status !== 404) {
        const e = await delRes.text();
        throw new Error(`Supabase DELETE ${table}: ${delRes.status} ${e}`);
    }

    // 2. Insere os novos registros (se houver)
    if (rows.length === 0) return;
    const insRes = await fetch(sbUrl(table), {
        method: 'POST',
        headers: sbHeaders(),
        body: JSON.stringify(rows)
    });
    if (!insRes.ok) {
        const e = await insRes.text();
        throw new Error(`Supabase INSERT ${table}: ${insRes.status} ${e}`);
    }
}

/**
 * Insere UM novo registro na tabela.
 * Equivalente ao antigo ghAppendCsvLine.
 * row deve ser um objeto.
 */
async function ghAppendCsvLine(path, row) {
    if (typeof row === 'string') {
        console.warn('ghAppendCsvLine: esperava objeto, recebeu string. Ignorando.', path);
        return;
    }
    const table = sbTable(path);
    const res = await fetch(sbUrl(table), {
        method: 'POST',
        headers: sbHeaders(),
        body: JSON.stringify(row)
    });
    if (!res.ok) {
        const e = await res.text();
        throw new Error(`Supabase INSERT ${table}: ${res.status} ${e}`);
    }
    return await res.json();
}

/**
 * Atualiza UM registro pelo campo id.
 */
async function sbUpdate(path, id, data) {
    const table = sbTable(path);
    const res = await fetch(sbUrl(table, `id=eq.${encodeURIComponent(id)}`), {
        method: 'PATCH',
        headers: sbHeaders(),
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const e = await res.text();
        throw new Error(`Supabase UPDATE ${table}: ${res.status} ${e}`);
    }
    return await res.json();
}

/**
 * Remove UM registro pelo campo id.
 */
async function sbDelete(path, id) {
    const table = sbTable(path);
    const res = await fetch(sbUrl(table, `id=eq.${encodeURIComponent(id)}`), {
        method: 'DELETE',
        headers: sbHeaders({ 'Prefer': '' })
    });
    if (!res.ok) {
        const e = await res.text();
        throw new Error(`Supabase DELETE ${table}: ${res.status} ${e}`);
    }
}

/**
 * Busca com filtro simples. Retorna array de objetos.
 * Ex: sbQuery('presencas.csv', 'aluno_id=eq.abc&data_aula=eq.2026-03-10')
 */
async function sbQuery(path, queryString) {
    const table = sbTable(path);
    const res = await fetch(sbUrl(table, queryString), {
        headers: sbHeaders({ 'Prefer': '' })
    });
    if (!res.ok) {
        const e = await res.text();
        throw new Error(`Supabase QUERY ${table}: ${res.status} ${e}`);
    }
    return await res.json();
}

// Stubs de compatibilidade (não fazem nada no Supabase)
function ghClearCache(_path) {}
function getToken() { return SUPABASE_KEY; }
function saveToken(_t) {}
function isConfigured() { return true; } // Supabase é sempre configurado

/**
 * Faz upload de um arquivo para o Storage (bucket 'imagens')
 * Retorna a URL pública gerada.
 */
async function sbUploadImage(file) {
    // Para simplificar e evitar conflitos de nomes, geramos um nome único baseado na data e ramdom
    const ext = file.name.split('.').pop() || 'png';
    const filename = `foto_${Date.now()}_${Math.floor(Math.random() * 1000)}.${ext}`;
    
    // Tenta fazer o upload pro bucket público "imagens"
    const uploadUrl = `${SUPABASE_URL}/storage/v1/object/imagens/${filename}`;
    
    const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
            'apikey': SUPABASE_KEY,
            'Authorization': `Bearer ${SUPABASE_KEY}`,
            'Content-Type': file.type || 'application/octet-stream',
            // Desabilita aspas pois é um fetch de binário cru com cabeçalho de proxy
        },
        body: file
    });
    
    if (!res.ok) {
        const e = await res.text();
        throw new Error(`Supabase UPLOAD falhou: ${res.status} ${e}`);
    }
    
    // Devolve a URL pública da imagem carregada
    return `${SUPABASE_URL}/storage/v1/object/public/imagens/${filename}`;
}

/**
 * Helper para input de upload rápido nos formulários
 */
async function sbUploadFotoInput(inputEl, hiddenInputId) {
    if (!inputEl.files || inputEl.files.length === 0) return;
    const file = inputEl.files[0];
    const preview = document.getElementById(hiddenInputId + '_preview');
    if (preview) preview.innerHTML = '⏳ Enviando foto... aguarde.';
    try {
        const url = await sbUploadImage(file);
        document.getElementById(hiddenInputId).value = url;
        if (preview) preview.innerHTML = `✅ Foto carregada com sucesso! <a href="${url}" target="_blank">Ver</a>`;
    } catch (e) {
        if (preview) preview.innerHTML = `❌ Erro no envio: ${e.message}`;
        inputEl.value = '';
    }
}

async function diagnosticSupabase() {
    console.log('🔍 Diagnosticando Supabase...');
    const tables = ['turmas', 'alunos', 'respostas', 'questionarios'];
    for (const table of tables) {
        try {
            const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?limit=1`, {
                headers: sbHeaders({ 'Prefer': '' })
            });
            console.log(`✅ Tabela ${table}: ${res.status} ${res.statusText}`);
        } catch (e) {
            console.error(`❌ Tabela ${table}: erro ->`, e.message);
        }
    }
}

// Expor globalmente
window.diagnosticSupabase = diagnosticSupabase;
