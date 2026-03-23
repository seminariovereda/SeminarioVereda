// ============================================================
// turmas.js — Gerenciamento de Turmas (Supabase)
// ============================================================

let _turmas = [];

async function carregarTurmas(refresh = false) {
    if (!refresh && _turmas.length > 0) return _turmas;
    try {
        _turmas = await ghRawGet('turmas.csv');
        if (_turmas.length === 0) {
            // Se vazio, tenta carregar as turmas padrão do SQL (por segurança)
            _turmas = [{id:'t1', nome:'2026A'}, {id:'t2', nome:'2026B'}];
        }
    } catch { 
        _turmas = [{id:'t1', nome:'2026A'}, {id:'t2', nome:'2026B'}];
    }
    // Sincroniza selects visuais
    atualizarSelectsTurma();
    return _turmas;
}

function atualizarSelectsTurma() {
    const ids = ['form-aluno-turma', 'form-modulo-turma', 'form-aula-turma'];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const valAnterior = el.value;
        el.innerHTML = _turmas.map(t => `<option value="${t.nome}">${t.nome}</option>`).join('');
        if (valAnterior) el.value = valAnterior;
    });

    // Atualiza o dropdown do Navbar
    const btnAtivo = document.getElementById('btn-turma-ativa');
    if (btnAtivo) btnAtivo.textContent = `🎓 Turma: ${_turmaGlobal}`;

    const dropdownLista = document.getElementById('dropdown-turmas-lista');
    if (dropdownLista) {
        let html = _turmas.map(t => `
            <button class="dropdown-item ${t.nome === _turmaGlobal ? 'active' : ''}" 
                onclick="changeTurmaGlobal('${t.nome}')">
                ${t.nome === _turmaGlobal ? '✅ ' : ''}${t.nome}
            </button>
        `).join('');
        
        html += `<div style="border-top:1px solid var(--border);margin:4px 0"></div>`;
        html += `<button class="dropdown-item" onclick="abrirModalTurmas()" style="color:var(--primary-light);font-weight:700">⚙️ Gerenciar Turmas</button>`;
        
        dropdownLista.innerHTML = html;
    }
}


function renderTurmasManager() {
    const wrap = document.getElementById('turmas-manager-lista');
    if (!wrap) return;
    wrap.innerHTML = _turmas.map(t => `
        <div class="flex flex-center justify-between" style="padding:10px; border-bottom:1px solid var(--border)">
            <span style="font-weight:600">${t.nome}</span>
            <button class="btn btn-danger btn-sm" onclick="deletarTurma('${t.id}')">🗑️</button>
        </div>
    `).join('');
}

async function salvarTurmaForm(e) {
    e.preventDefault();
    const f = e.target;
    const nome = f.nome.value.trim();
    if (!nome) return;

    try {
        const id = genId();
        const nova = { id, nome };
        await ghAppendCsvLine('turmas.csv', nova);
        _turmas.push(nova);
        toast('Turma criada com sucesso!', 'success');
        f.reset();
        atualizarSelectsTurma();
        renderTurmasManager();
    } catch (err) {
        toast('Erro ao criar turma: ' + err.message, 'error');
    }
}

async function deletarTurma(id) {
    if (_turmas.length <= 1) {
        toast('Não é possível excluir a última turma.', 'warn');
        return;
    }
    if (!confirm('Excluir esta turma? Isso não removerá os alunos, mas eles podem perder o vínculo.')) return;

    try {
        await sbDelete('turmas.csv', id);
        _turmas = _turmas.filter(t => t.id !== id);
        toast('Turma removida.', 'success');
        atualizarSelectsTurma();
        renderTurmasManager();
    } catch (err) {
        toast('Erro ao remover: ' + err.message, 'error');
    }
}

function abrirModalTurmas() {
    renderTurmasManager();
    document.getElementById('modal-turmas').classList.add('open');
}
