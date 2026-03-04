// ============================================================
// checkin.js — Portal do Aluno: Check-in + Frequência
// ============================================================

let _checkinAula = null;   // aula do dia (se existir)
let _alunoPortal = null;   // aluno identificado

// ---- Ponto de entrada: decide modo pelo hash ----
async function initPortalAluno() {
    const hash = window.location.hash;
    const matchCheckin = hash.match(/checkin\?aula=([^&]+)&codigo=([^&]+)/);
    const matchFreq = hash.match(/aluno\?id=([^&]+)/);

    if (matchCheckin) {
        // Link de aula específica (WhatsApp)
        _checkinAula = { aulaId: matchCheckin[1], codigoDia: matchCheckin[2] };
        renderPortalIdent('checkin');
    } else if (matchFreq) {
        // Link direto para frequência de um aluno (pode ser pessoal)
        renderPortalIdent('freq');
    } else {
        // Acesso genérico — mostra formulário de identificação
        renderPortalIdent('geral');
    }
}

// ---- Tela de identificação ----
function renderPortalIdent(modo) {
    const wrap = document.getElementById('portal-content');
    const titulos = {
        checkin: '📋 Confirmar Presença',
        freq: '📊 Minha Frequência',
        geral: '🕊️ Seminário Veredas'
    };
    wrap.innerHTML = `
    <div style="text-align:center;margin-bottom:24px">
      <div style="font-size:2.5rem">🕊️</div>
      <h2 class="checkin-title">${titulos[modo]}</h2>
      <p class="checkin-subtitle">Informe seu e-mail para continuar</p>
    </div>
    <div class="form-group">
      <label>E-mail cadastrado</label>
      <input type="email" id="portal-email" placeholder="seu@email.com" autocomplete="email" autofocus>
    </div>
    <button class="btn-confirm" onclick="acessarPortal('${modo}')">Continuar →</button>
  `;
}

async function acessarPortal(modo) {
    const email = (document.getElementById('portal-email')?.value || '').trim().toLowerCase();
    if (!email) { toast('Informe seu e-mail.', 'warn'); return; }

    const btn = document.querySelector('#portal-content .btn-confirm');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Verificando...'; }

    try {
        const alunoTxt = await ghRawGet('alunos.csv');
        const alunos = parseCsv(alunoTxt);
        const aluno = alunos.find(a => a.email.toLowerCase() === email);
        if (!aluno) {
            document.getElementById('portal-content').innerHTML = `
        <div class="text-center">
          <div style="font-size:2.5rem;margin-bottom:12px">😕</div>
          <div style="color:var(--danger);font-weight:600">E-mail não encontrado</div>
          <p class="text-muted text-sm" style="margin-top:8px">Peça ao responsável do curso para verificar seu cadastro.</p>
          <button class="btn btn-outline" style="margin-top:16px" onclick="renderPortalIdent('geral')">← Tentar novamente</button>
        </div>`;
            return;
        }
        _alunoPortal = aluno;
        if (modo === 'checkin') {
            await processarCheckin(aluno);
        } else {
            await renderFrequenciaAluno(aluno);
            // Se hoje tem aula, mostra botão de check-in também
            const aulaHoje = await getAulaHoje();
            if (aulaHoje) renderBotaoCheckinHoje(aulaHoje, aluno);
        }
    } catch (e) {
        toast('Erro: ' + e.message, 'error');
        if (btn) { btn.disabled = false; btn.textContent = 'Continuar →'; }
    }
}

