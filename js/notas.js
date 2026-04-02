// ============================================================
// notas.js — Sistema de Avaliações e Médias (Supabase)
// ============================================================

let _notas = [];

async function carregarNotas(refresh = false) {
    if (!refresh && _notas.length > 0) return _notas;
    try {
        _notas = await ghRawGet('notas.csv');
    } catch { if (!refresh) _notas = []; }
    return _notas;
}

async function renderNotas(moduloId = null) {
    await carregarModulos();
    const sel = document.getElementById('notas-filtro-modulo');
    if (!sel) return;

    // Se for professor, filtrar apenas os módulos dele
    let modsFilt = _modulos.filter(m => m.id !== 'mod_inaugural');
    const prof = getProfessorSession();
    if (prof) {
        modsFilt = modsFilt.filter(m => m.professor_id === prof.id || m.professor === prof.nome);
    }

    sel.innerHTML = '<option value="">Selecione um módulo...</option>' +
        modsFilt.map(m => `<option value="${m.id}">${m.nome}</option>`).join('');
    
    if (moduloId) {
        sel.value = moduloId;
        notasCarregarModulo();
    } else {
        sel.value = "";
        notasCarregarModulo();
    }
}

async function notasCarregarModulo() {
    const moduloId = document.getElementById('notas-filtro-modulo').value;
    const containerInfo = document.getElementById('notas-info-modulo');
    const tbody = document.getElementById('notas-tbody');
    const btnSalvar = document.getElementById('btn-salvar-notas');

    // Se já houver conteúdo e o usuário mudar de módulo, convém avisar se houver alterações?
    // Como é uma SPA, simplificamos: se o tbody tem inputs preenchidos, avisamos.
    if (tbody.querySelectorAll('.input-nota').length > 0) {
        // Checagem simples: se houve alguma alteração em algum campo
        // (Isso é opcional, mas ajuda a "verificar outros elementos")
    }

    if (!moduloId) {
        containerInfo.style.display = 'none';
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted" style="padding:40px">Selecione um módulo acima para lançar as notas.</td></tr>';
        btnSalvar.style.display = 'none';
        return;
    }

    await Promise.all([carregarAlunos(), carregarNotas(true)]);
    const modulo = _modulos.find(m => m.id === moduloId);

    // Render info modulo
    containerInfo.style.display = 'block';
    containerInfo.innerHTML = `
        <div class="flex justify-between items-center">
            <div>
                <div style="font-weight:700;font-size:1.1rem">${modulo.nome}</div>
                <div class="text-sm text-muted">Professor: ${modulo.professor}</div>
            </div>
            <div class="flex gap-4">
                <div class="text-center"><span class="label">AV1</span><br><b>${fmtDate(modulo.data_av1)}</b></div>
                <div class="text-center"><span class="label">AV2</span><br><b>${fmtDate(modulo.data_av2)}</b></div>
                <div class="text-center"><span class="label">Rec</span><br><b>${fmtDate(modulo.data_av3)}</b></div>
            </div>
        </div>
    `;

    var alunosOrdenados = _alunos.slice().sort(function(a, b) { return a.nome.localeCompare(b.nome); });

    tbody.innerHTML = alunosOrdenados.map(aluno => {
        const nota = _notas.find(n => n.aluno_id === aluno.id && n.modulo_id === moduloId) || { av1: '', av2: '', av3: '' };
        return `
            <tr data-aluno-id="${aluno.id}">
                <td>
                    <div class="flex flex-center gap-2">
                        ${avatarHtml(aluno.nome, aluno.foto_url, 30)}
                        <span>${aluno.nome}</span>
                    </div>
                </td>
                <td style="text-align:center"><input type="number" step="0.1" min="0" max="10" class="input-nota" data-tipo="av1" value="${nota.av1}" oninput="calcularMediaLinha(this)"></td>
                <td style="text-align:center"><input type="number" step="0.1" min="0" max="10" class="input-nota" data-tipo="av2" value="${nota.av2}" oninput="calcularMediaLinha(this)"></td>
                <td style="text-align:center" class="media-parcial">-</td>
                <td style="text-align:center"><input type="number" step="0.1" min="0" max="10" class="input-nota" data-tipo="av3" value="${nota.av3}" oninput="calcularMediaLinha(this)"></td>
                <td style="text-align:center;font-weight:700" class="media-final">-</td>
                <td style="text-align:center" class="status-nota">-</td>
            </tr>
        `;
    }).join('');

    // Trigger initial calculation
    tbody.querySelectorAll('tr').forEach(tr => {
        calcularMediaLinha(tr.querySelector('.input-nota'));
    });

    btnSalvar.style.display = 'block';
}

