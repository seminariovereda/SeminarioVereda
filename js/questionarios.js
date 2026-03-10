// ============================================================
// questionarios.js — Trabalhos e Questionários Online
// ============================================================

let _questionarios = [];
let _respostas = [];
let _currentQuestionarioId = null;
let _currentReportQId = null;
const Q_HEADERS = ['id', 'modulo_id', 'titulo', 'descricao_html', 'questoes_json', 'data_criacao', 'ativo', 'aula_id'];
const R_HEADERS = ['id', 'questionario_id', 'aluno_id', 'aluno_nome', 'respostas_json', 'nota', 'data_envio', 'status'];

// ---- Data Layer ----
async function carregarQuestionarios(refresh = false) {
    try {
        const txt = await ghRawGet('questionarios.csv', refresh);
        _questionarios = parseCsv(txt);
    } catch { _questionarios = []; }
    return _questionarios;
}

async function carregarRespostas(refresh = false) {
    try {
        const txt = await ghRawGet('respostas.csv', refresh);
        _respostas = parseCsv(txt);
    } catch { _respostas = []; }
    return _respostas;
}

async function salvarQuestionarios() {
    const csv = serializeCsv(Q_HEADERS, _questionarios);
    await ghWriteFile('questionarios.csv', csv, 'Atualização de questionários');
}

async function salvarRespostas() {
    const csv = serializeCsv(R_HEADERS, _respostas);
    await ghWriteFile('respostas.csv', csv, 'Atualização de respostas/notas');
}

// ---- Editor (Admin) ----
let _currentEditorQuestoes = [];

async function openQuestaoManager(aulaId) {
    const aula = _aulas.find(a => a.id === aulaId);
    if (!aula) return;
    const mod = _modulos.find(m => m.id === aula.modulo_id);

    await Promise.all([carregarQuestionarios(), carregarRespostas()]);
    document.getElementById('q-manager-title').textContent = `Trabalhos: Aula em ${fmtDate(aula.data)} (${mod ? mod.nome : 'Sem Módulo'})`;
    document.getElementById('q-manager-modulo-id').value = aula.modulo_id || '';
    document.getElementById('q-manager-aula-id').value = aulaId;
    renderQuestionariosAdmin(aulaId);
    document.getElementById('modal-q-manager').classList.add('open');
}

function renderQuestionariosAdmin(aulaId) {
    const lista = _questionarios.filter(q => q.aula_id === aulaId || (!q.aula_id && q.modulo_id === document.getElementById('q-manager-modulo-id').value));
    const wrap = document.getElementById('q-admin-lista');

    if (lista.length === 0) {
        wrap.innerHTML = `<div class="text-center text-muted" style="padding:20px">Nenhum trabalho criado para este módulo.</div>`;
    } else {
        wrap.innerHTML = lista.map(q => `
            <div class="card" style="margin-bottom:12px; border-left: 4px solid var(--primary)">
                <div class="flex justify-between items-center">
                    <div>
                        <div style="font-weight:700">${q.titulo}</div>
                        <div class="text-xs text-muted">Criado em ${new Date(parseInt(q.data_criacao)).toLocaleDateString()}</div>
                    </div>
                    <div class="flex gap-2">
                        <button class="btn btn-outline btn-sm" onclick="editarQuestionario('${q.id}')">✏️ Editar</button>
                        <button class="btn btn-outline btn-sm" onclick="verRespostasQuest('${q.id}')">📊 Notas</button>
                        <button class="btn btn-danger btn-sm" onclick="excluirQuest('${q.id}')">🗑️</button>
                    </div>
                </div>
            </div>
        `).join('');
    }
}

function novoQuestionario() {
    _currentQuestionarioId = null;
    _currentEditorQuestoes = [];
    document.getElementById('form-q-editor').reset();
    document.getElementById('q-editor-html').innerHTML = ''; // Rich Text Editor Area
    renderEditorQuestoes();
    document.getElementById('modal-q-editor').classList.add('open');
}

