
const URL = 'https://vzzwrapjvfciqqbqzwbb.supabase.co';
const KEY = 'sb_publishable_C4ctLTdi2OMhmWqoQUXFeg_GJge2fRG';
const crypto = require('crypto');

async function sha256(message) {
    return crypto.createHash('sha256').update(message).digest('hex');
}

async function run() {
    console.log("Iniciando atualização de senhas...");
    
    // 1. Atualizar ADMINS
    console.log("Buscando administradores...");
    const resAdmins = await fetch(`${URL}/rest/v1/admins`, {
        headers: { 'apikey': KEY, 'Authorization': `Bearer ${KEY}` }
    });
    const admins = await resAdmins.json();
    
    for (const a of admins) {
        if (a.nome && a.nome.toLowerCase().includes('andré borges')) {
            console.log(`Pulando admin: ${a.nome}`);
            continue;
        }
        
        const novaSenhaHash = await sha256("senha123" + a.id);
        console.log(`Atualizando admin: ${a.nome} (${a.id})`);
        
        await fetch(`${URL}/rest/v1/admins?id=eq.${a.id}`, {
            method: 'PATCH',
            headers: { 
                'apikey': KEY, 
                'Authorization': `Bearer ${KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ senha: novaSenhaHash })
        });
    }

    // 2. Atualizar ALUNOS
    console.log("Buscando alunos...");
    const resAlunos = await fetch(`${URL}/rest/v1/alunos`, {
        headers: { 'apikey': KEY, 'Authorization': `Bearer ${KEY}` }
    });
    const alunos = await resAlunos.json();
    
    for (const a of alunos) {
        if (a.nome && a.nome.toLowerCase().includes('andré borges')) {
            console.log(`Pulando aluno: ${a.nome}`);
            continue;
        }
        
        // Alunos usam texto plano no portal atual
        console.log(`Atualizando aluno: ${a.nome} (${a.id})`);
        await fetch(`${URL}/rest/v1/alunos?id=eq.${a.id}`, {
            method: 'PATCH',
            headers: { 
                'apikey': KEY, 
                'Authorization': `Bearer ${KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ senha: 'senha123' })
        });
    }
    
    console.log("Concluído!");
}

run();
