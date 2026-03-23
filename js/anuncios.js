// ============================================================
// anuncios.js — Gerenciamento de Anúncios e Divulgação (Supabase)
// ============================================================

let _anuncios = [];

async function carregarAnuncios(refresh = false) {
    if (!refresh && _anuncios.length > 0) return _anuncios;
    try {
        _anuncios = await ghRawGet('anuncios.csv');
    } catch { if (!refresh) _anuncios = []; }
    return _anuncios;
}

async function salvarAnuncios() {
    await ghWriteFile('anuncios.csv', _anuncios, 'Atualização de anúncios');
}

function renderAnunciosAdmin() {
    const wrap = document.getElementById('anuncios-lista');
    if (!wrap) return;

    const filt = _anuncios.filter(a => (a.turma || '2026A') === _turmaGlobal);
    if (filt.length === 0) {
        wrap.innerHTML = `<div class="text-center text-muted" style="padding:40px">Nenhum anúncio cadastrado nesta turma.</div>`;
        return;
    }

    wrap.innerHTML = filt.sort((a, b) => String(b.data_criacao).localeCompare(String(a.data_criacao))).map(a => {
        const mod = _modulos.find(m => m.id === a.modulo_id);
        return `
            <div class="card" style="margin-bottom:16px; border-left: 4px solid var(--primary)">
                <div style="display:flex; justify-content:space-between; align-items:flex-start">
                    <div>
                        <div style="font-weight:700; font-size:1.1rem">${a.titulo}</div>
                        <div class="text-xs text-muted" style="margin-top:2px">
                            Módulo: <strong>${mod ? mod.nome : 'Geral'}</strong> &bull; 
                            Por: <strong>${a.autor_nome}</strong> &bull; 
                            ${new Date(parseInt(a.data_criacao)).toLocaleString('pt-BR')}
                        </div>
                    </div>
                    <button class="btn btn-danger btn-sm" onclick="excluirAnuncio('${a.id}')">🗑️</button>
                </div>
                <div style="margin-top:12px; font-size:0.9rem; line-height:1.5; white-space: pre-wrap;">${a.texto}</div>
            </div>
        `;
    }).join('');
}

function novoAnuncioForm() {
    const f = document.getElementById('form-anuncio');
    f.reset();
    preencherSelectModulos('anuncio-modulo');
    document.getElementById('modal-anuncio').classList.add('open');
}

async function salvarAnuncioForm(e) {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type=submit]');
    const admin = isAdminLoggedIn();

    if (!admin) return;

    btn.disabled = true;
    try {
        const novo = {
            id: genId(),
            titulo: f.titulo.value.trim(),
            modulo_id: f.modulo_id.value,
            texto: f.texto.value.trim(),
            autor_id: admin.id,
            autor_nome: admin.nome,
            data_criacao: Date.now().toString(),
            turma: _turmaGlobal
        };

        await ghAppendCsvLine('anuncios.csv', novo);
        _anuncios.push(novo);
        toast('Anúncio publicado!', 'success');
        document.getElementById('modal-anuncio').classList.remove('open');
        renderAnunciosAdmin();
    } catch (err) {
        toast('Erro: ' + err.message, 'error');
    } finally { btn.disabled = false; }
}

async function excluirAnuncio(id) {
    if (!confirm('Deseja excluir este anúncio?')) return;
    try {
        await sbDelete('anuncios.csv', id);
        _anuncios = _anuncios.filter(a => a.id !== id);
        toast('Anúncio removido.', 'success');
        renderAnunciosAdmin();
    } catch (e) { toast('Erro: ' + e.message, 'error'); }
}

function renderAnunciosPortal(anuncios, modulos) {
    const tStu = _alunoPortal ? (_alunoPortal.turma || '2026A') : '2026A';
    const filt = anuncios.filter(a => (a.turma || '2026A') === tStu);
    if (filt.length === 0) return '';

    return `
        <div class="card" style="margin-bottom:20px; border-color: var(--gold)">
            <div style="font-weight:800; margin-bottom:16px; color: var(--gold); display:flex; align-items:center; gap:8px">
                <span>📢 Mural de Divulgação</span>
            </div>
            <div style="display:flex; flex-direction:column; gap:16px">
                ${filt.sort((a, b) => String(b.data_criacao).localeCompare(String(a.data_criacao))).map(a => {
        const mod = modulos.find(m => m.id === a.modulo_id);
        return `
                        <div style="padding:16px; background:rgba(255,255,255,0.03); border:1px solid var(--border); border-radius:var(--radius-sm)">
                            <div style="font-weight:700; color:var(--text); font-size:1rem">${a.titulo}</div>
                            <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:4px; font-size:0.75rem; color:var(--text2)">
                                <span class="badge badge-purple" style="padding:1px 8px">${mod ? mod.nome : 'Geral'}</span>
                                <span>✍️ Por: ${a.autor_nome}</span>
                                <span>📅 ${new Date(parseInt(a.data_criacao)).toLocaleDateString('pt-BR')}</span>
                            </div>
                            <div style="margin-top:10px; font-size:0.88rem; line-height:1.5; color:var(--text); white-space: pre-wrap;">${a.texto}</div>
                        </div>
                    `;
    }).join('')}
            </div>
        </div>
    `;
}
