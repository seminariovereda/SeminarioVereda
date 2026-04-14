// ============================================================
// alunos.js — CRUD de Alunos (Supabase)
// ============================================================

let _alunos = [];
let _alunosEditId = null;
const ALUNOS_PAGE_SIZE = 20;
let _alunosPage = 1;
let _alunosTotalPages = 1;

async function carregarAlunos(refresh = false) {
    if (!refresh && _alunos.length > 0) return _alunos;
    try {
        _alunos = await ghRawGet('alunos.csv');
    } catch { if (!refresh) _alunos = []; }
    return _alunos;
}

function getAlunosPaginados(rows) {
    const filtered = rows.filter(a => {
        const tAlu = a.turma || '2026A';
        return tAlu === _turmaGlobal;
    });
    _alunosTotalPages = Math.max(1, Math.ceil(filtered.length / ALUNOS_PAGE_SIZE));
    if (_alunosPage > _alunosTotalPages) _alunosPage = _alunosTotalPages;
    const start = (_alunosPage - 1) * ALUNOS_PAGE_SIZE;
    return filtered.slice(start, start + ALUNOS_PAGE_SIZE);
}

function renderAlunosPaginationControls(totalFiltered) {
    const wrap = document.getElementById('alunos-pagination');
    if (!wrap) return;
    if (totalFiltered <= ALUNOS_PAGE_SIZE) {
        wrap.innerHTML = '';
        return;
    }
    const prevDisabled = _alunosPage <= 1 ? 'disabled' : '';
    const nextDisabled = _alunosPage >= _alunosTotalPages ? 'disabled' : '';
    wrap.innerHTML = `
        <div style="display:flex;justify-content:center;align-items:center;gap:8px;margin-top:16px;padding:12px">
            <button class="btn btn-sm btn-outline" ${prevDisabled} onclick="setAlunosPage(${_alunosPage - 1})">← Anterior</button>
            <span style="padding:0 12px;color:var(--text-muted)">Página ${_alunosPage} de ${_alunosTotalPages}</span>
            <button class="btn btn-sm btn-outline" ${nextDisabled} onclick="setAlunosPage(${_alunosPage + 1})">Próxima →</button>
        </div>
    `;
}

function setAlunosPage(page) {
    if (page < 1 || page > _alunosTotalPages) return;
    _alunosPage = page;
    renderAlunos();
}
window.setAlunosPage = setAlunosPage;

async function salvarAlunos() {
    // Reescreve a tabela inteira (padrão Supabase: delete + insert)
    await ghWriteFile('alunos.csv', _alunos, 'Atualização de alunos');
}

let _alunosViewMode = localStorage.getItem('sv_alunos_view') || 'grid';

function setAlunosViewMode(mode) {
    _alunosViewMode = mode;
    localStorage.setItem('sv_alunos_view', mode);
    renderAlunos();
}

