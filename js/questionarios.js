// ============================================================
// questionarios.js — Trabalhos e Questionários Online (Supabase)
// ============================================================

let _questionarios = [];
let _respostas = [];
let _q_presencas = []; // Presenças para registrar automaticamente
let _currentQuestionarioId = null;
let _currentReportQId = null;

// ---- Data Layer ----
async function carregarQuestionarios(refresh = false) {
    try {
        _questionarios = await ghRawGet('questionarios.csv');
    } catch { _questionarios = []; }
    return _questionarios;
}

async function carregarRespostas(refresh = false) {
    try {
        _respostas = await ghRawGet('respostas.csv');
    } catch { _respostas = []; }
    return _respostas;
}

async function carregarPresencas(refresh = false) {
    try {
        _presencas = await ghRawGet('presencas.csv');
    } catch { _presencas = []; }
    return _presencas;
}

async function salvarQuestionarios() {
    await ghWriteFile('questionarios.csv', _questionarios, 'Atualização de questionários');
}

async function salvarRespostas() {
    await ghWriteFile('respostas.csv', _respostas, 'Atualização de respostas/notas');
}

// ---- Editor (Admin) ----
let _currentEditorQuestoes = [];

async function openQuestaoManager(aulaId) {
    const aula = _aulas.find(a => a.id === aulaId);
    if (!aula) return;

    // Garantir que módulos estejam carregados
    if (typeof _modulos !== 'undefined' && _modulos.length === 0) {
        try { _modulos = await ghRawGet('modulos.csv'); } catch { }
    }

    const mod = _modulos.find(m => m.id === aula.modulo_id);

    // Verificar se é professor logado e se tem acesso a este módulo
    const prof = getProfessorSession();
    if (prof) {
        const meusModulosIds = _modulos
            .filter(m => m.professor_id === prof.id || m.professor === prof.nome)
            .map(m => m.id);

        if (!meusModulosIds.includes(aula.modulo_id)) {
            toast('Você não tem acesso a este módulo.', 'error');
            return;
        }
    }

    await Promise.all([carregarQuestionarios(), carregarRespostas()]);
    document.getElementById('q-manager-title').textContent = `Trabalhos: Aula em ${fmtDate(aula.data)} (${mod ? mod.nome : 'Sem Módulo'})`;
    document.getElementById('q-manager-modulo-id').value = aula.modulo_id || '';
    document.getElementById('q-manager-aula-id').value = aulaId;
    await renderQuestionariosAdmin(aulaId, mod);
    document.getElementById('modal-q-manager').classList.add('open');
}

async function renderQuestionariosAdmin(aulaId, mod = null) {
    const lista = _questionarios.filter(q => q.aula_id === aulaId || (!q.aula_id && q.modulo_id === document.getElementById('q-manager-modulo-id').value));
    const wrap = document.getElementById('q-admin-lista');

    const prof = getProfessorSession();
    const isProfessor = !!prof;

    // Se for professor, garante que módulos estão carregados
    if (isProfessor) {
        if (typeof _modulos !== 'undefined' && _modulos.length === 0) {
            try { _modulos = await ghRawGet('modulos.csv'); } catch { }
        }
    }

    // Se for professor, verifica se o módulo é dele
    let temAcesso = !isProfessor;
    if (isProfessor && mod) {
        temAcesso = (mod.professor_id === prof.id || mod.professor === prof.nome);
    }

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
                    <div class="flex gap-2 items-center">
                        ${temAcesso ? `
                        <button class="btn btn-sm ${q.ativo === '1' ? 'btn-outline' : 'btn-primary'}" onclick="toggleQuestionarioAtivo('${q.id}')" title="${q.ativo === '1' ? 'Ocultar dos alunos' : 'Mostrar aos alunos'}">
                            ${q.ativo === '1' ? '🟢 Disponível' : '⚪ Indisponível'}
                        </button>
                        <button class="btn btn-outline btn-sm" onclick="editarQuestionario('${q.id}')">✏️</button>
                        <button class="btn btn-outline btn-sm" onclick="verRespostasQuest('${q.id}')">📝 Avaliar/Aluno
                        ` : ''}
                        ${isProfessor && temAcesso ? `<button class="btn btn-danger btn-sm" onclick="excluirQuest('${q.id}')">🗑️</button>` : ''}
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
     // f.observacao.value = q.observacao || ''; // REMOVED: observacao field no longer used in questionario
     document.getElementById('q-editor-html').innerHTML = q.descricao_html || '';

    renderEditorQuestoes();
    document.getElementById('modal-q-editor').classList.add('open');
}

function addQuestaoEditor() {
    _currentEditorQuestoes.push({
        id: genId(),
        tipo: 'multipla_escolha',
        enunciado: '',
        opcoes: ['', '', '', ''],
        correta: 0,
        valor: 1.0,
        // Campos extras para tipos específicos
        col_a: [],
        col_b: [],
        txt_lacuna: '',
        itens_ordem: []
    });
    renderEditorQuestoes();
}

