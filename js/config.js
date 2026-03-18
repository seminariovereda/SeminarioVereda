// ============================================================
// config.js — Configuração do Seminário Vereda (Supabase)
// ============================================================

const CURSO_NOME    = 'Seminário Vereda';
const SITE_BASE     = window.location.origin + window.location.pathname.split('/index.html')[0].replace(/\/+$/, '');

const TOKEN_KEY     = 'sv_token';      // mantido por compatibilidade (não usado)
const ADMIN_KEY     = 'sv_admin_session';
const CURSO_IN_KEY  = 'sv_curso_inicio';

const HARDCODED_INICIO = '2026-03-03';

// ── Início do curso ──────────────────────────────────────────
function getCursoInicio() {
    return localStorage.getItem(CURSO_IN_KEY) || HARDCODED_INICIO;
}
function saveCursoInicio(d) {
    if (d) localStorage.setItem(CURSO_IN_KEY, d);
    else   localStorage.removeItem(CURSO_IN_KEY);
}

// ── isConfigured: sempre true com Supabase ───────────────────
function isConfigured() { return true; }

// ── getConfig: mantido por compatibilidade ───────────────────
function getConfig() {
    return {
        cursoInicio: getCursoInicio(),
        cursoNome:   CURSO_NOME
    };
}

// ── Funções herdadas do config antigo (stubs) ─────────────────
function getPageBase() { return SITE_BASE; }
