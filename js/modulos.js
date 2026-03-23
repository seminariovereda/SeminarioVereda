// ============================================================
// modulos.js — CRUD de Módulos/Disciplinas (Supabase)
// ============================================================

let _modulos = [];
let _modulosEditId = null;

async function carregarModulos(refresh = false) {
    if (!refresh && _modulos.length > 0) return _modulos;
    try {
        _modulos = await ghRawGet('modulos.csv');
    } catch { if (!refresh) _modulos = []; }
    return _modulos;
}

async function salvarModulos() {
    await ghWriteFile('modulos.csv', _modulos, 'Atualização de módulos');
}

function renderModulos() {
    const grid = document.getElementById('modulos-grid');
    if (!grid) return;
    const rows = _modulos.filter(m => (m.turma || '2026A') === _turmaGlobal);
    if (rows.length === 0) {
        grid.innerHTML = `<div class="card text-center text-muted" style="padding:40px;grid-column:1/-1">Nenhum módulo cadastrado nesta turma.</div>`;
        return;
    }
    grid.innerHTML = rows.map(m => `
    <div class="module-card">
      <div class="module-card-header">
        ${m.foto_prof_url
            ? `<img src="${m.foto_prof_url}" class="module-card-img" onerror="this.src=''">`
            : `<div class="module-card-img" style="display:flex;align-items:center;justify-content:center;background:var(--primary);font-size:1.5rem;font-weight:700;color:#fff">${initials(m.professor)}</div>`
        }
        <div>
          <div class="module-card-title">${m.nome}</div>
          <div class="module-card-prof">👨‍🏫 ${m.professor}</div>
          <div class="text-sm text-muted" style="margin-top:4px">⏱ ${m.carga_horaria || '—'}h</div>
        </div>
      </div>
      <div class="module-card-body">
        <div class="module-card-desc">${m.descricao || 'Sem descrição.'}</div>
        <div class="text-sm text-muted" style="margin-top:10px">
          📅 ${fmtDate(m.data_inicio)} → ${fmtDate(m.data_fim)}
        </div>
        <div class="flex gap-2 mt-4">
          <button class="btn btn-outline btn-sm" onclick="moduloEditar('${m.id}')">✏️ Editar</button>
          <button class="btn btn-danger btn-sm" onclick="moduloExcluir('${m.id}')">🗑️</button>
        </div>
      </div>
    </div>
  `).join('');
}

function moduloEditar(id) {
    const m = _modulos.find(x => x.id === id);
    if (!m) return;
    _modulosEditId = id;
    const f = document.getElementById('form-modulo');
    f.nome.value = m.nome;
    f.professor.value = m.professor;
    f.turma.value = m.turma || '2026A';
    f.foto_prof_url.value = m.foto_prof_url || '';
    
    // Atualiza preview
    const preview = document.getElementById('foto_url_prof_preview');
    if (preview) {
        if (m.foto_prof_url) {
            preview.innerHTML = `✅ Foto atual: <a href="${m.foto_prof_url}" target="_blank">Ver</a>`;
        } else {
            preview.innerHTML = '';
        }
    }

    f.descricao.value = m.descricao || '';
    f.carga_horaria.value = m.carga_horaria || '';
    f.data_inicio.value = m.data_inicio || '';
    f.data_fim.value = m.data_fim || '';
    f.data_av1.value = m.data_av1 || '';
    f.data_av2.value = m.data_av2 || '';
    f.data_av3.value = m.data_av3 || '';
    document.getElementById('modal-modulo-title').textContent = 'Editar Módulo';
    document.getElementById('modal-modulo').classList.add('open');
}

async function moduloExcluir(id) {
    if (!confirm('Excluir este módulo?')) return;
    try {
        await sbDelete('modulos.csv', id);
        _modulos = _modulos.filter(m => m.id !== id);
        toast('Módulo excluído.', 'success');
        renderModulos();
    } catch (e) {
        toast('Erro: ' + e.message, 'error');
        await carregarModulos(true); renderModulos();
    }
}

function moduloNovoForm() {
    _modulosEditId = null;
    document.getElementById('form-modulo').reset();
    document.getElementById('form-modulo').turma.value = _turmaGlobal; // Sugere a turma atual
    document.getElementById('modal-modulo-title').textContent = 'Novo Módulo';
    document.getElementById('modal-modulo').classList.add('open');
}

async function moduloSalvarForm(e) {
    e.preventDefault();
    const f = document.getElementById('form-modulo');
    const nome = f.nome.value.trim();
    if (!nome) { toast('Nome é obrigatório.', 'warn'); return; }
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    try {
        const dados = {
            nome, professor: f.professor.value.trim(),
            foto_prof_url: f.foto_prof_url.value.trim(),
            descricao: f.descricao.value.trim(),
            carga_horaria: f.carga_horaria.value.trim(),
            data_inicio: f.data_inicio.value,
            data_fim: f.data_fim.value,
            data_av1: f.data_av1.value,
            data_av2: f.data_av2.value,
            data_av3: f.data_av3.value,
            turma: f.turma.value
        };
        if (_modulosEditId) {
            await sbUpdate('modulos.csv', _modulosEditId, dados);
            const idx = _modulos.findIndex(m => m.id === _modulosEditId);
            if (idx >= 0) Object.assign(_modulos[idx], dados);
        } else {
            const novo = Object.assign({ id: genId() }, dados);
            await ghAppendCsvLine('modulos.csv', novo);
            _modulos.push(novo);
        }
        toast('Módulo salvo! 🎉', 'success');
        document.getElementById('modal-modulo').classList.remove('open');
        renderModulos();
    } catch (err) {
        toast('Erro: ' + err.message, 'error');
    } finally {
        btn.disabled = false;
    }
}
