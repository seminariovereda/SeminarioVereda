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
function renderPortalIdent(modo, valorIdent = '') {
  // Se não foi passado valorIdent, tenta pegar o que estava digitado antes
  if (!valorIdent) {
    valorIdent = sessionStorage.getItem('sv_portal_last_ident') || '';
  }

  const wrap = document.getElementById('portal-content');
  const titulos = {
    checkin: '📋 Confirmar Presença',
    freq: '📊 Minha Frequência',
    geral: '🕊️ Seminário Vereda'
  };
  wrap.innerHTML = `
    <div style="text-align:center;margin-bottom:24px">
      <div style="font-size:2.5rem">🕊️</div>
      <h2 class="checkin-title">${titulos[modo]}</h2>
      <p class="checkin-subtitle" id="portal-subtitle">Informe seu e-mail ou telefone cadastrado</p>
    </div>
    <div id="portal-step1">
      <div class="form-group">
        <label>E-mail ou Telefone</label>
        <input type="text" id="portal-ident" value="${valorIdent}" 
            oninput="sessionStorage.setItem('sv_portal_last_ident', this.value)"
            placeholder="seu@email.com ou 219..." autofocus>
      </div>
      <div id="portal-error" style="color:var(--danger);font-size:0.85rem;margin-bottom:12px;display:none;text-align:center"></div>
      <button class="btn-confirm" onclick="verificarAluno('${modo}')">Continuar →</button>
    </div>
    <div id="portal-step2" style="display:none;">
      <div class="form-group">
        <label id="portal-pwd-label">Senha</label>
        <div class="password-container">
          <input type="password" id="portal-pwd" placeholder="••••••••">
          <button type="button" class="btn-toggle-password" onclick="togglePasswordVisibility('portal-pwd', this)" title="Ver senha">👁️</button>
        </div>
      </div>
      <button class="btn-confirm" id="btn-portal-acessar" onclick="acessarPortal('${modo}')">Acessar →</button>
      <button class="btn btn-outline w-full" style="margin-top:12px" onclick="voltarParaStep1()">← Voltar</button>
    </div>
  `;
}

function voltarParaStep1() {
    document.getElementById('portal-step2').style.display = 'none';
    document.getElementById('portal-step1').style.display = 'block';
    document.getElementById('portal-subtitle').textContent = 'Informe seu e-mail ou telefone cadastrado';
    document.getElementById('portal-ident').focus();
}

let _alunoTemp = null; // para guardar o aluno entre passos

async function verificarAluno(modo) {
  var elIdent = document.getElementById('portal-ident');
  var ident = ((elIdent ? elIdent.value : '') || '').trim().toLowerCase();
  if (!ident) { toast('Informe seu e-mail ou telefone.', 'warn'); return; }

  const btn = document.querySelector('#portal-step1 .btn-confirm');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Verificando...'; }

  try {
    const alunos = await ghRawGet('alunos.csv');
    const identClean = ident.replace(/\D/g, '');
    
    console.log('Tentativa de login:', { ident, identClean });

    const aluno = alunos.find(a => {
      const emailMatch = a.email && a.email.toLowerCase().trim() === ident;
      const telDB = (a.telefone || '').replace(/\D/g, '');
      const telMatch = telDB && telDB === identClean;
      
      if (emailMatch || telMatch) {
          console.log('Aluno encontrado:', a.nome, { telDB, telMatch, emailMatch });
      }
      return emailMatch || telMatch;
    });
    if (!aluno) {
      const elErr = document.getElementById('portal-error');
      if (elErr) {
          elErr.innerHTML = `⚠️ Cadastro não encontrado. Verifique os dados.`;
          elErr.style.display = 'block';
      }
      if (btn) { btn.disabled = false; btn.textContent = 'Continuar →'; }
      return;
    }
    
    _alunoTemp = aluno;
    const elErr = document.getElementById('portal-error');
    if (elErr) elErr.style.display = 'none';
    
    document.getElementById('portal-step1').style.display = 'none';
    document.getElementById('portal-step2').style.display = 'block';
    
    if (!aluno.senha) {
      // Primeira entrada
      document.getElementById('portal-subtitle').textContent = 'Crie uma senha para acessar o portal';
      document.getElementById('portal-pwd-label').textContent = 'Criar Nova Senha';
      document.getElementById('portal-pwd').placeholder = 'Sua nova senha';
    } else {
      document.getElementById('portal-subtitle').textContent = `Olá, ${aluno.nome.split(' ')[0]}! Informe sua senha.`;
      document.getElementById('portal-pwd-label').textContent = 'Senha de Acesso';
      document.getElementById('portal-pwd').placeholder = '••••••••';
    }
    document.getElementById('portal-pwd').focus();
    
    // Suporte a Enter para enviar
    document.getElementById('portal-pwd').onkeypress = (e) => {
        if (e.key === 'Enter') acessarPortal(modo);
    };

  } catch (e) {
    toast('Erro: ' + e.message, 'error');
    if (btn) { btn.disabled = false; btn.textContent = 'Continuar →'; }
  }
}

