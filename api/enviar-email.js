const nodemailer = require('nodemailer');

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método não permitido.' });
    }

    try {
        const { para, assunto, mensagemhtml } = req.body;
        
        // Gmail App Passwords devem ser limpos de espaços
        const GMAIL_USER = (process.env.GMAIL_USER || 'seminariovereda@gmail.com').trim();
        const GMAIL_PASS = (process.env.GMAIL_PASS || 'ekdwgpquunmwcfao').replace(/\s/g, '');

        if (!para || !assunto) {
            return res.status(400).json({ success: false, error: 'Campos "para" e "assunto" são obrigatórios.' });
        }

        // Configuração mais explícita para o Gmail em ambiente serverless
        const transporter = nodemailer.createTransport({
            host: 'smtp.gmail.com',
            port: 465,
            secure: true, // Use SSL
            auth: {
                user: GMAIL_USER,
                pass: GMAIL_PASS
            }
        });

        const listaEmails = Array.isArray(para) ? para : [para];
        
        const mailOptions = {
            from: `"Seminário Vereda" <${GMAIL_USER}>`,
            to: listaEmails.join(','), // Envia diretamente para a lista se for pequena ou individual
            subject: assunto,
            html: mensagemhtml
        };

        const info = await transporter.sendMail(mailOptions);
        
        return res.status(200).json({
            success: true,
            message: 'Enviado com sucesso!',
            messageId: info.messageId
        });

    } catch (error) {
        console.error('Erro detalhado no envio:', error);
        return res.status(500).json({ 
            success: false, 
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined 
        });
    }
};
