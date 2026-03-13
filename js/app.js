// ============================================================
// app.js — Router, Setup, Admin Login (telefone+senha), Init
// ============================================================

let _currentDashAlunoId = null;

// ---- Router de páginas ----
function navigate(page, param) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    const target = document.getElementById(`page-${page}`);
    if (target) target.classList.add('active');
    const nb = document.querySelector(`.nav-btn[data-page="${page}"]`);
    if (nb) nb.classList.add('active');

    if (page === 'alunos') carregarAlunos().then(renderAlunos);
    else if (page === 'modulos') carregarModulos().then(renderModulos);
    else if (page === 'aulas') Promise.all([carregarModulos(), carregarAulas(), carregarAlunos(), carregarPresencas()]).then(renderAulas);
    else if (page === 'financas') initFinancas();
    else if (page === 'notas') renderNotas();
    else if (page === 'dash-turma') renderDashTurma();
    else if (page === 'anuncios') Promise.all([carregarModulos(), carregarAnuncios()]).then(renderAnunciosAdmin);
    else if (page === 'dash-aluno') { _currentDashAlunoId = param; renderDashAluno(param); }
    else if (page === 'admins') { carregarAdmins().then(renderAdmins); }
}

// ---- Setup (primeira vez) ----
function showSetup() {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-setup').classList.add('active');
    document.getElementById('nav-bar').style.display = 'none';
}

async function salvarSetup(e) {
    e.preventDefault();
    const f = document.getElementById('form-setup');
    const token = f.sv_token.value.trim();
    const inicio = f.sv_inicio.value;
    if (!token || !inicio) { toast('Preencha todos os campos.', 'warn'); return; }

    saveToken(token);
    saveCursoInicio(inicio);

    // Verifica se PAT funciona
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = '⏳ Verificando...';
    try {
        await ghReadFile('alunos.csv');
        toast('Conexão com GitHub OK! ✅', 'success');

        // Inicializar arquivos CSV se ainda não existem
        await inicializarCsvs();

        // Ir para login de admin
        setTimeout(() => { btn.disabled = false; showLogin(); }, 800);
    } catch (err) {
        toast('Erro ao conectar ao repositório. Verifique o token e tente novamente.', 'error');
        btn.disabled = false; btn.textContent = '🚀 Salvar e Conectar';
    }
}

async function inicializarCsvs() {
    const arquivos = [
        { path: 'alunos.csv', content: 'id,nome,telefone,email,genero,bairro,foto_url,data_cadastro\n' },
        { path: 'presencas.csv', content: 'id,aluno_id,data_aula,hora_confirmacao,ticket_codigo,modulo_id\n' },
        { path: 'presencas_fila.csv', content: 'aluno_id,data_aula,hora_confirmacao,ticket_codigo,timestamp\n' },
        { path: 'modulos.csv', content: 'id,nome,professor,foto_prof_url,descricao,carga_horaria,data_inicio,data_fim,data_av1,data_av2,data_av3\n' },
        { path: 'notas.csv', content: 'id,aluno_id,modulo_id,av1,av2,av3\n' },
        { path: 'aulas.csv', content: 'id,data,hora_inicio,hora_fim,modulo_id,codigo_dia,link_checkin\n' },
        { path: 'anuncios.csv', content: 'id,titulo,modulo_id,texto,autor_id,autor_nome,data_criacao\n' },
        { path: 'questionarios.csv', content: 'id,modulo_id,titulo,descricao_html,questoes_json,data_criacao,ativo\n' },
        { path: 'respostas.csv', content: 'id,questionario_id,aluno_id,aluno_nome,respostas_json,nota,data_envio,status\n' },
        { path: 'pagamentos.csv', content: 'id,aluno_id,mes_ref,valor,data_pagamento,confirmado_por\n' },
        { path: 'admins.csv', content: 'id,nome,telefone,senha_hash,nivel\nadm001,Administrador 1,,, \nadm002,Administrador 2,,,\nadm003,Administrador 3,,,\n' }
    ];
    for (const arq of arquivos) {
        const { content } = await ghReadFile(arq.path);
        if (!content || content.trim() === '') {
            await ghWriteFile(arq.path, arq.content, `Init: ${arq.path}`);
        }
    }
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
        btn.disabled = false; btn.textContent = 'Entrar';
    }
}

function doLogout() {
    adminLogout();
    document.getElementById('nav-bar').style.display = 'none';
    showLogin();
}

// ---- Roteamento: Portal Aluno vs Admin ----
function checkPortalRoute() {
    const hash = window.location.hash;
    // Se a rota for vazia ou qualquer rota de aluno, vai pro portal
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
        if (!isConfigured()) { showSetup(); return; }
        const admin = isAdminLoggedIn();
        if (!admin) { showLogin(); return; }
        document.getElementById('nav-bar').style.display = '';
        document.getElementById('nav-admin-nome').textContent = admin.nome || 'Admin';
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
window.togglePasswordVisibility = togglePasswordVisibility;