async function acessarPortal(modo) {
  const pwd = document.getElementById('portal-pwd').value;
  if (!pwd) { toast('Informe a senha.', 'warn'); return; }

  const btn = document.getElementById('btn-portal-acessar');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Acessando...'; }

  try {
    const aluno = _alunoTemp;
    
    if (!aluno.senha) {
      // Cria a senha com hash
      const hash = await sha256(pwd + aluno.id);
      aluno.senha = hash;
      await sbUpdate('alunos.csv', aluno.id, { senha: hash });
      toast('Senha criada com sucesso!', 'success');
    } else if (aluno.senha.length === 64) {
      // Senha hasheada (sha256 = 64 chars)
      const hash = await sha256(pwd + aluno.id);
      if (hash !== aluno.senha) {
        toast('Senha incorreta.', 'error');
        if (btn) { btn.disabled = false; btn.textContent = 'Acessar →'; }
        return;
      }
    } else {
      // Fallback: texto plano (senhas antigas) - migra para hash
      if (aluno.senha !== pwd) {
        toast('Senha incorreta.', 'error');
        if (btn) { btn.disabled = false; btn.textContent = 'Acessar →'; }
        return;
      }
      // Migra para hash
      const hash = await sha256(pwd + aluno.id);
      aluno.senha = hash;
      await sbUpdate('alunos.csv', aluno.id, { senha: hash });
    }

    _alunoPortal = aluno;
    
    // Atualiza sessionStorage
    sessionStorage.setItem('sv_aluno_portal', JSON.stringify(aluno));
    
    if (modo === 'checkin') {
      await processarCheckin(aluno);
    } else {
      await renderFrequenciaAluno(aluno);
    }
  } catch (e) {
    toast('Erro: ' + e.message, 'error');
    if (btn) { btn.disabled = false; btn.textContent = 'Acessar →'; }
  }
}