function editarQuestionario(id) {
    const q = _questionarios.find(x => x.id === id);
    if (!q) return;

    _currentQuestionarioId = q.id;
    _currentEditorQuestoes = JSON.parse(q.questoes_json || '[]');
    
    const f = document.getElementById('form-q-editor');
    f.titulo.value = q.titulo || '';
    document.getElementById('q-editor-html').innerHTML = q.descricao_html || '';

    renderEditorQuestoes();
    document.getElementById('modal-q-editor').classList.add('open');
}

function addQuestaoEditor() {
    _currentEditorQuestoes.push({
        id: genId(),
        enunciado: '',
        opcoes: ['', '', '', ''],
        correta: 0,
        valor: 2.5
    });
    renderEditorQuestoes();
}

function renderEditorQuestoes() {
    const wrap = document.getElementById('q-editor-questoes-list');
    wrap.innerHTML = _currentEditorQuestoes.map((q, idx) => `
        <div class="card" style="margin-top:10px; background: rgba(0,0,0,0.1)">
            <div class="flex justify-between" style="margin-bottom:10px">
                <span class="badge badge-purple">Questão ${idx + 1}</span>
                <button type="button" class="btn btn-danger btn-sm" onclick="_currentEditorQuestoes.splice(${idx},1);renderEditorQuestoes()">remover</button>
            </div>
            <div class="form-group">
                <label>Enunciado da Questão / Pergunta principal</label>
                <input type="text" value="${String(q.enunciado||'').replace(/"/g, '&quot;')}" oninput="_currentEditorQuestoes[${idx}].enunciado = this.value" onchange="_currentEditorQuestoes[${idx}].enunciado = this.value" placeholder="Qual é a capital do Brasil?">
            </div>
            <div class="form-group">
                <label>Opções de Resposta</label>
                ${(q.opcoes || []).map((opt, oIdx) => `
                    <div class="flex gap-2 items-center" style="margin-bottom:8px">
                        <div style="font-weight:800; width:22px; color:var(--primary-light)">${String.fromCharCode(65 + oIdx)})</div>
                        <input type="radio" name="correct_${q.id}" ${q.correta === oIdx ? 'checked' : ''} style="width: 24px; height: 24px; margin: 0 8px; cursor: pointer; flex-shrink: 0;" onclick="_currentEditorQuestoes[${idx}].correta = ${oIdx}; document.querySelectorAll('input[name=correct_${q.id}]').forEach((el,i)=>el.checked=(i===${oIdx}))" title="Marcar como alternativa CORRETA">
                        <input type="text" style="flex:1" value="${String(opt||'').replace(/"/g, '&quot;')}" onkeyup="_currentEditorQuestoes[${idx}].opcoes[${oIdx}] = this.value" onchange="_currentEditorQuestoes[${idx}].opcoes[${oIdx}] = this.value" oninput="_currentEditorQuestoes[${idx}].opcoes[${oIdx}] = this.value" placeholder="Digite o texto da alternativa..." autocomplete="off">
                        <button type="button" class="btn btn-danger btn-sm" style="flex-shrink:0" onclick="_currentEditorQuestoes[${idx}].opcoes.splice(${oIdx}, 1); if(_currentEditorQuestoes[${idx}].correta >= _currentEditorQuestoes[${idx}].opcoes.length) _currentEditorQuestoes[${idx}].correta = Math.max(0, _currentEditorQuestoes[${idx}].opcoes.length - 1); renderEditorQuestoes()" title="Remover alternativa">✕</button>
                    </div>
                `).join('')}
                <button type="button" class="btn btn-outline btn-sm" style="margin-top:8px" onclick="if(!_currentEditorQuestoes[${idx}].opcoes) _currentEditorQuestoes[${idx}].opcoes = []; _currentEditorQuestoes[${idx}].opcoes.push(''); renderEditorQuestoes()">+ Adicionar Nova Opção</button>
            </div>
            <div class="form-group" style="margin-top:10px">
                <label>Valor (Pontos desta questão)</label>
                <input type="number" step="0.1" value="${q.valor}" onchange="_currentEditorQuestoes[${idx}].valor = parseFloat(this.value)">
            </div>
        </div>
    `).join('');
}

