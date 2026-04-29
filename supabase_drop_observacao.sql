-- Remove coluna observacao da tabela questionarios (se existir)
ALTER TABLE public.questionarios DROP COLUMN IF EXISTS observacao;

-- Garante que as colunas corretas existem
ALTER TABLE public.questionarios 
    ADD COLUMN IF NOT EXISTS descricao_html TEXT,
    ADD COLUMN IF NOT EXISTS questoes_json TEXT,
    ADD COLUMN IF NOT EXISTS ativo TEXT,
    ADD COLUMN IF NOT EXISTS aula_id TEXT,
    ADD COLUMN IF NOT EXISTS turma TEXT;