// ---- Frequência do aluno por disciplina ----
async function renderFrequenciaAluno(aluno) {
  const wrap = document.getElementById('portal-content');
  wrap.innerHTML = `<div class="text-center text-muted" style="padding:20px">⏳ Carregando frequência...</div>`;

  const [aulas, presencas, modulos, notas, anuncios, _q, _r] = await Promise.all([
    ghRawGet('aulas.csv').catch(() => []),
    ghRawGet('presencas.csv').catch(() => []),
    ghRawGet('modulos.csv').catch(() => []),
    ghRawGet('notas.csv').catch(() => []),
    ghRawGet('anuncios.csv').catch(() => []),
    ghRawGet('questionarios.csv').catch(() => []),
    ghRawGet('respostas.csv').catch(() => [])
  ]);
  _questionarios = _q;
  _respostas = _r;
  const hoje = new Date().toISOString().slice(0, 10);

  const realizadas = aulas.filter(a => a.data <= hoje && (a.turma || '2026A') === (aluno.turma || '2026A'));
  const minhas = presencas.filter(p => p.aluno_id === aluno.id);
  
  // De-duplica presenças válidas (sessões que já ocorreram) para o cálculo da porcentagem
  const uniqueFiltradas = [];
  const keys = new Set();
  minhas.forEach(p => {
    // Só conta se a aula já foi realizada (comparando pela data)
    if (!realizadas.some(a => a.data === p.data_aula)) return;
    
    const key = `${p.data_aula}_${p.modulo_id || ''}`;
    if (!keys.has(key)) {
      keys.add(key);
      uniqueFiltradas.push(p);
    }
  });

  const pctGeral = realizadas.length > 0 ? ((uniqueFiltradas.length / realizadas.length) * 100).toFixed(1) : 0;
  const ringColor = parseFloat(pctGeral) >= 75 ? '#22c55e' : parseFloat(pctGeral) >= 50 ? '#f5c518' : '#ff4d6d';

  // Agrupar por módulo
  const porMod = {};
  realizadas.forEach(a => {
    const mid = a.modulo_id || '_sem';
    if (!porMod[mid]) porMod[mid] = { total: 0, pres: 0 };
    porMod[mid].total++;
    // Se há alguma presença (mesmo que seja de outro módulo na mesma data - embora não devesse)
    if (uniqueFiltradas.find(p => p.data_aula === a.data && (p.modulo_id === a.modulo_id || !a.modulo_id))) porMod[mid].pres++;
  });

    wrap.innerHTML = `
    ${aluno.senha === 'ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f' ? `
      <div style="background:var(--warning-soft);color:var(--warning);padding:12px;border-radius:var(--radius);margin-bottom:20px;text-align:center;font-size:0.85rem;border:1px solid var(--warning)">
        ⚠️ <strong>Segurança:</strong> Você está usando uma senha padrão. <br>
        <a href="javascript:void(0)" onclick="abrirEdicaoPerfilAluno()" style="color:var(--warning);font-weight:700">Clique aqui para alterar sua senha</a>.
      </div>
    ` : ''}

    <div style="text-align:center;margin-bottom:20px">
      <div style="margin-bottom:12px;display:flex;justify-content:center">
        ${aluno.foto_url
      ? `<img src="${aluno.foto_url}" style="width:90px;height:90px;border-radius:50%;object-fit:cover;border:3px solid var(--primary);box-shadow:var(--glow)" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
      : ''}
        <div style="display:${aluno.foto_url ? 'none' : 'flex'};width:90px;height:90px;border-radius:50%;background:linear-gradient(135deg,var(--primary),#f5c518);align-items:center;justify-content:center;font-size:1.6rem;font-weight:800;color:#fff;border:3px solid var(--primary);box-shadow:var(--glow)">${(aluno.nome || '?').charAt(0).toUpperCase()}</div>
      </div>
      <h3 style="font-weight:700;margin:6px 0">Olá, ${aluno.nome.split(' ')[0]}!</h3>
      <div class="flex flex-center gap-2" style="justify-content:center;margin-top:8px">
        <span class="text-sm text-muted">Seu histórico de frequência</span>
        <button class="btn btn-outline btn-sm" onclick="abrirEdicaoPerfilAluno()" style="padding:2px 8px;font-size:0.75rem">✏️ Editar Perfil</button>
      </div>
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
        <div class="text-sm text-muted">${uniqueFiltradas.length} presença${uniqueFiltradas.length !== 1 ? 's' : ''} de ${realizadas.length} aula${realizadas.length !== 1 ? 's' : ''}</div>
        <div style="margin-top:6px">
          <span class="badge ${parseFloat(pctGeral) >= 75 ? 'badge-green' : parseFloat(pctGeral) >= 50 ? 'badge-gold' : 'badge-red'}">
            ${parseFloat(pctGeral) >= 75 ? '✅ Regular' : '⚠️ Atenção'}
          </span>
        </div>
      </div>
    </div>
    