function renderEditorQuestoes() {
    const wrap = document.getElementById('q-editor-questoes-list');
    wrap.innerHTML = _currentEditorQuestoes.map((q, idx) => {
        let editorEspespecifico = '';

        if (q.tipo === 'multipla_escolha' || q.tipo === 'foco_negativo') {
            editorEspespecifico = `
                <div class="form-group">
                    <label>Opções de Resposta (${q.tipo === 'foco_negativo' ? 'Marque a INCORRETA' : 'Marque a Correta'})</label>
                    ${(q.opcoes || []).map((opt, oIdx) => `
                        <div class="flex gap-2 items-center" style="margin-bottom:8px">
                            <div style="font-weight:800; width:22px; color:var(--primary-light)">${String.fromCharCode(65 + oIdx)})</div>
                            <input type="radio" name="correct_${q.id}" ${q.correta === oIdx ? 'checked' : ''} onclick="_currentEditorQuestoes[${idx}].correta = ${oIdx}; renderEditorQuestoes()">
<input type="text" style="flex:1; min-width: 300px;" value="${String(opt || '').replace(/"/g, '&quot;')}" oninput="_currentEditorQuestoes[${idx}].opcoes[${oIdx}] = this.value">
                            <button type="button" class="btn btn-danger btn-sm" onclick="_currentEditorQuestoes[${idx}].opcoes.splice(${oIdx}, 1); renderEditorQuestoes()">✕</button>
                        </div>
                    `).join('')}
                    <button type="button" class="btn btn-outline btn-sm" onclick="_currentEditorQuestoes[${idx}].opcoes.push(''); renderEditorQuestoes()">+ Adicionar Opção</button>
                </div>
            `;
        } else if (q.tipo === 'verdadeiro_falso') {
            // Garantir que q.correta seja booleano
            if (typeof q.correta === 'number') q.correta = (q.correta === 0);
            editorEspespecifico = `
                <div class="form-group">
                    <label>Resposta Correta:</label>
                    <select onchange="_currentEditorQuestoes[${idx}].correta = (this.value === 'V')" style="max-width:200px">
                        <option value="V" ${q.correta === true ? 'selected' : ''}>Verdadeiro / Certo</option>
                        <option value="F" ${q.correta === false ? 'selected' : ''}>Falso / Errado</option>
                    </select>
                </div>
            `;
        } else if (q.tipo === 'associacao') {
            editorEspespecifico = `
                <div class="grid-2 gap-4">
                    <div>
                        <label>Coluna A (Termos)</label>
                        ${(q.col_a || []).map((a, ai) => `<input type="text" style="margin-bottom:5px" value="${a}" oninput="_currentEditorQuestoes[${idx}].col_a[${ai}] = this.value">`).join('')}
                        <button type="button" class="btn btn-outline btn-sm w-full" onclick="_currentEditorQuestoes[${idx}].col_a.push(''); _currentEditorQuestoes[${idx}].col_b.push(''); renderEditorQuestoes()">+ Linha</button>
                    </div>
                    <div>
                        <label>Coluna B (Definições correspondentes)</label>
                        ${(q.col_b || []).map((b, bi) => `<input type="text" style="margin-bottom:5px" value="${b}" oninput="_currentEditorQuestoes[${idx}].col_b[${bi}] = this.value">`).join('')}
                    </div>
                </div>
                <div class="text-xs text-muted mt-2">Dica: O sistema embaralhará a Coluna B para o aluno. O índice da linha na Coluna A deve corresponder ao mesmo índice na Coluna B aqui no editor.</div>
            `;
        } else if (q.tipo === 'completamento') {
            editorEspespecifico = `
                <div class="form-group">
                    <label>Texto com Lacunas (Use __ para cada lacuna)</label>
                    <textarea oninput="_currentEditorQuestoes[${idx}].txt_lacuna = this.value" placeholder="O céu é __ e o mar é __.">${q.txt_lacuna || ''}</textarea>
                    <label class="mt-2">Respostas esperadas (separe por vírgula):</label>
                    <input type="text" value="${(q.opcoes || []).join(', ')}" oninput="_currentEditorQuestoes[${idx}].opcoes = this.value.split(',').map(s=>s.trim())" placeholder="azul, salgado">
                </div>
            `;
        } else if (q.tipo === 'ordenacao') {
            editorEspespecifico = `
                <div class="form-group">
                    <label>Itens na Ordem CORRETA:</label>
                    ${(q.itens_ordem || []).map((it, ii) => `
                        <div class="flex gap-2 mb-1">
                             <span class="badge badge-outline">${ii + 1}</span>
                             <input type="text" value="${it}" oninput="_currentEditorQuestoes[${idx}].itens_ordem[${ii}] = this.value">
                             <button type="button" class="btn btn-danger btn-sm" onclick="_currentEditorQuestoes[${idx}].itens_ordem.splice(${ii},1); renderEditorQuestoes()">✕</button>
                        </div>
                    `).join('')}
                    <button type="button" class="btn btn-outline btn-sm" onclick="_currentEditorQuestoes[${idx}].itens_ordem.push(''); renderEditorQuestoes()">+ Adicionar Item</button>
                </div>
            `;
        } else if (q.tipo === 'assercao_razao') {
            editorEspespecifico = `
                <div class="form-group">
                    <label>Asserção (Primeira Parte)</label>
                    <input type="text" value="${q.assercao || ''}" oninput="_currentEditorQuestoes[${idx}].assercao = this.value">
                    <label class="mt-2">Razão (Porquê / Justificativa)</label>
                    <input type="text" value="${q.razao || ''}" oninput="_currentEditorQuestoes[${idx}].razao = this.value">
                    <label class="mt-2">Relação Correta:</label>
                    <select onchange="_currentEditorQuestoes[${idx}].correta = parseInt(this.value)">
                        <option value="0" ${q.correta === 0 ? 'selected' : ''}>As duas são verdadeiras e a 2ª justifica a 1ª</option>
                        <option value="1" ${q.correta === 1 ? 'selected' : ''}>As duas são verdadeiras, mas a 2ª NÃO justifica a 1ª</option>
                        <option value="2" ${q.correta === 2 ? 'selected' : ''}>A 1ª é verdadeira, mas a 2ª é falsa</option>
                        <option value="3" ${q.correta === 3 ? 'selected' : ''}>A 1ª é falsa, mas a 2ª é verdadeira</option>
                        <option value="4" ${q.correta === 4 ? 'selected' : ''}>As duas são falsas</option>
                    </select>
                </div>
            `;
        } else if (q.tipo === 'dissertativa' || q.tipo === 'resposta_curta' || q.tipo === 'estudo_caso') {
            editorEspespecifico = `
                <div class="form-group">
                    <label>Observação para esta questão (dica ao aluno):</label>
                    <input type="text" value="${q.observacao_questao || ''}" oninput="_currentEditorQuestoes[${idx}].observacao_questao = this.value" placeholder="Dica ou observação específica...">
                </div>
                <div class="text-muted text-sm italic">Este tipo de questão exige correção manual do professor.</div>
            `;
        }

        return `
        <div class="card" style="margin-top:10px; background: rgba(0,0,0,0.1); border-left: 5px solid var(--primary)">
            <div class="flex justify-between" style="margin-bottom:10px">
                <span class="badge badge-purple">Questão ${idx + 1}</span>
                <div class="flex gap-2">
                    <select class="btn-sm" style="background:var(--bg2); color:white; border:1px solid var(--border)" onchange="_currentEditorQuestoes[${idx}].tipo = this.value; renderEditorQuestoes()">
                        <optgroup label="Objetivas">
                            <option value="multipla_escolha" ${q.tipo === 'multipla_escolha' ? 'selected' : ''}>Múltipla Escolha</option>
                            <option value="verdadeiro_falso" ${q.tipo === 'verdadeiro_falso' ? 'selected' : ''}>Verdadeiro ou Falso</option>
                            <option value="associacao" ${q.tipo === 'associacao' ? 'selected' : ''}>Associação / Colunas</option>
                            <option value="completamento" ${q.tipo === 'completamento' ? 'selected' : ''}>Completar Lacunas</option>
                            <option value="ordenacao" ${q.tipo === 'ordenacao' ? 'selected' : ''}>Ordenação / Seriação</option>
                            <option value="foco_negativo" ${q.tipo === 'foco_negativo' ? 'selected' : ''}>Foco Negativo (Incorreta)</option>
                            <option value="assercao_razao" ${q.tipo === 'assercao_razao' ? 'selected' : ''}>Asserção e Razão</option>
                        </optgroup>
                        <optgroup label="Discursivas">
                            <option value="dissertativa" ${q.tipo === 'dissertativa' ? 'selected' : ''}>Dissertativa / Redação</option>
                            <option value="resposta_curta" ${q.tipo === 'resposta_curta' ? 'selected' : ''}>Resposta Curta</option>
                            <option value="estudo_caso" ${q.tipo === 'estudo_caso' ? 'selected' : ''}>Estudo de Caso / Análise</option>
                        </optgroup>
                    </select>
                    <button type="button" class="btn btn-danger btn-sm" onclick="_currentEditorQuestoes.splice(${idx},1);renderEditorQuestoes()">remover</button>
                </div>
            </div>
            <div class="form-group">
                <label>Enunciado / Pergunta Principal</label>
                <textarea rows="2" oninput="_currentEditorQuestoes[${idx}].enunciado = this.value" placeholder="Qual é...">${q.enunciado || ''}</textarea>
            </div>
            ${editorEspespecifico}
            <div class="form-group" style="margin-top:10px">
                <label>Valor (Pontos)</label>
                <input type="number" step="0.1" value="${q.valor || 0}" onchange="_currentEditorQuestoes[${idx}].valor = parseFloat(this.value)">
            </div>
        </div>
    `;
    }).join('');
}

