// ============================================================
// dashboard.js — Dashboard por Turma e por Aluno (Supabase)
// ============================================================

let _presencas = [];

async function carregarPresencas(refresh = false) {
  if (!refresh && _presencas.length > 0) return _presencas;
  try {
    _presencas = await ghRawGet('presencas.csv');
  } catch { if (!refresh) _presencas = []; }
  return _presencas;
}

// ---- Dashboard Turma ----

async function renderDashTurma() {
  const el = document.getElementById('dash-turma-content');
  if (!el) return;
  el.innerHTML = `<div class="text-center text-muted" style="padding:40px">⏳ Carregando dados...</div>`;

  await Promise.all([carregarAlunos(), carregarAulas(), carregarPresencas(), carregarModulos()]);

  const hoje = new Date().toISOString().slice(0, 10);
  const aulasRealizadas = _aulas.filter(a => a.data <= hoje && (a.turma || '2026A') === _turmaGlobal);
  const totalAulas = aulasRealizadas.length;
  const totalAlunos = _alunos.filter(a => (a.turma || '2026A') === _turmaGlobal).length;

  // Filtra apenas presenças de aulas que já aconteceram e remove duplicatas (aluno + data + módulo)
  const presValidas = _presencas.filter(p => {
    // Verifica se a aula pertence à turma
    const aula = _aulas.find(a => a.data === p.data_aula && (a.modulo_id === p.modulo_id || (!a.modulo_id && !p.modulo_id)));
    if (!aula || (aula.turma || '2026A') !== _turmaGlobal) return false;
    
    // Verifica se o aluno pertence à turma
    const aluno = _alunos.find(al => al.id === p.aluno_id);
    if (!aluno || (aluno.turma || '2026A') !== _turmaGlobal) return false;

    return true;
  });
  const uniquePres = new Set();
  const presFiltradas = presValidas.filter(p => {
    // Incluímos módulo no critério de unicidade para suportar múltiplas sessões no mesmo dia
    const key = `${p.aluno_id}_${p.data_aula}_${p.modulo_id || ''}`;
    if (uniquePres.has(key)) return false;
    uniquePres.add(key);
    return true;
  });

  const totalPresCont = presFiltradas.length;
  const presMedia = totalAulas > 0 && totalAlunos > 0
    ? ((totalPresCont / (totalAulas * totalAlunos)) * 100).toFixed(1)
    : 0;

  // Frequência por aluno (ranking) - apenas da turma atual
  const alunosTurma = _alunos.filter(a => (a.turma || '2026A') === _turmaGlobal);
  const freqAluno = alunosTurma.map(a => {
    const pres = presFiltradas.filter(p => p.aluno_id === a.id).length;
    var obj = Object.assign({}, a);
    obj.pres = pres;
    obj.pct = totalAulas > 0 ? ((pres / totalAulas) * 100).toFixed(1) : 0;
    return obj;
  }).sort((a, b) => b.pres - a.pres);

  // Frequência por módulo - apenas da turma atual
  const modulosTurma = _modulos.filter(m => (m.turma || '2026A') === _turmaGlobal);
  const freqModulo = modulosTurma.map(m => {
    const aulasMod = aulasRealizadas.filter(a => a.modulo_id === m.id);
    const totalAulasMod = aulasMod.length;
    if (totalAulasMod === 0) return Object.assign({ pct: '-' }, m);
    
    const possible = totalAulasMod * totalAlunos;
    const presRec = presFiltradas.filter(p => aulasMod.some(au => au.data === p.data_aula)).length;
    return Object.assign({ pct: ((presRec / possible) * 100).toFixed(1) + '%' }, m);
  }).filter(m => m.pct !== '-');

  // Presenças por mês (filtradas pela turma)
  const porMes = {};
  presFiltradas.forEach(p => {
    const mes = p.data_aula ? p.data_aula.slice(0, 7) : 'N/A';
    porMes[mes] = (porMes[mes] || 0) + 1;
  });
  const mesesLabels = Object.keys(porMes).sort();
  const mesesData = mesesLabels.map(m => porMes[m]);

  el.innerHTML = `
    <div class="grid-4 mb-4">
      <div class="stat-card"><div class="stat-number">${totalAlunos}</div><div class="stat-label">Alunos</div></div>
      <div class="stat-card"><div class="stat-number">${totalAulas}</div><div class="stat-label">Aulas realizadas</div></div>
      <div class="stat-card"><div class="stat-number">${totalPresCont}</div><div class="stat-label">Presenças totais</div></div>
      <div class="stat-card"><div class="stat-number">${presMedia}%</div><div class="stat-label">Freq. média</div></div>
    </div>
    <div class="grid-2 mb-4">
      <div class="card">
        <div class="section-title" style="margin-bottom:16px;font-size:1rem">📊 Presenças por Mês</div>
        <div class="chart-wrap"><canvas id="chart-mes"></canvas></div>
      </div>
      <div class="card">
        <div class="section-title" style="margin-bottom:16px;font-size:1rem">📖 Frequência por Módulo</div>
        <div style="max-height:260px;overflow-y:auto">
          ${freqModulo.length === 0 ? '<div class="text-muted text-sm py-4 text-center">Nenhum módulo com aulas realizadas.</div>' : freqModulo.map(m => `
            <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid var(--border)">
              <div class="flex justify-between flex-center mb-1">
                <div class="flex flex-center gap-2">
                    <button class="btn btn-outline btn-sm" onclick="toggleDashModuloDetalhes('${m.id}')" style="padding:4px 8px;font-size:0.7rem">📂 Detalhar</button>
                    <span style="font-size:0.88rem;font-weight:600">${m.nome}</span>
                </div>
                <span class="badge ${parseFloat(m.pct) >= 75 ? 'badge-green' : parseFloat(m.pct) >= 50 ? 'badge-gold' : 'badge-red'}">${m.pct}</span>
              </div>
              <div style="height:6px;background:rgba(255,255,255,0.05);border-radius:3px;overflow:hidden">
                <div style="height:100%;width:${m.pct};background:currentColor;opacity:0.6"></div>
              </div>
              <div id="dash-mod-detalhe-${m.id}" style="display:none;margin-top:10px;padding:10px;background:rgba(255,255,255,0.03);border-radius:var(--radius-sm);font-size:0.8rem">
                <!-- Preenchido via JS -->
              </div>
            </div>`).join('')}
        </div>
      </div>
    </div>
    <div class="card">
      <div class="section-title" style="margin-bottom:16px;font-size:1rem">🏆 Ranking de Frequência Individual</div>
      <div style="max-height:400px;overflow-y:auto">
        <div class="grid-2" style="gap:10px">
          ${freqAluno.map((a, i) => `
            <div class="flex flex-center justify-between" style="padding:10px;background:rgba(255,255,255,0.02);border-radius:var(--radius-sm);border:1px solid var(--border)">
              <div class="flex flex-center gap-2">
                <span style="color:var(--text2);font-size:0.8rem;min-width:20px">${i + 1}.</span>
                ${avatarHtml(a.nome, a.foto_url, 30)}
                <span style="font-size:0.88rem">${a.nome}</span>
              </div>
              <div class="flex flex-center gap-2">
                <span class="badge ${parseFloat(a.pct) >= 75 ? 'badge-green' : parseFloat(a.pct) >= 50 ? 'badge-gold' : 'badge-red'}">${a.pct}%</span>
                <button class="btn btn-outline btn-sm" onclick="navigate('dash-aluno','${a.id}')">👤</button>
              </div>
            </div>`).join('')}
        </div>
      </div>
    </div>`;

  // Chart
  requestAnimationFrame(() => {
    const ctx = document.getElementById('chart-mes');
    if (ctx && window.Chart) {
      new Chart(ctx, {
        type: 'bar',
        data: {
          labels: mesesLabels.map(m => {
            const [y, mo] = m.split('-');
            const nomes = ['', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
            return `${nomes[parseInt(mo)]}/${y.slice(2)}`;
          }),
          datasets: [{
            label: 'Presenças', data: mesesData,
            backgroundColor: 'rgba(124,92,252,0.6)', borderColor: 'rgba(124,92,252,1)', borderWidth: 2, borderRadius: 6
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: '#9096b0' }, grid: { color: 'rgba(255,255,255,0.05)' } },
            y: { ticks: { color: '#9096b0' }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
          }
        }
      });
    }
  });
}

// ---- Dashboard Aluno ----

async function renderDashAluno(alunoId) {
  const el = document.getElementById('dash-aluno-content');
  if (!el) return;
  el.innerHTML = `<div class="text-center text-muted" style="padding:40px">⏳ Carregando...</div>`;

  await Promise.all([carregarAlunos(), carregarAulas(), carregarPresencas(), carregarModulos(), carregarNotas()]);

  const aluno = _alunos.find(a => a.id === alunoId);
  if (!aluno) { el.innerHTML = '<div class="text-center">Aluno não encontrado.</div>'; return; }

  const hoje = new Date().toISOString().slice(0, 10);
  const aulasRealizadas = _aulas.filter(a => a.data <= hoje && (a.turma || '2026A') === (aluno.turma || '2026A'));
  // Filtra e de-duplica presenças do aluno (data + módulo)
  const uniqueKeys = new Set();
  const minhasPresencas = _presencas.filter(p => {
    if (p.aluno_id !== alunoId) return false;
    // Só conta se há uma aula correspondente
    if (!aulasRealizadas.some(a => a.data === p.data_aula)) return false;
    const key = `${p.data_aula}_${p.modulo_id || ''}`;
    if (uniqueKeys.has(key)) return false;
    uniqueKeys.add(key);
    return true;
  });

  const pct = aulasRealizadas.length > 0
    ? ((minhasPresencas.length / aulasRealizadas.length) * 100).toFixed(1) : 0;

  // Por módulo
  const porModulo = {};
  aulasRealizadas.forEach(a => {
    const mid = a.modulo_id || '_sem';
    if (!porModulo[mid]) porModulo[mid] = { total: 0, pres: 0 };
    porModulo[mid].total++;
    if (minhasPresencas.find(p => p.data_aula === a.data)) porModulo[mid].pres++;
  });

  const ringColor = parseFloat(pct) >= 75 ? '#22c55e' : parseFloat(pct) >= 50 ? '#f5c518' : '#ff4d6d';

  el.innerHTML = `
    <div class="aluno-card-big" style="margin-bottom: 24px;">
      <div class="aluno-avatar-big">${aluno.foto_url
      ? `<img src="${aluno.foto_url}" style="width:100%;height:100%;border-radius:50%;object-fit:cover" onerror="this.remove()">`
      : initials(aluno.nome)}</div>
      <div style="flex:1">
        <div class="dashboard-aluno-nome" style="font-weight:800">${aluno.nome}</div>
        <div class="text-sm text-muted">${aluno.email || ''} &bull; ${aluno.bairro || ''}</div>
        <div class="flex gap-2 justify-center-mobile" style="margin-top:12px">
          <span class="badge badge-purple" style="font-size:0.85rem">📞 ${aluno.telefone || '—'}</span>
          <span class="badge badge-gold" style="font-size:0.85rem">🏠 ${aluno.bairro || '—'}</span>
        </div>
      </div>
    </div>
    <div class="grid-2 mb-4">
      <div class="card" style="display:flex;align-items:center;justify-content:center;gap:24px">
        <div class="mobile-hide">
            <svg width="86" height="86" viewBox="0 0 86 86">
              <circle cx="43" cy="43" r="38" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="8"/>
              <circle cx="43" cy="43" r="38" fill="none" stroke="${ringColor}" stroke-width="8"
                stroke-dasharray="${2 * Math.PI * 38}" stroke-dashoffset="${2 * Math.PI * 38 * (1 - parseFloat(pct) / 100)}"
                stroke-linecap="round" transform="rotate(-90 43 43)"/>
              <text x="43" y="47" text-anchor="middle" fill="${ringColor}" font-size="16" font-weight="800" font-family="Inter">${pct}%</text>
            </svg>
        </div>
        <div style="text-align:center">
          <div style="font-size:1.2rem;font-weight:800;color:${ringColor}">${pct}% Frequência</div>
          <div class="text-sm text-muted">${minhasPresencas.length} presenças em ${aulasRealizadas.length} aulas</div>
        </div>
      </div>
      <div class="card">
        <div style="font-size:1.1rem;font-weight:700;margin-bottom:12px">📝 Boletim de Notas</div>
        <div class="table-wrap">
            <table style="font-size:0.85rem">
                <thead>
                    <tr>
                        <th style="text-align:left">Módulo</th>
                        <th>AV1</th>
                        <th>AV2</th>
                        <th>Rec</th>
                        <th>Média</th>
                    </tr>
                </thead>
                <tbody>
                    ${_modulos.filter(m => m.id !== 'mod_inaugural').map(m => {
        const n = _notas.find(not => not.aluno_id === alunoId && not.modulo_id === m.id) || { av1: '-', av2: '-', av3: '-' };
        const av1 = parseFloat(n.av1) || 0;
        const av2 = parseFloat(n.av2) || 0;
        const av3 = n.av3 ? parseFloat(n.av3) : null;
        const mParcial = (av1 + (av2 * 2)) / 3;
        let mFinal = mParcial;
        if (mParcial < 6 && av3 !== null) mFinal = (mParcial + av3) / 2;

        const gradeColor = mFinal >= 6 ? 'var(--success)' : 'var(--danger)';
        const hasGrades = n.av1 !== '-' || n.av2 !== '-';

        return `
                        <tr>
                            <td style="text-align:left">${m.nome}</td>
                            <td>${n.av1}</td>
                            <td>${n.av2}</td>
                            <td>${n.av3 || '-'}</td>
                            <td style="font-weight:700;color:${hasGrades ? gradeColor : 'inherit'}">${hasGrades ? mFinal.toFixed(1) : '-'}</td>
                        </tr>`;
      }).join('')}
                </tbody>
            </table>
        </div>
      </div>
    </div>
    <div class="card">
      <div class="section-title" style="font-size:1rem;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center">
        <span>🎫 Histórico de Aulas e Presenças</span>
        <small class="text-muted" style="font-weight:400">Clique para alternar presença</small>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Módulo</th>
              <th>Status</th>
              <th style="text-align:center">Ação</th>
            </tr>
          </thead>
          <tbody>
            ${aulasRealizadas.sort((a, b) => b.data.localeCompare(a.data)).map(a => {
        const pres = minhasPresencas.find(p => p.data_aula === a.data);
        const mod = _modulos.find(m => m.id === a.modulo_id);
        const stClass = pres ? 'badge-green' : 'badge-red';
        const stLabel = pres ? '✅ Presente' : '❌ Ausente';

        return `
                <tr>
                  <td>${fmtDate(a.data)}</td>
                  <td>${mod ? mod.nome : '—'}</td>
                  <td><span class="badge ${stClass}">${stLabel}</span></td>
                  <td style="text-align:center">
                    ${pres
            ? `<button class="btn btn-danger btn-sm" onclick="manusearPresencaManual('${alunoId}', '${a.id}', '${a.data}', true)" title="Remover Presença">🗑️ Remover</button>`
            : `<button class="btn btn-primary btn-sm" onclick="manusearPresencaManual('${alunoId}', '${a.id}', '${a.data}', false)" title="Lançar Presença">✅ Lançar</button>`
          }
                  </td>
                </tr>`;
      }).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ---- Lógica de Lançamento Manual (Admin) ----

async function manusearPresencaManual(alunoId, aulaId, dataAula, jaPresente, skipConfirm = false) {
  if (jaPresente && !skipConfirm) {
    if (!confirm(`Deseja REMOVER a presença manual deste aluno nesta aula?`)) return;
  }

  try {
    toast('⏳ Processando...', 'info');
    await carregarPresencas(true);

    if (jaPresente) {
      // Remover presença (acha o id e apaga no Supabase)
      const pres = _presencas.find(p => p.aluno_id === alunoId && p.data_aula === dataAula);
      if (pres) {
        await sbDelete('presencas.csv', pres.id);
        _presencas = _presencas.filter(p => !(p.aluno_id === alunoId && p.data_aula === dataAula));
      }
    } else {
      // Adicionar presença manualmente
      const aula = _aulas.find(a => a.id === aulaId);
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const ticket = 'MAN' + Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
      const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const nova = {
        id: 'man' + genId(),
        aluno_id: alunoId,
        data_aula: dataAula,
        hora_confirmacao: hora,
        ticket_codigo: ticket,
        modulo_id: aula ? aula.modulo_id : ''
      };
      await ghAppendCsvLine('presencas.csv', nova);
      _presencas.push(nova);
    }

    toast('✅ Registro atualizado com sucesso!', 'success');
    await carregarPresencas(true);
    renderDashAluno(alunoId);
  } catch (e) {
    toast('Erro: ' + e.message, 'error');
  }
}

// ---- Detalhar Módulo no Dash ----

function toggleDashModuloDetalhes(moduloId) {
    const el = document.getElementById(`dash-mod-detalhe-${moduloId}`);
    if (!el) return;

    if (el.style.display === 'block') {
        el.style.display = 'none';
        return;
    }

    const hoje = new Date().toISOString().slice(0, 10);
    const aulasMod = _aulas.filter(a => a.modulo_id === moduloId && a.data <= hoje).sort((a,b) => b.data.localeCompare(a.data));
    const totalAlunos = _alunos.filter(al => (al.turma || '2026A') === _turmaGlobal).length;

    if (aulasMod.length === 0) {
        el.innerHTML = '<div class="text-muted">Nenhuma aula realizada neste módulo.</div>';
    } else {
        el.innerHTML = `
            <table style="width:100%">
                <thead style="color:var(--text2);font-size:0.75rem">
                    <tr><th style="text-align:left">Aula</th><th style="text-align:center">Presenças</th><th style="text-align:right">%</th></tr>
                </thead>
                <tbody>
                    ${aulasMod.map(au => {
                        const presCount = _presencas.filter(p => p.data_aula === au.data && p.modulo_id === moduloId).length;
                        const pct = totalAlunos > 0 ? ((presCount / totalAlunos) * 100).toFixed(0) : 0;
                        return `
                        <tr>
                            <td style="padding:4px 0">${fmtDate(au.data)}</td>
                            <td style="text-align:center">${presCount} / ${totalAlunos}</td>
                            <td style="text-align:right;font-weight:600" class="${pct >= 75 ? 'text-green' : pct >= 50 ? 'text-gold' : 'text-red'}">${pct}%</td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table>
        `;
    }
    el.style.display = 'block';
}

// Exporta para o escopo global
window.manusearPresencaManual = manusearPresencaManual;
window.toggleDashModuloDetalhes = toggleDashModuloDetalhes;
