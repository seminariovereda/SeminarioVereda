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

        const API_KEY = process.env.RESEND_API_KEY || 're_Y5R9Zp3e_7oJecdz87j7waqHKrftYnUR5';
        
        // Garante que é array
        let listaEmails = Array.isArray(para) ? para : [para];

        // Se a conta já tiver domínio verificado, é preciso alterar o e-mail de envio abaixo de onboarding@resend.dev para admin@seudominio.com.br
        const emailRemetente = 'Seminário Vereda <seminariovereda@gmail.com>'; 

        // O Resend permite até 50 destinatários por request via BCC. Vamos dividir em lotes de 40.
        const chunk = 40;
        let sucessos = 0;
        let erros = [];

        for (let i = 0; i < listaEmails.length; i += chunk) {
            const loteCco = listaEmails.slice(i, i + chunk);
            
            const response = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${API_KEY}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    from: emailRemetente,
                    to: emailRemetente, // Envia para o próprio remetente (não mostra pros alunos)
                    bcc: loteCco,       // Os alunos vão todos em cópia oculta (privacidade)
                    subject: assunto,
                    html: mensagemhtml,
                })
            });

            const data = await response.json();
            
            if (response.ok) {
                sucessos += loteCco.length;
            } else {
                erros.push(data);
            }
        }

        if (erros.length === 0) {
            return res.status(200).json({ success: true, message: `Enviado para ${sucessos} alunos.` });
        } else if (sucessos > 0) {
            return res.status(207).json({ success: true, message: `Enviado parcial (${sucessos}), com falhas.`, erros });
        } else {
            return res.status(400).json({ success: false, error: erros[0] });
        }

    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
}