async function salvarQuestionarioForm(e) {
    e.preventDefault();
    try {
        const f = e.target;
        const moduloId = document.getElementById('q-manager-modulo-id')?.value || '';
        const aulaId = document.getElementById('q-manager-aula-id')?.value || '';

        if (!f.titulo.value.trim()) {
            toast('O título do trabalho é obrigatório.', 'error');
            return;
        }

         const dados = {
             titulo: f.titulo.value.trim(),
             descricao_html: document.getElementById('q-editor-html').innerHTML,
             questoes_json: JSON.stringify(_currentEditorQuestoes)
         };

        if (_currentQuestionarioId) {
            const idx = _questionarios.findIndex(q => q.id === _currentQuestionarioId);
            await sbUpdate('questionarios.csv', _currentQuestionarioId, dados);
            if (idx >= 0) Object.assign(_questionarios[idx], dados);
        } else {
            const novo = {
                ...dados,
                id: genId(),
                modulo_id: moduloId,
                aula_id: aulaId,
                data_criacao: Date.now().toString(),
                ativo: '1'
            };
            await ghAppendCsvLine('questionarios.csv', novo);
            _questionarios.push(novo);
        }

        toast('Trabalho salvo com sucesso!', 'success');
        document.getElementById('modal-q-editor').classList.remove('open');
        renderQuestionariosAdmin(aulaId);
    } catch (err) {
        console.error(err);
        toast('Erro ao salvar: ' + err.message, 'error');
    }
}

/**
 * Função Central de Avaliação: Retorna um multiplicador de 0 a 1 indicando o grau de acerto.
 * Resolve anomalias de comparação entre tipos (string/number/bool).
 */
function avaliarQuestao(quest, mapResp) {
    const t = quest.tipo || 'multipla_escolha';

    try {
        if (t === 'multipla_escolha' || t === 'foco_negativo' || t === 'assercao_razao') {
            const resp = mapResp[quest.id];
            if (resp === undefined || resp === null || resp === '') return 0;
            return parseInt(resp) === parseInt(quest.correta) ? 1 : 0;
        }

        if (t === 'verdadeiro_falso') {
            const resp = mapResp[quest.id]; // 'V' ou 'F'
            if (!resp) return 0;
            // Normaliza o gabarito (pode estar como bool ou num 0/1 legado)
            let corrBool = quest.correta;
            if (typeof corrBool !== 'boolean') corrBool = (parseInt(quest.correta) === 0 || quest.correta === true || quest.correta === 'true');

            const respBool = (resp === 'V');
            return respBool === corrBool ? 1 : 0;
        }

        if (t === 'associacao') {
            let acertos = 0;
            const itens = (quest.col_a || []);
            if (itens.length === 0) return 1;
            itens.forEach((_, ai) => {
                const r = mapResp[`${quest.id}_${ai}`];
                if (r !== undefined && parseInt(r) === ai) acertos++;
            });
            return acertos / itens.length;
        }

        if (t === 'completamento') {
            let acertos = 0;
            const lacunas = (quest.opcoes || []);
            if (lacunas.length === 0) return 1;
            lacunas.forEach((g, gi) => {
                const r = (mapResp[`${quest.id}_${gi}`] || '').toLowerCase().trim();
                if (r === g.toLowerCase().trim()) acertos++;
            });
            return acertos / lacunas.length;
        }

        if (t === 'ordenacao') {
            let acertos = 0;
            const itens = (quest.itens_ordem || []);
            if (itens.length === 0) return 1;
            itens.forEach((_, ii) => {
                const r = mapResp[`${quest.id}_${ii}`];
                if (r !== undefined && parseInt(r) === ii) acertos++;
            });
            return acertos / itens.length;
        }
    } catch (e) { console.warn("Erro ao avaliar:", e); }

    return 0; // Discursivas
}