async function salvarQuestionarioForm(e) {
    e.preventDefault();
    const f = e.target;
    const moduloId = document.getElementById('q-manager-modulo-id').value;
    const aulaId = document.getElementById('q-manager-aula-id').value;

    if (_currentQuestionarioId) {
        const idx = _questionarios.findIndex(q => q.id === _currentQuestionarioId);
        if (idx >= 0) {
            _questionarios[idx].titulo = f.titulo.value.trim();
            _questionarios[idx].descricao_html = document.getElementById('q-editor-html').innerHTML;
            _questionarios[idx].questoes_json = JSON.stringify(_currentEditorQuestoes);
        }
    } else {
        const novo = {
            id: genId(),
            modulo_id: moduloId,
            titulo: f.titulo.value.trim(),
            descricao_html: document.getElementById('q-editor-html').innerHTML,
            questoes_json: JSON.stringify(_currentEditorQuestoes),
            data_criacao: Date.now().toString(),
            ativo: '1',
            aula_id: aulaId
        };
        _questionarios.push(novo);
    }

    await salvarQuestionarios();
    toast('Questionário salvo com sucesso!', 'success');
    document.getElementById('modal-q-editor').classList.remove('open');
    renderQuestionariosAdmin(aulaId);
}

// ---- Lógica de Resposta (Aluno) ----
function renderQuestionariosPortal(aluno, modulos) {
    const qList = _questionarios.filter(q => q.ativo === '1');
    if (qList.length === 0) return '';

    // Filtra apenas questionários de módulos que o aluno está (ou mostra todos se for geral)
    // No portal, o aluno já está logado, então temos acesso aos dados dele.

    return `
        <div class="card" style="margin-bottom:20px; border-color: var(--primary)">
            <div style="font-weight:800; margin-bottom:16px; color: var(--primary-light); display:flex; align-items:center; gap:8px">
                <span>📝 Trabalhos e Avaliações Online</span>
            </div>
            <div style="display:flex; flex-direction:column; gap:12px">
                ${qList.map(q => {
        const mod = modulos.find(m => m.id === q.modulo_id);
        const aula = _aulas.find(a => a.id === q.aula_id);
        const dataAula = aula ? `&bull; Aula: ${fmtDate(aula.data)}` : '';
        const jaResp = _respostas.find(r => r.questionario_id === q.id && r.aluno_id === aluno.id);
        return `
                        <div class="flex justify-between items-center" style="padding:12px; background:rgba(255,255,255,0.03); border:1px solid var(--border); border-radius:var(--radius-sm)">
                            <div>
                                <div style="font-weight:600; font-size:0.953rem">${q.titulo}</div>
                                <div class="text-xs text-muted">${mod ? mod.nome : 'Geral'} ${dataAula}</div>
                            </div>
                            <div>
                                ${jaResp
                ? `<span class="badge ${jaResp.status === 'corrigido' ? 'badge-green' : 'badge-gold'}">Nota: ${jaResp.nota}</span>`
                : `<button class="btn btn-primary btn-sm" onclick="abrirQuestionarioAluno('${q.id}')">Responder</button>`
            }
                            </div>
                        </div>
                    `;
    }).join('')}
            </div>
        </div>
    `;
}

