// ============================================================
// professores.js — Dashboard e Login de Professores (Supabase)
// ============================================================

let _professorLogado = null;
let _professores = [];
let _professoresEditId = null;

async function carregarProfessores(refresh = false) {
    if (!refresh && _professores.length > 0) return _professores;
    try {
        _professores = await ghRawGet('professores.csv');
    } catch { if (!refresh) _professores = []; }
    return _professores;
}

async function loginProfessor(tel, senha) {
    const professores = await carregarProfessores();
    const telClean = tel.replace(/\D/g, '');
    
    const prof = professores.find(p => {
        const pTel = (p.telefone || '').replace(/\D/g, '');
        return pTel === telClean;
    });
    if (!prof) return null;

    // Verifica se senha é hash (64 chars = sha256) ou texto plano
    if (prof.senha && prof.senha.length === 64) {
        // Usa hash moderno
        try {
            const hash = await sha256(senha + prof.id);
            if (hash === prof.senha) return prof;
        } catch (e) {
            console.warn('Hash falhou:', e);
        }
        return null;
    } else {
        // Fallback: texto plano (senhas antigas) - migra automaticamente
        if (prof.senha === senha) {
            // Migra para hash
            const novoHash = await sha256(senha + prof.id);
            try {
                await sbUpdate('professores.csv', prof.id, { senha: novoHash });
                prof.senha = novoHash;
            } catch (e) {
                console.warn('Migração de senha falhou:', e);
            }
            return prof;
        }
        return null;
    }
}

function setProfessorSession(prof) {
    _professorLogado = prof;
    sessionStorage.setItem('sv_prof_portal', JSON.stringify(prof));
}

function getProfessorSession() {
    if (_professorLogado) return _professorLogado;
    const s = sessionStorage.getItem('sv_prof_portal');
    if (s) _professorLogado = JSON.parse(s);
    return _professorLogado;
}

function isProfessorLoggedIn() {
    return !!getProfessorSession();
}

