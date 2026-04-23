// ============================================================
// aulas.js — Calendário de aulas + geração de links (Supabase)
// ============================================================

let _aulas = [];
let _aulasEditId = null;

async function carregarAulas(refresh = false) {
    if (!refresh && _aulas.length > 0) return _aulas;
    try {
        _aulas = await ghRawGet('aulas.csv');
    } catch { if (!refresh) _aulas = []; }
    return _aulas;
}

async function salvarAulas() {
    await ghWriteFile('aulas.csv', _aulas, 'Atualização de aulas');
}

function gerarCodigoDia() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function getLinkCheckin(aulaId, codigo) {
    const base = getPageBase();
    return `${base}/index.html#checkin?aula=${aulaId}&codigo=${codigo}`;
}

let _aulasViewMode = localStorage.getItem('sv_aulas_view') || 'list';

function setAulasViewMode(mode) {
    _aulasViewMode = mode;
    localStorage.setItem('sv_aulas_view', mode);
    renderAulas();
}
window.setAulasViewMode = setAulasViewMode;

function renderAulas() {
    const el = document.getElementById('aulas-lista');
    if (!el) return;

    // Atualiza botões de visualização
    const bGrid = document.getElementById('btn-aulas-view-grid');
    const bList = document.getElementById('btn-aulas-view-list');
    if (bGrid && bList) {
        bGrid.className = _aulasViewMode === 'grid' ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-outline';
        bList.className = _aulasViewMode === 'list' ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-outline';
        bGrid.style.border = 'none';
        bList.style.border = 'none';
    }

    const hoje = new Date().toISOString().slice(0, 10);
    // Filtragem por turma
    const filt = _aulas.filter(a => (a.turma || '2026A') === _turmaGlobal);
    // Ordenação global decrescente (mais recentes primeiro)
    var sorted = filt.slice().sort(function(a, b) { return b.data.localeCompare(a.data); });

    if (sorted.length === 0) {
        el.innerHTML = `<div class="text-center text-muted" style="padding:40px">
      Nenhuma aula cadastrada. Use "Gerar Calendário" para criar automaticamente.
    </div>`;
        return;
    }

    if (_aulasViewMode === 'grid') {
        el.className = 'grid-aulas'; // Nova classe CSS
    } else {
        el.className = 'list-aulas';
    }

    el.innerHTML = sorted.map(a => {
        const modulo = _modulos.find(m => m.id === a.modulo_id);
        const passada = a.data < hoje;
        const ehHoje = a.data === hoje;
        const [, mes, dia] = a.data.split('-');
        const meses = ['', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        const link = getLinkCheckin(a.id, a.codigo_dia);

        const qtePresentes = _presencas.filter(p => {
            if (a.modulo_id && p.modulo_id) return p.data_aula === a.data && p.modulo_id === a.modulo_id;
            return p.data_aula === a.data;
        }).length;

        const infoPresenca = (ehHoje || passada)
            ? `<span class="badge" style="background:rgba(124,92,252,0.1);color:var(--primary-light);margin-left:8px;font-weight:600">👥 ${qtePresentes}</span>`
            : '';

        if (_aulasViewMode === 'grid') {
            // Índice do módulo para cor
            const modIdx = modulo ? (_modulos.findIndex(m => m.id === modulo.id) % 8) : 0;
            return `
            <div class="card aula-card modulo-${modIdx} ${ehHoje ? 'hoje' : ''} ${passada && !ehHoje ? 'passada' : ''}">
                <div class="flex justify-between items-start mb-2">
                    <div class="aula-date">
                        <div class="aula-date-day">${dia}</div>
                        <div class="aula-date-mon">${meses[parseInt(mes)] || mes}</div>
                    </div>
                    <div class="flex flex-col items-end">
                        ${ehHoje ? '<span class="badge badge-gold">HOJE</span>' : ''}
                        ${passada && !ehHoje ? '<span class="badge" style="background:rgba(255,255,255,0.05);color:var(--text2)">Encerrada</span>' : ''}
                        ${infoPresenca}
                    </div>
                </div>
                <div style="font-weight:700; font-size:1rem; margin-bottom:4px; min-height:3em">
                    ${modulo ? modulo.nome : 'Sem módulo'}
                </div>
                ${modulo && modulo.professor ? `<div class="text-xs mb-2" style="color:var(--primary-light)">🎤 ${modulo.professor}</div>` : '<div class="mb-2"></div>'}
                <div class="text-xs text-muted mb-4">
                    🕒 ${a.hora_inicio} → ${a.hora_fim}<br>
                    🔑 Código: <code style="color:var(--gold)">${a.codigo_dia}</code>
                </div>
                <div class="flex flex-wrap gap-2">
                  <button class="btn btn-primary btn-sm" onclick="openQuestaoManager('${a.id}')" title="Trabalhos">📝</button>
                  <button class="btn btn-outline btn-sm" onclick="aulaVerPresentes('${a.id}')" title="Ver Presentes">👥</button>
                  <button class="btn btn-outline btn-sm" onclick="abrirModalEmailAula('${a.id}')" title="Enviar E-mail sobre esta aula">📧</button>
                  <button class="btn btn-outline btn-sm" onclick="aulaImprimirAssinaturas('${a.id}')" title="Imprimir Lista para Assinatura">✍️</button>
                  <button class="btn btn-outline btn-sm" onclick="aulaEnviarWpp('${link}','${a.data}')" title="Enviar no WhatsApp">🟢</button>
                  <button class="btn btn-outline btn-sm" onclick="aulaEditar('${a.id}')" title="Editar">✏️</button>
                  <button class="btn btn-danger btn-sm" onclick="aulaExcluir('${a.id}')" title="Excluir">🗑️</button>
                </div>
            </div>`;
        } else {
            const modIdx = modulo ? (_modulos.findIndex(m => m.id === modulo.id) % 8) : 0;
            const cores = ['#7c5cfc', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899', '#8b5cf6', '#14b8a6'];
            const corModulo = cores[modIdx];
            return `
            <div class="aula-item" style="border-left:3px solid ${corModulo};padding-left:12px">
              <div class="aula-date">
                <div class="aula-date-day">${dia}</div>
                <div class="aula-date-mon">${meses[parseInt(mes)] || mes}</div>
              </div>
              <div style="flex:1">
                <div style="font-weight:600;${passada ? 'color:var(--text2)' : ''}">
                  ${ehHoje ? '🔴 ' : ''}${modulo ? modulo.nome : 'Sem módulo'}
                  ${infoPresenca}
                  ${ehHoje ? '<span class="badge badge-gold" style="margin-left:8px">HOJE</span>' : ''}
                  ${passada && !ehHoje ? '<span class="badge" style="background:rgba(255,255,255,0.05);color:var(--text2);margin-left:8px">Encerrada</span>' : ''}
                </div>
                ${modulo && modulo.professor ? `<div class="text-sm" style="color:var(--primary-light);margin-top:2px">🎤 ${modulo.professor}</div>` : ''}
                <div class="text-sm text-muted">${a.hora_inicio} → ${a.hora_fim} &bull; Código: <code style="color:var(--gold)">${a.codigo_dia}</code></div>
              </div>
              <div class="flex gap-2">
                  <button class="btn btn-primary btn-sm" onclick="openQuestaoManager('${a.id}')" title="Trabalhos">📝</button>
                  <button class="btn btn-outline btn-sm" onclick="aulaVerPresentes('${a.id}')" title="Ver Presentes">👥</button>
                  <button class="btn btn-outline btn-sm" onclick="abrirModalEmailAula('${a.id}')" title="Enviar E-mail sobre esta aula">📧</button>
                  <button class="btn btn-outline btn-sm" onclick="aulaImprimirAssinaturas('${a.id}')" title="Imprimir Lista para Assinatura">✍️</button>
                  <button class="btn btn-outline btn-sm" onclick="aulaEnviarWpp('${link}','${a.data}')" title="Enviar no WhatsApp">🟢</button>
                  <button class="btn btn-outline btn-sm" onclick="aulaEditar('${a.id}')" title="Editar">✏️</button>
                  <button class="btn btn-danger btn-sm" onclick="aulaExcluir('${a.id}')" title="Excluir">🗑️</button>
              </div>
            </div>`;
        }
    }).join('');
}

// ---- Funções de Apoio ----

async function aulaVerPresentes(aulaId) {
    await carregarAlunos(true);
    const a = _aulas.find(x => x.id === aulaId);
    if (!a) return;

    // Filtra presenças desta data (e módulo se houver)
    const pres = _presencas.filter(p => {
        // Verifica se o aluno da presença pertence à turma atual
        const alu = _alunos.find(x => x.id === p.aluno_id);
        if (alu && (alu.turma || '2026A') !== _turmaGlobal) return false;

        if (a.modulo_id && p.modulo_id) {
            return p.data_aula === a.data && p.modulo_id === a.modulo_id;
        }
        return p.data_aula === a.data;
    });

    const jaPresentesIds = new Set(pres.map(p => p.aluno_id));
    const busca = document.getElementById('add-presenca-busca').value.toLowerCase();

    // Atualiza Título
    document.getElementById('modal-presentes-title').innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;width:100%;padding-right:30px">
            <div>
                <span style="display:block;font-size:1.1rem;font-weight:800">Chamada: ${fmtDate(a.data)}</span>
                <span style="font-size:0.85rem;color:var(--text2)">${(function() { 
                    var m = _modulos.find(function(m) { return m.id === a.modulo_id; });
                    return m ? m.nome : 'Sem módulo';
                })()}</span>
            </div>
            <div style="display:flex;gap:10px;">
                <button class="btn btn-primary btn-sm" onclick="aulaNotificarPresentes('${aulaId}')" title="Enviar comprovante aos presentes">📧 Notificar</button>
                <button class="btn btn-outline btn-sm" onclick="aulaImprimirAssinaturas('${aulaId}')" title="Imprimir lista para assinaturas">✍️ Assinaturas</button>
                <button class="btn btn-outline btn-sm" onclick="aulaImprimirPresentes('${aulaId}')" style="margin-right:10px">🖨️ Relatório</button>
            </div>
        </div>
    `;

    document.getElementById('modal-presentes').classList.add('open');
    document.getElementById('modal-presentes').dataset.aulaId = aulaId;

    const elPresentes = document.getElementById('presentes-lista');
    const elAusentes = document.getElementById('ausentes-lista');

    // Mapeia alunos com base na busca e TURMA
    const alunosFiltrados = _alunos.filter(al => {
        const tAlu = al.turma || '2026A';
        if (tAlu !== _turmaGlobal) return false;
        return al.nome.toLowerCase().includes(busca);
    });

    const listaPresentes = alunosFiltrados
        .filter(al => jaPresentesIds.has(al.id))
        .map(al => {
            const pInfo = pres.find(p => p.aluno_id === al.id);
            return {
                id: al.id,
                nome: al.nome,
                foto: al.foto_url,
                hora: pInfo ? pInfo.hora_confirmacao : '--'
            };
        }).sort((x, y) => x.nome.localeCompare(y.nome));

    const listaAusentes = alunosFiltrados
        .filter(al => !jaPresentesIds.has(al.id))
        .sort((x, y) => x.nome.localeCompare(y.nome));

    // Atualiza contadores (considerando apenas a turma atual)
    const totalTurma = _alunos.filter(al => (al.turma || '2026A') === _turmaGlobal).length;
    document.getElementById('count-presentes').textContent = jaPresentesIds.size;
    document.getElementById('count-ausentes').textContent = totalTurma - jaPresentesIds.size;

    // Renderiza Presentes
    if (listaPresentes.length === 0) {
        elPresentes.innerHTML = `<div class="text-center text-muted" style="padding:24px;font-size:0.85rem">${busca ? 'Nenhum presente com este nome.' : 'Ninguém registrado ainda.'}</div>`;
    } else {
        elPresentes.innerHTML = listaPresentes.map(al => `
            <div class="flex flex-center justify-between" style="padding:8px 12px;border-bottom:1px solid var(--border);background:rgba(255,255,255,0.02);border-radius:var(--radius-sm);margin-bottom:4px">
                <div class="flex flex-center gap-3">
                    ${avatarHtml(al.nome, al.foto, 34)}
                    <div>
                        <div style="font-weight:600;font-size:0.9rem">${al.nome}</div>
                        <div class="text-xs text-muted">Confirmado às ${al.hora}</div>
                    </div>
                </div>
                <button class="btn btn-danger btn-sm" onclick="aulaRemoverPresenca('${al.id}', '${a.id}', '${a.data}')" style="padding:4px 8px" title="Remover presença">remover ✕</button>
            </div>`).join('');
    }

    // Renderiza Ausentes
    if (listaAusentes.length === 0) {
        elAusentes.innerHTML = `<div class="text-center text-muted" style="padding:24px;font-size:0.85rem">${busca ? 'Nenhum aluno encontrado.' : 'Todos estão presentes! 🎉'}</div>`;
    } else {
        elAusentes.innerHTML = listaAusentes.map(al => `
            <div class="flex flex-center justify-between" style="padding:8px 12px;border-bottom:1px solid var(--border);cursor:pointer;hover:background:rgba(255,255,255,0.05)"
                 onclick="aulaLancarPresencaManual('${al.id}', '${a.id}', '${a.data}')">
                <div class="flex flex-center gap-3">
                    ${avatarHtml(al.nome, al.foto, 34)}
                    <span style="font-size:0.9rem">${al.nome}</span>
                </div>
                <button class="btn btn-success btn-sm" style="padding:4px 10px;background:var(--success);border:none;color:white">Dar Presença</button>
            </div>`).join('');
    }
}

// ---- Funções de Manipulação de Presença Manual ----

async function aulaLancarPresencaManual(alunoId, aulaId, data) {
    if (typeof manusearPresencaManual === 'function') {
        const btn = event.currentTarget.querySelector('button');
        if (btn) btn.disabled = true;
        await manusearPresencaManual(alunoId, aulaId, data, false);
        aulaVerPresentes(aulaId);
    }
}

async function aulaRemoverPresenca(alunoId, aulaId, data) {
    if (typeof manusearPresencaManual === 'function') {
        if (!confirm('Remover esta presença?')) return;
        await manusearPresencaManual(alunoId, aulaId, data, true, true);
        aulaVerPresentes(aulaId);
    }
}

function aulaEnviarWpp(link, data) {
    const fData = fmtDate(data);
    const msg = encodeURIComponent(`📚 *Seminário Vereda*
Aula de ${fData}
Registre sua presença agora:
${link}`);
    window.open(`https://wa.me/?text=${msg}`, '_blank');
}

async function gerarCalendarioAuto() {
    const cfg = getConfig();
    if (!cfg.cursoInicio) { toast('Configure a data de início do curso.', 'warn'); return; }
    if (!confirm('Isso irá gerar aulas para todas as terças dos próximos 2 anos. Continuar?')) return;

    const tStatus = document.getElementById('btn-gerar-cal');
    if (tStatus) { tStatus.disabled = true; tStatus.textContent = 'Gerando...'; }

    const datas = gerarTercas(cfg.cursoInicio, 24);
    const existentes = new Set(_aulas.map(a => a.data));
    const novas = [];
    for (const d of datas) {
        if (!existentes.has(d)) {
            const id = genId();
            const codigo = gerarCodigoDia();
            novas.push({ 
                id, data: d, hora_inicio: '19:30', hora_fim: '21:30', 
                modulo_id: '', codigo_dia: codigo, 
                link_checkin: getLinkCheckin(id, codigo),
                turma: _turmaGlobal 
            });
        }
    }
    try {
        // Insere em lote: cada nova aula individualmente (ou bulk)
        for (const nova of novas) {
            await ghAppendCsvLine('aulas.csv', nova);
            _aulas.push(nova);
        }
        toast(`${novas.length} aulas geradas! 🎉`, 'success');
        renderAulas();
    } catch (e) {
        toast('Erro: ' + e.message, 'error');
    } finally {
        if (tStatus) { tStatus.disabled = false; tStatus.textContent = '📅 Gerar Calendário'; }
    }
}

function aulaEditar(id) {
    const a = _aulas.find(x => x.id === id);
    if (!a) return;
    _aulasEditId = id;
    const f = document.getElementById('form-aula');
    f.data.value = a.data;
    f.hora_inicio.value = a.hora_inicio || '19:30';
    f.hora_fim.value = a.hora_fim || '21:00';
    f.turma.value = a.turma || '2026A';
    document.getElementById('form-aula-modulo').value = a.modulo_id || '';
    // preenche select de módulos
    preencherSelectModulos('form-aula-modulo');
    document.getElementById('modal-aula-title').textContent = 'Editar Aula';
    document.getElementById('modal-aula').classList.add('open');
}

async function aulaExcluir(id) {
    if (!confirm('Excluir esta aula?')) return;
    try {
        await sbDelete('aulas.csv', id);
        _aulas = _aulas.filter(a => a.id !== id);
        toast('Aula excluída.', 'success'); renderAulas();
    } catch (e) { toast('Erro: ' + e.message, 'error'); }
}

function aulaNovo() {
    _aulasEditId = null;
    const f = document.getElementById('form-aula');
    f.reset();
    f.turma.value = _turmaGlobal;
    preencherSelectModulos('form-aula-modulo');
    document.getElementById('modal-aula-title').textContent = 'Nova Aula';
    document.getElementById('modal-aula').classList.add('open');
}

function preencherSelectModulos(selectId) {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    // Filtra módulos pela turma selecionada (ou pela turma da aula que está sendo editada)
    let tFilt = _turmaGlobal;
    if (_aulasEditId) {
        const a = _aulas.find(x => x.id === _aulasEditId);
        if (a) tFilt = a.turma || '2026A';
    }

    const modsFilt = _modulos.filter(m => (m.turma || '2026A') === tFilt);

    sel.innerHTML = `<option value="">— Sem módulo —</option>` +
        modsFilt.map(m => `<option value="${m.id}">${m.nome}</option>`).join('');
    if (_aulasEditId) {
        const a = _aulas.find(x => x.id === _aulasEditId);
        if (a) sel.value = a.modulo_id;
    }
}

async function aulaSalvarForm(e) {
    e.preventDefault();
    const f = document.getElementById('form-aula');
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    try {
        const modulo_id = document.getElementById('form-aula-modulo').value;
        if (_aulasEditId) {
            const idx = _aulas.findIndex(a => a.id === _aulasEditId);
            if (idx >= 0) {
                const dados = {
                    data: f.data.value,
                    hora_inicio: f.hora_inicio.value,
                    hora_fim: f.hora_fim.value,
                    modulo_id,
                    turma: f.turma.value,
                    link_checkin: getLinkCheckin(_aulas[idx].id, _aulas[idx].codigo_dia)
                };
                await sbUpdate('aulas.csv', _aulasEditId, dados);
                Object.assign(_aulas[idx], dados);
            }
        } else {
            const id = genId();
            const codigo = gerarCodigoDia();
            const nova = { 
                id, data: f.data.value, 
                hora_inicio: f.hora_inicio.value, 
                hora_fim: f.hora_fim.value, 
                modulo_id, 
                codigo_dia: codigo, 
                turma: f.turma.value,
                link_checkin: getLinkCheckin(id, codigo) 
            };
            await ghAppendCsvLine('aulas.csv', nova);
            _aulas.push(nova);
        }
        toast('Aula salva!', 'success');
        document.getElementById('modal-aula').classList.remove('open');
        renderAulas();
    } catch (err) {
        toast('Erro: ' + err.message, 'error');
    } finally { btn.disabled = false; }
}
async function aulaImprimirAssinaturas(aulaId) {
    await carregarAlunos(true);
    const a = _aulas.find(x => x.id === aulaId);
    if (!a) return;
    const mod = _modulos.find(m => m.id === a.modulo_id) || { nome: 'Sem módulo', professor: '-' };

    var alunosOrdenados = _alunos.slice().sort(function(x, y) { return x.nome.localeCompare(y.nome); });

    const win = window.open('', '_blank');
    win.document.write(`
        <html>
        <head>
            <title>Lista de Assinaturas - ${fmtDate(a.data)} - ${mod.nome}</title>
            <style>
                body { font-family: 'Segoe UI', Arial, sans-serif; padding: 20px; color: #333; line-height: 1.2; font-size: 14px; }
                .header { display: flex; align-items: center; justify-content: center; gap: 24px; border-bottom: 2px solid #1a1040; padding-bottom: 15px; margin-bottom: 25px; }
                .header-logo { width: 70px; height: 70px; border-radius: 12px; }
                .header-text { text-align: left; }
                h1 { margin: 0; color: #1a1040; font-size: 26px; text-transform: uppercase; }
                p { margin: 4px 0; font-size: 16px; color: #555; }
                .info-box { border: 1px solid #ccc; padding: 15px; border-radius: 8px; margin-bottom: 20px; background: #fafafa; display: flex; justify-content: space-between; flex-wrap: wrap; }
                .info-item { flex: 1; min-width: 200px; margin-bottom: 5px; }
                .label { font-weight: bold; color: #555; }
                
                table { width: 100%; border-collapse: collapse; margin-top: 10px; page-break-inside: auto; }
                tr { page-break-inside: avoid; page-break-after: auto; }
                th, td { border: 1px solid #000; padding: 10px 8px; text-align: left; }
                th { background: #e0e0e0; font-weight: bold; font-size: 14px; text-align: center; }
                td.nome { font-weight: 600; font-size: 13px; width: 40%; }
                td.assinatura { width: 60%; }
                
                @media print {
                    .no-print { display: none; }
                    body { padding: 0; }
                    @page { margin: 1cm; size: A4; }
                }
                .btn-print { background: #7c5cfc; color: white; border: none; padding: 10px 20px; border-radius: 4px; cursor: pointer; font-weight: bold; margin-bottom: 20px; }
            </style>
        </head>
        <body>
            <div class="no-print" style="text-align:right;">
                <button class="btn-print" onclick="window.print()">🖨️ Imprimir Lista</button>
            </div>
            
            <div class="header">
                <img src="icon.png" class="header-logo">
                <div class="header-text">
                    <h1>Seminário Vereda</h1>
                    <p>Lista de Assinaturas - ${fmtDate(a.data)}</p>
                </div>
            </div>

            <div class="info-box">
                <div class="info-item"><span class="label">Módulo:</span> ${mod.nome}</div>
                <div class="info-item"><span class="label">Professor:</span> ${mod.professor}</div>
                <div class="info-item"><span class="label">Data:</span> ${fmtDate(a.data)}</div>
                <div class="info-item"><span class="label">Horário:</span> ${a.hora_inicio} às ${a.hora_fim}</div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th>Nome do Aluno</th>
                        <th>Assinatura do Aluno</th>
                    </tr>
                </thead>
                <tbody>
                    ${alunosOrdenados.map(al => {
                        const avatarHtml = al.foto_url
                            ? `<img src="${al.foto_url}" style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover; margin-right: 12px; border: 1px solid #ccc;">`
                            : `<div style="width: 32px; height: 32px; border-radius: 50%; background: #eee; margin-right: 12px; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; font-weight: bold; border: 1px solid #ccc; color: #555;">${(al.nome || '?').charAt(0).toUpperCase()}</div>`;
                        return `
                        <tr>
                            <td class="nome">
                                <div style="display: flex; align-items: center;">
                                    ${avatarHtml}
                                    <span>${al.nome}</span>
                                </div>
                            </td>
                            <td class="assinatura"></td>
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

async function aulaImprimirPresentes(aulaId) {
    await carregarAlunos(true);
    const a = _aulas.find(x => x.id === aulaId);
    if (!a) return;
    const mod = _modulos.find(m => m.id === a.modulo_id) || { nome: 'Sem módulo', professor: '-' };

    // Filtra presenças desta data (e módulo se houver)
    const presIds = new Set(_presencas
        .filter(p => a.modulo_id && p.modulo_id ? (p.data_aula === a.data && p.modulo_id === a.modulo_id) : p.data_aula === a.data)
        .map(p => p.aluno_id)
    );

    const tAula = a.turma || '2026A';
    var alunosOrdenados = _alunos.filter(al => (al.turma || '2026A') === tAula)
                                 .sort(function(x, y) { return x.nome.localeCompare(y.nome); });
    const presentes = alunosOrdenados.filter(al => presIds.has(al.id));
    const ausentes = alunosOrdenados.filter(al => !presIds.has(al.id));

    const win = window.open('', '_blank');
    win.document.write(`
        <html>
        <head>
            <title>Chamada - ${fmtDate(a.data)} - ${mod.nome}</title>
            <style>
                body { font-family: 'Segoe UI', Arial, sans-serif; padding: 20px; color: #333; line-height: 1.2; font-size: 1.05rem; }
                .header { display: flex; align-items: center; justify-content: center; gap: 20px; border-bottom: 2px solid #1a1040; padding-bottom: 15px; margin-bottom: 20px; }
                .header-logo { width: 64px; height: 64px; border-radius: 10px; }
                .header-text { text-align: left; }
                h1 { margin: 0; color: #1a1040; font-size: 1.6rem; }
                .info { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 15px; font-size: 1.05rem; }
                .info-item { background: #f8f9fa; padding: 6px 10px; border-radius: 4px; border: 1px solid #eee; }
                .label { font-weight: bold; color: #444; font-size: 0.95rem; text-transform: uppercase; margin-right: 6px; }
                
                table { width: 100%; border-collapse: collapse; margin-top: 5px; }
                th, td { border: 1px solid #ccc; padding: 3px 8px; text-align: left; font-size: 1.02rem; }
                th { background: #f2f2f2; font-weight: bold; text-transform: uppercase; font-size: 0.95rem; }
                tr:nth-child(even) { background-color: #f9f9f9; }
                
                .status-p { color: #155724; font-weight: bold; font-size: 0.95rem; }
                .status-a { color: #721c24; font-size: 0.95rem; }
                
                .stats { margin-top: 15px; display: flex; gap: 20px; font-weight: bold; border-top: 1px solid #ddd; padding-top: 10px; font-size: 1.1rem; }
                .footer { margin-top: 30px; text-align: center; font-size: 0.85rem; color: #999; }
                
                @media print {
                    .no-print { display: none; }
                    body { padding: 0; }
                    @page { margin: 1.5cm; }
                    tr:nth-child(even) { background-color: #f9f9f9 !important; -webkit-print-color-adjust: exact; }
                }
                .btn-print { background: #7c5cfc; color: white; border: none; padding: 12px 24px; border-radius: 6px; cursor: pointer; font-weight: bold; }
            </style>
        </head>
        <body>
            <div class="no-print" style="text-align:right; margin-bottom: 20px;">
                <button class="btn-print" onclick="window.print()">🖨️ Imprimir Chamada</button>
            </div>
            
            <div class="header">
                <img src="icon.png" class="header-logo">
                <div class="header-text">
                    <h1>Seminário Vereda</h1>
                    <p style="margin:0; font-weight:700; color:#555">Lista de Presença / Chamada</p>
                </div>
            </div>

            <div class="info">
                <div class="info-item"><span class="label">Módulo:</span>${mod.nome}</div>
                <div class="info-item"><span class="label">Professor:</span>${mod.professor}</div>
                <div class="info-item"><span class="label">Data da Aula:</span>${fmtDate(a.data)}</div>
                <div class="info-item"><span class="label">Horário:</span>${a.hora_inicio} às ${a.hora_fim}</div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th style="width: 70%">Nome do Aluno</th>
                        <th style="text-align: center">Parecer</th>
                    </tr>
                </thead>
                <tbody>
                    ${alunosOrdenados.map(al => {
        const isPresent = presIds.has(al.id);
        return `
                        <tr>
                            <td style="font-weight: 500">${al.nome}</td>
                            <td style="text-align: center" class="${isPresent ? 'status-p' : 'status-a'}">
                                ${isPresent ? '✅ Presente' : '❌ Ausente'}
                            </td>
                        </tr>`;
    }).join('')}
                </tbody>
            </table>

            <div class="stats">
                <span>Total de Alunos: ${alunosOrdenados.length}</span>
                <span style="color: #155724">Presentes: ${presentes.length}</span>
                <span style="color: #721c24">Ausentes: ${ausentes.length}</span>
            </div>

            <div class="footer">
                Documento gerado em ${new Date().toLocaleString('pt-BR')} &bull; Seminário Vereda
            </div>
        </body>
        </html>
    `);
    win.document.close();
}

async function aulaNotificarPresentes(aulaId) {
    const a = _aulas.find(x => x.id === aulaId);
    if (!a) return;
    
    // Filtra presenças desta data (e módulo se houver)
    const pres = _presencas.filter(p => {
        if (a.modulo_id && p.modulo_id) return p.data_aula === a.data && p.modulo_id === a.modulo_id;
        return p.data_aula === a.data;
    });

    const tAula = a.turma || '2026A';
    const jaPresentesIds = new Set(pres.map(p => p.aluno_id));
    const alunosPresentes = _alunos.filter(al => (al.turma || '2026A') === tAula && jaPresentesIds.has(al.id) && al.email && al.email.trim() !== '');

    if (alunosPresentes.length === 0) {
        toast('Nenhum aluno presente neste dia possui e-mail cadastrado.', 'warn');
        return;
    }

    if (!confirm(`Deseja notificar a presença para ${alunosPresentes.length} alunos em um único envio?`)) return;

    const mod = _modulos.find(m => m.id === a.modulo_id);
    const modNome = mod ? mod.nome : 'Sem disciplina';
    const profNome = mod ? mod.professor : 'Não informado';
    const dataFmt = fmtDate(a.data);
    const assunto = `Confirmação de Presença - Aula ${dataFmt} (${modNome})`;
    
    toast('Gerando resumo e enviando, aguarde...', 'info');

    // Gera lista HTML para o corpo do e-mail
    const listaHtml = alunosPresentes.map(al => `<li>${al.nome}</li>`).join('');
    
    const mensagemHTML = `
        <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 600px; color: #333; border: 1px solid #ddd; border-top: 4px solid #7c5cfc; border-radius: 8px;">
            <h2 style="color: #1a1040; margin-top: 0;">Presença Confirmada!</h2>
            <p>Este e-mail confirma a presença na aula do dia <strong>${dataFmt}</strong>.</p>
            <p><strong>Módulo:</strong> ${modNome}</p>
            <p><strong>Professor:</strong> ${profNome}</p>
            <hr>
            <p><strong>Alunos notificados neste envio:</strong></p>
            <ul>${listaHtml}</ul>
            <br>
            <p style="font-size: 0.85em; color: #777;">Equipe Seminário Vereda</p>
            <p style="font-size: 0.75em; color: #a1a1a1; text-align: center;">Vereda Academic System - ${new Date().getFullYear()}</p>
        </div>
    `;

    const emails = alunosPresentes.map(al => al.email.trim());

    try {
        const response = await fetch('/api/enviar-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                para: emails, // O backend cuidará de colocar em BCC
                assunto: assunto,
                mensagemhtml: mensagemHTML
            })
        });
        
        const result = await response.json();
        if (response.ok && result.success) {
            toast(`✅ Sucesso! Notificações enviadas para ${alunosPresentes.length} alunos.`, 'success');
        } else {
            console.error('Falha no envio consolidado:', result);
            toast('Erro no envio: ' + (result.error || 'Verifique o console'), 'error');
        }
    } catch(e) {
        console.error('Erro de conexão:', e);
        toast('Erro de conexão com o servidor.', 'error');
    }
}

// ---- Disparo de E-mails com Template de Aula ----

let _alunosParaEmail = [];

function abrirModalEmailAula(aulaId) {
    const a = _aulas.find(x => x.id === aulaId);
    if (!a) return;
    
    const mod = _modulos.find(m => m.id === a.modulo_id);
    const modNome = mod ? mod.nome : 'Sem disciplina';
    const profNome = mod ? mod.professor : '-';
    const dataFmt = fmtDate(a.data);

    const tAula = a.turma || '2026A';
    _alunosParaEmail = _alunos.filter(al => (al.turma || '2026A') === tAula && al.email && al.email.trim() !== '');

    const inputAssunto = document.querySelector('#form-email-massa [name="assunto"]');
    const editor = document.getElementById('email-editor-html');
    const countSpan = document.getElementById('email-massa-count');

    // Só preenche se estiver vazio ou se o usuário explicitamente quiser o template padrão
    const currentHtml = editor.innerHTML.trim();
    if (!currentHtml || currentHtml === '<div style="font-family: sans-serif;"></div>' || confirm('Deseja carregar o template padrão desta aula? Isso substituirá o texto atual.')) {
        inputAssunto.value = `Informativo: Aula de ${modNome} - ${dataFmt}`;
        editor.innerHTML = `
            <div style="font-family: sans-serif;">
                <h2 style="color: #1a1040;">📖 Informativo de Aula</h2>
                <p>Olá, estimado(a) aluno(a),</p>
                <p>Gostaríamos de compartilhar informações importantes sobre a nossa próxima aula:</p>
                <div style="background: #f4f4f4; padding: 15px; border-radius: 8px; border-left: 4px solid #7c5cfc;">
                    <strong>Módulo:</strong> ${modNome}<br>
                    <strong>Professor:</strong> ${profNome}<br>
                    <strong>Data:</strong> ${dataFmt}<br>
                    <strong>Horário:</strong> ${a.hora_inicio} às ${a.hora_fim}<br>
                    <strong>Código de Presença:</strong> <code style="color:#7c5cfc; font-weight:bold">${a.codigo_dia}</code>
                </div>
                <p>Contamos com a sua presença!</p>
                <p>Atenciosamente,<br><strong>Equipe Seminário Vereda</strong></p>
            </div>
        `;
    }

    countSpan.textContent = _alunosParaEmail.length;
    document.getElementById('modal-email-massa').classList.add('open');
}

async function enviarEmailMassaForm(e) {
    e.preventDefault();
    if (_alunosParaEmail.length === 0) {
        toast('Não há alunos com e-mail válido.', 'warn');
        return;
    }

    const htmlContent = document.getElementById('email-editor-html').innerHTML.trim();
    if (!htmlContent) { toast('A mensagem não pode estar vazia.', 'warn'); return; }

    const assunto = e.target.assunto.value.trim();
    const emails = _alunosParaEmail.map(a => a.email.trim());
    const btn = document.getElementById('btn-submit-email-massa');

    btn.disabled = true;
    btn.textContent = '⏱️ Enviando em massa...';

    try {
        const response = await fetch('/api/enviar-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                para: emails,
                assunto: assunto,
                mensagemhtml: htmlContent
            })
        });

        const data = await response.json();
        if (response.ok && data.success) {
            toast(`🚀 Sucesso: ${data.message || 'E-mails enviados!'}`, 'success');
            document.getElementById('modal-email-massa').classList.remove('open');
        } else {
            const msg = data.error || 'Erro desconhecido';
            toast('Erro ao enviar: ' + msg, 'error');
            console.error('Erro no envio em massa:', data);
        }
    } catch (err) {
        toast('Falha de conexão: ' + err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = '🚀 Enviar E-mails Agora';
    }
}

function execCmdEmail(command, value = null) {
    document.execCommand(command, false, value);
    document.getElementById('email-editor-html').focus();
}

// ---- Geração Inteligente de Calendário ----

function abrirModalGerarCalendario() {
    const sel = document.getElementById('gerar-cal-modulo');
    if (!sel) return;

    // Filtra módulos pela turma global
    const modsFilt = _modulos.filter(m => (m.turma || '2026A') === _turmaGlobal && m.id !== 'mod_inaugural');

    sel.innerHTML = `<option value="">— Selecione um módulo —</option>` +
        modsFilt.map(m => `<option value="${m.id}">${m.nome}</option>`).join('');

    document.getElementById('modal-gerar-calendario-smart').classList.add('open');
    document.getElementById('gerar-cal-info-datas').style.display = 'none';
}
window.abrirModalGerarCalendario = abrirModalGerarCalendario;

function atualizarInfoDatasModulo() {
    const mid = document.getElementById('gerar-cal-modulo').value;
    const info = document.getElementById('gerar-cal-info-datas');
    if (!mid) { info.style.display = 'none'; return; }

    const mod = _modulos.find(m => m.id === mid);
    if (mod && mod.data_inicio && mod.data_fim) {
        document.getElementById('gerar-cal-inicio-txt').textContent = fmtDate(mod.data_inicio);
        document.getElementById('gerar-cal-fim-txt').textContent = fmtDate(mod.data_fim);
        info.style.display = 'block';
    } else {
        info.style.display = 'none';
    }
}
window.atualizarInfoDatasModulo = atualizarInfoDatasModulo;

async function gerarCalendarioSmart(e) {
    e.preventDefault();
    const f = e.target;
    const mid = f.modulo_id.value;
    const pularFeriados = f.pular_feriados.checked;

    const mod = _modulos.find(m => m.id === mid);
    if (!mod || !mod.data_inicio || !mod.data_fim) {
        toast('Este módulo não possui datas de início e fim configuradas.', 'warn');
        return;
    }

    const btn = document.getElementById('btn-submit-gerar-smart');
    btn.disabled = true;
    btn.textContent = 'Gerando...';

    try {
        const datas = [];
        const d = new Date(mod.data_inicio + 'T00:00:00');
        const dFim = new Date(mod.data_fim + 'T00:00:00');

        // Avança até a primeira terça-feira
        while (d.getDay() !== 2) d.setDate(d.getDate() + 1);

        while (d <= dFim) {
            const dataStr = d.toISOString().slice(0, 10);
            
            // Verifica feriado de 21 de Abril
            const isTiradentes = dataStr.endsWith('-04-21');
            
            if (pularFeriados && isTiradentes) {
                console.log('Pulando feriado de Tiradentes:', dataStr);
            } else {
                datas.push(dataStr);
            }
            
            d.setDate(d.getDate() + 7);
        }

        const existentes = new Set(_aulas.filter(a => a.modulo_id === mid).map(a => a.data));
        const novas = [];

        for (const data of datas) {
            if (!existentes.has(data)) {
                const id = genId();
                const codigo = gerarCodigoDia();
                novas.push({
                    id, data,
                    hora_inicio: '19:30', hora_fim: '21:30',
                    modulo_id: mid,
                    codigo_dia: codigo,
                    turma: _turmaGlobal,
                    link_checkin: getLinkCheckin(id, codigo)
                });
            }
        }

        if (novas.length === 0) {
            toast('Nenhuma aula nova para gerar neste período.', 'info');
        } else {
            for (const nova of novas) {
                await ghAppendCsvLine('aulas.csv', nova);
                _aulas.push(nova);
            }
            toast(`${novas.length} aulas geradas para o módulo ${mod.nome}! 🎉`, 'success');
        }

        document.getElementById('modal-gerar-calendario-smart').classList.remove('open');
        renderAulas();
    } catch (err) {
        toast('Erro ao gerar: ' + err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = '🚀 Gerar Aulas do Módulo';
    }
}
window.gerarCalendarioSmart = gerarCalendarioSmart;