// ---- Frequência do aluno por disciplina ----
async function renderFrequenciaAluno(aluno) {
    const wrap = document.getElementById('portal-content');
    wrap.innerHTML = `<div class="text-center text-muted" style="padding:20px">⏳ Carregando frequência...</div>`;

    const [aulasTxt, presTxt, modTxt] = await Promise.all([
        ghRawGet('aulas.csv').catch(() => ''),
        ghRawGet('presencas.csv').catch(() => ''),
        ghRawGet('modulos.csv').catch(() => '')
    ]);
    const aulas = parseCsv(aulasTxt);
    const presencas = parseCsv(presTxt);
    const modulos = parseCsv(modTxt);
    const hoje = new Date().toISOString().slice(0, 10);

    const realizadas = aulas.filter(a => a.data <= hoje);
    const minhas = presencas.filter(p => p.aluno_id === aluno.id);
    const pctGeral = realizadas.length > 0 ? ((minhas.length / realizadas.length) * 100).toFixed(1) : 0;
    const ringColor = parseFloat(pctGeral) >= 75 ? '#22c55e' : parseFloat(pctGeral) >= 50 ? '#f5c518' : '#ff4d6d';

    // Agrupar por módulo
    const porMod = {};
    realizadas.forEach(a => {
        const mid = a.modulo_id || '_sem';
        if (!porMod[mid]) porMod[mid] = { total: 0, pres: 0 };
        porMod[mid].total++;
        if (minhas.find(p => p.data_aula === a.data)) porMod[mid].pres++;
    });

    wrap.innerHTML = `
    <div style="text-align:center;margin-bottom:20px">
      <div style="font-size:1.8rem">👋</div>
      <h3 style="font-weight:700;margin:6px 0">Olá, ${aluno.nome.split(' ')[0]}!</h3>
      <p class="text-sm text-muted">Seu histórico de frequência</p>
    </div>

    <!-- Ring geral -->
    <div style="display:flex;align-items:center;gap:20px;background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:20px;margin-bottom:20px">
      <svg width="80" height="80" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="7"/>
        <circle cx="40" cy="40" r="34" fill="none" stroke="${ringColor}" stroke-width="7"
          stroke-dasharray="${2 * Math.PI * 34}" stroke-dashoffset="${2 * Math.PI * 34 * (1 - parseFloat(pctGeral) / 100)}"
          stroke-linecap="round" transform="rotate(-90 40 40)"/>
        <text x="40" y="45" text-anchor="middle" fill="${ringColor}" font-size="14" font-weight="800" font-family="Inter">${pctGeral}%</text>
      </svg>
      <div>
        <div style="font-size:1.1rem;font-weight:700">Frequência Geral</div>
        <div class="text-sm text-muted">${minhas.length} presença${minhas.length !== 1 ? 's' : ''} de ${realizadas.length} aula${realizadas.length !== 1 ? 's' : ''}</div>
        <div style="margin-top:6px">
          <span class="badge ${parseFloat(pctGeral) >= 75 ? 'badge-green' : parseFloat(pctGeral) >= 50 ? 'badge-gold' : 'badge-red'}">
            ${parseFloat(pctGeral) >= 75 ? '✅ Regular' : '⚠️ Atenção'}
          </span>
        </div>
      </div>
    </div>

    <!-- Por módulo -->
    <div class="card" style="margin-bottom:20px">
      <div style="font-weight:700;margin-bottom:14px">📚 Por Disciplina</div>
      ${Object.entries(porMod).length === 0
            ? '<div class="text-center text-muted" style="padding:16px">Nenhuma aula realizada ainda.</div>'
            : Object.entries(porMod).map(([mid, v]) => {
                const mod = mid === '_sem' ? { nome: 'Sem disciplina' } : (modulos.find(m => m.id === mid) || { nome: mid });
                const mpct = v.total > 0 ? ((v.pres / v.total) * 100).toFixed(0) : 0;
                const cor = parseInt(mpct) >= 75 ? 'var(--success)' : parseInt(mpct) >= 50 ? 'var(--gold)' : 'var(--danger)';
                return `
          <div style="margin-bottom:14px">
            <div style="display:flex;justify-content:space-between;font-size:0.88rem;margin-bottom:5px">
              <span style="font-weight:500">${mod.nome}</span>
              <span style="color:${cor};font-weight:700">${mpct}% <span class="text-muted" style="font-weight:400">(${v.pres}/${v.total})</span></span>
            </div>
            <div style="background:rgba(255,255,255,0.07);border-radius:4px;height:7px">
              <div style="background:${cor};height:7px;border-radius:4px;width:${mpct}%;transition:width 0.6s ease"></div>
            </div>
          </div>`;
            }).join('')}
    </div>

    <!-- Últimas presenças -->
    <div class="card">
      <div style="font-weight:700;margin-bottom:12px">🎫 Últimas Presenças</div>
      ${minhas.length === 0
            ? '<div class="text-center text-muted" style="padding:14px">Nenhuma presença registrada.</div>'
            : minhas.sort((a, b) => b.data_aula.localeCompare(a.data_aula)).slice(0, 8).map(p => {
                const mod = modulos.find(m => m.id === p.modulo_id);
                return `<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid var(--border)">
            <div>
              <div style="font-size:0.88rem;font-weight:500">${fmtDate(p.data_aula)}</div>
              <div class="text-sm text-muted">${mod ? mod.nome : 'Aula'} &bull; ${p.hora_confirmacao}</div>
            </div>
            <code style="color:var(--gold);letter-spacing:3px;font-size:0.8rem">${p.ticket_codigo}</code>
          </div>`;
            }).join('')}
    </div>

    <button class="btn btn-outline w-full" style="margin-top:16px" onclick="renderPortalIdent('geral')">← Trocar usuário</button>
  `;
}