// ---- Lógica de Resposta (Portal Aluno) ----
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
                ? `<span class="badge ${jaResp.status === 'corrigido' ? 'badge-green' : 'badge-gold'}">Nota: ${jaResp.nota}</span>${jaResp.observacao_professor ? `<div class="text-xs" style="margin-top:4px; color:var(--gold)">💡 ${jaResp.observacao_professor}</div>` : ''}`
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

    // Verificar se o aluno já respondeu este questionário
    const jaResp = _respostas.find(r => r.questionario_id === qId && r.aluno_id === _alunoPortal.id);
    if (jaResp) {
        alert('Você já enviou este trabalho anteriormente!\nSua nota: ' + jaResp.nota);
        renderFrequenciaAluno(_alunoPortal);
        return;
    }

    const wrap = document.getElementById('portal-content');
    const questoes = JSON.parse(q.questoes_json || '[]');

    wrap.innerHTML = `
        <div style="animation: fadeUp 0.4s ease">
            <button class="btn btn-outline btn-sm" onclick="renderFrequenciaAluno(_alunoPortal)" style="margin-bottom:20px">← Voltar</button>
            <h2 style="font-weight:800; margin-bottom:8px">${q.titulo}</h2>
            <div class="card" style="margin-bottom:24px; font-size:0.9rem; line-height:1.6">
                ${q.descricao_html}
            </div>
             // ${q.observacao ? `<div class="card" style="background:rgba(124,92,252,0.15); border-left:4px solid var(--primary); margin-bottom:24px; padding:16px">
             //     <strong>📝 Observação:</strong> ${q.observacao}
             // </div>` : ''}
            
            <form id="form-aluno-resposta" onsubmit="enviarRespostaAluno(event, '${q.id}')">
                ${questoes.map((quest, idx) => {
        let render = '';
        const t = quest.tipo || 'multipla_escolha';

        if (t === 'multipla_escolha' || t === 'foco_negativo') {
            render = `
                <div style="display:flex; flex-direction:column; gap:10px">
                    ${quest.opcoes.map((opt, oIdx) => `
                        <label class="q-label-option">
                            <input type="radio" name="q_${quest.id}" value="${oIdx}" required>
                            <span class="q-option-abc">${String.fromCharCode(65 + oIdx)})</span>
                            <span class="q-option-text">${opt}</span>
                        </label>
                    `).join('')}
                </div>
            `;
        } else if (t === 'verdadeiro_falso') {
            render = `
                <div class="flex gap-4">
                    <label class="q-label-option flex-1"><input type="radio" name="q_${quest.id}" value="V" required> Certo / Verdadeiro</label>
                    <label class="q-label-option flex-1"><input type="radio" name="q_${quest.id}" value="F" required> Errado / Falso</label>
                </div>
            `;
        } else if (t === 'associacao') {
            const embaralhado = (quest.col_b || []).map((v, i) => ({ v, i })).sort(() => Math.random() - 0.5);
            render = `
                <div style="display:flex; flex-direction:column; gap:8px">
                    ${(quest.col_a || []).map((a, ai) => `
                        <div class="flex items-center gap-2">
                            <div class="card" style="flex:1; padding:10px; margin:0">${a}</div>
                            <div style="width:30px; text-align:center">➔</div>
                            <select name="q_${quest.id}_${ai}" style="flex:1; padding:10px; margin:0" required>
                                <option value="">Selecione...</option>
                                ${embaralhado.map(b => `<option value="${b.i}">${b.v}</option>`).join('')}
                            </select>
                        </div>
                    `).join('')}
                </div>
            `;
        } else if (t === 'completamento') {
            let i = 0;
            const tpl = (quest.txt_lacuna || '').replace(/__/g, () => `<input type="text" name="q_${quest.id}_${i++}" style="width:120px; display:inline-block; border-bottom:2px solid var(--primary); border-top:none; border-left:none; border-right:none; background:transparent" required>`);
            render = `<div class="card" style="margin:0; background:rgba(255,255,255,0.02); line-height:2">${tpl}</div>`;
        } else if (t === 'ordenacao') {
            const mista = (quest.itens_ordem || []).map((text, idx) => ({ text, idx })).sort(() => Math.random() - 0.5);
            render = `
                <div class="text-sm text-muted mb-2">Selecione a posição de cada item (1º, 2º...):</div>
                <div style="display:flex; flex-direction:column; gap:8px">
                    ${mista.map((it, mi) => `
                        <div class="flex items-center gap-2">
                            <select name="q_${quest.id}_${it.idx}" style="width:80px" required>
                                <option value="">Pos.</option>
                                ${quest.itens_ordem.map((_, pos) => `<option value="${pos}">${pos + 1}º</option>`).join('')}
                            </select>
                            <div class="card" style="flex:1; padding:10px; margin:0">${it.text}</div>
                        </div>
                    `).join('')}
                </div>
            `;
        } else if (t === 'assercao_razao') {
            render = `
                <div class="card" style="margin:0; background:rgba(0,0,0,0.1); margin-bottom:15px">
                    <p><strong>I.</strong> ${quest.assercao}</p>
                    <p style="margin:8px 0; font-weight:bold; color:var(--primary-light)">PORQUE</p>
                    <p><strong>II.</strong> ${quest.razao}</p>
                </div>
                <div style="display:flex; flex-direction:column; gap:6px">
                    <label class="q-label-option"><input type="radio" name="q_${quest.id}" value="0" required> As duas são verdadeiras e a II ajuda a explicar a I.</label>
                    <label class="q-label-option"><input type="radio" name="q_${quest.id}" value="1" required> As duas são verdadeiras, mas a II NÃO explica a I.</label>
                    <label class="q-label-option"><input type="radio" name="q_${quest.id}" value="2" required> A I é verdadeira, mas a II é falsa.</label>
                    <label class="q-label-option"><input type="radio" name="q_${quest.id}" value="3" required> A I é falsa, mas a II é verdadeira.</label>
                    <label class="q-label-option"><input type="radio" name="q_${quest.id}" value="4" required> Ambas as proposições são falsas.</label>
                </div>
            `;
        } else if (t === 'resposta_curta') {
            render = `<input type="text" name="q_${quest.id}" placeholder="Digite sua resposta curta..." required>`;
        } else if (t === 'dissertativa' || t === 'estudo_caso') {
            render = `<textarea name="q_${quest.id}" rows="6" placeholder="Desenvolva seu texto aqui..." required></textarea>
                ${quest.observacao_questao ? `<div class="text-sm" style="margin-top:8px; color:var(--gold)">💡 ${quest.observacao_questao}</div>` : ''}`;
        }

        return `
            <div class="card q-card-aluno" style="margin-bottom:16px">
                <div class="q-header-quest">
                    <span class="q-num">${idx + 1}</span>
                    <span class="q-enunciado">${quest.enunciado}</span>
                </div>
                ${render}
                ${r.observacao_professor ? `
                <div style="color: #d93025; font-size: 0.9rem; margin-top: 12px; padding: 10px; background: rgba(217,48,37,0.08); border-left: 3px solid #d93025; border-radius: 4px;">
                    <strong>🔴 Observação do Prof. ${r.corrigido_por || 'Professor'}:</strong>
                    <div style="margin-top: 4px; line-height: 1.5;">${r.observacao_professor}</div>
                </div>
                ` : ''}
            </div>
        `;
    }).join('')}
                <button type="submit" class="btn btn-primary w-full" style="padding:16px; font-weight:700; margin-top:20px">🚀 Finalizar e Enviar Trabalho</button>
            </form>
        </div>
    `;

    // Injetar estilos CSS específicos para as questões
    const style = document.getElementById('q-portal-styles') || document.createElement('style');
    style.id = 'q-portal-styles';
    style.innerHTML = `
        .q-label-option { display:flex; align-items:center; gap:12px; padding:14px; border:1px solid var(--border); border-radius:var(--radius-sm); cursor:pointer; background:rgba(255,255,255,0.02); transition: all 0.2s; }
        .q-label-option:hover { background:rgba(255,255,255,0.06); }
        .q-label-option input { width:24px; height:24px; flex-shrink:0; cursor:pointer; }
        .q-option-abc { font-weight:800; font-size:1.1rem; color:var(--text2); min-width: 28px; }
        .q-option-text { font-size:1.1rem; flex:1; }
        .q-header-quest { font-weight:700; font-size: 1.2rem; margin-bottom:12px; display:flex; gap:10px; color: var(--primary-light) }
        .q-num { background:var(--primary); color:white; width:28px; height:28px; display:flex; align-items:center; justify-content:center; border-radius:50%; font-size:0.9rem; flex-shrink:0; }
        @media(max-width:600px) {
            .q-label-option { padding: 18px 12px; gap: 8px; }
            .q-option-abc { font-size: 1.2rem; }
            .q-header-quest { font-size: 1.25rem; }
            .q-num { width: 32px; height: 32px; font-size: 1rem; }
        }
    `;
    if (!style.parentNode) document.head.appendChild(style);

    // Restaurar progresso se existir
    const saved = sessionStorage.getItem(`sv_q_prog_${_alunoPortal.id}_${qId}`);
    if (saved) {
        try {
            const respMap = JSON.parse(saved);
            const form = document.getElementById('form-aluno-resposta');
            Object.keys(respMap).forEach(key => {
                const el = form.elements[key];
                if (!el) return;
                if (el.type === 'radio') {
                    const rad = Array.from(form.querySelectorAll(`input[name="${key}"]`)).find(r => r.value === respMap[key]);
                    if (rad) rad.checked = true;
                } else {
                    el.value = respMap[key];
                }
            });
        } catch (e) { }
    }

    // Monitorar inputs para salvar progresso
    const form = document.getElementById('form-aluno-resposta');
    form.addEventListener('input', () => {
        const data = new FormData(form);
        const respMap = {};
        for (let [key, value] of data.entries()) {
            respMap[key] = value;
        }
        sessionStorage.setItem(`sv_q_prog_${_alunoPortal.id}_${qId}`, JSON.stringify(respMap));
    });

    window.scrollTo(0, 0);
}

async function enviarRespostaAluno(e, qId) {
    e.preventDefault();
    const q = _questionarios.find(x => x.id === qId);
    if (!q) return;

    // Verificar se o aluno já respondeu este questionário
    const respostaExistente = _respostas.find(r => r.questionario_id === qId && r.aluno_id === _alunoPortal.id);
    if (respostaExistente) {
        alert('Você já enviou este trabalho anteriormente!');
        renderFrequenciaAluno(_alunoPortal);
        return;
    }

    const btn = e.target.querySelector('button');
    btn.disabled = true; btn.textContent = '⏳ Enviando...';

    const questoes = JSON.parse(q.questoes_json || '[]');
    const form = new FormData(e.target);
    const respMap = {};
    let notaAuto = 0;
    let precisaCorrecaoManual = false;

    questoes.forEach(quest => {
        const t = quest.tipo || 'multipla_escolha';

        // 1. PRIMEIRO coleta todas as respostas no respMap
        if (t === 'associacao') {
            (quest.col_a || []).forEach((_, ai) => {
                const name = `q_${quest.id}_${ai}`;
                respMap[name] = form.get(name);
            });
        } else if (t === 'completamento') {
            (quest.opcoes || []).forEach((_, gi) => {
                const name = `q_${quest.id}_${gi}`;
                respMap[name] = form.get(name);
            });
        } else if (t === 'ordenacao') {
            (quest.itens_ordem || []).forEach((_, ii) => {
                const name = `q_${quest.id}_${ii}`;
                respMap[name] = form.get(name);
            });
        } else {
            respMap[quest.id] = form.get(`q_${quest.id}`);
        }

        // 2. DEPOIS avalia o acerto usando o respMap já populado
        const pctAcerto = avaliarQuestao(quest, respMap);
        const valorQuest = parseFloat(quest.valor || 0);

        // Soma nota automática
        if (!['dissertativa', 'resposta_curta', 'estudo_caso'].includes(t)) {
            notaAuto += (valorQuest * pctAcerto);
        } else {
            precisaCorrecaoManual = true;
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
        status: precisaCorrecaoManual ? 'pendente' : 'corrigido'
    };

    _respostas.push(novaResp);
    await ghAppendCsvLine('respostas.csv', novaResp);

    // Registrar presença automaticamente (para aulas não-presenciais)
    const moduloId = q.modulo_id;
    let dataAula;

    // Usa a data de CRIAÇÃO do questionário (não a data atual nem a aula)
    // Converte o timestamp de criação (data_criacao) para data YYYY-MM-DD
    if (q.data_criacao) {
        dataAula = new Date(parseInt(q.data_criacao)).toISOString().slice(0, 10);
    } else {
        dataAula = new Date().toISOString().slice(0, 10);
    }

    if (moduloId) {
        const horaAtual = new Date().toTimeString().slice(0, 5);

        // Carregar presenças mais recentes diretamente
        const presencasAtual = await ghRawGet('presencas.csv').catch(() => []);

        // Verificar se já tem presença registrada
        const jaTemPresenca = presencasAtual.some(p =>
            p.aluno_id === _alunoPortal.id &&
            p.data_aula === dataAula &&
            p.modulo_id === moduloId
        );

        if (!jaTemPresenca) {
            const novaPresenca = {
                id: genId(),
                aluno_id: _alunoPortal.id,
                data_aula: dataAula,
                hora_confirmacao: horaAtual,
                ticket_codigo: 'TRABALHO_ONLINE',
                modulo_id: moduloId
            };
            await ghAppendCsvLine('presencas.csv', novaPresenca);
        }
    }

    // Limpar progresso salvo
    sessionStorage.removeItem(`sv_q_prog_${_alunoPortal.id}_${qId}`);

    if (precisaCorrecaoManual) {
        alert(`Trabalho enviado com sucesso!\nComo há questões discursivas, o professor irá corrigir e atribuir a nota final em breve.`);
    } else {
        alert(`Parabéns! Trabalho enviado com sucesso.\nSua nota automática: ${notaAuto.toFixed(1)}`);
    }
    renderFrequenciaAluno(_alunoPortal);
}

// ---- Notas/Correção (Admin e Professor) ----
async function verRespostasQuest(qId) {
    const q = _questionarios.find(x => x.id === qId);
    if (!q) return;

    // Verificar acesso do professor - garantir que módulos estão carregados
    const prof = getProfessorSession();
    if (prof) {
        if (typeof _modulos !== 'undefined' && _modulos.length === 0) {
            try { _modulos = await ghRawGet('modulos.csv'); } catch { }
        }
        const mod = _modulos.find(m => m.id === q.modulo_id);
        if (mod && mod.professor_id !== prof.id && mod.professor !== prof.nome) {
            toast('Você não tem acesso a este trabalho.', 'error');
            return;
        }
    }

    const resps = _respostas.filter(r => r.questionario_id === qId);
    const questoes = JSON.parse(q.questoes_json || '[]');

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
                            <th style="text-align:center">Nota</th>
                            <th style="text-align:center">Observação (Feedback)</th>
                            <th style="text-align:center">Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${resps.map(r => `
                            <tr>
                                <td><div style="font-weight:600">${r.aluno_nome}</div></td>
                                <td style="text-align:center" class="text-xs text-muted">${new Date(parseInt(r.data_envio)).toLocaleString()}</td>
                                <td style="text-align:center; width: 120px">
                                    <input type="number" id="nota_${r.id}" step="0.1" value="${r.nota}" 
                                        style="width:65px; text-align:center; padding: 4px; border-radius:4px; border:1px solid var(--border); background:var(--bg2); color:white" 
                                        onchange="atribuirNotaManual('${r.id}', this.value)">
                                </td>
                                <td style="text-align:center">
                                    <input type="text" id="obs_${r.id}" placeholder="Adicionar feedback..." value="${r.observacao_professor || ''}" 
                                        style="width:100%; padding: 4px 8px; border-radius:4px; border:1px solid var(--border); background:var(--bg2); color:white; font-size:0.85rem"
                                        onchange="atribuirNotaManual('${r.id}', document.getElementById('nota_${r.id}').value, this.value)">
                                </td>
                                <td style="text-align:center">
                                    <div class="flex gap-2 justify-center">
                                        <button class="btn btn-outline btn-sm" onclick="verRespostasAluno('${r.id}')" title="Ver Respostas do Aluno">
                                            👁️ Ver
                                        </button>
                                        <button class="btn btn-outline btn-sm" onclick="imprimirProvaAluno('${r.id}')" title="Imprimir Prova">
                                            🖨️ Imprimir
                                        </button>
                                        ${!prof ? `<button class="btn btn-danger btn-sm" onclick="excluirRespostaAluno('${r.id}')" title="Excluir Resposta">🗑️</button>` : ''}
                                    </div>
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