function abrirQuestionarioAluno(qId) {
    const q = _questionarios.find(x => x.id === qId);
    if (!q) return;

    const wrap = document.getElementById('portal-content');
    const questoes = JSON.parse(q.questoes_json || '[]');

    wrap.innerHTML = `
        <div style="animation: fadeUp 0.4s ease">
            <button class="btn btn-outline btn-sm" onclick="renderFrequenciaAluno(_alunoPortal)" style="margin-bottom:20px">← Voltar</button>
            <h2 style="font-weight:800; margin-bottom:8px">${q.titulo}</h2>
            <div class="card" style="margin-bottom:24px; font-size:0.9rem; line-height:1.6">
                ${q.descricao_html}
            </div>
            
            <form id="form-aluno-resposta" onsubmit="enviarRespostaAluno(event, '${q.id}')">
                ${questoes.map((quest, idx) => `
                    <div class="card" style="margin-bottom:16px">
                        <div style="font-weight:700; font-size: 1.05rem; margin-bottom:12px; color: var(--primary-light)">${idx + 1}. ${quest.enunciado}</div>
                        <div style="display:flex; flex-direction:column; gap:10px">
                            ${quest.opcoes.map((opt, oIdx) => `
                                <label style="display:flex; align-items:center; gap:12px; padding:14px; border:1px solid var(--border); border-radius:var(--radius-sm); cursor:pointer; background:rgba(255,255,255,0.02); transition: all 0.2s;" onmouseenter="this.style.background='rgba(255,255,255,0.06)'" onmouseleave="this.style.background='rgba(255,255,255,0.02)'">
                                    <input type="radio" name="q_${quest.id}" value="${oIdx}" required style="width:20px; height:20px; flex-shrink:0; cursor:pointer;" onchange="this.parentElement.parentElement.querySelectorAll('label').forEach(l=>{l.style.borderColor='var(--border)'; l.querySelector('span:last-of-type').style.fontWeight='normal'}); this.parentElement.style.borderColor='var(--primary)'; this.parentElement.querySelector('span:last-of-type').style.fontWeight='bold'">
                                    <span style="font-weight:800; font-size:1rem; color:var(--text2); min-width: 24px;">${String.fromCharCode(65 + oIdx)})</span>
                                    <span style="font-size:0.95rem; flex:1; transition: font-weight 0.2s;">${opt}</span>
                                </label>
                            `).join('')}
                        </div>
                    </div>
                `).join('')}
                <button type="submit" class="btn btn-primary w-full" style="padding:16px; font-weight:700; margin-top:20px">🚀 Finalizar e Enviar Trabalho</button>
            </form>
        </div>
    `;
    window.scrollTo(0, 0);
}

async function enviarRespostaAluno(e, qId) {
    e.preventDefault();
    const q = _questionarios.find(x => x.id === qId);
    if (!q) return;

    const btn = e.target.querySelector('button');
    btn.disabled = true; btn.textContent = '⏳ Enviando...';

    const questoes = JSON.parse(q.questoes_json || '[]');
    const form = new FormData(e.target);
    const respMap = {};
    let notaAuto = 0;

    questoes.forEach(quest => {
        const resp = form.get(`q_${quest.id}`);
        respMap[quest.id] = resp;
        if (parseInt(resp) === quest.correta) {
            notaAuto += quest.valor;
        }
    });

    const novaResp = {
        id: genId(),
        questionario_id: qId,
        aluno_id: _alunoPortal.id,
        aluno_nome: _alunoPortal.nome,
        respostas_json: JSON.stringify(respMap),
        nota: notaAuto.toFixed(1),
        data_envio: Date.now().toString(),
        status: 'corrigido' // Como é múltipla escolha, já corrige na hora
    };

    _respostas.push(novaResp);
    await salvarRespostas();

    alert(`Parabéns! Trabalho enviado com sucesso.\nSua nota automática: ${notaAuto.toFixed(1)}`);
    renderFrequenciaAluno(_alunoPortal);
}