// ---- Verifica se há aula agendada para hoje ----
async function getAulaHoje() {
    try {
        const txt = await ghRawGet('aulas.csv');
        const aulas = parseCsv(txt);
        const hoje = new Date().toISOString().slice(0, 10);
        const agora = new Date();
        return aulas.find(a => {
            if (a.data !== hoje) return false;
            const inicio = new Date(`${a.data}T${a.hora_inicio}:00`);
            const fim = new Date(`${a.data}T${a.hora_fim}:00`);
            fim.setMinutes(fim.getMinutes() + 30);
            inicio.setHours(inicio.getHours() - 1);
            return agora >= inicio && agora <= fim;
        });
    } catch { return null; }
}

// ---- Botão de check-in quando há aula hoje ----
function renderBotaoCheckinHoje(aula, aluno) {
    const wrap = document.getElementById('portal-content');
    const div = document.createElement('div');
    div.innerHTML = `
    <div class="card" style="margin-bottom:20px;border-color:rgba(34,197,94,0.4);background:rgba(34,197,94,0.05)">
      <div style="font-weight:700;color:var(--success);margin-bottom:8px">🟢 Há aula agora!</div>
      <p class="text-sm text-muted">Você ainda não confirmou presença de hoje.</p>
      <button class="btn-confirm" style="margin-top:14px" onclick="processarCheckinDireto()">✅ Confirmar Presença de Hoje</button>
    </div>`;
    // insere antes do resto do conteúdo
    const firstChild = wrap.children[1]; // após o header
    if (firstChild) wrap.insertBefore(div, firstChild);
    else wrap.appendChild(div);

    // Armazena referência à aula
    window._aulaHojePortal = aula;
}

async function processarCheckinDireto() {
    if (!_alunoPortal || !window._aulaHojePortal) return;
    _checkinAula = { aulaId: window._aulaHojePortal.id, codigoDia: window._aulaHojePortal.codigo_dia };
    await processarCheckin(_alunoPortal);
}

// ---- Processamento do check-in (rota via WhatsApp) ----
async function processarCheckin(aluno) {
    const wrap = document.getElementById('portal-content');

    // Carrega dados da aula
    wrap.innerHTML = `<div class="text-center text-muted" style="padding:24px">⏳ Verificando aula...</div>`;

    try {
        const aulasTxt = await ghRawGet('aulas.csv');
        const aulas = parseCsv(aulasTxt);
        const aula = aulas.find(a => a.id === _checkinAula.aulaId);

        if (!aula) { showPortalError('Aula não encontrada.'); return; }
        if (aula.codigo_dia !== _checkinAula.codigoDia) { showPortalError('Código de acesso inválido.'); return; }

        // Janela de tempo
        const agora = new Date();
        const aulaDate = new Date(`${aula.data}T${aula.hora_inicio}:00`);
        const diff = (agora - aulaDate) / 60000;
        if (diff < -60 || diff > 120) {
            showPortalError(`Confirmação disponível das ${subMin(aula.hora_inicio, 60)} às ${addMin(aula.hora_fim, 30)} do dia ${fmtDate(aula.data)}.`);
            return;
        }

        // Checa duplicata
        try {
            const presTxt = await ghRawGet('presencas.csv');
            const pres = parseCsv(presTxt);
            const ja = pres.find(p => p.aluno_id === aluno.id && p.data_aula === aula.data);
            if (ja) { await exibirTicket(aluno, ja.ticket_codigo, ja.hora_confirmacao, aula); return; }
        } catch { }

        // Renderiza botão de confirmação
        const modTxt = await ghRawGet('modulos.csv').catch(() => '');
        const modulos = parseCsv(modTxt);
        const modulo = modulos.find(m => m.id === aula.modulo_id);

        wrap.innerHTML = `
      <div style="text-align:center;margin-bottom:24px">
        <div style="font-size:2.5rem">🕊️</div>
        <h2 class="checkin-title">Confirmar Presença</h2>
        <p class="checkin-subtitle">${fmtDate(aula.data)} &bull; ${aula.hora_inicio}–${aula.hora_fim}</p>
        ${modulo ? `<div class="badge badge-purple" style="margin-top:6px">${modulo.nome}</div>` : ''}
      </div>
      <div style="background:var(--card);border-radius:var(--radius);padding:16px;margin-bottom:20px;text-align:center">
        <div style="font-size:0.85rem;color:var(--text2)">Confirmando como</div>
        <div style="font-weight:700;font-size:1.1rem;margin-top:4px">${aluno.nome}</div>
      </div>
      <button class="btn-confirm" id="btn-confirmar" onclick="confirmarPresencaFinal('${aula.id}','${aula.data}','${aula.codigo_dia}','${aula.modulo_id || ''}')">
        ✅ Confirmar Minha Presença
      </button>
      <button class="btn btn-outline w-full" style="margin-top:12px" onclick="renderPortalIdent('checkin')">← Trocar usuário</button>`;
    } catch (e) {
        showPortalError('Erro ao carregar: ' + e.message);
    }
}