async function atribuirNotaManual(respId, novaNota, obsProfessor = '') {
    const idx = _respostas.findIndex(r => r.id === respId);
    if (idx < 0) return;
    const prof = getProfessorSession();
    const profNome = prof ? prof.nome : 'Professor';

    _respostas[idx].nota = parseFloat(novaNota).toFixed(1);
    _respostas[idx].status = 'corrigido';
    _respostas[idx].corrigido_por = profNome;
    if (obsProfessor) _respostas[idx].observacao_professor = obsProfessor;

    try {
        const updateData = { nota, status, corrigido_por: profNome, ...(obsProfessor && { observacao_professor: obsProfessor }) };
        await sbUpdate('respostas.csv', respId, updateData);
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
        await sbDelete('respostas.csv', respId);
        _respostas.splice(idx, 1);
        toast('Resposta excluída com sucesso!', 'success');
        verRespostasQuest(qId);
    } catch (e) {
        toast('Erro ao excluir resposta: ' + e.message, 'error');
    }
}

async function excluirQuest(id) {
    if (!confirm('Deseja excluir este trabalho permanentemente?')) return;
    try {
        await sbDelete('questionarios.csv', id);
        _questionarios = _questionarios.filter(q => q.id !== id);
        toast('Excluído.', 'success');
        renderQuestionariosAdmin(document.getElementById('q-manager-aula-id').value);
    } catch (e) { toast('Erro: ' + e.message, 'error'); }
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
        let totalPontosObtidos = 0;
        resps.forEach(r => {
            const mapResp = JSON.parse(r.respostas_json || '{}');
            totalPontosObtidos += avaliarQuestao(quest, mapResp);
        });
        const taxa = resps.length > 0 ? ((totalPontosObtidos / resps.length) * 100).toFixed(1) : 0;
        html += `<tr>
            <td class="text-center"><strong>${idx + 1}</strong></td>
            <td>${quest.enunciado || '<em>(Sem Enunciado)</em>'}</td>
            <td class="text-center"><span class="badge ${taxa >= 60 ? 'bg-green' : 'bg-red'}">${taxa}%</span> <br><small>Média de Acerto</small></td>
        </tr>`;
    });
    html += `</tbody></table></div>`;

    // Desempenho Individual dos Alunos
    html += `<div class="card"><h3>Desempenho Individual por Aluno</h3><table class="table">
        <thead><tr><th>Aluno</th><th>Nota Final</th><th>Detalhes (Acertos/Erros nas Questões)</th></tr></thead><tbody>`;

    resps.sort((a, b) => a.aluno_nome.localeCompare(b.aluno_nome)).forEach(r => {
        const mapResp = JSON.parse(r.respostas_json || '{}');
        const detalhesArray = questoes.map((quest, idx) => {
            const pct = avaliarQuestao(quest, mapResp);
            const statusColor = pct === 1 ? '#1e8e3e' : pct > 0 ? '#f5c518' : '#d93025';
            const icon = pct === 1 ? '✔' : pct > 0 ? '⚠' : '✘';
            return `<span style="display:inline-block; margin-right:8px; font-weight: bold; color: ${statusColor}" title="Questão ${idx + 1}">Q${idx + 1}: ${icon}</span>`;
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
    if (printWin) {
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
window.verRespostasAluno = verRespostasAluno;
window.atribuirNotaManual = atribuirNotaManual;
window.excluirRespostaAluno = excluirRespostaAluno;
window.excluirQuest = excluirQuest;
window.abrirRelatorioTrabalho = abrirRelatorioTrabalho;
window.execCmd = execCmd;
window.promptInsertImage = promptInsertImage;
window.promptInsertVideo = promptInsertVideo;

// ---- Visualizar Respostas do Aluno (Professor) ----
function verRespostasAluno(respId) {
    const r = _respostas.find(x => x.id === respId);
    if (!r) return;

    const q = _questionarios.find(x => x.id === r.questionario_id);
    if (!q) return;

    const questoes = JSON.parse(q.questoes_json || '[]');
    const mapResp = JSON.parse(r.respostas_json || '{}');

    let html = `
        <div class="modal-content" style="max-width:800px; max-height:90vh; overflow-y:auto;">
            <div class="modal-header">
                <h3 class="modal-title">📝 Respostas de ${r.aluno_nome}</h3>
                <button class="modal-close" onclick="closeModal('modal-ver-respostas-aluno')">&times;</button>
            </div>
            <div class="modal-body" style="padding:20px;">
                <div style="margin-bottom:20px; padding:15px; background:rgba(124,92,252,0.1); border-radius:8px;">
                    <div style="font-weight:700; font-size:1.1rem;">${q.titulo}</div>
                    <div class="text-sm text-muted">Data de envio: ${new Date(parseInt(r.data_envio)).toLocaleString()}</div>
                    <div style="margin-top:10px;">
                        <span style="font-weight:600;">Nota atual: </span>
                        <input type="number" step="0.1" value="${r.nota}" style="width:70px; text-align:center; padding:4px; margin-left:10px;" onchange="atribuirNotaManual('${r.id}', this.value)">
                                        ${r.observacao_professor ? `<div class="text-xs" style="margin-top:4px; color:var(--gold)">💡 ${r.observacao_professor}</div>` : ''}
                        <span class="badge ${parseFloat(r.nota) >= 6 ? 'badge-green' : 'badge-red'}" style="margin-left:10px;">${r.nota}</span>
                    </div>
                </div>
    `;

    questoes.forEach((quest, idx) => {
        const respAluno = formatarResposta(quest, mapResp);
        const acertou = verificarSeCorreto(quest, mapResp);
        const isManual = ['dissertativa', 'resposta_curta', 'estudo_caso'].includes(quest.tipo);
        const bgColor = isManual ? 'rgba(245,197,24,0.2)' : (acertou ? 'rgba(30,142,62,0.2)' : 'rgba(217,48,37,0.2)');
        const textColor = isManual ? 'var(--gold)' : (acertou ? '#1e8e3e' : '#d93025');

        let statusClass = isManual ? 'status-pendente' : (acertou ? 'status-correto' : 'status-incorreto');
        let statusText = isManual ? '⏳ Aguardando correção' : (acertou ? '✓ Correto' : '✗ Incorreto');

        html += `
            <div class="card" style="margin-bottom:16px; border-left:4px solid var(--primary);">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
                    <div style="font-weight:700; font-size:1rem;">
                        <span style="background:var(--primary); color:white; width:28px; height:28px; display:inline-flex; align-items:center; justify-content:center; border-radius:50%; font-size:0.85rem; margin-right:8px;">${idx + 1}</span>
                        ${quest.enunciado || '(Sem enunciado)'}
                    </div>
                    <span style="font-size:0.85rem; padding:4px 8px; border-radius:4px; background:${bgColor}; color:${textColor};">
                        ${quest.valor || 0} pts
                    </span>
                </div>
                
                <div style="background:rgba(0,0,0,0.2); padding:12px; border-radius:6px; margin-bottom:10px;">
                    <div style="font-size:0.85rem; color:var(--text2); margin-bottom:6px;">📝 <strong>Resposta do Aluno:</strong></div>
                    <div style="white-space:pre-wrap; line-height:1.5;">${respAluno}</div>
                 </div>
                 
                 ${r.observacao_professor ? `
                 <div style="color: #d93025; font-size: 0.9rem; margin-top: 12px; padding: 10px; background: rgba(217,48,37,0.08); border-left: 3px solid #d93025; border-radius: 4px;">
                     <strong>🔴 Observação do Prof. ${r.corrigido_por || 'Professor'}:</strong>
                     <div style="margin-top: 4px; line-height: 1.5;">${r.observacao_professor}</div>
                 </div>
                 ` : ''}
                 
                 ${!isManual ? `
                <div style="font-size:0.9rem; color:${acertou ? '#1e8e3e' : '#d93025'};">
                    <strong>${statusText}</strong>
                    ${!acertou ? `<span style="margin-left:10px; color:#888;">(Gabarito: ${formatarGabarito(quest)})</span>` : ''}
                </div>
                ` : `
                <div style="font-size:0.9rem; color:#f5c518;">
                    <strong>${statusText}</strong>
                </div>
                `}
            </div>
        `;
    });

    html += `
            <div style="text-align:center; margin-top:20px;">
                <button class="btn btn-outline" onclick="imprimirProvaAluno('${r.id}')">🖨️ Imprimir Prova</button>
            </div>
            </div>
        </div>
    `;

    // Criar modal se não existir
    let modal = document.getElementById('modal-ver-respostas-aluno');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modal-ver-respostas-aluno';
        modal.className = 'modal-overlay';
        modal.innerHTML = html;
        document.body.appendChild(modal);
    } else {
        modal.innerHTML = html;
    }

    modal.classList.add('open');
}

async function toggleQuestionarioAtivo(id) {
    const q = _questionarios.find(x => x.id === id);
    if (!q) return;

    q.ativo = q.ativo === '1' ? '0' : '1';
    await salvarQuestionarios();
    toast(`Trabalho ${q.ativo === '1' ? 'disponível' : 'indisponível'} agora!`, 'success');

    const aulaId = document.getElementById('q-manager-aula-id').value;
    renderQuestionariosAdmin(aulaId);
}
window.toggleQuestionarioAtivo = toggleQuestionarioAtivo;

/**
 * Imprime a prova individual do aluno com suas respostas e o espelho de correção
 */
function imprimirProvaAluno(respId) {
    const r = _respostas.find(x => x.id === respId);
    if (!r) return;
    const q = _questionarios.find(x => x.id === r.questionario_id);
    if (!q) return;

    const questoes = JSON.parse(q.questoes_json || '[]');
    const mapResp = JSON.parse(r.respostas_json || '{}');

    let notaRecalculada = 0;
    questoes.forEach(quest => {
        if (!['dissertativa', 'resposta_curta', 'estudo_caso'].includes(quest.tipo)) {
            notaRecalculada += (parseFloat(quest.valor || 0) * avaliarQuestao(quest, mapResp));
        }
    });

    let html = `
        <html>
        <head>
            <title>Prova: ${r.aluno_nome} - ${q.titulo}</title>
            <style>
                body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.5; color: #333; padding: 40px; }
                .header { border-bottom: 2px solid #5a3fcf; padding-bottom: 10px; margin-bottom: 30px; display: flex; justify-content: space-between; align-items: flex-end; }
                .cabecalho-info { font-size: 0.9rem; color: #666; }
                h1 { margin: 0; color: #5a3fcf; font-size: 1.6rem; }
                .questao { margin-bottom: 25px; page-break-inside: avoid; border: 1px solid #eee; padding: 15px; border-radius: 8px; }
                .enunciado { font-weight: bold; margin-bottom: 15px; font-size: 1.1rem; display: flex; gap: 10px; }
                .q-num { background: #5a3fcf; color: white; min-width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; }
                .resposta-aluno { background: #f8f9fa; padding: 12px; border-radius: 6px; border-left: 4px solid #ddd; margin-top: 10px; }
                .feedback { margin-top: 8px; font-size: 0.85rem; font-weight: bold; }
                .correto { color: #1e8e3e; }
                .errado { color: #d93025; }
                .nota-final { font-size: 1.2rem; font-weight: bold; text-align: right; margin-top: 30px; padding-top: 15px; border-top: 1px solid #eee; }
                @media print { .no-print { display: none; } body { padding: 0; } }
            </style>
        </head>
        <body>
            <div class="header">
                <div>
                    <h1>${q.titulo}</h1>
                    <div class="cabecalho-info">
                        <strong>Aluno:</strong> ${r.aluno_nome}<br>
                        <strong>Data de envio:</strong> ${new Date(parseInt(r.data_envio)).toLocaleString()}
                    </div>
                </div>
                <div style="text-align:right">
                    <div class="nota-final">Nota: ${notaRecalculada.toFixed(1)}</div>
                </div>
            </div>

            ${questoes.map((quest, idx) => {
        const respAluno = formatarResposta(quest, mapResp);
        const acertou = verificarSeCorreto(quest, mapResp);
        const isManual = ['dissertativa', 'resposta_curta', 'estudo_caso'].includes(quest.tipo);

        let feedbackHtml = '';
        if (!isManual) {
            feedbackHtml = acertou
                ? `<div class="feedback correto">✓ Resposta Correta (${quest.valor} pts)</div>`
                : `<div class="feedback errado">✗ Resposta Incorreta (Gabarito: ${formatarGabarito(quest)})</div>`;
        } else {
            feedbackHtml = `<div class="feedback" style="color:#666">Aguardando correção manual/Avaliação do professor</div>`;
        }

        return `
                    <div class="questao">
                        <div class="enunciado">
                            <span class="q-num">${idx + 1}</span>
                            <span>${quest.enunciado}</span>
                        </div>
                        <div class="resposta-aluno">
                            <strong>Sua resposta:</strong><br>
                            <div style="margin-top:5px; white-space: pre-wrap;">${respAluno}</div>
                        </div>
                        ${feedbackHtml}
                    </div>
                `;
    }).join('')}

            <div class="no-print" style="text-align:center; margin-top:30px; padding:20px;">
                <p style="margin-bottom:15px; color:#666; font-size:0.9rem;">Salve sua prova para estudar:</p>
                <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                    <button onclick="baixarPDFProvaAluno('${respId}')" style="padding:12px 20px; background:#1e8e3e; color:white; border:none; border-radius:6px; cursor:pointer; font-weight:bold;">📥 Baixar PDF</button>
                    <button onclick="compartilharPDFProvaAluno('${respId}')" style="padding:12px 20px; background:#5a3fcf; color:white; border:none; border-radius:6px; cursor:pointer; font-weight:bold;">📤 Compartilhar</button>
                    <button onclick="window.print()" style="padding:12px 20px; background:#666; color:white; border:none; border-radius:6px; cursor:pointer; font-weight:bold;">🖨️ Imprimir</button>
                </div>
                <p style="margin-top:10px; font-size:0.8rem; color:#999;">No celular, use o botão "Baixar PDF" para salvar na galeria.</p>
            </div>
        </body>
        </html>
    `;

    const win = window.open('', '_blank');
    win.document.write(html);
    win.document.close();
}

function formatarResposta(quest, mapResp) {
    const t = quest.tipo || 'multipla_escolha';
    if (t === 'multipla_escolha' || t === 'foco_negativo' || t === 'assercao_razao') {
        const idx = parseInt(mapResp[quest.id]);
        if (isNaN(idx)) return 'Não respondida';
        if (t === 'assercao_razao') {
            const labels = [
                'As duas são verdadeiras e a II ajuda a explicar a I.',
                'As duas são verdadeiras, mas a II NÃO explica a I.',
                'A I é verdadeira, mas a II é falsa.',
                'A I é falsa, mas a II é verdadeira.',
                'Ambas as proposições são falsas.'
            ];
            return labels[idx] || 'N/A';
        }
        return `${String.fromCharCode(65 + idx)}) ${quest.opcoes[idx] || 'N/A'}`;
    }
    if (t === 'verdadeiro_falso') {
        const val = mapResp[quest.id];
        if (!val) return 'Não respondida';
        return val === 'V' ? 'Certo / Verdadeiro' : 'Errado / Falso';
    }
    if (t === 'associacao') {
        return (quest.col_a || []).map((a, ai) => {
            const rIdx = parseInt(mapResp[`${quest.id}_${ai}`]);
            const respTxt = !isNaN(rIdx) ? quest.col_b[rIdx] : 'Não selecionado';
            return `• ${a} ➔ ${respTxt}`;
        }).join('<br>');
    }
    if (t === 'completamento') {
        const lacunas = (quest.opcoes || []);
        let result = quest.txt_lacuna || '';
        lacunas.forEach((g, gi) => {
            const r = mapResp[`${quest.id}_${gi}`] || '_____';
            result = result.replace('__', `<strong style="text-decoration:underline">${r}</strong>`);
        });
        return result;
    }
    if (t === 'ordenacao') {
        const itens = (quest.itens_ordem || []);
        const ordemAluno = [];
        itens.forEach((text, ii) => {
            const pos = parseInt(mapResp[`${quest.id}_${ii}`]);
            if (!isNaN(pos)) ordemAluno[pos] = text;
        });
        return ordemAluno.map((txt, i) => `${i + 1}º: ${txt || '???'}`).join('<br>');
    }
    return mapResp[quest.id] || 'Nenhum texto informado';
}

function verificarSeCorreto(quest, mapResp) {
    return avaliarQuestao(quest, mapResp) === 1;
}

function formatarGabarito(quest) {
    const t = quest.tipo || 'multipla_escolha';
    if (t === 'multipla_escolha' || t === 'foco_negativo' || t === 'assercao_razao') {
        const idx = quest.correta;
        if (t === 'assercao_razao') return `Opção ${idx + 1}`;
        return `${String.fromCharCode(65 + idx)}) ${quest.opcoes[idx] || ''}`;
    }
    if (t === 'verdadeiro_falso') return quest.correta ? 'Verdadeiro' : 'Falso';
    if (t === 'associacao') return 'Relacionamento original';
    if (t === 'completamento') return (quest.opcoes || []).join(', ');
    if (t === 'ordenacao') return 'Ordem original';
    return '-';
}

window.imprimirProvaAluno = imprimirProvaAluno;