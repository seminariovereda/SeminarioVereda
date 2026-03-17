const nodemailer = require('nodemailer');

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método não permitido.' });
    }

    try {
        const { para, assunto, mensagemhtml } = req.body;
        
        // Gmail App Passwords devem ser limpos de espaços
        const GMAIL_USER = (process.env.GMAIL_USER || 'andreborgesrio@gmail.com').trim();
        const GMAIL_PASS = (process.env.GMAIL_PASS || 'tolsxvmgjtbdobdj').replace(/\s/g, '');

        if (!para || !assunto) {
            return res.status(400).json({ success: false, error: 'Campos "para" e "assunto" são obrigatórios.' });
        }

        // Configuração para o Gmail
        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: GMAIL_USER,
                pass: GMAIL_PASS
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
