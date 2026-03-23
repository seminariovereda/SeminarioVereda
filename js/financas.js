// ============================================================
// financas.js — Módulo Financeiro do Seminário Vereda (Supabase)
// ============================================================

let _pagamentos = [];
let _finChart = null;

// ─── Padrões ────────────────────────────────────────────────
function getMensalidadePadrao() {
    return parseFloat(localStorage.getItem('sv_fin_base') || '80');
}
function setMensalidadePadrao(v) {
    localStorage.setItem('sv_fin_base', v);
}

// ─── Carregamento ───────────────────────────────────────────
async function finCarregarPagamentos(force = false) {
    if (!force && _pagamentos.length > 0) return _pagamentos;
    try {
        _pagamentos = await ghRawGet('pagamentos.csv');
    } catch { _pagamentos = []; }
    return _pagamentos;
}

// ─── Ponto de entrada (chamado ao navegar para a página) ────
async function initFinancas() {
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

    const tbody = document.getElementById('fin-tbody');
    if (tbody) tbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted" style="padding:28px">⏳ Carregando...</td></tr>`;

    try {
        await Promise.all([carregarAlunos(true), finCarregarPagamentos(true)]);
        finRenderCards(mesRef);
        finRenderGrafico(); 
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

    const baseVal = getMensalidadePadrao();
    const alunos = (_alunos || []).filter(a => (a.turma || '2026A') === _turmaGlobal);
    const total = alunos.length;
    
    // Filtra pagamentos apenas de alunos da turma selecionada no mês de referência
    const pagosMes = _pagamentos.filter(p => {
        const a = _alunos.find(x => x.id === p.aluno_id);
        return p.mes_ref === mesRef && (a && (a.turma || '2026A') === _turmaGlobal);
    });
    
    let arrecadado = 0;
    pagosMes.forEach(p => {
        const val = (p.valor !== undefined && p.valor !== '' && p.valor !== null) ? parseFloat(p.valor) : baseVal;
        arrecadado += val;
    });

    let esperado = 0;
    let bolsistasCount = 0;
    const bolsaStats = {}; // { percentage: count }

    alunos.forEach(a => {
        let val;
        if (a.valor_mensalidade !== undefined && a.valor_mensalidade !== '' && a.valor_mensalidade !== null) {
            val = parseFloat(a.valor_mensalidade);
        } else {
            val = baseVal;
            if (a.is_bolsista === 'true' || a.is_bolsista === true) {
                const perc = parseFloat(a.bolsa_porcentagem || '0');
                val = val * (1 - (perc / 100));
                bolsistasCount++;
                bolsaStats[perc] = (bolsaStats[perc] || 0) + 1;
            }
        }
        esperado += val;
    });

    const pagantesIntegrais = total - bolsistasCount;
    const pagosCount = pagosMes.length;
    const pendentes = total - pagosCount;

    // Texto de detalhamento de bolsas
    const bolsaText = Object.keys(bolsaStats).sort((a,b) => b-a).map(p => `${bolsaStats[p]} de ${p}%`).join(', ') || 'Nenhuma';

    cards.innerHTML = `
        ${finCard('👥 Total de Alunos', `
            <div style="font-size:1.6rem">${total}</div>
            <div style="font-size:0.75rem;font-weight:400;color:var(--text3);margin-top:4px">
                ${pagantesIntegrais} Integrais | ${bolsistasCount} Bolsistas
            </div>
            <div style="font-size:0.7rem;font-weight:400;color:var(--gold);margin-top:2px">
                (${bolsaText})
            </div>
        `, 'var(--primary-light)')}
        ${finCard('✅ Pagos', pagosCount, 'var(--success)')}
        ${finCard('⏳ Pendentes', pendentes, pendentes > 0 ? 'var(--gold)' : 'var(--success)')}
        ${finCard('💵 Arrecadado', `R$ ${arrecadado.toFixed(2).replace('.', ',')}`, 'var(--success)')}
        ${finCard('📊 Previsto', `R$ ${esperado.toFixed(2).replace('.', ',')}`, 'var(--text2)')}
        ${finCard('📉 A Receber', `R$ ${((esperado - arrecadado)).toFixed(2).replace('.', ',')}`, (esperado - arrecadado) > 0 ? 'var(--danger)' : 'var(--success)')}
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

    const arrecadacaoPorMes = {};
    const baseVal = getMensalidadePadrao();
    _pagamentos.forEach(p => {
        const a = _alunos.find(x => x.id === p.aluno_id);
        if (a && (a.turma || '2026A') === _turmaGlobal) {
            arrecadacaoPorMes[p.mes_ref] = (arrecadacaoPorMes[p.mes_ref] || 0) + parseFloat(p.valor || baseVal);
        }
    });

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
    const alunos = (_alunos || []).filter(a => (a.turma || '2026A') === _turmaGlobal);
    const baseVal = getMensalidadePadrao();

    if (alunos.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted" style="padding:24px">Nenhum aluno cadastrado.</td></tr>`;
        return;
    }

    tbody.innerHTML = alunos.map(a => {
        const pag = _pagamentos.find(p => p.aluno_id === a.id && p.mes_ref === mesRef);
        const pago = !!pag;
        let valorAluno;
        if (a.valor_mensalidade !== undefined && a.valor_mensalidade !== '' && a.valor_mensalidade !== null) {
            valorAluno = parseFloat(a.valor_mensalidade);
        } else {
            valorAluno = baseVal;
            if (a.is_bolsista === 'true' || a.is_bolsista === true) {
                const perc = parseFloat(a.bolsa_porcentagem || '0');
                valorAluno = valorAluno * (1 - (perc / 100));
            }
        }

        return `
        <tr>
            <td>
                <div style="display:flex;align-items:center;gap:10px">
                    ${avatarHtml(a.nome, a.foto_url, 32)}
                    <div>
                        <div style="font-weight:600;font-size:0.9rem">${a.nome}</div>
                        <div class="text-sm text-muted">
                            ${a.bairro || ''}
                            ${(a.is_bolsista === 'true' || a.is_bolsista === true) ? `<span style="color:var(--gold);font-size:0.7rem;margin-left:5px">🎓 Bolsista (${a.bolsa_porcentagem}%)</span>` : ''}
                        </div>
                    </div>
                </div>
            </td>
            <td style="font-weight:600">R$ ${valorAluno.toFixed(2).replace('.', ',')}</td>
            <td style="text-align:center">
                ${pago
                ? `<span class="badge badge-green">✅ Pago</span><div class="text-sm text-muted" style="font-size:0.74rem;margin-top:2px">${dataFmt} · ${porFmt}</div>`
                : `<span class="badge badge-red">⏳ Pendente</span>`}
            </td>
            <td style="text-align:center">
                ${pago
                ? `<button class="btn btn-danger btn-sm" onclick="finRevogar('${pag.id}','${a.nome}','${mesRef}')">↩ Estornar</button>`
                : `<button class="btn btn-primary btn-sm" onclick="finConfirmarPagamento('${a.id}','${a.nome}','${mesRef}','${valorAluno}')">✅ Confirmar</button>`}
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

    const porMes = {};
    _pagamentos.forEach(p => {
        const a = _alunos.find(x => x.id === p.aluno_id);
        if (a && (a.turma || '2026A') === _turmaGlobal) {
            if (!porMes[p.mes_ref]) porMes[p.mes_ref] = [];
            porMes[p.mes_ref].push(p);
        }
    });

    const meses = Object.keys(porMes).sort().reverse();
    const baseVal = getMensalidadePadrao();
    const alunos = _alunos || [];

    div.innerHTML = meses.map(mes => {
        const pags = porMes[mes];
        let totalMes = 0;
        pags.forEach(p => totalMes += parseFloat(p.valor || baseVal));

        return `
        <div style="margin-bottom:20px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
                <div style="font-weight:700">${finFormatMes(mes)}</div>
                <div style="color:var(--success);font-weight:700">R$ ${totalMes.toFixed(2).replace('.', ',')}</div>
            </div>
            <table style="width:100%;font-size:0.85rem">
                ${pags.sort((a, b) => b.data_pagamento.localeCompare(a.data_pagamento)).map(p => {
            const aluno = alunos.find(a => a.id === p.aluno_id);
            return `<tr style="border-bottom:1px solid var(--border)">
                        <td style="padding:6px 0">${aluno ? aluno.nome : p.aluno_id}</td>
                        <td style="color:var(--success);font-weight:600">R$ ${parseFloat(p.valor || baseVal).toFixed(2).replace('.', ',')}</td>
                        <td class="text-muted">${fmtDate(p.data_pagamento)}</td>
                        <td class="text-muted">${p.confirmado_por || 'Admin'}</td>
                    </tr>`;
        }).join('')}
            </table>
        </div>`;
    }).join('');
}

// ─── Confirmar Pagamento ────────────────────────────────────
async function finConfirmarPagamento(alunoId, nomeAluno, mesRef, valor) {
    if (!confirm(`Confirmar pagamento de R$ ${parseFloat(valor).toFixed(2).replace('.',',')} de ${nomeAluno} referente a ${finFormatMes(mesRef)}?`)) return;

    try {
        const admin = getAdminSession() || {};
        const hoje = new Date().toISOString().slice(0, 10);
        const novoPag = {
            id: 'pag' + genId(),
            aluno_id: alunoId,
            mes_ref: mesRef,
            valor: String(valor),
            data_pagamento: hoje,
            confirmado_por: admin.nome || 'Admin'
        };
        await ghAppendCsvLine('pagamentos.csv', novoPag);
        _pagamentos.push(novoPag);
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
        await sbDelete('pagamentos.csv', pagId);
        _pagamentos = _pagamentos.filter(p => p.id !== pagId);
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
    const pagsExport = _pagamentos.filter(p => {
        const a = _alunos.find(x => x.id === p.aluno_id);
        const matchesMes = mesRef ? p.mes_ref === mesRef : true;
        return matchesMes && (a && (a.turma || '2026A') === _turmaGlobal);
    });

    if (pagsExport.length === 0) { toast('Nenhum dado para exportar.', 'warn'); return; }

    const alunos = _alunos || [];
    const header = 'Aluno,Mês,Valor,Data Pagamento,Confirmado Por\n';
    const baseVal = getMensalidadePadrao();
    const rows = pagsExport.map(p => {
        const a = alunos.find(x => x.id === p.aluno_id);
        const v = parseFloat(p.valor || (a ? a.valor_mensalidade : null) || baseVal);
        return `"${a ? a.nome : p.aluno_id}","${finFormatMes(p.mes_ref)}","R$ ${v.toFixed(2).replace('.', ',')}","${p.data_pagamento}","${p.confirmado_por || ''}"`;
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

// ─── Configuração de Valores Gerais ─────────────────────────
function finAbrirConfig() {
    const v = getMensalidadePadrao();
    const novo = prompt('Ajustar VALOR GERAL da mensalidade (R$):', v);
    if (novo !== null) {
        const val = parseFloat(novo.replace(',', '.'));
        if (isNaN(val) || val <= 0) { toast('Valor inválido.', 'warn'); return; }
        setMensalidadePadrao(val);
        toast('Valor geral atualizado! ✅', 'success');
        finCarregar();
    }
}
