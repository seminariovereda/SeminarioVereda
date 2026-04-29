-- Adiciona coluna observacao à tabela questionarios (se não existir)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'questionarios' AND column_name = 'observacao'
    ) THEN
        ALTER TABLE public.questionarios ADD COLUMN observacao TEXT;
    END IF;
END $$;

-- Adiciona coluna observacao_professor à tabela respostas (se não existir)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'respostas' AND column_name = 'observacao_professor'
    ) THEN
        ALTER TABLE public.respostas ADD COLUMN observacao_professor TEXT;
    END IF;
END $$;

-- Se a tabela questionarios ainda não tem as outras colunas do schema atual, adicione também:
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'questionarios' AND column_name = 'descricao_html'
    ) THEN
        ALTER TABLE public.questionarios 
        ADD COLUMN descricao_html TEXT,
        ADD COLUMN questoes_json TEXT,
        ADD COLUMN ativo TEXT,
        ADD COLUMN aula_id TEXT,
        ADD COLUMN turma TEXT;
    END IF;
END $$;