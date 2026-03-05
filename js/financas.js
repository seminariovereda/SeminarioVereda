// ============================================================
// financas.js — Módulo Financeiro do Seminário Veredas
// Cada pagamento = uma linha em pagamentos.csv
// Colunas: id, aluno_id, mes_ref (YYYY-MM), valor, data_pagamento, confirmado_por
// Mensalidade padrão: R$ 80,00
// ============================================================

const VALOR_MENSALIDADE = 80;
const PAGAMENTOS_HEADERS = ['id', 'aluno_id', 'mes_ref', 'valor', 'data_pagamento', 'confirmado_por'];
let _pagamentos = [];
let _finChart = null;

// ─── Carregamento ───────────────────────────────────────────
async function finCarregarPagamentos(force = false) {
    if (!force && _pagamentos.length > 0) return _pagamentos;
    try {
        const txt = await ghRawGet('pagamentos.csv');
        _pagamentos = parseCsv(txt);
    } catch { _pagamentos = []; }
    return _pagamentos;
}

// ─── Ponto de entrada (chamado ao navegar para a página) ────
async function initFinancas() {
    // Define mês atual como padrão no seletor
    const mes = document.getElementById('fin-mes');
    if (mes && !mes.value) {
        mes.value = new Date().toISOString().slice(0, 7); // YYYY-MM
    }
    await finCarregar();
}

// ─── Carrega e renderiza tudo ───────────────────────────────
async function finCarregar() {
    const mesEl = document.getElementById('fin-mes');
    const mesRef = mesEl ? mesEl.value : new Date().toISOString().slice(0, 7);
    if (!mesRef) { toast('Selecione um mês.', 'warn'); return; }

    // Mostra loading
    const tbody = document.getElementById('fin-tbody');
    if (tbody) tbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted" style="padding:28px">⏳ Carregando...</td></tr>`;

    try {
        await Promise.all([carregarAlunos(true), finCarregarPagamentos(true)]);
        finRenderCards(mesRef);
        finRenderGrafico(); // Renderiza o gráfico comparativo
        finRenderTabela(mesRef);
        finRenderHistorico();
    } catch (e) {
        toast('Erro ao carregar finanças: ' + e.message, 'error');
    }
}

// ─── KPI Cards ──────────────────────────────────────────────
function finRenderCards(mesRef) {
    const cards = document.getElementById('fin-cards');
    if (!cards) return;

    const alunos = _alunos || [];
    const total = alunos.length;
    const pagosMes = _pagamentos.filter(p => p.mes_ref === mesRef);
    const pagos = pagosMes.length;
    const pendentes = total - pagos;
    const arrecadado = pagos * VALOR_MENSALIDADE;
    const esperado = total * VALOR_MENSALIDADE;

    cards.innerHTML = `
        ${finCard('👥 Total de Alunos', total, 'var(--primary-light)')}
        ${finCard('✅ Pagamentos Confirmados', pagos, 'var(--success)')}
        ${finCard('⏳ Pendentes', pendentes, pendentes > 0 ? 'var(--gold)' : 'var(--success)')}
        ${finCard('💵 Arrecadado', `R$ ${arrecadado.toFixed(2).replace('.', ',')}`, 'var(--success)')}
        ${finCard('📊 Previsto', `R$ ${esperado.toFixed(2).replace('.', ',')}`, 'var(--text2)')}
        ${finCard('📉 A Receber', `R$ ${((esperado - arrecadado)).toFixed(2).replace('.', ',')}`, pendentes > 0 ? 'var(--danger)' : 'var(--success)')}
    `;
}

function finCard(titulo, valor, cor) {
    return `
    <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:20px;text-align:center">
        <div style="font-size:0.8rem;color:var(--text2);margin-bottom:6px">${titulo}</div>
        <div style="font-size:1.6rem;font-weight:800;color:${cor}">${valor}</div>
    </div>`;
}

