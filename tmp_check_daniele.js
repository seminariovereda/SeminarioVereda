
const URL = 'https://vzzwrapjvfciqqbqzwbb.supabase.co';
const KEY = 'sb_publishable_C4ctLTdi2OMhmWqoQUXFeg_GJge2fRG';

async function run() {
    console.log("Buscando registros para 'Daniele Farias'...");
    
    // Busca na tabela de alunos
    const res = await fetch(`${URL}/rest/v1/alunos?nome=ilike.*Daniele*Farias*`, {
        headers: { 'apikey': KEY, 'Authorization': `Bearer ${KEY}` }
    });
    const alunos = await res.json();
    
    if (alunos.length === 0) {
        console.log("Nenhum aluno encontrado com esse nome.");
    } else {
        console.log("Alunos encontrados:");
        alunos.forEach(a => {
            console.log(`- ID: ${a.id}`);
            console.log(`  Nome: ${a.nome}`);
            console.log(`  Telefone Orig: [${a.telefone}]`);
            console.log(`  Telefone Norm: [${(a.telefone || '').replace(/\D/g, '')}]`);
            console.log(`  Email: ${a.email}`);
        });
    }
}

run();
