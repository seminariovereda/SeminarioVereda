
const { ghRawGet } = require('./js/supabase.js');

async function test() {
    try {
        console.log('--- ADMINS ---');
        const admins = await ghRawGet('admins.csv');
        console.log(admins.slice(0, 5).map(a => ({ id: a.id, nome: a.nome, senha: a.senha })));

        console.log('--- ALUNOS ---');
        const alunos = await ghRawGet('alunos.csv');
        console.log(alunos.slice(0, 5).map(a => ({ id: a.id, nome: a.nome, senha: a.senha })));
    } catch (e) {
        console.error(e);
    }
}
test();