function renderAlunos(filter = '') {
    const grid = document.getElementById('alunos-grid');
    const tableWrap = document.querySelector('#page-alunos .table-wrap');
    const tbody = document.getElementById('alunos-tbody');
    if (!grid) return;

    const f = (typeof filter === 'string' ? filter : '').toLowerCase();
    const allFiltered = _alunos.filter(a => {
        const tAlu = a.turma || '2026A';
        if (tAlu !== _turmaGlobal) return false;
        if (!f) return true;
        return (a.nome || '').toLowerCase().includes(f) ||
               (a.email || '').toLowerCase().includes(f) ||
               (a.bairro || '').toLowerCase().includes(f) ||
               (a.telefone || '').includes(f);
    });

    // Aplica paginação
    _alunosTotalPages = Math.max(1, Math.ceil(allFiltered.length / ALUNOS_PAGE_SIZE));
    // Reset página ao buscar
    if (f && _alunosPage !== 1) _alunosPage = 1;
    if (_alunosPage > _alunosTotalPages) _alunosPage = 1;
    const start = (_alunosPage - 1) * ALUNOS_PAGE_SIZE;
    const rows = allFiltered.slice(start, start + ALUNOS_PAGE_SIZE);

    document.getElementById('alunos-count').textContent = `${allFiltered.length} aluno${allFiltered.length !== 1 ? 's' : ''}`;

    // Renderiza controles de paginação
    renderAlunosPaginationControls(allFiltered.length);

    // Toggle de visibilidade e botões
    if (_alunosViewMode === 'grid') {
        grid.style.display = 'grid';
        tableWrap.style.display = 'none';
        document.getElementById('btn-view-grid').className = 'btn btn-sm btn-primary';
        document.getElementById('btn-view-list').className = 'btn btn-sm btn-outline';
        document.getElementById('btn-view-list').style.border = 'none';
        document.getElementById('btn-view-grid').style.border = 'none';
    } else {
        grid.style.display = 'none';
        tableWrap.style.display = 'block';
        document.getElementById('btn-view-grid').className = 'btn btn-sm btn-outline';
        document.getElementById('btn-view-list').className = 'btn btn-sm btn-primary';
        document.getElementById('btn-view-list').style.border = 'none';
        document.getElementById('btn-view-grid').style.border = 'none';
    }

    if (rows.length === 0) {
        const msg = '<div class="text-center text-muted" style="grid-column:1/-1;padding:40px">Nenhum aluno encontrado.</div>';
        grid.innerHTML = msg;
        tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted" style="padding:40px">${msg}</td></tr>`;
        return;
    }

    if (_alunosViewMode === 'grid') {
        grid.innerHTML = rows.map(a => {
            const generoIcon = a.genero === 'M' ? '👨' : '👩';
            const generoLabel = a.genero === 'M' ? 'Masculino' : 'Feminino';
            const dataFmt = a.data_cadastro ? fmtDate(a.data_cadastro) : '';

            const fotoHtml = a.foto_url
                ? `<img src="${a.foto_url}" alt="${a.nome}"
                       style="width:90px;height:90px;border-radius:50%;object-fit:cover;border:3px solid var(--primary);box-shadow:0 0 18px rgba(124,92,252,0.35)"
                       onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
                : '';
            const iniciais = (a.nome || '?').split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase();
            const avatarFallback = `<div style="display:${a.foto_url ? 'none' : 'flex'};width:90px;height:90px;border-radius:50%;background:linear-gradient(135deg,var(--primary),#f5c518);align-items:center;justify-content:center;font-size:1.6rem;font-weight:800;color:#fff;border:3px solid var(--primary);box-shadow:0 0 18px rgba(124,92,252,0.35);flex-shrink:0">${iniciais}</div>`;

            return `
            <div style="background:var(--card);border:1px solid var(--border);border-radius:16px;padding:22px 16px;display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;transition:transform 0.2s,box-shadow 0.2s;cursor:default"
                 onmouseenter="this.style.transform='translateY(-4px)';this.style.boxShadow='var(--glow)'"
                 onmouseleave="this.style.transform='';this.style.boxShadow=''">
                <div style="position:relative">${fotoHtml}${avatarFallback}<div style="position:absolute;bottom:0;right:0;background:var(--card);border-radius:50%;width:26px;height:26px;display:flex;align-items:center;justify-content:center;font-size:0.9rem;border:2px solid var(--border)" title="${generoLabel}">${generoIcon}</div></div>
                <div style="font-weight:700;font-size:0.95rem;line-height:1.3;max-width:160px">${a.nome}</div>
                ${a.bairro ? `<div class="text-sm text-muted">${a.bairro}</div>` : ''}
                ${a.telefone ? `<div class="text-sm" style="color:var(--primary-light)">${a.telefone}</div>` : ''}
                ${dataFmt ? `<div class="text-sm text-muted" style="font-size:0.74rem">desde ${dataFmt}</div>` : ''}
                <div style="display:flex;gap:8px;margin-top:4px">
                    <button class="btn btn-outline btn-sm" onclick="alunoEditar('${a.id}')" title="Editar">✏️</button>
                    <button class="btn btn-outline btn-sm" onclick="navigate('dash-aluno','${a.id}')" title="Ver frequência">📊</button>
                    <button class="btn btn-danger btn-sm" onclick="alunoExcluir('${a.id}')" title="Excluir">🗑️</button>
                </div>
            </div>`;
        }).join('');
    } else {
        tbody.innerHTML = rows.map(a => {
            const dataFmt = a.data_cadastro ? fmtDate(a.data_cadastro) : '';
            const fotoMini = a.foto_url
                ? `<img src="${a.foto_url}" style="width:36px;height:36px;border-radius:50%;object-fit:cover;border:1px solid var(--primary)" onerror="this.src='https://cdn-icons-png.flaticon.com/512/149/149071.png'">`
                : `<div style="width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--gold));display:flex;align-items:center;justify-content:center;font-size:0.8rem;color:#fff">${(a.nome || '?').charAt(0).toUpperCase()}</div>`;

            return `
            <tr>
                <td>${fotoMini}</td>
                <td>
                    <div style="font-weight:600">${a.nome}</div>
                    <div class="text-sm text-muted" style="font-size:0.75rem">${a.email || ''}</div>
                </td>
                <td class="text-muted text-sm">${a.bairro || '-'}</td>
                <td><span style="color:var(--primary-light)">${a.telefone || '-'}</span></td>
                <td class="text-muted" style="font-size:0.78rem">${dataFmt}</td>
                <td>
                    <div style="display:flex;gap:6px;justify-content:center">
                        <button class="btn btn-outline btn-sm" onclick="alunoEditar('${a.id}')" title="Editar">✏️</button>
                        <button class="btn btn-outline btn-sm" onclick="navigate('dash-aluno','${a.id}')" title="Frequência">📊</button>
                        <button class="btn btn-danger btn-sm" onclick="alunoExcluir('${a.id}')" title="Excluir">🗑️</button>
                    </div>
                </td>
            </tr>`;
        }).join('');
    }
}

function alunoEditar(id) {
    const a = _alunos.find(x => x.id === id);
    if (!a) return;
    _alunosEditId = id;
    const f = document.getElementById('form-aluno');
    f.nome.value = a.nome || '';
    f.telefone.value = a.telefone || '';
    f.email.value = a.email || '';
    f.genero.value = a.genero || 'M';
    f.bairro.value = a.bairro || '';
    f.foto_url.value = a.foto_url || '';
    f.valor_mensalidade.value = a.valor_mensalidade || '';
    f.is_bolsista.checked = (a.is_bolsista === 'true' || a.is_bolsista === true);
    f.bolsa_porcentagem.value = a.bolsa_porcentagem || '0';
    f.turma.value = a.turma || '2026A';
    
    // Atualiza preview
    const preview = document.getElementById('foto_url_aluno_preview');
    if (preview) {
        if (a.foto_url) {
            preview.innerHTML = `✅ Foto atual: <a href="${a.foto_url}" target="_blank">Ver</a>`;
        } else {
            preview.innerHTML = '';
        }
    }

    document.getElementById('modal-aluno-title').textContent = 'Editar Aluno';
    document.getElementById('modal-aluno').classList.add('open');
}

async function alunoExcluir(id) {
    if (!confirm('Excluir este aluno? Esta ação não pode ser desfeita.')) return;
    try {
        await sbDelete('alunos.csv', id);
        _alunos = _alunos.filter(a => a.id !== id);
        toast('Aluno excluído com sucesso.', 'success');
        renderAlunos();
    } catch (e) {
        toast('Erro ao excluir: ' + e.message, 'error');
        await carregarAlunos(true);
        renderAlunos();
    }
}

function alunoNovoForm() {
    _alunosEditId = null;
    document.getElementById('form-aluno').reset();
    document.getElementById('form-aluno').turma.value = _turmaGlobal; // Sugere a turma atual
    document.getElementById('modal-aluno-title').textContent = 'Novo Aluno';
    document.getElementById('modal-aluno').classList.add('open');
}

async function alunoSalvarForm(e) {
    e.preventDefault();
    const f = document.getElementById('form-aluno');
    const nome = f.nome.value.trim();
    if (!nome) { toast('Nome é obrigatório.', 'warn'); return; }

    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    btn.textContent = 'Salvando...';

    try {
        if (_alunosEditId) {
            const idx = _alunos.findIndex(a => a.id === _alunosEditId);
            if (idx >= 0) {
                const novaSenha = f.senha && f.senha.value.trim();
                const dados = {
                    nome,
                    telefone: f.telefone.value.trim(),
                    email: f.email.value.trim(),
                    genero: f.genero.value,
                    bairro: f.bairro.value.trim(),
                    foto_url: f.foto_url.value.trim(),
                    valor_mensalidade: f.valor_mensalidade.value.trim(),
                    is_bolsista: String(f.is_bolsista.checked),
                    bolsa_porcentagem: f.bolsa_porcentagem.value.trim() || '0',
                    turma: f.turma.value
                };
                if (novaSenha) dados.senha = await sha256(novaSenha + _alunosEditId);
                await sbUpdate('alunos.csv', _alunosEditId, dados);
                Object.assign(_alunos[idx], dados);
            }
        } else {
            const s = f.senha ? f.senha.value.trim() : '';
            const novoId = genId();
            const novoAluno = {
                id: novoId,
                nome,
                telefone: f.telefone.value.trim(),
                email: f.email.value.trim(),
                genero: f.genero.value,
                bairro: f.bairro.value.trim(),
                foto_url: f.foto_url.value.trim(),
                valor_mensalidade: f.valor_mensalidade.value.trim(),
                is_bolsista: String(f.is_bolsista.checked),
                bolsa_porcentagem: f.bolsa_porcentagem.value.trim() || '0',
                turma: f.turma.value,
                data_cadastro: new Date().toISOString().slice(0, 10),
            };
            if (s) novoAluno.senha = await sha256(s + novoId);
            await ghAppendCsvLine('alunos.csv', novoAluno);
            _alunos.push(novoAluno);
        }
        toast('Aluno salvo com sucesso! 🎉', 'success');
        document.getElementById('modal-aluno').classList.remove('open');
        renderAlunos();
    } catch (err) {
        toast('Erro ao salvar: ' + err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Salvar Aluno';
    }
}

function imprimirAlunos() {
    // Apenas alunos da turma selecionada
    const list = _alunos.filter(a => (a.turma || '2026A') === _turmaGlobal)
                       .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));
    if (list.length === 0) { toast('Nenhum aluno para imprimir nesta turma.', 'warn'); return; }

    const win = window.open('', '_blank');
    win.document.write(`
        <html>
        <head>
            <title>Lista de Alunos - Seminário Vereda</title>
            <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 20px; color: #333; }
                .header { display: flex; align-items: center; justify-content: center; gap: 20px; border-bottom: 2px solid #1a1040; padding-bottom: 15px; margin-bottom: 20px; }
                .header-logo { width: 64px; height: 64px; border-radius: 10px; }
                .header-text { text-align: left; }
                h1 { margin: 0; color: #1a1040; font-size: 1.8rem; }
                p.meta { color: #666; font-size: 0.9rem; margin: 4px 0 0 0; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ddd; padding: 12px 8px; text-align: left; font-size: 0.85rem; }
                th { background-color: #f2f2f2; font-weight: bold; text-transform: uppercase; }
                tr:nth-child(even) { background-color: #fafafa; }
                .foto { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; border: 1px solid #ccc; }
                @media print {
                    .no-print { display: none; }
                    body { padding: 0; }
                    @page { margin: 1cm; }
                }
                .btn-print {
                    background: #7c5cfc; color: white; border: none; padding: 10px 20px;
                    border-radius: 5px; cursor: pointer; font-weight: bold; margin-bottom: 20px;
                }
            </style>
        </head>
        <body>
            <div class="no-print" style="text-align:right">
                <button class="btn-print" onclick="window.print()">🖨️ Imprimir Agora</button>
            </div>
            <div class="header">
                <img src="icon.png" class="header-logo">
                <div class="header-text">
                    <h1>Seminário Vereda - Turma ${_turmaGlobal}</h1>
                    <p class="meta">Lista de Alunos &bull; ${new Date().toLocaleDateString('pt-BR')} &bull; ${list.length} Alunos</p>
                </div>
            </div>
            <table>
                <thead>
                    <tr>
                        <th style="width:50px">Foto</th>
                        <th>Nome</th>
                        <th>Bairro</th>
                        <th>Telefone</th>
                        <th>E-mail</th>
                    </tr>
                </thead>
                <tbody>
                    ${list.map(a => `
                        <tr>
                            <td>
                                ${a.foto_url
        ? `<img src="${a.foto_url}" class="foto" onerror="this.src='https://cdn-icons-png.flaticon.com/512/149/149071.png'">`
        : `<div style="width:40px;height:40px;border-radius:50%;background:#ddd;display:flex;align-items:center;justify-content:center;font-size:0.8rem">${(a.nome || '?').charAt(0).toUpperCase()}</div>`}
                            </td>
                            <td style="font-weight:600">${a.nome}</td>
                            <td>${a.bairro || '-'}</td>
                            <td>${a.telefone || '-'}</td>
                            <td>${a.email || '-'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </body>
        </html>
    `);
    win.document.close();
}
