// ============================================================
// app.js — Router, Login Admin, Init (Supabase)
// ============================================================

let _currentDashAlunoId = null;
let _turmaGlobal = localStorage.getItem('sv_turma_global') || '2026A';

function changeTurmaGlobal(val) {
    _turmaGlobal = val;
    localStorage.setItem('sv_turma_global', val);
    
    // Sincroniza visualmente os selects e menus
    if (typeof atualizarSelectsTurma === 'function') atualizarSelectsTurma();

    // Recarregar a página atual
    const activePage = document.querySelector('.page.active');
    if (activePage) {
        const pageId = activePage.id.replace('page-', '');
        navigate(pageId, _currentDashAlunoId);
    }
}

window.changeTurmaGlobal = changeTurmaGlobal;

// ---- Router de páginas ----
function navigate(page, param) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    const target = document.getElementById(`page-${page}`);
    if (target) target.classList.add('active');
    const nb = document.querySelector(`.nav-btn[data-page="${page}"]`);
    if (nb) nb.classList.add('active');

    // Destaque para o dropdown de dashboards
    const dbBtn = document.getElementById('nav-btn-dashboards');
    if (dbBtn) {
        if (page === 'dash-turma' || page === 'financas') dbBtn.classList.add('active');
        else dbBtn.classList.remove('active');
    }

    if (page === 'alunos') carregarAlunos().then(renderAlunos);
    else if (page === 'modulos') carregarModulos().then(renderModulos);
    else if (page === 'professores') carregarProfessores().then(renderProfessores);
    else if (page === 'aulas') Promise.all([carregarModulos(), carregarAulas(), carregarAlunos(true), carregarPresencas()]).then(renderAulas);
    else if (page === 'financas') initFinancas();
    else if (page === 'notas') renderNotas(param);
    else if (page === 'dash-turma') renderDashTurma();
    else if (page === 'anuncios') Promise.all([carregarModulos(), carregarAnuncios()]).then(renderAnunciosAdmin);
    else if (page === 'dash-aluno') { _currentDashAlunoId = param; renderDashAluno(param); }
    else if (page === 'admins') { carregarAdmins().then(renderAdmins); }
    else if (page === 'professor') { renderDashProfessor(); }
}

// ---- Login de Admin (telefone + senha) ----
function showLogin() {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-login').classList.add('active');
    document.getElementById('nav-bar').style.display = 'none';
}

async function doLogin(e) {
    e.preventDefault();
    const tel = document.getElementById('login-tel').value.trim();
    const senha = document.getElementById('login-pw').value;
    if (!tel || !senha) { toast('Preencha telefone e senha.', 'warn'); return; }

    const btn = document.getElementById('btn-login');
    btn.disabled = true; btn.textContent = '⏳ Verificando...';

    try {
        const admin = await adminLoginTelSenha(tel, senha);
        if (admin) {
            setAdminSession(admin);
            document.getElementById('nav-bar').style.display = '';
            document.getElementById('nav-admin-nome').textContent = admin.nome;
            toast(`Bem-vindo, ${admin.nome}! 🎉`, 'success');
            navigate('alunos');
        } else {
            console.log("Login falhou. Telefone:", tel, "Admins carregados:", (window._admins ? window._admins.length : 'erro/indefinido'));
            toast('Telefone ou senha incorretos.', 'error');
        }
    } catch (err) {
        toast('Erro ao verificar: ' + err.message, 'error');
    } finally {
        btn.disabled = false; btn.textContent = 'Entrar como Admin';
    }
}

function doLogout() {
    adminLogout();
    document.getElementById('nav-bar').style.display = 'none';
    showLogin();
}

// ---- Roteamento: Portal Aluno vs Admin vs Professor ----
function checkPortalRoute() {
    const hash = window.location.hash;
    
    // Rota do Professor
    if (hash === '#professor') {
        if (!isProfessorLoggedIn()) { window.location.hash = '#login'; return true; }
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.getElementById('page-professor').classList.add('active');
        document.getElementById('nav-bar').style.display = 'none';
        renderDashProfessor();
        return true;
    }

    if (!hash || hash === '' || hash.startsWith('#checkin') || hash.startsWith('#aluno') || hash.startsWith('#portal')) {
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.getElementById('page-portal').classList.add('active');
        document.getElementById('nav-bar').style.display = 'none';
        initPortalAluno();
        return true;
    }
    return false;
}

// ---- Inicialização ----
window.addEventListener('DOMContentLoaded', async () => {
    // Se não for admin hash, vai direto pro portal do aluno
    if (window.location.hash === '#admin' || window.location.hash === '#login') {
        const _ = await carregarTurmas(); // Carrega turmas primeiro
        const admin = isAdminLoggedIn();
        if (!admin) { showLogin(); return; }
        document.getElementById('nav-bar').style.display = '';
        document.getElementById('nav-admin-nome').textContent = admin.nome || 'Admin';
        
        // Sincroniza o seletor visual e menus de turma
        if (typeof atualizarSelectsTurma === 'function') atualizarSelectsTurma();
        
        navigate('alunos');
        return;
    }

    if (checkPortalRoute()) return;
});

window.addEventListener('hashchange', () => {
    if (window.location.hash === '#admin' || window.location.hash === '#login') {
        window.location.reload();
        return;
    }
    if (checkPortalRoute()) return;
});

// ---- Password Visibility Toggle ----
function togglePasswordVisibility(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    if (input.type === 'password') {
        input.type = 'text';
        btn.textContent = '🙈';
    } else {
        input.type = 'password';
        btn.textContent = '👁️';
    }
}

function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
}

window.togglePasswordVisibility = togglePasswordVisibility;
