// ============================================================
// alunos.js — CRUD de Alunos
// ============================================================

const ALUNOS_HEADERS = ['id', 'nome', 'telefone', 'email', 'genero', 'bairro', 'foto_url', 'adimplente', 'data_cadastro'];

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

function renderAlunos(filter = '') {
    const tbody = document.getElementById('alunos-tbody');
    if (!tbody) return;

    // Se filter não for string (ex: array vindo do promise), limpa ele
    const f = (typeof filter === 'string' ? filter : '').toLowerCase();

    const rows = f
        ? _alunos.filter(a =>
            (a.nome || '').toLowerCase().includes(f) ||
            (a.email || '').toLowerCase().includes(f) ||
            (a.bairro || '').toLowerCase().includes(f)
        )
        : _alunos;

    if (rows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted" style="padding:32px">Nenhum aluno cadastrado.</td></tr>`;
        return;
    }

    tbody.innerHTML = rows.map(a => `
    <tr>
      <td>
        <div class="flex flex-center gap-2">
          ${avatarHtml(a.nome, a.foto_url, 36)}
          <div>
            <div style="font-weight:600">${a.nome}</div>
            <div class="text-sm text-muted">${a.bairro || ''}</div>
          </div>
        </div>
      </td>
      <td>${a.telefone || '—'}</td>
      <td>${a.email || '—'}</td>
      <td>${a.genero === 'M' ? '👨 Masc.' : a.genero === 'F' ? '👩 Fem.' : '⚧ Outro'}</td>
      <td><span class="badge ${a.adimplente === 'sim' ? 'badge-green' : 'badge-red'}">${a.adimplente === 'sim' ? 'Adimplente' : 'Inadimplente'}</span></td>
      <td>
        <div class="flex gap-2">
          <button class="btn btn-outline btn-sm" onclick="alunoEditar('${a.id}')">✏️</button>
          <button class="btn btn-danger btn-sm" onclick="alunoExcluir('${a.id}')">🗑️</button>
          <button class="btn btn-outline btn-sm" onclick="navigate('dash-aluno','${a.id}')" title="Dashboard">📊</button>
        </div>
      </td>
    </tr>
  `).join('');

    document.getElementById('alunos-count').textContent = `${rows.length} aluno${rows.length !== 1 ? 's' : ''}`;
}

function alunoEditar(id) {
    const a = _alunos.find(x => x.id === id);
    if (!a) return;
    _alunosEditId = id;
    const f = document.getElementById('form-aluno');
    f.nome.value = a.nome;
    f.telefone.value = a.telefone;
    f.email.value = a.email;
    f.genero.value = a.genero;
    f.bairro.value = a.bairro;
    f.foto_url.value = a.foto_url || '';
    f.adimplente.value = a.adimplente || 'nao';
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
                    nome, telefone: f.telefone.value.trim(),
                    email: f.email.value.trim(), genero: f.genero.value,
                    bairro: f.bairro.value.trim(), foto_url: f.foto_url.value.trim(),
                    adimplente: f.adimplente.value
                };
            }
        } else {
            _alunos.push({
                id: genId(), nome, telefone: f.telefone.value.trim(),
                email: f.email.value.trim(), genero: f.genero.value,
                bairro: f.bairro.value.trim(), foto_url: f.foto_url.value.trim(),
                adimplente: f.adimplente.value || 'nao',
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
