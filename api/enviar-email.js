// Arquivo de Função Serverless do Vercel para envio de emails via Resend
export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método não permitido. Use POST.' });
    }

    try {
        const { para, assunto, mensagemhtml } = req.body;

        if (!para || para.length === 0 || !assunto || !mensagemhtml) {
            return res.status(400).json({ error: 'Campos obrigatórios: para, assunto, mensagemhtml.' });
        }

        // A chave fornecida pelo usuário. Em produção real o ideal é colocar em Environment Variables do Vercel
        const API_KEY = process.env.RESEND_API_KEY || 're_Y5R9Zp3e_7oJecdz87j7waqHKrftYnUR5';

        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                from: 'Seminário Vereda <onboarding@resend.dev>', // Email do remetente (apenas onboarding suporta sandbox, altere se tiver verificado seu domínio)
                to: para, // Pode ser uma string com 1 email, ou uma array ['email1', 'email2']
                subject: assunto,
                html: mensagemhtml,
            })
        });

        const data = await response.json();

        if (response.ok) {
            return res.status(200).json({ success: true, data });
        } else {
            return res.status(response.status).json({ success: false, error: data });
        }

    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
}
