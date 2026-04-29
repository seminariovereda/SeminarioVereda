-- Script SQL para criar as tabelas necessárias no Supabase para o Seminário Vereda
-- Execute isso no "SQL Editor" do dashboard do Supabase (projeto vzzwrapjvfciqqbqzwbb)

-- 1. Alunos
CREATE TABLE public.alunos (
    id TEXT PRIMARY KEY,
    nome TEXT,
    telefone TEXT,
    email TEXT,
    genero TEXT,
    bairro TEXT,
    foto_url TEXT,
    data_cadastro TEXT,
    senha TEXT,
    reset_token TEXT,
    valor_mensalidade TEXT,
    bolsa_porcentagem TEXT,
    turma TEXT -- Nova coluna para identificar a turma (Ex: 2026A, 2026B)
);

-- 2. Administradores
CREATE TABLE public.admins (
    id TEXT PRIMARY KEY,
    nome TEXT,
    telefone TEXT,
    senha TEXT,
    created_at TEXT
);

-- 3. Módulos e Disciplinas
CREATE TABLE public.modulos (
    id TEXT PRIMARY KEY,
    nome TEXT,
    professor TEXT,
    carga_horaria TEXT,
    descricao TEXT,
    foto_prof_url TEXT,
    data_inicio TEXT,
    data_fim TEXT,
    data_av1 TEXT,
    data_av3 TEXT,
    arquivo_link TEXT,
    turma TEXT -- Identifica a turma do módulo
);

-- 4. Aulas (Calendário)
CREATE TABLE public.aulas (
    id TEXT PRIMARY KEY,
    data TEXT,
    hora_inicio TEXT,
    hora_fim TEXT,
    modulo_id TEXT,
    codigo_dia TEXT,
    link_checkin TEXT,
    turma TEXT -- Identifica a turma da aula
);

-- 5. Anúncios
CREATE TABLE public.anuncios (
    id TEXT PRIMARY KEY,
    titulo TEXT,
    modulo_id TEXT,
    texto TEXT,
    autor_id TEXT,
    autor_nome TEXT,
    data_criacao TEXT,
    turma TEXT -- Identifica a turma alvo do anúncio
);

-- 6. Notas e Avaliações
CREATE TABLE public.notas (
    id TEXT PRIMARY KEY,
    aluno_id TEXT,
    modulo_id TEXT,
    av1 TEXT,
    av2 TEXT,
    av3 TEXT
);

-- 7. Pagamentos (Finanças)
CREATE TABLE public.pagamentos (
    id TEXT PRIMARY KEY,
    aluno_id TEXT,
    mes_ref TEXT,
    valor TEXT,
    data_pagamento TEXT,
    confirmado_por TEXT
);

-- 8. Presenças
CREATE TABLE public.presencas (
    id TEXT PRIMARY KEY,
    aluno_id TEXT,
    data_aula TEXT,
    hora_confirmacao TEXT,
    ticket_codigo TEXT,
    modulo_id TEXT
);

-- 9. Presenças de Fila (Logs/Fila de segurança)
CREATE TABLE public.presencas_fila (
    id SERIAL PRIMARY KEY, -- Usando SERIAL pois não há id customizado gerado no front-end para este
    aluno_id TEXT,
    data_aula TEXT,
    hora_confirmacao TEXT,
    ticket_codigo TEXT,
    timestamp TEXT
);

-- 10. Trabalhos e Questionários
CREATE TABLE public.questionarios (
    id TEXT PRIMARY KEY,
    modulo_id TEXT,
    titulo TEXT,
    descricao_html TEXT,
    observacao TEXT, -- Nova coluna para observações gerais do questionário
    questoes_json TEXT, -- Mantido como TEXT, pois as aspas vêm encodadas neste app
    ativo TEXT,
    aula_id TEXT,
    turma TEXT -- Identifica a turma do questionário
);

-- 11. Respostas dos Trabalhos
CREATE TABLE public.respostas (
    id TEXT PRIMARY KEY,
    questionario_id TEXT,
    aluno_id TEXT,
    aluno_nome TEXT,
    respostas_json TEXT, -- Mantido como TEXT
    nota TEXT, -- Nota final atribuída pelo professor
    observacao_professor TEXT, -- Observação/feedback do professor para a resposta
    data_envio TEXT,
    status TEXT
);

-- ==========================================
-- POLÍTICAS DE SEGURANÇA (Row Level Security)
-- ==========================================
-- Garantiremos total acesso anônimo devido à arquitetura atual
-- (onde todas as requisições vêm do Front-end via anon key).

DO $$
DECLARE
    t_name text;
BEGIN
    FOR t_name IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' 
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t_name);
        EXECUTE format('DROP POLICY IF EXISTS "Acesso Publico" ON public.%I;', t_name);
        EXECUTE format('CREATE POLICY "Acesso Publico" ON public.%I FOR ALL USING (true) WITH CHECK (true);', t_name);
    END LOOP;
END $$;

-- 12. Turmas (Gerenciamento Dinâmico)
CREATE TABLE IF NOT EXISTS public.turmas (
    id TEXT PRIMARY KEY,
    nome TEXT UNIQUE NOT NULL,
    descricao TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Inserir turmas iniciais
INSERT INTO public.turmas (id, nome) VALUES ('t1', '2026A'), ('t2', '2026B') ON CONFLICT DO NOTHING;

-- Habilitar RLS para turmas
ALTER TABLE public.turmas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acesso Publico" ON public.turmas;
CREATE POLICY "Acesso Publico" ON public.turmas FOR ALL USING (true) WITH CHECK (true);

-- 13. Professores
CREATE TABLE IF NOT EXISTS public.professores (
    id TEXT PRIMARY KEY,
    nome TEXT,
    telefone TEXT,
    email TEXT,
    foto_url TEXT,
    senha TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.modulos ADD COLUMN IF NOT EXISTS professor_id TEXT;

ALTER TABLE public.professores ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acesso Publico" ON public.professores;
CREATE POLICY "Acesso Publico" ON public.professores FOR ALL USING (true) WITH CHECK (true);