${renderAnunciosPortal(anuncios, modulos)}
${renderQuestionariosPortal(aluno, modulos)}
${gerarWidgetProximaAula(aulas, modulos, minhas, aluno)}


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
          <div style="margin-bottom:14px; background: rgba(255,255,255,0.02); padding: 10px; border-radius: var(--radius-sm);">
            <div style="display:flex;justify-content:space-between;font-size:0.88rem;margin-bottom:5px">
              <span style="font-weight:500">${mod.nome}</span>
              <span style="color:${cor};font-weight:700">${mpct}% <span class="text-muted" style="font-weight:400">(${v.pres}/${v.total})</span></span>
            </div>
            <div style="background:rgba(255,255,255,0.07);border-radius:4px;height:7px;margin-bottom:6px">
              <div style="background:${cor};height:7px;border-radius:4px;width:${mpct}%;transition:width 0.6s ease"></div>
            </div>
            ${mod.descricao ? `<div class="text-xs text-muted" style="margin-top:8px; line-height: 1.4;">${mod.descricao}</div>` : ''}
          </div>`;
      }).join('')}
    </div>

    <!-- Boletim Notas -->
    <div class="card" style="margin-bottom:20px; padding:0; overflow:hidden">
      <div onclick="toggleAccordion('acc-boletim')" style="padding:16px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.02)">
        <span style="font-weight:800; font-size:1.05rem">🎓 Meu Boletim (Notas)</span>
        <span id="acc-boletim-icon" style="transition:transform 0.3s">▼</span>
      </div>
      <div id="acc-boletim" style="display:none; padding:0 16px 16px 16px; border-top:1px solid var(--border)">
        ${(() => {
        const myMods = new Set([...Object.keys(porMod).filter(id => id !== '_sem' && id !== 'mod_inaugural'), ...notas.filter(n => n.aluno_id === aluno.id && n.modulo_id !== 'mod_inaugural').map(n => n.modulo_id)]);
        if (myMods.size === 0) return '<div class="text-center text-muted" style="padding:16px">Nenhum boletim disponível ainda.</div>';
        return Array.from(myMods).map((mid, idx) => {
          const mod = modulos.find(m => m.id === mid) || { nome: 'Módulo Desconhecido' };
          const n = notas.find(x => x.aluno_id === aluno.id && x.modulo_id === mid) || { av1: '', av2: '', av3: '' };
          
          const hasAv1 = n.av1 !== '' && n.av1 !== undefined && n.av1 !== null;
          const hasAv2 = n.av2 !== '' && n.av2 !== undefined && n.av2 !== null;
          const av1 = hasAv1 ? parseFloat(n.av1) : 0;
          const av2 = hasAv2 ? parseFloat(n.av2) : 0;
          const av3 = (n.av3 !== '' && n.av3 !== undefined && n.av3 !== null) ? parseFloat(n.av3) : null;
          
          const temNotas = hasAv1 || hasAv2 || av3 !== null;
          let mParcial = 0;
          if (temNotas) mParcial = (av1 + (av2 * 2)) / 3;
          let mFinal = mParcial;
          let emRecup = false;
          
          if (temNotas && mParcial < 6) {
              if (av3 !== null) mFinal = (mParcial + av3) / 2;
              else emRecup = true;
          }
          
          const status = !temNotas ? '<span class="text-muted">Aguardando</span>' : 
                         (emRecup ? '<span class="badge badge-gold">Recup.</span>' : 
                         (mFinal >= 6 ? '<span class="badge badge-green">Aprovado</span>' : '<span class="badge badge-red">Reprovado</span>'));
          
          const accId = `acc-mod-${mid}`;

          return `
            <div style="margin-top:12px; border:1px solid var(--border); border-radius:10px; overflow:hidden; background:rgba(0,0,0,0.15)">
              <div onclick="toggleAccordion('${accId}')" style="padding:12px 14px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.03)">
                <div style="font-weight:700; font-size:0.95rem; color:var(--primary-light); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:80%">${mod.nome}</div>
                <div style="display:flex; align-items:center; gap:10px">
                  ${status}
                  <span id="${accId}-icon" style="font-size:0.8rem; transition:transform 0.3s">▼</span>
                </div>
              </div>
              <div id="${accId}" style="display:none; padding:14px; border-top:1px solid var(--border)">
                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; text-align:center">
                  <div style="flex:1; background:rgba(255,255,255,0.05); padding:8px; border-radius:6px">
                    <div class="text-muted text-xs" style="margin-bottom:4px">AV1</div>
                    <div style="font-weight:600">${hasAv1 ? av1.toFixed(1) : '-'}</div>
                  </div>
                  <div style="flex:1; background:rgba(255,255,255,0.05); padding:8px; border-radius:6px">
                    <div class="text-muted text-xs" style="margin-bottom:4px">AV2 (p2)</div>
                    <div style="font-weight:600">${hasAv2 ? av2.toFixed(1) : '-'}</div>
                  </div>
                  <div style="flex:1; background:rgba(255,255,255,0.05); padding:8px; border-radius:6px">
                    <div class="text-muted text-xs" style="margin-bottom:4px">AV3 (Rec)</div>
                    <div style="font-weight:600">${av3 !== null ? av3.toFixed(1) : '-'}</div>
                  </div>
                  <div style="flex:1; background:linear-gradient(135deg, rgba(124,92,252,0.15), transparent); border-left:2px solid var(--primary); padding:8px; border-radius:0 6px 6px 0">
                    <div class="text-muted text-xs" style="margin-bottom:4px; font-weight:700; color:var(--primary-light)">Média Final</div>
                    <div style="font-weight:800; font-size:1.1rem; color:${temNotas ? (mFinal >= 6 ? 'var(--success)' : 'var(--danger)') : 'inherit'}">
                      ${temNotas ? mFinal.toFixed(1) : '-'}
                    </div>
                  </div>
                </div>
              </div>
            </div>`;
        }).join('');
      })()}
      </div>
    </div>

    <!-- Últimas presenças -->
    <div class="card" style="padding:0; overflow:hidden; margin-bottom:20px">
      <div onclick="toggleAccordion('acc-presencas')" style="padding:16px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.02)">
        <span style="font-weight:800; font-size:1.05rem">🎫 Últimas Presenças</span>
        <span id="acc-presencas-icon" style="transition:transform 0.3s">▼</span>
      </div>
      <div id="acc-presencas" style="display:none; padding:8px 16px 16px 16px; border-top:1px solid var(--border)">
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
    </div>

    <button class="btn btn-outline w-full" style="margin-top:16px" onclick="renderPortalIdent('geral')">← Trocar usuário</button>
  `;
}

