// ============================================================
// config.js — Configuração fixa do repositório
// ============================================================

// Repositório fixo
const GITHUB_USER = 'andreborgesrio';
const GITHUB_REPO = 'SeminarioVeredas';
const CURSO_NOME = 'Seminário Vereda';
// Define SITE_BASE dinamicamente para funcionar tanto no Vercel quanto no GitHub Pages
const SITE_BASE = window.location.origin + window.location.pathname.replace(/\/+$/, '');

const TOKEN_KEY = 'sv_token';
const ADMIN_KEY = 'sv_admin_session';
const CURSO_IN_KEY = 'sv_curso_inicio';

const HARDCODED_TOKEN = '[REDACTED]';
const HARDCODED_INICIO = '2026-03-03';

function getToken() {
    return HARDCODED_TOKEN;
}
function saveToken(t) {
    // Não precisa salvar mais
}
function getCursoInicio() {
    return HARDCODED_INICIO;
}
function saveCursoInicio(d) {
    // Não precisa salvar mais
}
function isConfigured() {
    return true; // Sempre configurado agora
}

function getRawBase() {
    // Usamos a API (com autenticação) para suportar repos privados
    return `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/contents`;
}
function getApiBase() {
    return `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/contents`;
}
function getPageBase() {
    return SITE_BASE;
}

// Compatibilidade com restante do código
function getConfig() {
    return {
        githubUser: GITHUB_USER,
        githubRepo: GITHUB_REPO,
        githubToken: getToken(),
        cursoInicio: getCursoInicio(),
        cursoNome: CURSO_NOME
    };
}
