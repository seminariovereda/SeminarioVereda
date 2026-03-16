import nodemailer from 'nodemailer';

// Função Serverless do Vercel usando ESM (import/export)
export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método não permitido.' });
    }

    try {
        const { para, assunto, mensagemhtml } = req.body;
        const GMAIL_USER = process.env.GMAIL_USER || 'seminariovereda@gmail.com';
        const GMAIL_PASS = process.env.GMAIL_PASS || 'ekdwgpquunmwcfao';

        if (!GMAIL_PASS) {
            return res.status(500).json({ error: 'Falta configuração GMAIL_PASS.' });
        }

        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: GMAIL_USER,
                pass: GMAIL_PASS.replace(/\s/g, '') // Remove espaços se houver
            }
        });

        const listaEmails = Array.isArray(para) ? para : [para];
        const mailOptions = {
            from: `"Seminário Vereda" <${GMAIL_USER}>`,
            to: listaEmails.length === 1 ? listaEmails[0] : GMAIL_USER,
            bcc: listaEmails.length > 1 ? listaEmails : [],
            subject: assunto,
            html: mensagemhtml
        };

        const info = await transporter.sendMail(mailOptions);
        
        return res.status(200).json({
            success: true,
            message: `Enviado com sucesso!`,
            messageId: info.messageId
        });

    } catch (error) {
        console.error('Erro no envio:', error);
        return res.status(500).json({ 
            success: false, 
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
}