async function renderDashProfessor() {
    const prof = getProfessorSession();
    if (!prof) { navigate('login'); return; }

    const el = document.getElementById('page-professor');
    if (!el) return;

    el.innerHTML = `
        <div class="container">
            <div class="section-header">
                <h2 class="section-title">👨‍🏫 <span>Painel do Professor</span></h2>
                <div class="flex gap-2">
                    <button class="btn btn-outline" onclick="logoutProfessor()">Sair</button>
                </div>
            </div>
            
            <div class="aluno-card-big" style="margin-bottom: 24px;">
                <div class="aluno-avatar-big">
                    ${prof.foto_url 
                        ? `<img src="${prof.foto_url}" style="width:100%;height:100%;border-radius:50%;object-fit:cover">` 
                        : `<div style="width:100%;height:100%;border-radius:50%;background:var(--primary);display:flex;align-items:center;justify-content:center;font-size:2rem;color:white">${(prof.nome || 'P').charAt(0).toUpperCase()}</div>`
                    }
                </div>
                <div style="flex:1">
                    <div style="font-size:1.4rem;font-weight:800">${prof.nome}</div>
                    <div class="text-sm text-muted">${prof.email || ''} &bull; ${prof.telefone || ''}</div>
                </div>
            </div>

            <h3 style="margin-bottom:16px;font-weight:700">📚 Meus Módulos e Disciplinas</h3>
            <div id="prof-modulos-grid" class="grid-3" style="margin-bottom:32px">
                <div class="text-center text-muted">Carregando seus módulos...</div>
            </div>

            <h3 style="margin-bottom:16px;font-weight:700">📅 Minhas Aulas</h3>
            <div class="card">
                <div id="prof-aulas-lista">
                    <div class="text-center text-muted">Carregando suas aulas...</div>
                </div>
            </div>
        </div>
    `;

    // Carregar dados vinculados
    const [modulos, aulas, presencas] = await Promise.all([
        carregarModulos(),
        carregarAulas(),
        carregarPresencas()
    ]);

    // Filtrar módulos do professor
    // Atualmente o vínculo é pelo NOME do professor (pelo que vi no modulos.js)
    // Mas adicionei professor_id no schema. Vamos tentar pelos dois.
    const meusModulos = modulos.filter(m => m.professor_id === prof.id || m.professor === prof.nome);
    const meusModulosIds = meusModulos.map(m => m.id);

    const gridMod = document.getElementById('prof-modulos-grid');
    if (meusModulos.length === 0) {
        gridMod.innerHTML = `<div class="card text-center text-muted" style="padding:40px;grid-column:1/-1">Você não possui módulos vinculados.</div>`;
    } else {
        gridMod.innerHTML = meusModulos.map(m => `
            <div class="module-card">
                <div class="module-card-header">
                    <div class="module-card-img" style="display:flex;align-items:center;justify-content:center;background:var(--primary);font-size:1.5rem;font-weight:700;color:#fff">${initials(m.nome)}</div>
                    <div>
                        <div class="module-card-title">${m.nome}</div>
                        <div class="text-sm text-muted">Turma: ${m.turma || '2026A'}</div>
                    </div>
                </div>
                <div class="module-card-body">
                    <div class="text-sm text-muted">⏱ ${m.carga_horaria || '—'}h</div>
                    <div class="text-sm text-muted">📅 ${fmtDate(m.data_inicio)} → ${fmtDate(m.data_fim)}</div>
                    <div class="flex gap-2 mt-4">
                        <button class="btn btn-outline btn-sm" onclick="navigate('notas', '${m.id}')">📝 Lançar Notas</button>
                    </div>
                </div>
            </div>
        `).join('');
    }

    // Filtrar aulas dos módulos do professor
    const minhasAulas = aulas.filter(a => meusModulosIds.includes(a.modulo_id)).sort((a,b) => b.data.localeCompare(a.data));
    const listaAulas = document.getElementById('prof-aulas-lista');
    
    if (minhasAulas.length === 0) {
        listaAulas.innerHTML = `<div class="text-center text-muted" style="padding:32px">Nenhuma aula encontrada para seus módulos.</div>`;
    } else {
        const hoje = new Date().toISOString().slice(0, 10);
        listaAulas.innerHTML = minhasAulas.map(a => {
            const mod = meusModulos.find(m => m.id === a.modulo_id);
            const ehHoje = a.data === hoje;
            const link = getLinkCheckin(a.id, a.codigo_dia);
            const presCount = presencas.filter(p => p.data_aula === a.data && p.modulo_id === a.modulo_id).length;

            return `
                <div class="aula-item" style="${ehHoje ? 'border-left:3px solid var(--gold);padding-left:12px' : ''}">
                    <div style="flex:1">
                        <div style="font-weight:600">
                            ${ehHoje ? '🔴 ' : ''}${mod ? mod.nome : 'Sem módulo'}
                            <span class="badge" style="background:rgba(124,92,252,0.1);color:var(--primary-light);margin-left:8px">👥 ${presCount}</span>
                        </div>
                        <div class="text-sm text-muted">${fmtDate(a.data)} &bull; ${a.hora_inicio} → ${a.hora_fim}</div>
                        <div class="text-sm" style="color:var(--gold)">Chave: <code>${a.codigo_dia}</code></div>
                    </div>
                    <div class="flex gap-2">
                        <button class="btn btn-primary btn-sm" onclick="aulaVerPresentes('${a.id}')">👥 Chamada</button>
                        <button class="btn btn-outline btn-sm" onclick="openQuestaoManager('${a.id}')" title="Trabalhos e Questionários">📝 Trabalhos</button>
                        <button class="btn btn-outline btn-sm" onclick="aulaEnviarWpp('${link}','${a.data}')" title="Enviar QR/Link no WhatsApp">🟢</button>
                    </div>
                </div>
            `;
        }).join('');
    }
}

function logoutProfessor() {
    _professorLogado = null;
    sessionStorage.removeItem('sv_prof_portal');
    window.location.hash = '#login';
    window.location.reload();
}