// ─── Gráfico Comparativo ─────────────────────────────────────
function finRenderGrafico() {
    const ctx = document.getElementById('fin-chart');
    if (!ctx) return;

    // Agrupa pagamentos por mês para o gráfico (últimos 12 meses)
    const arrecadacaoPorMes = {};
    _pagamentos.forEach(p => {
        arrecadacaoPorMes[p.mes_ref] = (arrecadacaoPorMes[p.mes_ref] || 0) + parseFloat(p.valor || VALOR_MENSALIDADE);
    });

    // Ordena meses chronologicamente
    const meses = Object.keys(arrecadacaoPorMes).sort().slice(-12);
    const valores = meses.map(m => arrecadacaoPorMes[m]);
    const labels = meses.map(m => finFormatMes(m));

    if (_finChart) _finChart.destroy();

    _finChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Arrecadação R$',
                data: valores,
                borderColor: '#7c5cfc',
                backgroundColor: 'rgba(124, 92, 252, 0.1)',
                borderWidth: 3,
                tension: 0.4,
                fill: true,
                pointBackgroundColor: '#f5c518',
                pointBorderColor: '#fff',
                pointRadius: 5,
                pointHoverRadius: 7
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#131629',
                    titleColor: '#9d80ff',
                    bodyColor: '#fff',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    displayColors: false,
                    callbacks: {
                        label: (ctx) => ` R$ ${ctx.raw.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: {
                        color: '#9096b0',
                        font: { size: 11 },
                        callback: (v) => 'R$ ' + v
                    }
                },
                x: {
                    grid: { display: false },
                    ticks: {
                        color: '#9096b0',
                        font: { size: 11 }
                    }
                }
            }
        }
    });
}

// ─── Tabela de alunos x pagamento no mês ───────────────────
function finRenderTabela(mesRef) {
    const tbody = document.getElementById('fin-tbody');
    if (!tbody) return;
    const alunos = _alunos || [];

    if (alunos.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted" style="padding:24px">Nenhum aluno cadastrado.</td></tr>`;
        return;
    }

    tbody.innerHTML = alunos.map(a => {
        const pag = _pagamentos.find(p => p.aluno_id === a.id && p.mes_ref === mesRef);
        const pago = !!pag;
        const dataFmt = pago ? fmtDate(pag.data_pagamento) : '—';
        const porFmt = pago ? (pag.confirmado_por || 'Admin') : '';

        return `
        <tr>
            <td>
                <div style="display:flex;align-items:center;gap:10px">
                    ${avatarHtml(a.nome, a.foto_url, 32)}
                    <div>
                        <div style="font-weight:600;font-size:0.9rem">${a.nome}</div>
                        <div class="text-sm text-muted">${a.bairro || ''}</div>
                    </div>
                </div>
            </td>
            <td style="font-weight:600">R$ ${VALOR_MENSALIDADE.toFixed(2).replace('.', ',')}</td>
            <td style="text-align:center">
                ${pago
                ? `<span class="badge badge-green">✅ Pago</span><div class="text-sm text-muted" style="font-size:0.74rem;margin-top:2px">${dataFmt} · ${porFmt}</div>`
                : `<span class="badge badge-red">⏳ Pendente</span>`}
            </td>
            <td style="text-align:center">
                ${pago
                ? `<button class="btn btn-danger btn-sm" onclick="finRevogar('${pag.id}','${a.nome}','${mesRef}')">↩ Estornar</button>`
                : `<button class="btn btn-primary btn-sm" onclick="finConfirmarPagamento('${a.id}','${a.nome}','${mesRef}')">✅ Confirmar</button>`}
            </td>
        </tr>`;
    }).join('');
}

// ─── Histórico global de pagamentos ─────────────────────────
function finRenderHistorico() {
    const div = document.getElementById('fin-historico');
    if (!div) return;

    if (_pagamentos.length === 0) {
        div.innerHTML = `<div class="text-muted text-sm" style="text-align:center;padding:16px">Nenhum pagamento registrado ainda.</div>`;
        return;
    }

    // Agrupa por mês
    const porMes = {};
    _pagamentos.forEach(p => {
        if (!porMes[p.mes_ref]) porMes[p.mes_ref] = [];
        porMes[p.mes_ref].push(p);
    });

    const meses = Object.keys(porMes).sort().reverse();
    const alunos = _alunos || [];

    div.innerHTML = meses.map(mes => {
        const pags = porMes[mes];
        const total = pags.length * VALOR_MENSALIDADE;
        return `
        <div style="margin-bottom:20px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
                <div style="font-weight:700">${finFormatMes(mes)}</div>
                <div style="color:var(--success);font-weight:700">R$ ${total.toFixed(2).replace('.', ',')}</div>
            </div>
            <table style="width:100%;font-size:0.85rem">
                ${pags.sort((a, b) => b.data_pagamento.localeCompare(a.data_pagamento)).map(p => {
            const aluno = alunos.find(a => a.id === p.aluno_id);
            return `<tr style="border-bottom:1px solid var(--border)">
                        <td style="padding:6px 0">${aluno ? aluno.nome : p.aluno_id}</td>
                        <td style="color:var(--success);font-weight:600">R$ ${parseFloat(p.valor || VALOR_MENSALIDADE).toFixed(2).replace('.', ',')}</td>
                        <td class="text-muted">${fmtDate(p.data_pagamento)}</td>
                        <td class="text-muted">${p.confirmado_por || 'Admin'}</td>
                    </tr>`;
        }).join('')}
            </table>
        </div>`;
    }).join('');
}