async function confirmarPresencaFinal(aulaId, data, codigo, moduloId) {
    const btn = document.getElementById('btn-confirmar');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Registrando...'; }

    try {
        const ticket = await gerarTicket(_alunoPortal.id, data, codigo);
        const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

        // Grava fila e presencas
        const linhaFila = `${_alunoPortal.id},${data},${hora},${ticket},${Date.now()}`;
        await ghAppendCsvLine('presencas_fila.csv', linhaFila);
        const idPres = genId();
        const linhaPres = `${idPres},${_alunoPortal.id},${data},${hora},${ticket},${moduloId}`;
        await ghAppendCsvLine('presencas.csv', linhaPres);

        const aulasTxt = await ghRawGet('aulas.csv').catch(() => '');
        const aulas = parseCsv(aulasTxt);
        await exibirTicket(_alunoPortal, ticket, hora, aulas.find(a => a.id === aulaId) || { hora_inicio: '', hora_fim: '' });
    } catch (e) {
        toast('Erro: ' + e.message, 'error');
        if (btn) { btn.disabled = false; btn.textContent = '✅ Confirmar Minha Presença'; }
    }
}

async function exibirTicket(aluno, ticket, hora, aula) {
    const data = aula?.data || new Date().toISOString().slice(0, 10);
    document.getElementById('portal-content').innerHTML = `
    <div style="text-align:center;margin-bottom:16px">
      <div style="font-size:2rem">✅</div>
      <h3 style="font-weight:800;color:var(--success);margin-top:8px">Presença Confirmada!</h3>
    </div>
    <div class="ticket">
      <div style="font-size:1.3rem">🎫</div>
      <div style="font-weight:700;font-size:1.1rem;margin-top:6px">${aluno.nome}</div>
      <div class="text-sm text-muted" style="margin:4px 0">${fmtDate(data)} &bull; ${hora}</div>
      <div class="ticket-code">${ticket}</div>
      <div class="ticket-info">Seminário Veredas &bull; Comprovante de Presença</div>
      <div id="ticket-qr" style="margin:16px auto;display:flex;justify-content:center"></div>
      <div style="display:flex;gap:10px;justify-content:center;margin-top:16px;flex-wrap:wrap">
        <button class="btn btn-gold" onclick="compartilharTicket('${ticket}','${aluno.nome}','${data}','${hora}')">📤 Compartilhar</button>
        <button class="btn btn-outline" onclick="enviarEmail('${aluno.email}','${ticket}','${aluno.nome}','${data}','${hora}')">📧 E-mail</button>
        <button class="btn btn-outline" onclick="renderFrequenciaAluno(JSON.parse(sessionStorage.getItem('sv_aluno_portal')||'null'))">📊 Ver Frequência</button>
      </div>
    </div>`;
    sessionStorage.setItem('sv_aluno_portal', JSON.stringify(aluno));
    try {
        if (window.QRCode) new QRCode(document.getElementById('ticket-qr'), {
            text: `SVEREDAS|${aluno.id}|${data}|${ticket}`,
            width: 120, height: 120, colorDark: '#f5c518', colorLight: '#1a1040'
        });
    } catch { }
}

function showPortalError(msg) {
    document.getElementById('portal-content').innerHTML = `
    <div class="text-center">
      <div style="font-size:2.5rem;margin-bottom:12px">⚠️</div>
      <div style="color:var(--danger);font-weight:600;margin-bottom:8px">Acesso indisponível</div>
      <div class="text-muted text-sm">${msg}</div>
      <button class="btn btn-outline" style="margin-top:16px" onclick="renderPortalIdent('geral')">← Voltar</button>
    </div>`;
}

function subMin(time, min) {
    const [h, m] = time.split(':').map(Number);
    const t = h * 60 + m - min;
    return `${String(Math.floor((t + 1440) % 1440 / 60)).padStart(2, '0')}:${String((t + 1440) % 60).padStart(2, '0')}`;
}
function addMin(time, min) {
    const [h, m] = time.split(':').map(Number);
    const t = h * 60 + m + min;
    return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
function compartilharTicket(ticket, nome, data, hora) {
    const text = `🎫 Comprovante de Presença\n📚 Seminário Veredas\n👤 ${nome}\n📅 ${fmtDate(data)} ${hora}\n🔑 ${ticket}`;
    if (navigator.share) navigator.share({ title: 'Comprovante', text }).catch(() => { });
    else navigator.clipboard.writeText(text).then(() => toast('Copiado!', 'success'));
}
function enviarEmail(email, ticket, nome, data, hora) {
    const s = encodeURIComponent('Comprovante de Presença — Seminário Veredas');
    const b = encodeURIComponent(`Olá ${nome},\n\nPresença confirmada!\n📅 ${fmtDate(data)} às ${hora}\n🔑 Código: ${ticket}\n\nSeminário Veredas`);
    window.location.href = `mailto:${email}?subject=${s}&body=${b}`;
}
