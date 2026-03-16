// ============================================================
// alunos.js — CRUD de Alunos (layout cards com foto)
// ============================================================

const ALUNOS_HEADERS = ['id', 'nome', 'telefone', 'email', 'genero', 'bairro', 'foto_url', 'data_cadastro', 'senha'];

let _alunos = [];
let _alunosEditId = null;

async function carregarAlunos(refresh = false) {
    if (!refresh && _alunos.length > 0) return _alunos;
    try {
        const txt = await ghRawGet('alunos.csv', refresh);
        _alunos = parseCsv(txt);
    } catch { if (!refresh) _alunos = []; }
    return _alunos;
}

async function salvarAlunos() {
    const csv = serializeCsv(ALUNOS_HEADERS, _alunos);
    await ghWriteFile('alunos.csv', csv, 'Atualização de alunos');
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

    const rows = f
        ? _alunos.filter(a =>
            (a.nome || '').toLowerCase().includes(f) ||
            (a.email || '').toLowerCase().includes(f) ||
            (a.bairro || '').toLowerCase().includes(f) ||
            (a.telefone || '').includes(f)
        )
        : _alunos;

    document.getElementById('alunos-count').textContent = `${rows.length} aluno${rows.length !== 1 ? 's' : ''}`;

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
    document.getElementById('modal-aluno-title').textContent = 'Editar Aluno';
    document.getElementById('modal-aluno').classList.add('open');
}

async function alunoExcluir(id) {
    if (!confirm('Excluir este aluno? Esta ação não pode ser desfeita.')) return;
    _alunos = _alunos.filter(a => a.id !== id);
    try {
        await salvarAlunos();
        toast('Aluno excluído com sucesso.', 'success');
        renderAlunos();
    } catch (e) {
        toast('Erro ao excluir: ' + e.message, 'error');
        await carregarAlunos();
        renderAlunos();
    }
}

function alunoNovoForm() {
    _alunosEditId = null;
    document.getElementById('form-aluno').reset();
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
                var aluno = _alunos[idx];
                aluno.nome = nome;
                aluno.telefone = f.telefone.value.trim();
                aluno.email = f.email.value.trim();
                aluno.genero = f.genero.value;
                aluno.bairro = f.bairro.value.trim();
                aluno.foto_url = f.foto_url.value.trim();
                if (novaSenha) aluno.senha = novaSenha;
            }
        } else {
            var novoAluno = {
                id: genId(), nome: nome,
                telefone: f.telefone.value.trim(),
                email: f.email.value.trim(),
                genero: f.genero.value,
                bairro: f.bairro.value.trim(),
                foto_url: f.foto_url.value.trim(),
                data_cadastro: new Date().toISOString().slice(0, 10)
            };
            var s = f.senha ? f.senha.value.trim() : '';
            if (s) novoAluno.senha = s;
            _alunos.push(novoAluno);
        }
        await salvarAlunos();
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
    const list = _alunos.sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));
    if (list.length === 0) { toast('Nenhum aluno para imprimir.', 'warn'); return; }

    const win = window.open('', '_blank');
    win.document.write(`
        <html>
        <head>
            <title>Lista de Alunos - Seminário Vereda</title>
            <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 20px; color: #333; }
                h1 { text-align: center; color: #1a1040; margin-bottom: 5px; }
                p.meta { text-align: center; color: #666; font-size: 0.9rem; margin-bottom: 30px; }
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
            <h1>Seminário Vereda</h1>
            <p class="meta">Lista Geral de Alunos &bull; ${new Date().toLocaleDateString('pt-BR')} &bull; ${list.length} Alunos</p>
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

// ---- Disparo de E-mails em Massa ----

let alunosParaEmail = [];

function abrirModalEmailMassa() {
    alunosParaEmail = _alunos.filter(a => a.email && a.email.trim() !== '');
    
    document.getElementById('email-massa-count').textContent = alunosParaEmail.length;
    document.getElementById('form-email-massa').reset();
    document.getElementById('email-editor-html').innerHTML = '';
    
    document.getElementById('modal-email-massa').classList.add('open');
}

function execCmdEmail(command, value = null) {
    document.execCommand(command, false, value);
    document.getElementById('email-editor-html').focus();
}

async function enviarEmailMassaForm(e) {
    e.preventDefault();
    if (alunosParaEmail.length === 0) {
        toast('Não há alunos com e-mail cadastrado.', 'warn');
        return;
    }

    const htmlContent = document.getElementById('email-editor-html').innerHTML.trim();
    if (!htmlContent) {
        toast('Escreva uma mensagem para enviar.', 'warn');
        return;
    }

    const assunto = e.target.assunto.value.trim();
    const emails = alunosParaEmail.map(a => a.email.trim());
    const btn = document.getElementById('btn-submit-email-massa');
    
    btn.disabled = true;
    btn.textContent = 'Enviando aguarde...';

    try {
        const response = await fetch('/api/enviar-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                para: emails,
                assunto: assunto,
                mensagemhtml: htmlContent
            })
        });

        const data = await response.json();

        if (response.ok && data.success) {
            toast('E-mails enviados com sucesso! 🚀', 'success');
            document.getElementById('modal-email-massa').classList.remove('open');
        } else {
            console.error('Erro API Resend:', data.error);
            toast('Erro ao enviar. Consulte o console.', 'error');
        }
    } catch (err) {
        toast('Falha de conexão: ' + err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = '🚀 Enviar E-mails Agora';
    }
}