// ---- Notas/Correção (Admin) ----
function verRespostasQuest(qId) {
    _currentReportQId = qId;
    const q = _questionarios.find(x => x.id === qId);
    const resps = _respostas.filter(r => r.questionario_id === qId);

    const wrap = document.getElementById('q-respost-lista');
    document.getElementById('q-respost-title').textContent = `Resultados: ${q.titulo}`;
    
    // Toggle Report Button
    const btnRelatorio = document.getElementById('btn-q-relatorio');
    if (btnRelatorio) btnRelatorio.style.display = resps.length > 0 ? '' : 'none';

    if (resps.length === 0) {
        wrap.innerHTML = `<div class="text-center text-muted" style="padding:40px">Nenhum aluno respondeu ainda.</div>`;
    } else {
        wrap.innerHTML = `
            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Aluno</th>
                            <th style="text-align:center">Data de Envio</th>
                            <th style="text-align:center">Nota Atual</th>
                            <th style="text-align:center">Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${resps.map(r => `
                            <tr>
                                <td><div style="font-weight:600">${r.aluno_nome}</div></td>
                                <td style="text-align:center" class="text-xs text-muted">${new Date(parseInt(r.data_envio)).toLocaleString()}</td>
                                <td style="text-align:center">
                                    <div class="flex items-center justify-center gap-2">
                                        <input type="number" step="0.1" value="${r.nota}" style="width:70px; text-align:center; padding: 4px;" onchange="atribuirNotaManual('${r.id}', this.value)">
                                        <span class="badge ${parseFloat(r.nota) >= 6 ? 'badge-green' : 'badge-red'}">${r.nota}</span>
                                    </div>
                                </td>
                                <td style="text-align:center">
                                    <button class="btn btn-danger btn-sm" onclick="excluirRespostaAluno('${r.id}')">
                                        🗑️ Excluir Resposta
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    document.getElementById('modal-q-respostas').classList.add('open');
}

async function atribuirNotaManual(respId, novaNota) {
    const idx = _respostas.findIndex(r => r.id === respId);
    if (idx < 0) return;

    _respostas[idx].nota = parseFloat(novaNota).toFixed(1);
    _respostas[idx].status = 'corrigido';

    try {
        await salvarRespostas();
        toast('Nota atualizada!', 'success');
    } catch (e) { toast('Erro ao salvar: ' + e.message, 'error'); }
}

async function excluirRespostaAluno(respId) {
    if (!confirm('Deseja excluir permanentemente a resposta deste aluno? Isso permitirá que ele responda novamente ao questionário.')) return;
    const idx = _respostas.findIndex(r => r.id === respId);
    if (idx < 0) return;

    const qId = _respostas[idx].questionario_id;
    _respostas.splice(idx, 1);

    try {
        await salvarRespostas();
        toast('Resposta excluída com sucesso!', 'success');
        verRespostasQuest(qId);
    } catch (e) {
        toast('Erro ao excluir resposta: ' + e.message, 'error');
    }
}

async function excluirQuest(id) {
    if (!confirm('Deseja excluir este trabalho permanentemente?')) return;
    _questionarios = _questionarios.filter(q => q.id !== id);
    await salvarQuestionarios();
    toast('Excluído.', 'success');
    renderQuestionariosAdmin(document.getElementById('q-manager-aula-id').value);
}

function abrirRelatorioTrabalho() {
    if (!_currentReportQId) return;
    const q = _questionarios.find(x => x.id === _currentReportQId);
    if (!q) return;

    const resps = _respostas.filter(r => r.questionario_id === _currentReportQId);
    const questoes = JSON.parse(q.questoes_json || '[]');
    
    let html = `
        <html>
        <head>
            <title>Relatório: ${q.titulo}</title>
            <style>
                body { font-family: Arial, sans-serif; background: #f8f9fa; color: #333; padding: 20px; }
                h1, h2, h3 { color: #5a3fcf; margin-top: 20px; }
                .card { background: #fff; padding: 20px; border-radius: 8px; border: 1px solid #ddd; margin-bottom: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.05); }
                .table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 0.95rem; }
                .table th, .table td { padding: 10px 14px; border: 1px solid #eee; text-align: left; }
                .table th { background: #f4f6f8; font-weight: bold; }
                .badge { padding: 4px 8px; border-radius: 4px; font-weight: bold; font-size: 0.85rem; }
                .bg-green { background: #e6f4ea; color: #1e8e3e; }
                .bg-red { background: #fce8e6; color: #d93025; }
                .text-center { text-align: center; }
                @media print { body { padding: 0; background: #fff; } .card { box-shadow: none; border: none; padding: 10px 0; border-bottom: 1px solid #eee; } .no-print { display: none !important; } }
            </style>
        </head>
        <body>
            <div class="card">
                <h2>📊 Relatório de Desempenho - Trabalho/Avaliação</h2>
                <p><strong>Trabalho:</strong> ${q.titulo}</p>
                <p><strong>Total de Alunos (Respostas):</strong> ${resps.length}</p>
            </div>
    `;

    // Estatísticas da Turma por Questão
    html += `<div class="card"><h3>Desempenho da Turma por Questão</h3><table class="table">
        <thead><tr><th>Questão</th><th>Enunciado da Pergunta</th><th>Taxa de Acerto</th></tr></thead><tbody>`;
    
    questoes.forEach((quest, idx) => {
        let acertos = 0;
        resps.forEach(r => {
            const mapResp = JSON.parse(r.respostas_json || '{}');
            if (parseInt(mapResp[quest.id]) === quest.correta) acertos++;
        });
        const taxa = resps.length > 0 ? ((acertos / resps.length) * 100).toFixed(1) : 0;
        html += `<tr>
            <td class="text-center"><strong>${idx + 1}</strong></td>
            <td>${quest.enunciado || '<em>(Sem Enunciado)</em>'}</td>
            <td class="text-center"><span class="badge ${taxa >= 60 ? 'bg-green' : 'bg-red'}">${taxa}%</span> <br><small>(${acertos}/${resps.length} alunos)</small></td>
        </tr>`;
    });
    html += `</tbody></table></div>`;

    // Desempenho Individual dos Alunos
    html += `<div class="card"><h3>Desempenho Individual por Aluno</h3><table class="table">
        <thead><tr><th>Aluno</th><th>Nota Final</th><th>Detalhes (Acertos/Erros nas Questões)</th></tr></thead><tbody>`;

    resps.sort((a,b) => a.aluno_nome.localeCompare(b.aluno_nome)).forEach(r => {
        const mapResp = JSON.parse(r.respostas_json || '{}');
        const detalhesArray = questoes.map((quest, idx) => {
            const acertou = parseInt(mapResp[quest.id]) === quest.correta;
            return `<span style="display:inline-block; margin-right:8px; font-weight: bold; color: ${acertou ? '#1e8e3e' : '#d93025'}" title="Questão ${idx+1}">Q${idx+1}: ${acertou ? '✔' : '✘'}</span>`;
        });

        html += `<tr>
            <td><strong>${r.aluno_nome}</strong></td>
            <td class="text-center"><span class="badge ${parseFloat(r.nota) >= 6 ? 'bg-green' : 'bg-red'}">${r.nota}</span></td>
            <td>${detalhesArray.join('')}</td>
        </tr>`;
    });

    html += `</tbody></table></div>`;
    html += `
        <div class="no-print" style="text-align:center; padding: 20px;">
            <button onclick="window.print()" style="padding: 12px 24px; font-size: 16px; font-weight: bold; cursor:pointer; background:#5a3fcf; color: white; border: none; border-radius: 4px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">🖨️ Imprimir / Salvar em PDF</button>
        </div>
    </body></html>`;

    const printWin = window.open('', '_blank');
    if(printWin) {
        printWin.document.write(html);
        printWin.document.close();
    } else {
        alert('O bloqueador de pop-ups impediu a abertura do relatório. Permita os pop-ups e tente novamente.');
    }
}

// ---- Editor Toolbar Helpers ----
function execCmd(command, value = null) {
    document.execCommand(command, false, value);
}

function promptInsertImage() {
    const url = prompt('Cole o link (URL) da imagem:');
    if (url) execCmd('insertImage', url);
}

function promptInsertVideo() {
    const url = prompt('Cole o link do vídeo (YouTube/Vimeo Embed):');
    if (url) {
        const html = `<div class="video-container" contenteditable="false"><iframe src="${url}" frameborder="0" allowfullscreen></iframe></div><p><br></p>`;
        execCmd('insertHTML', html);
    }
}

// Globalizar funções
window.openQuestaoManager = openQuestaoManager;
window.renderQuestionariosAdmin = renderQuestionariosAdmin;
window.novoQuestionario = novoQuestionario;
window.editarQuestionario = editarQuestionario;
window.addQuestaoEditor = addQuestaoEditor;
window.salvarQuestionarioForm = salvarQuestionarioForm;
window.renderQuestionariosPortal = renderQuestionariosPortal;
window.abrirQuestionarioAluno = abrirQuestionarioAluno;
window.enviarRespostaAluno = enviarRespostaAluno;
window.verRespostasQuest = verRespostasQuest;
window.atribuirNotaManual = atribuirNotaManual;
window.excluirRespostaAluno = excluirRespostaAluno;
window.excluirQuest = excluirQuest;
window.abrirRelatorioTrabalho = abrirRelatorioTrabalho;
window.execCmd = execCmd;
window.promptInsertImage = promptInsertImage;
window.promptInsertVideo = promptInsertVideo;
