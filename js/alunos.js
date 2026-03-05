// ============================================================
// alunos.js — CRUD de Alunos (layout cards com foto)
// ============================================================

const ALUNOS_HEADERS = ['id', 'nome', 'telefone', 'email', 'genero', 'bairro', 'foto_url', 'data_cadastro'];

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
                _alunos[idx] = {
                    ..._alunos[idx],
                    nome,
                    telefone: f.telefone.value.trim(),
                    email: f.email.value.trim(),
                    genero: f.genero.value,
                    bairro: f.bairro.value.trim(),
                    foto_url: f.foto_url.value.trim()
                };
            }
        } else {
            _alunos.push({
                id: genId(), nome,
                telefone: f.telefone.value.trim(),
                email: f.email.value.trim(),
                genero: f.genero.value,
                bairro: f.bairro.value.trim(),
                foto_url: f.foto_url.value.trim(),
                data_cadastro: new Date().toISOString().slice(0, 10)
            });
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
