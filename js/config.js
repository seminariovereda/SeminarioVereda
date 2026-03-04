// ============================================================
// config.js — Configuração fixa do repositório
// ============================================================

// Repositório fixo — não precisa configurar
const GITHUB_USER = 'currentneworld-tech';
const GITHUB_REPO = 'SeminarioVeredas';
const CURSO_NOME = 'Seminário Veredas';

const TOKEN_KEY = 'sv_token';
const ADMIN_KEY = 'sv_admin_session';
const CURSO_IN_KEY = 'sv_curso_inicio';

function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
}
function saveToken(t) {
    localStorage.setItem(TOKEN_KEY, t);
}
function getCursoInicio() {
    return localStorage.getItem(CURSO_IN_KEY) || '';
}
function saveCursoInicio(d) {
    localStorage.setItem(CURSO_IN_KEY, d);
}

function isConfigured() {
    return !!(getToken() && getCursoInicio());
}

function getRawBase() {
    return `https://raw.githubusercontent.com/${GITHUB_USER}/${GITHUB_REPO}/main`;
}
function getApiBase() {
    return `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/contents`;
}
function getPageBase() {
    return `https://${GITHUB_USER}.github.io/${GITHUB_REPO}`;
}

// Para compatibilidade com as funções de autenticação
function getConfig() {
    return { githubUser: GITHUB_USER, githubRepo: GITHUB_REPO, githubToken: getToken(), cursoInicio: getCursoInicio(), cursoNome: CURSO_NOME };
}