async function doLoginProfessor(e) {
    e.preventDefault();
    const tel = document.getElementById('login-tel').value.trim();
    const senha = document.getElementById('login-pw').value;
    if (!tel || !senha) { toast('Preencha telefone e senha.', 'warn'); return; }

    const btn = document.getElementById('btn-login');
    const originalText = btn.textContent;
    btn.disabled = true; btn.textContent = '⏳ Verificando...';

    try {
        const prof = await loginProfessor(tel, senha);
        if (prof) {
            setProfessorSession(prof);
            toast(`Bem-vindo, Prof. ${prof.nome}! 🎓`, 'success');
            window.location.hash = '#professor';
            // O app.js cuidará do resto via hashchange ou navigate
        } else {
            toast('Telefone ou senha incorretos para Professor.', 'error');
        }
    } catch (err) {
        toast('Erro: ' + err.message, 'error');
    } finally {
        btn.disabled = false; btn.textContent = originalText;
    }
}

// ============================================================
// CRUD DE PROFESSORES (ADMIN)
// ============================================================

function renderProfessores() {
    const tbody = document.getElementById('professores-tbody');
    if (!tbody) return;

    if (_professores.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">Nenhum professor cadastrado.</td></tr>';
        return;
    }

    tbody.innerHTML = _professores.map(p => `
        <tr>
            <td>${avatarHtml(p.nome, p.foto_url, 32)}</td>
            <td><b>${p.nome}</b></td>
            <td>${p.telefone || '—'}</td>
            <td>${p.email || '—'}</td>
            <td style="text-align:center">
                <button class="btn btn-outline btn-sm" onclick="professorEditar('${p.id}')">✏️</button>
                <button class="btn btn-danger btn-sm" onclick="professorExcluir('${p.id}')">🗑️</button>
            </td>
        </tr>
    `).join('');
}

function professorNovoForm() {
    _professoresEditId = null;
    const f = document.getElementById('form-professor');
    f.reset();
    document.getElementById('modal-professor-title').textContent = 'Novo Professor';
    document.getElementById('modal-professor').classList.add('open');
}

function professorEditar(id) {
    const p = _professores.find(x => x.id === id);
    if (!p) return;
    _professoresEditId = id;
    const f = document.getElementById('form-professor');
    f.nome.value = p.nome;
    f.telefone.value = p.telefone || '';
    f.email.value = p.email || '';
    f.foto_url.value = p.foto_url || '';
    f.senha.value = p.senha || '';

    const preview = document.getElementById('foto_url_prof_modal_preview');
    if (preview) {
        preview.innerHTML = p.foto_url ? `✅ Foto atual: <a href="${p.foto_url}" target="_blank">Ver</a>` : '';
    }

    document.getElementById('modal-professor-title').textContent = 'Editar Professor';
    document.getElementById('modal-professor').classList.add('open');
}

async function professorExcluir(id) {
    if (!confirm('Excluir este professor?')) return;
    try {
        await sbDelete('professores.csv', id);
        _professores = _professores.filter(p => p.id !== id);
        toast('Professor removido.', 'success');
        renderProfessores();
    } catch (e) {
        toast('Erro: ' + e.message, 'error');
    }
}

async function professorSalvarForm(e) {
    e.preventDefault();
    const f = document.getElementById('form-professor');
    const senhaInput = f.senha.value.trim();
    
    const dados = {
        nome: f.nome.value.trim(),
        telefone: f.telefone.value.trim(),
        email: f.email.value.trim(),
        foto_url: f.foto_url.value.trim()
    };

    if (!dados.nome) return toast('Nome é obrigatório.', 'warn');

    // Hasheia a senha se fornecida (nova ou alterada)
    if (senhaInput) {
        dados.senha = await sha256(senhaInput + (_professoresEditId || 'novo'));
    }

    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;

    try {
        if (_professoresEditId) {
            await sbUpdate('professores.csv', _professoresEditId, dados);
            const idx = _professores.findIndex(p => p.id === _professoresEditId);
            if (idx >= 0) Object.assign(_professores[idx], dados);
        } else {
            const novoId = genId();
            dados.id = novoId;
            dados.senha = await sha256(senhaInput + novoId);
            await ghAppendCsvLine('professores.csv', dados);
            _professores.push(dados);
        }
        toast('Professor salvo! 🎉', 'success');
        document.getElementById('modal-professor').classList.remove('open');
        renderProfessores();
    } catch (err) {
        toast('Erro: ' + err.message, 'error');
    } finally {
        btn.disabled = false;
    }
}

window.professorNovoForm = professorNovoForm;
window.professorEditar = professorEditar;
window.professorExcluir = professorExcluir;
window.professorSalvarForm = professorSalvarForm;