// ─── Confirmar Pagamento ────────────────────────────────────
async function finConfirmarPagamento(alunoId, nomeAluno, mesRef) {
    if (!confirm(`Confirmar pagamento de R$ ${VALOR_MENSALIDADE},00 de ${nomeAluno} referente a ${finFormatMes(mesRef)}?`)) return;

    try {
        const admin = getAdminSession() || {};
        const novoId = 'pag' + genId();
        const hoje = new Date().toISOString().slice(0, 10);
        const linha = `${novoId},${alunoId},${mesRef},${VALOR_MENSALIDADE},${hoje},${admin.nome || 'Admin'}`;

        // Garante que o arquivo já existe com cabeçalho antes de annexar
        try {
            const { content } = await ghReadFile('pagamentos.csv');
            if (!content || content.trim() === '' || !content.startsWith('id,')) {
                // Arquivo vazio ou corrompido: reescreve do zero
                await ghWriteFile('pagamentos.csv',
                    PAGAMENTOS_HEADERS.join(',') + '\n' + linha + '\n',
                    `Init pagamentos: ${nomeAluno} ${mesRef}`);
            } else {
                await ghAppendCsvLine('pagamentos.csv', linha);
            }
        } catch {
            // arquivo não existe ainda
            await ghWriteFile('pagamentos.csv',
                PAGAMENTOS_HEADERS.join(',') + '\n' + linha + '\n',
                `Init pagamentos: ${nomeAluno} ${mesRef}`);
        }

        toast(`✅ Pagamento de ${nomeAluno} confirmado!`, 'success');
        await finCarregar();
    } catch (e) {
        toast('Erro ao confirmar pagamento: ' + e.message, 'error');
    }
}

// ─── Estornar Pagamento ──────────────────────────────────────
async function finRevogar(pagId, nomeAluno, mesRef) {
    if (!confirm(`Estornar pagamento de ${nomeAluno} em ${finFormatMes(mesRef)}? O registro será removido.`)) return;

    try {
        _pagamentos = _pagamentos.filter(p => p.id !== pagId);
        const csv = serializeCsv(PAGAMENTOS_HEADERS, _pagamentos);
        await ghWriteFile('pagamentos.csv', csv, `Estorno: ${nomeAluno} ${mesRef}`);
        toast(`Pagamento estornado.`, 'success');
        await finCarregar();
    } catch (e) {
        toast('Erro ao estornar: ' + e.message, 'error');
    }
}

// ─── Exportar CSV ────────────────────────────────────────────
function finExportarCsv() {
    const mesEl = document.getElementById('fin-mes');
    const mesRef = mesEl ? mesEl.value : '';
    const pagsExport = mesRef ? _pagamentos.filter(p => p.mes_ref === mesRef) : _pagamentos;

    if (pagsExport.length === 0) { toast('Nenhum dado para exportar.', 'warn'); return; }

    const alunos = _alunos || [];
    const header = 'Aluno,Mês,Valor,Data Pagamento,Confirmado Por\n';
    const rows = pagsExport.map(p => {
        const a = alunos.find(x => x.id === p.aluno_id);
        return `"${a ? a.nome : p.aluno_id}","${finFormatMes(p.mes_ref)}","R$ ${parseFloat(p.valor || VALOR_MENSALIDADE).toFixed(2).replace('.', ',')}","${p.data_pagamento}","${p.confirmado_por || ''}"`;
    }).join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `financas_${mesRef || 'completo'}.csv`;
    link.click();
    toast('CSV exportado com sucesso!', 'success');
}

// ─── Helper: formata YYYY-MM ────────────────────────────────
function finFormatMes(mesRef) {
    if (!mesRef) return '—';
    const [ano, mes] = mesRef.split('-');
    const nomes = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    return `${nomes[parseInt(mes, 10) - 1] || mes}/${ano}`;
}

// ─── Toggle da lista de alunos ──────────────────────────────
function toggleFinAlunos() {
    const container = document.getElementById('fin-alunos-container');
    const btn = document.getElementById('btn-toggle-fin');
    if (!container || !btn) return;

    if (container.style.display === 'none') {
        container.style.display = 'block';
        btn.innerHTML = '📁 Recolher Lista';
        btn.classList.remove('btn-outline');
        btn.classList.add('btn-primary');
    } else {
        container.style.display = 'none';
        btn.innerHTML = '📂 Mostrar Lista';
        btn.classList.remove('btn-primary');
        btn.classList.add('btn-outline');
    }
}