// ---- Lógica do Widget de Próxima Aula ----
function gerarWidgetProximaAula(aulas, modulos, presencasAluno, aluno) {
  const hojeStr = new Date().toISOString().slice(0, 10);
  const proximas = aulas.filter(a => a.data >= hojeStr && (a.turma || '2026A') === (aluno.turma || '2026A')).sort((a, b) => a.data.localeCompare(b.data));
  const pb = proximas[0];

  if (!pb) return ''; // Se não há aulas futuras cadastradas

  // Verifica se o aluno já marcou presença hoje
  const jaMarcou = presencasAluno.find(p => p.data_aula === pb.data);
  const pMod = modulos.find(m => m.id === pb.modulo_id);
  const isHoje = pb.data === hojeStr;

  return `
    <div class="card" style="margin-bottom:20px;border-color:${isHoje ? 'var(--gold)' : 'var(--primary)'};background:linear-gradient(145deg, ${isHoje ? 'rgba(245,197,24,0.08)' : 'rgba(124,92,252,0.08)'}, transparent)">
      <div style="font-weight:800;margin-bottom:12px;color:${isHoje ? 'var(--gold)' : 'var(--primary-light)'};display:flex;justify-content:space-between;align-items:center">
        <span>${isHoje ? '🟢 Aula de Hoje' : '📅 Próxima Aula'}</span>
        ${jaMarcou ? '<span class="badge badge-green">✅ Presença Registrada</span>' : ''}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
        <div style="flex:1;min-width:180px">
          <div style="font-size:1.1rem;font-weight:700">${fmtDate(pb.data)}</div>
          <div class="text-sm text-muted" style="margin-bottom:8px">🕒 ${pb.hora_inicio || '19:30'} às ${pb.hora_fim || '21:00'}</div>
          
          <div style="display:flex;align-items:center;gap:10px;margin-top:8px">
             ${pMod && pMod.foto_prof_url 
               ? `<img src="${pMod.foto_prof_url}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;border:2px solid var(--border)">`
               : `<div style="width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,0.05);display:flex;align-items:center;justify-content:center;font-size:0.8rem;color:var(--text2)">👨‍🏫</div>`
             }
             <div>
                <div style="font-weight:600;font-size:0.95rem">${pMod ? pMod.nome : 'Sem disciplina'}</div>
                <div class="text-xs text-muted">Prof. ${pMod ? pMod.professor : 'A definir'}</div>
             </div>
          </div>
        </div>
        ${!jaMarcou && isHoje ? `
          <button class="btn btn-primary" style="align-self:center;padding:12px 20px" 
            onclick="tentarCheckinProximaAula('${pb.id}', '${pb.data}', '${pb.hora_inicio || '19:30'}', '${pb.hora_fim || '21:00'}', '${pb.codigo_dia}')">
            ✅ Confirmar Presença
          </button>
        ` : ''}
        ${!isHoje ? `
           <div class="text-xs text-muted" style="align-self:center;background:rgba(255,255,255,0.05);padding:8px;border-radius:8px;max-width:120px;text-align:center">
              Check-in disponível no dia da aula
           </div>
        ` : ''}
      </div>
    </div>
  `;
}

