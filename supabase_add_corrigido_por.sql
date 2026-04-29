-- Adiciona coluna corrigido_por à tabela respostas (se não existir)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'respostas' AND column_name = 'corrigido_por'
    ) THEN
        ALTER TABLE public.respostas ADD COLUMN corrigido_por TEXT;
    END IF;
END $$;