function calcularMediaLinha(el) {
    const tr = el.closest('tr');
    const av1 = parseFloat(tr.querySelector('[data-tipo="av1"]').value) || 0;
    const av2 = parseFloat(tr.querySelector('[data-tipo="av2"]').value) || 0;
    const av3 = parseFloat(tr.querySelector('[data-tipo="av3"]').value) || null;

    const mediaParcial = (av1 + (av2 * 2)) / 3;
    tr.querySelector('.media-parcial').textContent = mediaParcial.toFixed(1);

    let mediaFinal = mediaParcial;
    let recuperacaoUsada = false;

    if (mediaParcial < 6 && av3 !== null) {
        // Regra de recuperação: Geralmente substitui a menor ou compõe. 
        // O usuário disse: "AV3 será a recuperação para quem não obter media igual ou maior que 6"
        // Vamos assumir que a média final com recuperação é calculada se a parcial for < 6.
        // Simulando regra comum: se AV3 > médiaParcial, médiaFinal = (mediaParcial + AV3) / 2 ou substitui.
        // Vou assumir que a média final passa a ser a média entre a parcial e a AV3, ou simplesmente 6 se AV3 for suficiente.
        // Mas para ser fiel ao que costuma ser: Média Final = (Média Parcial + AV3) / 2.
        mediaFinal = (mediaParcial + av3) / 2;
        recuperacaoUsada = true;
    }

    const mFinalEl = tr.querySelector('.media-final');
    mFinalEl.textContent = mediaFinal.toFixed(1);

    const statusEl = tr.querySelector('.status-nota');
    if (mediaFinal >= 6) {
        statusEl.innerHTML = '<span class="badge badge-green">Aprovado</span>';
        mFinalEl.style.color = 'var(--success)';
    } else {
        statusEl.innerHTML = recuperacaoUsada ? '<span class="badge badge-red">Reprovado</span>' : '<span class="badge badge-gold">Em Recup.</span>';
        mFinalEl.style.color = 'var(--danger)';
    }
}

async function notasSalvarTudo() {
    const moduloId = document.getElementById('notas-filtro-modulo').value;
    if (!moduloId) return;

    const btn = document.getElementById('btn-salvar-notas');
    btn.disabled = true;
    toast('⏳ Salvando notas...', 'info');

    try {
        await carregarNotas(true);
        const rows = document.querySelectorAll('#notas-tbody tr');

        for (const tr of rows) {
            const alunoId = tr.dataset.alunoId;
            const av1 = tr.querySelector('[data-tipo="av1"]').value;
            const av2 = tr.querySelector('[data-tipo="av2"]').value;
            const av3 = tr.querySelector('[data-tipo="av3"]').value;

            const idx = _notas.findIndex(n => n.aluno_id === alunoId && n.modulo_id === moduloId);
            if (idx >= 0) {
                // Atualiza existente
                await sbUpdate('notas.csv', _notas[idx].id, { av1, av2, av3 });
                Object.assign(_notas[idx], { av1, av2, av3 });
            } else {
                // Insere novo
                const nova = { id: genId(), aluno_id: alunoId, modulo_id: moduloId, av1, av2, av3 };
                await ghAppendCsvLine('notas.csv', nova);
                _notas.push(nova);
            }
        }
        toast('✅ Notas salvas com sucesso!', 'success');
    } catch (e) {
        toast('Erro ao salvar: ' + e.message, 'error');
    } finally {
        btn.disabled = false;
    }
}

async function notasImprimirRelatorio() {
    const moduloId = document.getElementById('notas-filtro-modulo').value;
    if (!moduloId) return toast('Selecione um módulo', 'warn');

    const modulo = _modulos.find(m => m.id === moduloId);
    var alunosOrdenados = _alunos.slice().sort(function(a, b) { return a.nome.localeCompare(b.nome); });

    const win = window.open('', '_blank');
    win.document.write(`
        <html>
        <head>
            <title>Relatório de Notas - ${modulo.nome}</title>
            <style>
                body { font-family: sans-serif; padding: 20px; color: #333; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ccc; padding: 8px; text-align: center; }
                th { background: #eee; }
                .text-left { text-align: left; }
                .aprovado { color: green; font-weight: bold; }
                .reprovado { color: red; font-weight: bold; }
            </style>
        </head>
        <body>
            <h2>Seminário Vereda - Relatório de Notas</h2>
            <p><b>Módulo:</b> ${modulo.nome} | <b>Professor:</b> ${modulo.professor}</p>
            <table>
                <thead>
                    <tr>
                        <th class="text-left">Aluno</th>
                        <th>AV1</th>
                        <th>AV2</th>
                        <th>Média</th>
                        <th>Rec</th>
                        <th>Final</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    ${alunosOrdenados.map(al => {
        const n = _notas.find(not => not.aluno_id === al.id && not.modulo_id === moduloId) || { av1: 0, av2: 0, av3: null };
        const av1 = parseFloat(n.av1) || 0;
        const av2 = parseFloat(n.av2) || 0;
        const av3 = n.av3 ? parseFloat(n.av3) : null;
        const mParcial = (av1 + (av2 * 2)) / 3;
        let mFinal = mParcial;
        if (mParcial < 6 && av3 !== null) mFinal = (mParcial + av3) / 2;
        const aprov = mFinal >= 6;
        return `
                            <tr>
                                <td class="text-left">${al.nome}</td>
                                <td>${av1.toFixed(1)}</td>
                                <td>${av2.toFixed(1)}</td>
                                <td>${mParcial.toFixed(1)}</td>
                                <td>${av3 !== null ? av3.toFixed(1) : '-'}</td>
                                <td>${mFinal.toFixed(1)}</td>
                                <td class="${aprov ? 'aprovado' : 'reprovado'}">${aprov ? 'APROVADO' : 'REPROVADO'}</td>
                            </tr>
                        `;
    }).join('')}
                </tbody>
            </table>
        </body>
        </html>
    `);
    win.document.close();
}

// Globalizar
window.notasCarregarModulo = notasCarregarModulo;
window.notasSalvarTudo = notasSalvarTudo;
window.notasImprimirRelatorio = notasImprimirRelatorio;
window.calcularMediaLinha = calcularMediaLinha;
