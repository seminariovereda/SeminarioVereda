const nodemailer = require('nodemailer');

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método não permitido.' });
    }

    // Gmail App Passwords devem ser limpos de espaços
    const GMAIL_USER = (process.env.GMAIL_USER || 'seminariovereda@gmail.com').trim();
    const GMAIL_PASS = (process.env.GMAIL_PASS || 'vaffclffvtrgbwoq').replace(/\s/g, '');

    try {
        const { para, assunto, mensagemhtml } = req.body;
        
        if (!para || !assunto) {
            return res.status(400).json({ success: false, error: 'Campos "para" e "assunto" são obrigatórios.' });
        }

        // Configuração para o Gmail via Porta 587
        const transporter = nodemailer.createTransport({
            host: 'smtp.gmail.com',
            port: 587,
            secure: false, // Use TLS (true para 465, false para 587)
            auth: {
                user: GMAIL_USER,
                pass: GMAIL_PASS
            },
            tls: {
                rejectUnauthorized: false // Ignora erros de certificado em ambientes de nuvem
            }
        });

        const listaEmails = Array.isArray(para) ? para : [para];
        
        const mailOptions = {
            from: `"Seminário Vereda" <${GMAIL_USER}>`,
            // Se for mais de um, o "Para" é o próprio remetente e os outros vão em cópia oculta (BCC)
            to: listaEmails.length === 1 ? listaEmails[0] : GMAIL_USER,
            bcc: listaEmails.length > 1 ? listaEmails.join(',') : '',
            subject: assunto,
            html: mensagemhtml
        };

        console.log(`Tentando enviar e-mail via ${GMAIL_USER} para ${listaEmails.length} destinatários.`);
        const info = await transporter.sendMail(mailOptions);
        
        return res.status(200).json({
            success: true,
            message: `Enviado com sucesso para ${listaEmails.length} endereço(s)!`,
            messageId: info.messageId
        });

    } catch (error) {
        console.error('ERRO SMTP:', error);
        return res.status(500).json({ 
            success: false, 
            error: error.message,
            debug_auth: {
                user_preview: GMAIL_USER ? GMAIL_USER.substring(0, 4) + '...' : 'vazio',
                pass_preview: GMAIL_PASS ? GMAIL_PASS.substring(0, 4) + '...' : 'vazio'
            },
            code: error.code
        });
    }
};
