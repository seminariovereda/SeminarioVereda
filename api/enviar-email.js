const nodemailer = require('nodemailer');

// Arquivo de Função Serverless do Vercel para envio de emails via Gmail (Modo Oficial)
export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método não permitido. Use POST.' });
    }

    try {
        const { para, assunto, mensagemhtml } = req.body;

        if (!para || para.length === 0 || !assunto || !mensagemhtml) {
            return res.status(400).json({ error: 'Campos obrigatórios: para, assunto, mensagemhtml.' });
        }

        // Variáveis de ambiente configuradas no Vercel
        // Requer o email remetente e uma "Senha de Aplicativo" do Google (não é sua senha normal)
        const GMAIL_USER = process.env.GMAIL_USER || 'seminariovereda@gmail.com';
        const GMAIL_PASS = process.env.GMAIL_PASS || 'ekdwgpquunmwcfao';

        if (!GMAIL_PASS) {
             return res.status(500).json({ 
                 error: 'O sistema requer a configuração de uma Senha de App do Gmail no Vercel (GMAIL_PASS).',
                 instrucoes: 'Acesse https://myaccount.google.com/apppasswords para gerar uma.'
             });
        }

        let listaEmails = Array.isArray(para) ? para : [para];

        // Cria a central de comunicação do Gmail
        let transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: GMAIL_USER,
                pass: GMAIL_PASS
            }
        });

        // Loop para enviar para os alunos em blocos (Evitar bloqueio)
        const chunk = 40;
        let sucessos = 0;
        let erros = [];

        for (let i = 0; i < listaEmails.length; i += chunk) {
            const loteCco = listaEmails.slice(i, i + chunk);
            
            try {
                // Se array só tem 1 (Envio de Presença), enviamos no "to:" direto
                // Se array é grande (Massa), mandamos só para nós mesmos e BCC para os alunos.
                const mailOptions = {
                    from: `"Seminário Vereda" <${GMAIL_USER}>`,
                    to: loteCco.length === 1 ? loteCco[0] : GMAIL_USER, 
                    bcc: loteCco.length > 1 ? loteCco : [],
                    subject: assunto,
                    html: mensagemhtml,
                    replyTo: GMAIL_USER
                };

                await transporter.sendMail(mailOptions);
                sucessos += loteCco.length;
            } catch (errChunk) {
                erros.push(errChunk.message);
            }
        }

        if (erros.length === 0) {
            return res.status(200).json({ success: true, message: `Enviado para ${sucessos} alunos via Gmail.` });
        } else if (sucessos > 0) {
            return res.status(207).json({ success: true, message: `Enviado parcial (${sucessos}). Falhas: ${erros.join(', ')}` });
        } else {
            return res.status(400).json({ success: false, error: erros[0] });
        }

    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
}