window.tentarCheckinProximaAula = function (aulaId, data, horaInicio, horaFim, codigoDia) {
  const hoje = new Date().toISOString().slice(0, 10);
  if (data !== hoje) {
    toast(`A presença só pode ser marcada no dia da aula (${fmtDate(data)}).`, 'warn');
    return;
  }

  const agora = new Date();
  const horaMin = agora.getHours() * 60 + agora.getMinutes();

  const [hI, mI] = horaInicio.split(':').map(Number);
  const [hF, mF] = horaFim.split(':').map(Number);
  const minInicio = hI * 60 + mI - 30; // 30min antes
  const minFim = hF * 60 + mF + 30;    // 30min depois

  if (horaMin < minInicio || horaMin > minFim) {
    const displayInicio = subMin(horaInicio, 30);
    const displayFim = addMin(horaFim, 30);
    toast(`O portal de presença só abre 30min antes/depois da aula (${displayInicio} às ${displayFim}).`, 'warn');
    return;
  }

  // Segurança: Código da lousa!
  const codDigitado = prompt("🔒 Digite o CÓDIGO DA AULA passado pelo professor(a):");

  if (codDigitado === null) return; // cancelou
  if (codDigitado.trim().toUpperCase() !== codigoDia.trim().toUpperCase()) {
    toast("Código incorreto. A presença não foi registrada.", "error");
    return;
  }

  // Passou em tudo!
  _checkinAula = { aulaId, codigoDia };
  processarCheckin(_alunoPortal);
};

