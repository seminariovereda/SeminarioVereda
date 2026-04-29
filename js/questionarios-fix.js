// ============================================================
// questionarios-fix.js — Correções e Novas Funcionalidades
// Adiciona: campo observação visível, geração PDF, compartilhamento
// ============================================================

/**
 * Salvar observação do professor (separada da nota)
 */
async function salvarObservacaoProfessor(respId, observacao) {
    const idx = _respostas.findIndex(r => r.id === respId);
    if (idx < 0) return;

    _respostas[idx].observacao_professor = observacao;

    try {
        await sbUpdate('respostas.csv', respId, { observacao_professor: observacao });
        toast('Observação salva!', 'success');
    } catch (e) {
        toast('Erro ao salvar: ' + e.message, 'error');
    }
}
window.salvarObservacaoProfessor = salvarObservacaoProfessor;

/**
 * Gerar PDF com enunciado, resposta do aluno, nota e observação do professor
 */
async function gerarPDFRespostaAluno(respId) {
    const r = _respostas.find(x => x.id === respId);
    if (!r) return;
    const q = _questionarios.find(x => x.id === r.questionario_id);
    if (!q) return;

    // Obter dados do módulo
    let moduloNome = '';
    let professorNome = '';
    if (typeof _modulos !== 'undefined' && _modulos.length > 0) {
        const mod = _modulos.find(m => m.id === q.modulo_id);
        if (mod) {
            moduloNome = mod.nome;
            professorNome = mod.professor || '';
        }
    }

    // Obter dados da aula
    let aulaData = '';
    if (typeof _aulas !== 'undefined' && _aulas.length > 0) {
        const aula = _aulas.find(a => a.id === q.aula_id);
        if (aula) {
            aulaData = fmtDate(aula.data);
        }
    }

    const questoes = JSON.parse(q.questoes_json || '[]');
    const mapResp = JSON.parse(r.respostas_json || '{}');

    // Calcular nota total
    let notaTotal = parseFloat(r.nota) || 0;
    questoes.forEach(quest => {
        if (!['dissertativa', 'resposta_curta', 'estudo_caso'].includes(quest.tipo)) {
            notaTotal += (parseFloat(quest.valor || 0) * avaliarQuestao(quest, mapResp));
        }
    });

    // Criar conteúdo HTML para PDF
    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Resultado - ${q.titulo}</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #333; padding: 20px; }
        .container { max-width: 800px; margin: 0 auto; }
        .header { text-align: center; border-bottom: 3px solid #5a3fcf; padding-bottom: 20px; margin-bottom: 30px; }
        .header h1 { color: #5a3fcf; font-size: 1.8rem; margin-bottom: 10px; }
        .header .subtitle { color: #666; font-size: 1rem; }
        .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 30px; }
        .info-item { background: #f5f5f5; padding: 12px; border-radius: 8px; }
        .info-item label { font-size: 0.8rem; color: #666; display: block; }
        .info-item span { font-weight: 600; font-size: 1rem; }
        .nota-box { background: linear-gradient(135deg, #5a3fcf, #7c5cff); color: white; padding: 25px; border-radius: 12px; text-align: center; margin-bottom: 30px; }
        .nota-box .label { font-size: 0.9rem; opacity: 0.9; }
        .nota-box .value { font-size: 3rem; font-weight: bold; }
        .nota-box .max { font-size: 1.2rem; opacity: 0.8; }
        .observacao-box { background: #fff3cd; border: 2px solid #ffc107; border-radius: 8px; padding: 20px; margin-bottom: 30px; }
        .observacao-box h3 { color: #856404; margin-bottom: 10px; }
        .questao { margin-bottom: 25px; border: 1px solid #e0e0e0; border-radius: 10px; padding: 20px; page-break-inside: avoid; }
        .questao-header { display: flex; gap: 12px; margin-bottom: 15px; }
        .questao-num { background: #5a3fcf; color: white; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; flex-shrink: 0; }
        .questao-enunciado { font-weight: 600; font-size: 1.05rem; flex: 1; }
        .questao-valor { background: #e8e8e8; padding: 4px 10px; border-radius: 4px; font-size: 0.85rem; }
        .resposta-aluno { background: #f8f9fa; padding: 15px; border-radius: 8px; border-left: 4px solid #5a3fcf; margin-top: 10px; }
        .resposta-label { font-size: 0.85rem; color: #666; margin-bottom: 5px; }
        .resposta-texto { white-space: pre-wrap; }
        .feedback { margin-top: 10px; font-weight: 600; }
        .feedback.correto { color: #28a745; }
        .feedback.incorreto { color: #dc3545; }
        .feedback.pendente { color: #ffc107; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e0e0e0; text-align: center; color: #666; font-size: 0.85rem; }
        @media print {
            body { padding: 0; }
            .questao { border: 1px solid #ccc; }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>${q.titulo}</h1>
            <p class="subtitle">Seminário Veredas - Resultado do Trabalho</p>
        </div>

        <div class="info-grid">
            <div class="info-item">
                <label>Aluno</label>
                <span>${r.aluno_nome}</span>
            </div>
            <div class="info-item">
                <label>Módulo</label>
                <span>${moduloNome || 'Não informado'}</span>
            </div>
            <div class="info-item">
                <label>Professor</label>
                <span>${professorNome || 'Não informado'}</span>
            </div>
            <div class="info-item">
                <label>Data da Aula</label>
                <span>${aulaData || 'Não informada'}</span>
            </div>
            <div class="info-item">
                <label>Data de Envio</label>
                <span>${new Date(parseInt(r.data_envio)).toLocaleString('pt-BR')}</span>
            </div>
            <div class="info-item">
                <label>Status</label>
                <span>${r.status === 'corrigido' ? 'Corrigido' : 'Pendente'}</span>
            </div>
        </div>

        <div class="nota-box">
            <div class="label">Nota Final</div>
            <div class="value">${parseFloat(r.nota).toFixed(1)}</div>
            <div class="max">de ${calcularNotaMaxima(questoes)} pontos</div>
        </div>

        ${r.observacao_professor ? `
        <div class="observacao-box">
            <h3>Observação do Professor</h3>
            <p>${r.observacao_professor}</p>
        </div>
        ` : ''}

        <h2 style="margin-bottom: 20px; color: #5a3fcf;">Questões e Respostas</h2>

        ${questoes.map((quest, idx) => {
        const respAluno = formatarResposta(quest, mapResp);
        const acertou = verificarSeCorreto(quest, mapResp);
        const isManual = ['dissertativa', 'resposta_curta', 'estudo_caso'].includes(quest.tipo);

        let feedbackClass = 'pendente';
        let feedbackText = 'Aguardando correção';
        if (!isManual) {
            feedbackClass = acertou ? 'correto' : 'incorreto';
            feedbackText = acertou ? 'Resposta Correta' : 'Resposta Incorreta';
        }

        return `
            <div class="questao">
                <div class="questao-header">
                    <span class="questao-num">${idx + 1}</span>
                    <span class="questao-enunciado">${quest.enunciado || '(Sem enunciado)'}</span>
                    <span class="questao-valor">${quest.valor || 0} pts</span>
                </div>
                <div class="resposta-aluno">
                    <div class="resposta-label">Sua Resposta:</div>
                    <div class="resposta-texto">${respAluno}</div>
                </div>
                <div class="feedback ${feedbackClass}">${feedbackText}</div>
            </div>
            `;
    }).join('')}

        <div class="footer">
            <p>Documento gerado automaticamente pelo Sistema Seminário Veredas</p>
            <p>Gerado em: ${new Date().toLocaleString('pt-BR')}</p>
        </div>
    </div>
</body>
</html>
    `;

    // Abrir janela para impressão/salvamento
    const win = window.open('', '_blank');
    if (win) {
        win.document.write(htmlContent);
        win.document.close();
    } else {
        alert('Bloqueador de pop-ups ativo. Permita pop-ups para gerar o PDF.');
    }
}
window.gerarPDFRespostaAluno = gerarPDFRespostaAluno;

/**
 * Calcular nota máxima possível
 */
function calcularNotaMaxima(questoes) {
    return questoes.reduce((sum, q) => sum + parseFloat(q.valor || 0), 0).toFixed(1);
}

/**
 * Compartilhar via WhatsApp
 */
function compartilharWhatsApp(respId) {
    const r = _respostas.find(x => x.id === respId);
    if (!r) return;
    const q = _questionarios.find(x => x.id === r.questionario_id);
    if (!q) return;

    let moduloNome = '';
    if (typeof _modulos !== 'undefined' && _modulos.length > 0) {
        const mod = _modulos.find(m => m.id === q.modulo_id);
        if (mod) moduloNome = mod.nome;
    }

    const texto = `📚 *Resultado do Trabalho - Seminário Veredas*

🏷️ *Título:* ${q.titulo}
📖 *Módulo:* ${moduloNome}
👤 *Aluno:* ${r.aluno_nome}
📅 *Data:* ${new Date(parseInt(r.data_envio)).toLocaleDateString('pt-BR')}

⭐ *Nota:* ${r.nota}

${r.observacao_professor ? `💬 *Observação do Professor:*\n${r.observacao_professor}` : ''}

_Compartilhado via Sistema Seminário Veredas_`;

    const url = `https://wa.me/?text=${encodeURIComponent(texto)}`;
    window.open(url, '_blank');
}
window.compartilharWhatsApp = compartilharWhatsApp;

/**
 * Compartilhar via Email
 */
function compartilharEmail(respId) {
    const r = _respostas.find(x => x.id === respId);
    if (!r) return;
    const q = _questionarios.find(x => x.id === r.questionario_id);
    if (!q) return;

    let moduloNome = '';
    if (typeof _modulos !== 'undefined' && _modulos.length > 0) {
        const mod = _modulos.find(m => m.id === q.modulo_id);
        if (mod) moduloNome = mod.nome;
    }

    const assunto = `Resultado do Trabalho - ${q.titulo}`;
    const corpo = `
<html>
<body style="font-family: Arial, sans-serif; line-height: 1.6;">
    <h2 style="color: #5a3fcf;">Resultado do Trabalho - Seminário Veredas</h2>
    
    <table style="border-collapse: collapse; margin: 20px 0;">
        <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Título:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${q.titulo}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Módulo:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${moduloNome}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Aluno:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${r.aluno_nome}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Data:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${new Date(parseInt(r.data_envio)).toLocaleString('pt-BR')}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Nota:</strong></td><td style="padding: 8px; border: 1px solid #ddd; font-size: 1.5em; font-weight: bold; color: #5a3fcf;">${r.nota}</td></tr>
    </table>
    
    ${r.observacao_professor ? `
    <div style="background: #fff3cd; padding: 15px; border-radius: 8px; margin: 20px 0;">
        <strong>Observação do Professor:</strong><br>
        ${r.observacao_professor}
    </div>
    ` : ''}
    
    <p style="color: #666; font-size: 0.9em;">
        Compartilhado via Sistema Seminário Veredas
    </p>
</body>
</html>
    `;

    const url = `mailto:?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
    window.location.href = url;
}
window.compartilharEmail = compartilharEmail;

/**
 * Função auxiliar para formatar resposta (copiada de questionarios.js)
 */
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
            result = result.replace('__', `<strong>${r}</strong>`);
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

/**
 * Função auxiliar para verificar se acertou (copiada de questionarios.js)
 */
function verificarSeCorreto(quest, mapResp) {
    return avaliarQuestao(quest, mapResp) === 1;
}

// Sobrescrever a função atribuirNotaManual para não usar prompt
const originalAtribuirNotaManual = window.atribuirNotaManual;
window.atribuirNotaManual = async function (respId, novaNota, obsProfessor = null) {
    const idx = _respostas.findIndex(r => r.id === respId);
    if (idx < 0) return;

    const notaVal = parseFloat(novaNota || 0).toFixed(1);
    _respostas[idx].nota = notaVal;
    _respostas[idx].status = 'corrigido';

    // Se obsProfessor não foi passado, tenta ler do input no DOM
    if (obsProfessor !== null) {
        _respostas[idx].observacao_professor = obsProfessor;
    } else {
        const obsInput = document.getElementById('obs_' + respId);
        if (obsInput) _respostas[idx].observacao_professor = obsInput.value.trim();
    }

    try {
        const updateData = {
            nota: notaVal,
            status: 'corrigido'
        };
        if (_respostas[idx].observacao_professor) {
            updateData.observacao_professor = _respostas[idx].observacao_professor;
        }
        await sbUpdate('respostas.csv', respId, updateData);
        toast('Nota e observação salvas!', 'success');
    } catch (e) {
        toast('Erro ao salvar: ' + e.message, 'error');
    }
};

console.log('[questionarios-fix] Correções carregadas com sucesso!');
