// ============================================================
// csv.js — Parse e serialização de CSV + utilidades de dados
// ============================================================

function parseCsv(text) {
    const lines = text.trim().split('\n').filter(l => l.trim());
    if (lines.length < 1) return [];
    const headers = lines[0].split(',').map(h => h.trim());
    return lines.slice(1).map(line => {
        const vals = splitCsvLine(line);
        const obj = {};
        headers.forEach((h, i) => { obj[h] = (vals[i] || '').trim(); });
        return obj;
    });
}

function splitCsvLine(line) {
    const result = [];
    let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') { inQ = !inQ; continue; }
        if (c === ',' && !inQ) { result.push(cur); cur = ''; continue; }
        cur += c;
    }
    result.push(cur);
    return result;
}

function csvEscape(val) {
    const s = String(val ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsvLine(headers, obj) {
    return headers.map(h => csvEscape(obj[h] ?? '')).join(',');
}

function serializeCsv(headers, rows) {
    return [headers.join(','), ...rows.map(r => toCsvLine(headers, r))].join('\n') + '\n';
}

// Gera id único
function genId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Data formatada BR
function fmtDate(iso) {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
}

// Iniciais de nome (Proteção contra erros de dados)
function initials(name) {
    if (!name || typeof name !== 'string') return '?';
    try {
        return name.trim().split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
    } catch (e) { return '?'; }
}

// Monitor de Erros Global para ajudar no diagnóstico
window.onerror = function (msg, url, line) {
    toast(`Erro: ${msg} (Linha ${line})`, 'error');
    console.error("Erro Detectado:", msg, "em", url, ":", line);
    return false;
};

// Diferença em dias
function diffDays(a, b) {
    return Math.round((new Date(a) - new Date(b)) / 86400000);
}

// Gera listagem de terças do curso
function gerarTercas(inicio, meses = 24) {
    const datas = [];
    const d = new Date(inicio + 'T00:00:00');
    // avança até a primeira terça
    while (d.getDay() !== 2) d.setDate(d.getDate() + 1);
    const fim = new Date(d);
    fim.setMonth(fim.getMonth() + meses);
    while (d <= fim) {
        datas.push(d.toISOString().slice(0, 10));
        d.setDate(d.getDate() + 7);
    }
    return datas;
}

// Hash simples para ticket (SHA-256 via SubtleCrypto)
async function sha256(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function gerarTicket(alunoId, dataAula, codigoDia) {
    const raw = `${alunoId}|${dataAula}|${codigoDia}|sv2025`;
    const hash = await sha256(raw);
    return hash.slice(0, 8).toUpperCase();
}

// Toast notifications
function toast(msg, type = 'info') {
    const wrap = document.getElementById('toast');
    const icons = { success: '✅', error: '❌', warn: '⚠️', info: 'ℹ️' };
    const el = document.createElement('div');
    el.className = `toast-item ${type}`;
    el.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${msg}</span>`;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 4000);
}

// Cria avatar HTML
function avatarHtml(nome, foto, size = 36) {
    if (foto) return `<img src="${foto}" class="foto-avatar" style="width:${size}px;height:${size}px" onerror="this.outerHTML=avatarText('${initials(nome)}',${size})">`;
    return `<div class="foto-avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px">${initials(nome)}</div>`;
}

function avatarText(ini, size) {
    return `<div class="foto-avatar" style="width:${size}px;height:${size}px">${ini}</div>`;
}