// ---- Processamento do check-in (rota via WhatsApp) ----
async function processarCheckin(aluno) {
  const wrap = document.getElementById('portal-content');

  // Carrega dados da aula
  wrap.innerHTML = `<div class="text-center text-muted" style="padding:24px">⏳ Verificando aula...</div>`;

  try {
    const aulas = await ghRawGet('aulas.csv');
    const aula = aulas.find(a => a.id === _checkinAula.aulaId);

    if (!aula) { showPortalError('Aula não encontrada.'); return; }
    if (aula.codigo_dia !== _checkinAula.codigoDia) { showPortalError('Código de acesso inválido.'); return; }

    const agora = new Date();
    const horaMin = agora.getHours() * 60 + agora.getMinutes();
    const strInicio = aula.hora_inicio || '19:30';
    const strFim = aula.hora_fim || '21:00';
    const [hI, mI] = strInicio.split(':').map(Number);
    const [hF, mF] = strFim.split(':').map(Number);
    const minInicio = hI * 60 + mI - 30;
    const minFim = hF * 60 + mF + 30;

    if (aula.data !== agora.toISOString().slice(0, 10) || horaMin < minInicio || horaMin > minFim) {
      const displayInicio = subMin(strInicio, 30);
      const displayFim = addMin(strFim, 30);
      showPortalError(`Confirmação disponível apenas (30min antes/depois) das ${displayInicio} às ${displayFim} do dia ${fmtDate(aula.data)}.`);
      return;
    }

    // Checa duplicata
    try {
      const pres = await ghRawGet('presencas.csv');
      const ja = pres.find(p => p.aluno_id === aluno.id && p.data_aula === aula.data);
      if (ja) { await exibirTicket(aluno, ja.ticket_codigo, ja.hora_confirmacao, aula); return; }
    } catch { }

    // Renderiza botão de confirmação
    const modulos = await ghRawGet('modulos.csv').catch(() => []);
    const modulo = modulos.find(m => m.id === aula.modulo_id);

    wrap.innerHTML = `
      <div style="text-align:center;margin-bottom:24px">
        <div style="font-size:2.5rem">🕊️</div>
        <h2 class="checkin-title">Confirmar Presença</h2>
        <p class="checkin-subtitle">${fmtDate(aula.data)} &bull; ${aula.hora_inicio}–${aula.hora_fim}</p>
        ${modulo ? `<div class="badge badge-purple" style="margin-top:6px">${modulo.nome}</div>` : ''}
        ${modulo && modulo.professor ? `<div class="text-sm" style="margin-top:8px;color:var(--text2)">👨‍🏫 ${modulo.professor}</div>` : ''}
      </div>
      <div style="background:var(--card);border-radius:var(--radius);padding:16px;margin-bottom:20px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px">
        ${aluno.foto_url
        ? `<img src="${aluno.foto_url}" style="width:60px;height:60px;border-radius:50%;object-fit:cover;border:2px solid var(--primary)" onerror="this.style.display='none'">`
        : ''}
        <div>
          <div style="font-size:0.85rem;color:var(--text2)">Confirmando como</div>
          <div style="font-weight:700;font-size:1.1rem;margin-top:2px">${aluno.nome}</div>
        </div>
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

    // Grava fila (objeto)
    await ghAppendCsvLine('presencas_fila.csv', {
      aluno_id: _alunoPortal.id,
      data_aula: data,
      hora_confirmacao: hora,
      ticket_codigo: ticket,
      timestamp: Date.now().toString()
    });
    // Grava presença (objeto)
    const idPres = genId();
    await ghAppendCsvLine('presencas.csv', {
      id: idPres,
      aluno_id: _alunoPortal.id,
      data_aula: data,
      hora_confirmacao: hora,
      ticket_codigo: ticket,
      modulo_id: moduloId
    });

    const aulas = await ghRawGet('aulas.csv').catch(() => []);
    await exibirTicket(_alunoPortal, ticket, hora, aulas.find(a => a.id === aulaId) || { hora_inicio: '', hora_fim: '' });
  } catch (e) {
    toast('Erro: ' + e.message, 'error');
    if (btn) { btn.disabled = false; btn.textContent = '✅ Confirmar Minha Presença'; }
  }
}

async function exibirTicket(aluno, ticket, hora, aula) {
  var data = (aula && aula.data) ? aula.data : new Date().toISOString().slice(0, 10);
  document.getElementById('portal-content').innerHTML = `
    <div style="text-align:center;margin-bottom:16px">
      <div style="font-size:2rem">✅</div>
      <h3 style="font-weight:800;color:var(--success);margin-top:8px">Presença Confirmada!</h3>
    </div>
    <div class="ticket">
      <div style="margin-bottom:10px">
        ${aluno.foto_url
      ? `<img src="${aluno.foto_url}" style="width:50px;height:50px;border-radius:50%;object-fit:cover;border:2px solid var(--gold)" onerror="this.style.display='none'">`
      : '<div style="font-size:1.3rem">🎫</div>'}
      </div>
      <div style="font-weight:700;font-size:1.1rem;margin-top:4px">${aluno.nome}</div>
      <div class="text-sm text-muted" style="margin:4px 0">${fmtDate(data)} &bull; ${hora}</div>
      <div class="ticket-code">${ticket}</div>
      <div class="ticket-info">Seminário Vereda &bull; Comprovante de Presença</div>
      <div id="ticket-qr" style="margin:16px auto;display:flex;justify-content:center"></div>
      <div style="display:flex;gap:10px;justify-content:center;margin-top:16px;flex-wrap:wrap">
        <button class="btn btn-gold" onclick="compartilharTicket('${ticket}','${aluno.nome}','${data}','${hora}')">📤 Compartilhar</button>
        ${aluno.email ? `<button class="btn btn-outline" onclick="enviarEmail('${aluno.email}','${ticket}','${aluno.nome}','${data}','${hora}')">📧 E-mail</button>` : ''}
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

// ---- Edição de Perfil pelo Próprio Aluno ----
function abrirEdicaoPerfilAluno() {
  if (!_alunoPortal) return;

  // Reaproveita o modal-aluno mas ajusta o título
  _alunosEditId = _alunoPortal.id;
  const f = document.getElementById('form-aluno');
  f.nome.value = _alunoPortal.nome;
  f.telefone.value = _alunoPortal.telefone || '';
  f.email.value = _alunoPortal.email || '';
  f.genero.value = _alunoPortal.genero || 'M';
  f.bairro.value = _alunoPortal.bairro || '';
  f.foto_url.value = _alunoPortal.foto_url || '';
  if (f.senha) f.senha.value = ''; // Limpar o input de senha

  document.getElementById('modal-aluno-title').textContent = 'Editar Meus Dados';
  document.getElementById('modal-aluno').classList.add('open');

  // Sobrescreve o comportamento de salvar para atualizar o portal após
  const originalSubmit = f.onsubmit;
  f.onsubmit = async (e) => {
    e.preventDefault();
    try {
      // Primeiro chamamos a função global de salvar (alunos.js)
      await alunoSalvarForm(e);

      // Após salvar com sucesso, atualizamos a sessão do portal
      _alunoPortal = _alunos.find(a => a.id === _alunoPortal.id) || _alunoPortal;
      sessionStorage.setItem('sv_aluno_portal', JSON.stringify(_alunoPortal));

      // Restaura o estado original e recarrega a vista do portal
      f.onsubmit = originalSubmit;
      renderFrequenciaAluno(_alunoPortal);
    } catch (err) {
      toast('Erro ao atualizar perfil: ' + err.message, 'error');
    }
  };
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
  const text = `🎫 Comprovante de Presença\n📚 Seminário Vereda\n👤 ${nome}\n📅 ${fmtDate(data)} ${hora}\n🔑 ${ticket}`;
  if (navigator.share) navigator.share({ title: 'Comprovante', text }).catch(() => { });
  else navigator.clipboard.writeText(text).then(() => toast('Copiado!', 'success'));
}
function enviarEmail(email, ticket, nome, data, hora) {
  const s = encodeURIComponent('Comprovante de Presença — Seminário Vereda');
  const b = encodeURIComponent(`Olá ${nome},\n\nPresença confirmada!\n📅 ${fmtDate(data)} às ${hora}\n🔑 Código: ${ticket}\n\nSeminário Vereda`);
  window.location.href = `mailto:${email}?subject=${s}&body=${b}`;
}

// ---- Função de Acordeão (Cortina) ----
window.toggleAccordion = function(id) {
  const el = document.getElementById(id);
  const icon = document.getElementById(id + '-icon');
  if (!el) return;

  const isHidden = el.style.display === 'none' || el.style.display === '';
  
  if (isHidden) {
    el.style.display = 'block';
    if (icon) icon.style.transform = 'rotate(180deg)';
  } else {
    el.style.display = 'none';
    if (icon) icon.style.transform = 'rotate(0deg)';
  }
}
