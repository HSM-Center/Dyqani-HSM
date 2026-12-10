// ============================================================
// RAPORTI XHIRO DITORE
// ============================================================

let xhiroHistoriku = JSON.parse(localStorage.getItem('tp_xhiro_historiku') || '[]');
let xhiroDataFunditMbyllje = localStorage.getItem('tp_xhiro_data_fundit') || '';
let xhiroTsFundit = parseInt(localStorage.getItem('tp_xhiro_ts_fundit') || '0', 10);
// Arkëtime debitorësh — çdo pagesë e bërë pas mbylljes xhiro
let arketimet = JSON.parse(localStorage.getItem('tp_arketimet') || '[]');

function llogaritXhiroSotme() {
  const sot = today();
  let cash = 0;
  let debitor = 0;
  let arkCash = 0; // arkëtime debitorësh sot
  
  const faturaSot = {};
  
  shitjet.forEach(s => {
    if (s.pag === 'Preventiv') return;
    
    const ts = s.ts != null ? Number(s.ts) : 0;
    if (ts <= xhiroTsFundit) return;
    
    if (!faturaSot[s.fat]) {
      faturaSot[s.fat] = { itemsTotal: 0, pag: s.pag, fat: s.fat };
    }
    faturaSot[s.fat].itemsTotal += (s.sasia * s.cms);
  });
  
  Object.values(faturaSot).forEach(f => {
    const meta = faturatMeta[f.fat] || {};
    const kaTVSH = meta.tvshOpt === 'po';
    const totalMeTVSH = kaTVSH ? f.itemsTotal * 1.2 : f.itemsTotal;
    
    if (f.pag === 'Debitor') {
      debitor += totalMeTVSH;
    } else if (f.pag === 'Pjesërisht') {
      // Në xhiro shkon vetëm shuma që është paguar vërtet (Cash)
      const vleftaPaguar = Number(meta.paguar || 0);
      cash += vleftaPaguar;
      debitor += Math.max(0, totalMeTVSH - vleftaPaguar);
    } else {
      cash += totalMeTVSH;
    }
  });

  // Shto arkëtimet e debitorëve të bëra sot (pas xhiros së fundit)
  arketimet.forEach(a => {
    if (a.ts > xhiroTsFundit) {
      arkCash += a.shuma;
    }
  });
  
  // Total Xhiro është vetëm Cash nga shitjet + Arkëtimet nga debitorët
  return { cash, debitor, arkCash, total: cash + arkCash };
}

function mbylleXhiron() {
  const sot = today();
  const _xh = llogaritXhiroSotme();
  const totaliLlogaritur = _xh.total;
  
  if (totaliLlogaritur === 0 && _xh.debitor === 0) {
    alert('ℹ Xhiro e sotme është 0 Lek. Nuk ka asgjë për të mbyllur.');
    return;
  }

  const arkSot = arketimet.filter(a => a.ts > xhiroTsFundit);
  const totArk = arkSot.reduce((s,a)=>s+a.shuma,0);

  const periudhaLabel = xhiroTsFundit > 0
    ? `nga ${new Date(xhiroTsFundit).toLocaleDateString('sq-AL')} deri ${sot}`
    : `deri ${sot}`;

  const inputStr = prompt(`💵 Xhiro e llogaritur automatikisht: ${fmtL(totaliLlogaritur)}\n\nFut shumën reale të Cash-it që po mbyllet (mund ta ndryshosh nëse arka fizike ndryshon):`, totaliLlogaritur);

  if (inputStr === null) return; // anuloi

  const totaliReal = parseFloat(String(inputStr).replace(/[^\d.,-]/g, '').replace(',', '.'));
  if (isNaN(totaliReal) || totaliReal < 0) {
    alert('⚠ Shuma e futur nuk është e vlefshme.');
    return;
  }

  const diferenca = totaliReal - totaliLlogaritur;

  if (!confirm(`⚠ Jeni duke mbyllur xhiron (${periudhaLabel}).\n💵 Xhiro e llogaritur: ${fmtL(totaliLlogaritur)}\n✏️ Xhiro që po mbyllet: ${fmtL(totaliReal)}${diferenca !== 0 ? `\n⚖️ Diferenca: ${diferenca > 0 ? '+' : ''}${fmtL(diferenca)}` : ''}\n🔴 Debitor i ri: ${fmtL(_xh.debitor)}\nVazhdoni?`)) {
    return;
  }

  const mbyllja = {
    data: sot,
    periudha: periudhaLabel,
    ts: Date.now(),
    totali: totaliReal,
    totaliLlogaritur: totaliLlogaritur,
    diferenca: diferenca,
    cash: _xh.cash,
    arkCash: _xh.arkCash,
    debitor: _xh.debitor,
    numriFaturave: [...new Set(shitjet.filter(s => s.pag !== 'Preventiv' && (s.ts != null ? Number(s.ts) : 0) > xhiroTsFundit).map(s => s.fat))].length,
    detajet: shitjet.filter(s => s.pag !== 'Preventiv' && (s.ts != null ? Number(s.ts) : 0) > xhiroTsFundit).map(s => {
      const meta = faturatMeta[s.fat] || {};
      const vlera = s.sasia * s.cms;
      const totalMeTVSH = meta.tvshOpt === 'po' ? vlera * 1.2 : vlera;
      return {
        fat: s.fat,
        kli: s.kli,
        prod: s.prod === 'SERVIS' ? (s.name || 'Servis') : s.prod,
        sasia: s.sasia,
        cms: s.cms,
        pag: s.pag,
        total: totalMeTVSH
      };
    }),
    arketimet: arkSot  // arkëtimet e debitorëve të bëra sot
  };

  xhiroHistoriku.push(mbyllja);
  xhiroDataFunditMbyllje = sot;
  xhiroTsFundit = Date.now();
  localStorage.setItem('tp_xhiro_data_fundit', xhiroDataFunditMbyllje);
  localStorage.setItem('tp_xhiro_ts_fundit', String(xhiroTsFundit));
  localStorage.setItem('tp_xhiro_historiku', JSON.stringify(xhiroHistoriku));
  save();

  renderXhiro();
  alert(`✅ Xhiro (${periudhaLabel}) u mbyll me sukses!\n💵 Xhiro e mbyllur: ${fmtL(totaliReal)}${diferenca !== 0 ? `\n⚖️ Diferenca nga llogaritja: ${diferenca > 0 ? '+' : ''}${fmtL(diferenca)}` : ''}\n🔴 Debitor i ri: ${fmtL(_xh.debitor)}\nXhiro e re fillon nga 0.`);
}

function shikoDetajetXhiro(index) {
  const mbyllja = xhiroHistoriku[index];
  if (!mbyllja) return;

  const container = document.getElementById('xhiro-detail-content');
  const curr = 'ALL';

  // Group detajet by fatura
  const fatMap = {};
  (mbyllja.detajet || []).forEach(d => {
    if (!fatMap[d.fat]) fatMap[d.fat] = { fat: d.fat, kli: d.kli, pag: d.pag||'Cash', items: [], total: 0 };
    fatMap[d.fat].items.push(d);
    fatMap[d.fat].total += d.total;
  });
  const faturat = Object.values(fatMap);

  // Totalet
  const totGjithsej = faturat.reduce((s,f)=>s+f.total,0);
  const totDebitor  = faturat.filter(f=>f.pag==='Debitor').reduce((s,f)=>s+f.total,0);
  const totCash     = totGjithsej - totDebitor;
  const totArk      = (mbyllja.arketimet||[]).reduce((s,a)=>s+a.shuma,0);

  // Rows — grouped by fatura with color per pag
  let rows = faturat.map(f => {
    const isDebitor = f.pag === 'Debitor';
    const isServis = f.pag === 'Servis';
    const rowBg = isDebitor ? '#fff5f5' : isServis ? '#fefce8' : '#f0fdf4';
    const totalColor = isDebitor ? '#dc2626' : isServis ? '#a16207' : '#16a34a';
    const pagLabel = isDebitor
      ? `<span style="font-size:10px;font-weight:700;color:#dc2626;background:#fef2f2;padding:2px 7px;border-radius:20px">🔴 Debitor</span>`
      : isServis
      ? `<span style="font-size:10px;font-weight:700;color:#a16207;background:#fef9c3;padding:2px 7px;border-radius:20px">🔧 Servis</span>`
      : `<span style="font-size:10px;font-weight:700;color:#16a34a;background:#f0fdf4;padding:2px 7px;border-radius:20px">💵 ${f.pag}</span>`;

    const itemRows = f.items.map(d => `
      <tr style="background:${rowBg}">
        <td style="padding:10px 12px;font-family:'JetBrains Mono',monospace;font-size:12px;color:var(--accent);font-weight:700;border:1px solid #e2e8f0">${d.fat}</td>
        <td style="padding:10px 12px;font-weight:600;border:1px solid #e2e8f0">${d.kli}</td>
        <td style="padding:10px 12px;color:var(--text2);border:1px solid #e2e8f0">${d.prod||'—'}</td>
        <td style="padding:10px 12px;text-align:center;border:1px solid #e2e8f0">${d.sasia}</td>
        <td style="padding:10px 12px;text-align:right;border:1px solid #e2e8f0">${fmtModal(d.cms,curr)}</td>
        <td style="padding:10px 12px;text-align:center;border:1px solid #e2e8f0">${pagLabel}</td>
        <td style="padding:10px 12px;text-align:right;font-weight:700;color:${totalColor};border:1px solid #e2e8f0">${fmtModal(d.total,curr)}</td>
      </tr>`).join('');

    return itemRows;
  }).join('');

  // Footer llogaritje
  const footerRows = `
    <tr style="border-top:2px solid #e5e7eb;background:#f9fafb">
      <td colspan="5" style="padding:8px 10px;font-weight:700;color:var(--text)">📊 Totali i të gjitha shitjeve</td>
      <td></td>
      <td style="padding:8px 10px;text-align:right;font-weight:800;font-size:14px;color:var(--text)">${fmtModal(totGjithsej,curr)}</td>
    </tr>
    ${totDebitor>0?`<tr style="background:#fff5f5">
      <td colspan="5" style="padding:6px 10px;font-weight:600;color:#dc2626">🔴 Zbritem Debitorët</td>
      <td></td>
      <td style="padding:6px 10px;text-align:right;font-weight:700;color:#dc2626">− ${fmtModal(totDebitor,curr)}</td>
    </tr>`:''}
    ${totArk>0?`<tr style="background:#f5f3ff">
      <td colspan="5" style="padding:6px 10px;font-weight:600;color:#7c3aed">💵 + Arkëtime Debitorësh</td>
      <td></td>
      <td style="padding:6px 10px;text-align:right;font-weight:700;color:#7c3aed">+ ${fmtModal(totArk,curr)}</td>
    </tr>`:''}
    <tr style="border-top:2px solid #16a34a;background:#f0fdf4">
      <td colspan="5" style="padding:10px 10px;font-weight:800;color:#16a34a;font-size:14px">✅ Total i Arkëtuar (Cash)</td>
      <td></td>
      <td style="padding:10px 10px;text-align:right;font-weight:900;font-size:16px;color:#16a34a">${fmtModal(totCash+totArk,curr)}</td>
    </tr>
    ${totDebitor>0?`<tr style="background:#fef2f2">
      <td colspan="5" style="padding:6px 10px;font-size:11px;color:#dc2626">🔴 Debitor i mbetur (jo i arkëtuar)</td>
      <td></td>
      <td style="padding:6px 10px;text-align:right;font-size:13px;font-weight:700;color:#dc2626">${fmtModal(totDebitor,curr)}</td>
    </tr>`:''}
  `;

  // Arkëtime section (nëse ka)
  let arkSection = '';
  if((mbyllja.arketimet||[]).length > 0){
    arkSection = `
    <div style="margin-top:1.25rem;border-radius:10px;overflow:hidden;border:1px solid #ede9fe">
      <div style="background:#f5f3ff;padding:8px 14px;font-size:12px;font-weight:700;color:#7c3aed;text-transform:uppercase;letter-spacing:.05em">
        💵 Arkëtime Debitorësh të Bëra Sot
      </div>
      <table style="font-size:12px;width:100%;border-collapse:collapse">
        <thead><tr style="background:#ede9fe">
          <th style="padding:6px 10px;text-align:left;color:#7c3aed">Nr. Faturës</th>
          <th style="padding:6px 10px;text-align:left;color:#7c3aed">Klienti</th>
          <th style="padding:6px 10px;text-align:left;color:#7c3aed">Data Faturës</th>
          <th style="padding:6px 10px;text-align:right;color:#7c3aed">Arkëtuar</th>
        </tr></thead>
        <tbody>${mbyllja.arketimet.map(a=>`<tr style="border-top:1px solid #ede9fe">
          <td style="padding:6px 10px;font-family:'JetBrains Mono',monospace;font-weight:700;color:var(--accent)">${a.fat}</td>
          <td style="padding:6px 10px;font-weight:600">${a.kli}</td>
          <td style="padding:6px 10px;color:var(--text3)">${a.dataFat||'—'}</td>
          <td style="padding:6px 10px;text-align:right;font-weight:700;color:#7c3aed">${fmtModal(a.shuma,curr)}</td>
        </tr>`).join('')}</tbody>
      </table>
    </div>`;
  }

  // Ora mbylljes
  const oraStr = mbyllja.ts
    ? `🕐 ${String(new Date(mbyllja.ts).getHours()).padStart(2,'0')}:${String(new Date(mbyllja.ts).getMinutes()).padStart(2,'0')}`
    : '';

  container.innerHTML = `
    <div style="margin-bottom:1rem;padding:.75rem;background:#f8fafc;border-radius:10px;border:1px solid var(--border)">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:.5rem;font-size:14px;font-weight:700">
        <span>📅 ${mbyllja.data} &nbsp;<span style="font-size:12px;color:var(--text3);font-weight:500">${oraStr}</span></span>
        <span style="color:#16a34a">✅ Cash: ${fmtModal(totCash+totArk,curr)}</span>
      </div>
      <div style="display:flex;gap:1.25rem;margin-top:.5rem;flex-wrap:wrap">
        <span style="font-size:12px;color:var(--text3)">🧾 <b style="color:var(--text)">${mbyllja.numriFaturave||0}</b> fatura</span>
        <span style="font-size:12px;color:var(--text3)">💵 Cash shitje: <b style="color:#16a34a">${fmtModal(totCash,curr)}</b></span>
        ${totArk>0?`<span style="font-size:12px;color:var(--text3)">💵 Arkëtime: <b style="color:#7c3aed">${fmtModal(totArk,curr)}</b></span>`:''}
        ${totDebitor>0?`<span style="font-size:12px;color:var(--text3)">🔴 Debitor: <b style="color:#dc2626">${fmtModal(totDebitor,curr)}</b></span>`:''}
      </div>
    </div>

    <div style="overflow-x:auto;-webkit-overflow-scrolling:touch">
    <table style="font-size:13px;width:100%;border-collapse:collapse;min-width:520px;border:1px solid #e2e8f0">
      <thead style="background:#f8fafc;border-bottom:2px solid #0f172a">
        <tr>
          <th style="padding:12px;text-align:left;font-weight:700;border:1px solid #e2e8f0">Nr. Faturës</th>
          <th style="padding:12px;text-align:left;font-weight:700;border:1px solid #e2e8f0">Klienti</th>
          <th style="padding:12px;text-align:left;font-weight:700;border:1px solid #e2e8f0">Produkti</th>
          <th style="padding:12px;text-align:center;font-weight:700;border:1px solid #e2e8f0">Sasia</th>
          <th style="padding:12px;text-align:right;font-weight:700;border:1px solid #e2e8f0">Çmimi</th>
          <th style="padding:12px;text-align:center;font-weight:700;border:1px solid #e2e8f0">Pagesa</th>
          <th style="padding:12px;text-align:right;font-weight:700;border:1px solid #e2e8f0">Totali</th>
        </tr>
      </thead>
      <tbody>
        ${rows || '<tr><td colspan="7" style="text-align:center;color:var(--text3);padding:1rem;">Nuk ka detaje</td></tr>'}
        ${footerRows}
      </tbody>
    </table>
    </div>
    ${arkSection}
  `;

  document.getElementById('modal-xhiro-detail').classList.add('open');
}

function renderXhiro() {
  const sot = today();
  const totalSot = llogaritXhiroSotme();
  
  document.getElementById('xhiro-sot').textContent = fmtL(totalSot.cash + totalSot.arkCash);
  document.getElementById('xhiro-cash').textContent = fmtL(totalSot.cash);
  document.getElementById('xhiro-debitor').textContent = fmtL(totalSot.debitor);
  // Show arkëtime info if any
  const arkEl = document.getElementById('xhiro-arketim-info');
  if(arkEl) arkEl.style.display = totalSot.arkCash > 0 ? 'block' : 'none';
  if(arkEl && totalSot.arkCash > 0) arkEl.textContent = `💵 Nga të cilat arkëtime debitorësh: ${fmtL(totalSot.arkCash)}`;
  if (xhiroTsFundit > 0) {
    const mbylljaHere = new Date(xhiroTsFundit);
    const dataMbylljes = mbylljaHere.toLocaleDateString('sq-AL');
    const h = String(mbylljaHere.getHours()).padStart(2,'0');
    const m = String(mbylljaHere.getMinutes()).padStart(2,'0');
    document.getElementById('xhiro-date-sot').textContent = `(nga ${dataMbylljes} ${h}:${m} deri ${sot})`;
  } else {
    document.getElementById('xhiro-date-sot').textContent = `(që nga fillimi deri ${sot})`;
  }

  const historikuSorted = [...xhiroHistoriku].reverse();
  
  const tbody = document.getElementById('xhiro-body');
  if (!historikuSorted.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text3);padding:1.5rem;">Nuk ka ende mbyllje xhiro.</td></tr>`;
    return;
  }

  document.querySelector('#xhiro-head tr').innerHTML = '<th>Data & Ora Mbylljes</th><th>💵 Cash (i arkëtuar)</th><th>🔴 Debitor</th><th>Fatura</th><th>Veprime</th>';

  tbody.innerHTML = historikuSorted.map((m, idx) => {
    const realIndex = xhiroHistoriku.length - 1 - idx;
    let oraStr = '';
    if(m.ts){
      const d=new Date(m.ts);
      const hh=String(d.getHours()).padStart(2,'0');
      const mm=String(d.getMinutes()).padStart(2,'0');
      oraStr=` <span style="font-size:11px;color:var(--text3);font-weight:500">🕐 ${hh}:${mm}</span>`;
    }
    const cashReal = m.totali != null ? m.totali : ((m.cash||0) + (m.arkCash||0));
    const debReal  = m.debitor||0;
    const difBadge = (m.diferenca && m.diferenca !== 0)
      ? ` <span style="font-size:10px;color:${m.diferenca>0?'#16a34a':'#dc2626'};font-weight:600">(${m.diferenca>0?'+':''}${fmtL(m.diferenca)})</span>`
      : '';
    return `
      <tr>
        <td style="font-weight:600;">${m.data}${oraStr}</td>
        <td style="font-weight:700;color:${cashReal>0?'#16a34a':'var(--text3)'};">${fmtL(cashReal)}${difBadge}</td>
        <td style="font-weight:700;color:${debReal>0?'#dc2626':'var(--text3)'};">${debReal>0?fmtL(debReal):'—'}</td>
        <td>${m.numriFaturave || 0}</td>
        <td style="display:flex;gap:4px">
          <button class="btn btn-outline btn-sm" onclick="shikoDetajetXhiro(${realIndex})">👁 Detaje</button>
          ${currentRole === 'admin' || currentRole === 'manager' ? `<button class="btn btn-danger btn-sm" onclick="fshiMbylljeXhiro(${realIndex})">🗑</button>` : ''}
        </td>
      </tr>
    `;
  }).join('');
}

function fshiMbylljeXhiro(index) {
  const mbyllja = xhiroHistoriku[index];
  if (!mbyllja) return;
  if (!confirm(`A jeni i sigurt që doni të fshini mbylljen e datës ${mbyllja.data} me total ${fmtL(mbyllja.totali)}?`)) return;
  
  xhiroHistoriku.splice(index, 1);
  localStorage.setItem('tp_xhiro_historiku', JSON.stringify(xhiroHistoriku));
  
  const last = xhiroHistoriku[xhiroHistoriku.length - 1];
  xhiroDataFunditMbyllje = last ? last.data : '';
  localStorage.setItem('tp_xhiro_data_fundit', xhiroDataFunditMbyllje);
  
  if (last) {
    xhiroTsFundit = last.ts || 0; 
  } else {
    xhiroTsFundit = 0;
  }
  localStorage.setItem('tp_xhiro_ts_fundit', String(xhiroTsFundit));
  
  renderXhiro();
}

function exportXhiroExcel() {
  const data = xhiroHistoriku.map(m => ({
    'Data': m.data,
    'Cash': m.cash != null ? m.cash : m.totali,
    'Debitor': m.debitor != null ? m.debitor : 0,
    'Xhiro e Mbyllur': m.totali,
    'Numri i Faturave': m.numriFaturave || 0
  }));
  const _xhSot = llogaritXhiroSotme();
  data.push({
    'Data': 'XHIRO E SOTME (E PAZERUAR)',
    'Cash': _xhSot.cash,
    'Debitor': _xhSot.debitor,
    'Xhiro e Mbyllur': _xhSot.total,
    'Numri i Faturave': '—'
  });

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Xhiro');
  XLSX.writeFile(wb, `Xhiro_Ditore_${today()}.xlsx`);
}

function printXhiro() {
  const historikuSorted = [...xhiroHistoriku].reverse();
  let rows = historikuSorted.map(m => `
    <tr>
      <td style="padding:6px 10px;border-bottom:1px solid #eee;">${m.data}</td>
      <td style="padding:6px 10px;border-bottom:1px solid #eee;text-align:center;">${m.numriFaturave || 0}</td>
      <td style="padding:6px 10px;border-bottom:1px solid #eee;text-align:right;font-weight:700;">${fmtL(m.totali)}</td>
    </tr>
  `).join('');

  const printWin = window.open('', '_blank', 'width=800,height=600');
  printWin.document.write(`
    <!DOCTYPE html>
    <html>
    <head><meta charset="UTF-8"><title>Raport Xhiro</title>
    <style>
      body { font-family: 'Inter', sans-serif; padding: 2rem; }
      h1 { font-size: 22px; margin-bottom: 0.5rem; }
      table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
      th { background: #1a1d27; color: #fff; padding: 8px 12px; text-align: left; font-size: 12px; text-transform: uppercase; }
      td { padding: 6px 12px; border-bottom: 1px solid #eee; }
      .total-row { font-weight: 700; background: #f0f4ff; }
      .footer { margin-top: 2rem; font-size: 11px; color: #999; text-align: center; border-top: 1px solid #ddd; padding-top: 1rem; }
    </style>
    </head>
    <body>
      <h1>📋 Raporti i Xhiros Ditore</h1>
      <p style="color:#666;font-size:13px;">${bizCfg.emri} · ${today()}</p>
      <table>
        <thead><tr><th>Data</th><th style="text-align:center">Numri i Faturave</th><th style="text-align:right">Xhiro e Mbyllur</th></tr></thead>
        <tbody>
          ${rows}
          <tr class="total-row">
            <td style="text-align:right;font-size:14px;">TOTALI:</td>
            <td style="text-align:center;font-size:14px;">${xhiroHistoriku.reduce((s,m) => s + (m.numriFaturave || 0), 0)}</td>
            <td style="text-align:right;font-size:14px;">${fmtL(xhiroHistoriku.reduce((s,m) => s + m.totali, 0))}</td>
          </tr>
        </tbody>
      </table>
      <div class="footer">${bizCfg.footer || ''} · ${bizCfg.emri}</div>
      <script>window.onload = function() { window.print(); }<\/script>
    </body>
    </html>
  `);
  printWin.document.close();
}

// ============================================================
// FUND I RAPORTIT XHIRO DITORE
// ============================================================

function kpiCard(icon,val,lbl,color,trend){
  return `<div class="kpi ${color}">
    <div class="kpi-icon">${icon}</div>
    <div class="kpi-body">
      <div class="kpi-val">${val}</div>
      <div class="kpi-lbl">${lbl}</div>
      ${trend?`<div class="kpi-trend up">${trend}</div>`:''}
    </div>
  </div>`;
}

function updateAlarmBadge(){
  const n=products.filter(p=>p.stok<=p.min).length;
  const el=document.getElementById('alarm-badge');
  el.style.display=n>0?'inline':'none';el.textContent=n;
}

function renderDashboard(){
  const totS=shitjet.filter(s=>s.pag!=='Preventiv').reduce((s,x)=>s+x.sasia*x.cms,0);
  const totB=blerjet.reduce((s,x)=>s+x.sasia*x.cmb,0);
  const totF=shitjet.filter(s=>s.pag!=='Preventiv').reduce((s,x)=>{const p=getProd(x.prod);return s+x.sasia*(x.cms-(p?p.cmb:0));},0);
  const alarme=products.filter(p=>p.stok<=p.min);
  const isUser=(currentRole==='user');

  if(isUser){
    document.getElementById('dash-kpi').innerHTML=
      kpiCard('🏪',products.length,'Produkte Aktive','purple','')+
      kpiCard('⚠️',alarme.length,'Alarme Stoku','red',alarme.length>0?'Kërkon vëmendje':'Gjithçka mirë');
  } else {
    document.getElementById('dash-kpi').innerHTML=
      kpiCard('💰',fmtL(totS),'Xhiro Totale','blue','↑ Të gjitha kohërat')+
      kpiCard('📦',fmtL(totB),'Blerje Totale','amber','')+
      kpiCard('📈',fmtL(totF),'Fitim Bruto','green','Marzha: '+(totS>0?(totF/totS*100).toFixed(1)+'%':'—'))+
      kpiCard('🏪',products.length,'Produkte Aktive','purple','')+
      kpiCard('⚠️',alarme.length,'Alarme Stoku','red',alarme.length>0?'Kërkon vëmendje':'');
  }

  const chartsSection=document.getElementById('dash-charts-section');
  const alarmeUser=document.getElementById('dash-alarme-user');
  if(isUser){
    if(chartsSection) chartsSection.style.display='none';
    if(alarmeUser) alarmeUser.style.display='block';
    const ul=document.getElementById('dash-alarme-user-list');
    if(ul){
      if(alarme.length===0){
        ul.innerHTML='<div style="color:#16a34a;font-size:13px;font-weight:600">✅ Asnjë alarm — stoku është mirë!</div>';
      } else {
        ul.innerHTML=alarme.map(p=>`
          <div style="display:flex;align-items:center;gap:.6rem;padding:.55rem 0;border-bottom:1px solid #fed7aa">
            <div style="font-size:20px">📦</div>
            <div style="flex:1;min-width:0">
              <div style="font-size:13px;font-weight:700;color:#92400e">${p.name}</div>
              <div style="font-size:11px;color:#b45309">Minimumi: ${p.min} ${p.nje}</div>
            </div>
            <div style="font-size:20px;font-weight:800;color:#ef4444">${p.stok} <span style="font-size:11px;font-weight:500">${p.nje}</span></div>
          </div>`).join('');
      }
    }
  } else {
    if(chartsSection) chartsSection.style.display='block';
    if(alarmeUser) alarmeUser.style.display='none';

    const el1=document.getElementById('dash-total-shitje');
    const el2=document.getElementById('dash-total-blerje');
    const el3=document.getElementById('dash-total-fitim');
    if(el1)el1.textContent=fmtL(totS);
    if(el2)el2.textContent=fmtL(totB);
    if(el3)el3.textContent=fmtL(totF);

    const alMini=document.getElementById('dash-alarme-mini');
    if(alMini){
      if(alarme.length===0){
        alMini.innerHTML='<div style="color:#16a34a;font-size:13px;padding:.5rem 0;font-weight:600">✅ Asnjë alarm — stoku është mirë!</div>';
      } else {
        alMini.innerHTML=alarme.map(p=>`
          <div style="display:flex;align-items:center;gap:.6rem;padding:.5rem 0;border-bottom:1px solid #fed7aa">
            <div style="font-size:20px">📦</div>
            <div style="flex:1;min-width:0">
              <div style="font-size:12px;font-weight:700;color:#92400e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${p.name}</div>
              <div style="font-size:11px;color:#b45309">Min: ${p.min} ${p.nje}</div>
            </div>
            <div style="font-size:18px;font-weight:800;color:#ef4444">${p.stok}</div>
          </div>`).join('');
      }
    }
    renderCharts(totS,totB);
  }

  const alEl=document.getElementById('dash-alarme');
  if(alEl) alEl.innerHTML='';
}

function renderCharts(totS,totB){
  const allDates=[...new Set([...shitjet.map(s=>s.data),...blerjet.map(b=>b.data)])].sort().slice(-7);
  const labels=allDates.map(d=>d.slice(5));
  const dataS=allDates.map(d=>shitjet.filter(s=>s.data===d&&s.pag!=='Preventiv').reduce((a,s)=>a+s.sasia*s.cms,0));
  const dataB=allDates.map(d=>blerjet.filter(b=>b.data===d).reduce((a,b)=>a+b.sasia*b.cmb,0));

  if(mainChart)mainChart.destroy();
  const ctx=document.getElementById('chart-main');
  if(!ctx)return;
  mainChart=new Chart(ctx,{
    type:'bar',
    data:{labels,datasets:[
      {label:'Shitje',data:dataS,backgroundColor:'rgba(79,110,247,.9)',borderRadius:8,borderSkipped:false,hoverBackgroundColor:'rgba(124,92,252,1)'},
      {label:'Blerje',data:dataB,backgroundColor:'rgba(245,158,11,.7)',borderRadius:8,borderSkipped:false,hoverBackgroundColor:'rgba(245,158,11,.9)'},
    ]},
    options:{responsive:true,maintainAspectRatio:false,
      plugins:{
        legend:{labels:{font:{family:'Inter',size:11},boxWidth:10,color:'rgba(255,255,255,.7)'}},
        tooltip:{callbacks:{label:ctx=>' '+fmtL(ctx.parsed.y)},backgroundColor:'rgba(0,0,0,.8)',padding:10,cornerRadius:8}
      },
      scales:{
        x:{grid:{display:false},ticks:{font:{family:'Inter',size:10},color:'rgba(255,255,255,.5)'},border:{display:false}},
        y:{grid:{color:'rgba(255,255,255,.06)'},ticks:{font:{family:'Inter',size:10},color:'rgba(255,255,255,.4)',callback:v=>fmtL(v)},border:{display:false}}
      }
    }
  });

  const katMap={};
  shitjet.filter(s=>s.pag!=='Preventiv').forEach(s=>{const p=getProd(s.prod);const k=p?p.kat:'Tjetër';katMap[k]=(katMap[k]||0)+s.sasia*s.cms;});
  const katLabels=Object.keys(katMap);
  const katData=Object.values(katMap);
  const colors=['#4f6ef7','#22c55e','#f59e0b','#ef4444','#8b5cf6','#06b6d4','#f97316'];

  if(donutChart)donutChart.destroy();
  const ctx2=document.getElementById('chart-donut');
  if(!ctx2)return;
  donutChart=new Chart(ctx2,{
    type:'doughnut',
    data:{labels:katLabels,datasets:[{data:katData,backgroundColor:colors.slice(0,katLabels.length),borderWidth:3,borderColor:'#fff',hoverOffset:6}]},
    options:{responsive:true,maintainAspectRatio:false,cutout:'68%',plugins:{legend:{position:'bottom',labels:{font:{family:'Inter',size:11},boxWidth:10,padding:8}},tooltip:{callbacks:{label:ctx=>' '+fmtL(ctx.parsed)}}}}
  });
}

function dashProdSearch(q){
  const res=document.getElementById('dash-prod-results');
  if(!res)return;
  q=q.trim().toLowerCase();
  if(!q){res.innerHTML='';return;}
  const found=products.filter(p=>
    p.name.toLowerCase().includes(q)||
    (p.id||'').toLowerCase().includes(q)||
    (p.kat||'').toLowerCase().includes(q)
  ).slice(0,8);
  if(!found.length){
    res.innerHTML='<div style="color:var(--text3);font-size:13px;padding:.25rem 0">Asnjë produkt u gjet.</div>';
    return;
  }
  res.innerHTML=`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:.6rem">
    ${found.map(p=>{
      const low=p.stok<=p.min;
      return `<div style="display:flex;align-items:center;gap:.75rem;background:${low?'#fef2f2':'#f8fafc'};border:1.5px solid ${low?'#fecaca':'var(--border)'};border-radius:12px;padding:.7rem 1rem;cursor:pointer;transition:box-shadow .15s" onclick="toggleInlineShitje(true);setTimeout(()=>dsSelectProd('${p.id}'),80)" title="Kliko për të shitur">
        <div style="font-size:28px;width:40px;text-align:center">${prodEmoji(p.kat)}</div>
        <div style="flex:1;min-width:0">
          <div style="font-size:12px;font-weight:700;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${p.name}</div>
          <div style="font-size:11px;color:var(--text3);margin-top:1px">${p.id} · ${p.kat}</div>
          <div style="display:flex;gap:.75rem;margin-top:4px;align-items:center">
            <span style="font-size:13px;font-weight:800;color:var(--accent)">${fmtL(p.cms)}</span>
            <span style="font-size:11px;font-weight:600;color:${low?'#ef4444':'#16a34a'}">${p.stok} ${p.nje}${low?' ⚠️':''}</span>
          </div>
        </div>
        <div style="font-size:18px;opacity:.4">⬆</div>
      </div>`;
    }).join('')}
  </div>`;
}

function exportArkivExcel(){
  if(!fatScopedCache.length){alert('Nuk ka fatura për të eksportuar në këtë periudhë.');return;}
  const data=fatScopedCache.map(f=>{
    const meta=getFatureMeta(f.fat);
    const tvsh = meta.tvshOpt === 'po' ? f.vlera * 0.2 : 0;
    const bazaPaTvsh = f.vlera - tvsh;
    return {
      'Nr. Faturës': f.fat,
      'Data': f.data,
      'Tipi': f.tipi,
      'Palë Tjetër': f.pale,
      'Vlera (Bazë pa TVSH)': bazaPaTvsh,
      'TVSH 20%': tvsh,
      'Total (me TVSH)': f.vlera,
      'Statusi': f.tipi==='Shitje'?getFatureStatus(f.fat):'paguar'
    };
  });
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  const emriPeriudhe = (document.getElementById('fat-search')?.value||'').trim() ? 'Kerkim' : (fatArkivMuaj?muajLabel(fatArkivMuaj):muajLabel(muajiAktualKey()));
  XLSX.utils.book_append_sheet(wb, ws, 'Faturat');
  XLSX.writeFile(wb, `Faturat_${emriPeriudhe.replace(/\s+/g,'_')}_${today()}.xlsx`);
}

function renderBilanci(){
  const ngaEl=document.getElementById('bil-nga');
  const deriEl=document.getElementById('bil-deri');
  const nga=ngaEl?.value||'';
  const deri=deriEl?.value||'';
  let filteredBlerjet=blerjet;
  let filteredShitjet=shitjet.filter(s=>s.pag!=='Preventiv');
  let filteredShpenzimet=shpenzimet;
  if(nga||deri){
    filteredBlerjet=blerjet.filter(b=>{if(nga&&b.data<nga)return false;if(deri&&b.data>deri)return false;return true;});
    filteredShitjet=filteredShitjet.filter(s=>{if(nga&&s.data<nga)return false;if(deri&&s.data>deri)return false;return true;});
    filteredShpenzimet=shpenzimet.filter(sh=>{if(nga&&sh.data<nga)return false;if(deri&&sh.data>deri)return false;return true;});
  }
  document.getElementById('bil-period-label').textContent=nga||deri?`Perioda: ${nga||'fillimi'} deri ${deri||'sot'}`:'Të gjitha perioda';
  const totS=filteredShitjet.reduce((s,x)=>s+x.sasia*x.cms,0);
  const totB=filteredBlerjet.reduce((s,x)=>s+x.sasia*x.cmb,0);
  const fBruto=totS-totB;
  const shpOp=filteredShpenzimet.reduce((s,x)=>s+x.vlera,0);
  const fOp=fBruto-shpOp;
  const fNeto=fOp;
  document.getElementById('bil-kpi').innerHTML=
    kpiCard('💰',fmtL(totS),'Xhiro','green','')+
    kpiCard('📦',fmtL(totB),'Kosto Mallrash','amber','')+
    kpiCard('📈',fmtL(fNeto),'Fitim Neto',fNeto>0?'blue':'red','');
  
  const fitimiBretoHtml=`
    <div style="margin-bottom:1.5rem;padding:1rem;background:#f0fdf4;border-radius:10px;border-left:4px solid #16a34a">
      <div style="font-weight:700;color:#16a34a;margin-bottom:.75rem;font-size:14px">FITIMI BRUTO</div>
      <div class="bil-row"><span>Xhiro nga Shitjet</span><span style="font-weight:600;color:#16a34a">${fmtL(totS)}</span></div>
      <div class="bil-row"><span>Kosto e Mallrave</span><span style="font-weight:600;color:#dc2626">(${fmtL(totB)})</span></div>
      <div class="bil-row" style="border-top:2px solid #16a34a;padding-top:8px;margin-top:8px"><span style="font-weight:700">Fitimi Bruto</span><span style="font-weight:800;color:#16a34a;font-size:15px">${fmtL(fBruto)}</span></div>
    </div>`;
  // Grupojmë blerjet sipas faturës për t'i shfaqur si rreshta shtesë (vetëm për pamje/informacion)
  const blerjeByFat={};
  filteredBlerjet.forEach(b=>{
    if(!blerjeByFat[b.fat])blerjeByFat[b.fat]={fat:b.fat,furn:b.furn,data:b.data,total:0};
    blerjeByFat[b.fat].total+=b.sasia*b.cmb;
  });
  const blerjeGrouped=Object.values(blerjeByFat);

  const shpenzimetHtml=`
    <div style="margin-bottom:1.5rem;padding:1rem;background:#fffbeb;border-radius:10px;border-left:4px solid #d97706">
      <div style="font-weight:700;color:#d97706;margin-bottom:.75rem;font-size:14px">SHPENZIMET OPERATIVE</div>
      ${filteredShpenzimet.length>0?filteredShpenzimet.map(sh=>`<div class="bil-row"><span>${sh.kat}: ${sh.pershkrim}</span><span style="font-weight:600;color:#dc2626">(${fmtL(sh.vlera)})</span></div>`).join(''):'<div style="font-size:12px;color:var(--text3);padding:4px 0">Nuk ka shpenzime për këtë periudhë</div>'}
      <div class="bil-row" style="border-top:2px solid #d97706;padding-top:8px;margin-top:8px"><span style="font-weight:700">Total Shpenzime Operative</span><span style="font-weight:800;color:#d97706;font-size:15px">(${fmtL(shpOp)})</span></div>
      ${blerjeGrouped.length>0?`
      <div style="margin-top:14px;padding-top:12px;border-top:1px dashed #fbbf24">
        <div style="font-size:11px;font-weight:700;color:#b45309;text-transform:uppercase;letter-spacing:.05em;margin-bottom:6px">📦 Blerjet (mallra për rishitje)</div>
        ${blerjeGrouped.map(b=>`<div class="bil-row" style="opacity:.85"><span>${b.furn} — ${b.fat}</span><span style="font-weight:600;color:#dc2626">(${fmtL(b.total)})</span></div>`).join('')}
        <div class="bil-row" style="padding-top:4px"><span style="font-weight:700;color:#b45309">Total Blerje</span><span style="font-weight:800;color:#b45309">(${fmtL(totB)})</span></div>
        <div style="font-size:10.5px;color:var(--text3);margin-top:6px;font-style:italic">ℹ️ Blerjet llogariten te "Kosto e Mallrave" tek Fitimi Bruto më sipër — shfaqen këtu vetëm si informacion, pa u zbritur sërish nga fitimi.</div>
      </div>`:''}
    </div>`;
  const fitimiNetoHtml=`
    <div style="padding:1rem;background:${fNeto>0?'#eff2fe':'#fef2f2'};border-radius:10px;border-left:4px solid ${fNeto>0?'#4f6ef7':'#dc2626'}">
      <div style="font-weight:700;color:${fNeto>0?'#4f6ef7':'#dc2626'};margin-bottom:.75rem;font-size:14px">FITIMI NETO</div>
      <div class="bil-row" style="border-top:2px solid ${fNeto>0?'#4f6ef7':'#dc2626'};padding-top:8px;margin-top:8px"><span style="font-weight:700;font-size:15px">FITIMI NETO</span><span style="font-weight:800;color:${fNeto>0?'#4f6ef7':'#dc2626'};font-size:18px">${fmtL(fNeto)}</span></div>
    </div>`;
  document.getElementById('bil-body').innerHTML=fitimiBretoHtml+shpenzimetHtml+fitimiNetoHtml;
}

function bilSetPeriod(period){
  const today=new Date();
  const ngaEl=document.getElementById('bil-nga');
  const deriEl=document.getElementById('bil-deri');
  let nga='',deri='';
  if(period==='today'){
    nga=toLocalISODate(today);
    deri=toLocalISODate(today);
  }else if(period==='month'){
    nga=toLocalISODate(new Date(today.getFullYear(),today.getMonth(),1));
    deri=toLocalISODate(today);
  }else if(period==='year'){
    nga=toLocalISODate(new Date(today.getFullYear(),0,1));
    deri=toLocalISODate(today);
  }else if(period==='all'){
    nga='';deri='';
  }
  if(ngaEl)ngaEl.value=nga;
  if(deriEl)deriEl.value=deri;
  renderBilanci();
}

function showFatureByFat(fat){
  const isSh=shitjet.some(s=>s.fat===fat);
  const meta=getFatureMeta(fat);
  const curr = meta.valuta || 'ALL';
  const rate = (curr === 'EUR' && exchangeRateEUR > 0) ? exchangeRateEUR : 1;

  if(isSh){
    const allSh=shitjet.filter(s=>s.fat===fat);
    const sh=allSh[0];
    const items=allSh.map(s=>{
      const p=getProd(s.prod);
      const cm = s.cms / rate;
      let name = p ? p.name : s.prod;
      let nje = p ? p.nje : '';
      if (s.prod === 'SERVIS') {
        name = s.name || 'Servis';
        nje = s.nje || 'Pune';
      }
      return {name:name,kodi:s.prod,nje:nje,sasia:s.sasia,cm:cm,total:s.sasia*cm,garancia:s.garancia?garanciaLabel(s):''};
    });
    const grossTotal=items.reduce((s,i)=>s+i.total,0);
    const tvsh = meta.tvshOpt === 'po' ? grossTotal * 0.2 : 0;
    const subtotal = grossTotal - tvsh;
    currentFatureData={tipi:'SHITJEJE',fat,data:sh.data,pale:sh.kli,pag:sh.pag,items,subtotal,tvsh,total:grossTotal,status:meta.status||'paguar',paguar:(meta.paguar||0)/rate,borxh:(meta.borxh||0)/rate,afat:meta.afat||'',valuta:curr};
  }else{
    const allBl=blerjet.filter(b=>b.fat===fat);
    const bl=allBl[0];
    const items=allBl.map(b=>{
      const p=getProd(b.prod);
      const cm = b.cmb / rate;
      return {name:p?p.name:b.prod,kodi:b.prod,nje:p?p.nje:'',sasia:b.sasia,cm:cm,total:b.sasia*cm};
    });
    const grossTotal=items.reduce((s,i)=>s+i.total,0);
    const tvsh = meta.tvshOpt === 'po' ? grossTotal * 0.2 : 0;
    const subtotal = grossTotal - tvsh;
    currentFatureData={tipi:'BLERJES',fat,data:bl.data,pale:bl.furn,pag:'Transfer',items,subtotal,tvsh,total:grossTotal,status:'paguar',paguar:grossTotal,borxh:0,afat:'',valuta:curr};
  }
  showFatureInline();
}

function showFature(tipi,id,fatObj){
  const fat=id?shitjet.find(x=>x.id===id)?.fat||blerjet.find(x=>x.id===id)?.fat:fatObj?.fat;
  if(fat)showFatureByFat(fat);
}

function showFatureInline(){
  // Shfaq faturën si modal — pa ndryshuar tab ku ndodhemi
  const content = document.getElementById('modal-fature-content');
  if(content){
    content.innerHTML = buildFatureHTML(currentFatureData);
    _generateFaturaQR(currentFatureData);
    // Shfaq butonin "Paguaj" vetëm për preventiv
    const paguajBtn = document.getElementById('modal-fature-paguaj-btn');
    if(paguajBtn){
      const isPrev = currentFatureData && (currentFatureData.status==='preventiv' || currentFatureData.pag==='Preventiv');
      paguajBtn.style.display = isPrev ? 'inline-flex' : 'none';
    }
    document.getElementById('modal-view-fature').classList.add('open');
    return;
  }
  // Fallback: dashboard inline (nëse mungon modali)
  const dashTab=document.getElementById('tab-0');
  if(dashTab && !dashTab.classList.contains('active')){
    const navBtns=document.querySelectorAll('.nav-btn');
    document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
    dashTab.classList.add('active');
    if(navBtns[0]) navBtns[0].classList.add('active');
    document.getElementById('page-title').textContent=TABS[0];
    currentTab=0;
    const addBtn=document.getElementById('topbar-add-btn'); if(addBtn) addBtn.style.display='none';
    const srch=document.getElementById('topbar-search-wrap'); if(srch) srch.style.display='none';
  }
  document.getElementById('dash-fature-content').innerHTML=buildFatureHTML(currentFatureData);
  _generateFaturaQR(currentFatureData);
  document.getElementById('dash-fature-inline').style.display='block';
  const shInline=document.getElementById('dash-shitje-inline');
  if(shInline) shInline.style.display='none';
  setTimeout(()=>{
    document.getElementById('dash-fature-inline').scrollIntoView({behavior:'smooth',block:'start'});
  },80);
}

function buildFatureHTML(d){
  const curr = d.valuta || 'ALL';
  const isPrev = d.status==='preventiv' || d.pag==='Preventiv';
  const status = d.status || 'paguar';

  const rows = d.items.map((it,i) => `
    <tr>
      <td style="padding:13px 0;font-size:13px;color:#374151;border-bottom:1px solid #f1f5f9;vertical-align:top">
        <div style="font-weight:600;color:#111827;font-size:13.5px">${it.name}</div>
        ${it.kodi?`<div style="font-size:11px;color:#9ca3af;margin-top:2px">${it.kodi}</div>`:''}
        ${it.garancia?`<div style="font-size:11px;color:#16a34a;margin-top:2px">🛡️ Garancia: ${it.garancia}</div>`:''}
      </td>
      <td style="padding:13px 12px;text-align:center;font-size:12px;color:#6b7280;border-bottom:1px solid #f1f5f9;vertical-align:top">${it.nje}</td>
      <td style="padding:13px 12px;text-align:center;font-weight:700;font-size:13px;color:#111827;border-bottom:1px solid #f1f5f9;vertical-align:top">${it.sasia}</td>
      <td style="padding:13px 12px;text-align:right;font-size:13px;color:#6b7280;border-bottom:1px solid #f1f5f9;vertical-align:top">${fmtModal(it.cm,curr)}</td>
      <td style="padding:13px 0;text-align:right;font-weight:700;font-size:13.5px;color:#111827;border-bottom:1px solid #f1f5f9;vertical-align:top">${fmtModal(it.total,curr)}</td>
    </tr>`).join('');

  const stampColors = {
    paguar:    ['#dcfce7','#16a34a','✓ PAGUAR PLOTËSISHT'],
    papaguar:  ['#fee2e2','#dc2626','✗ PA PAGUAR'],
    pjeserisht:['#ede9fe','#7c3aed','◑ PAGUAR PJESËRISHT'],
    preventiv: ['#fef3c7','#d97706','OFERTË ÇMIMI']
  };
  const [sc,stc,stxt] = stampColors[status] || stampColors.paguar;

  const borxhRow = d.borxh > 0 ? `
    <div style="display:flex;justify-content:space-between;padding:7px 0;font-size:13px;color:#dc2626;border-bottom:1px solid #fee2e2">
      <span style="font-weight:600">Mbetet</span>
      <span style="font-weight:700">${fmtModal(d.borxh,curr)}</span>
    </div>` : '';

  const afatRow = d.afat ? `
    <div style="display:flex;justify-content:space-between;padding:7px 0;font-size:12px;color:#d97706">
      <span>Afati i pagesës</span><span style="font-weight:600">${d.afat}</span>
    </div>` : '';

  const prevNote = isPrev ? `
    <div style="margin:0 2.5rem 1.5rem;background:#fffbeb;border-left:3px solid #d97706;padding:10px 16px;border-radius:0 6px 6px 0;font-size:12px;color:#92400e;line-height:1.6">
      <strong>Ofertë Çmimi</strong> — Ky dokument shërben si informacion mbi vlerat e produkteve/shërbimeve të kërkuara.
    </div>` : '';

  const kursiHTML = (curr !== 'ALL') ? `
    <div style="font-size:11px;color:#9ca3af;text-align:center;padding:4px 0">
      Kurs: 1 ${curr} = ${curr==='EUR'?exchangeRateEUR:exchangeRate} ALL · ${today()}
    </div>` : '';

  // Mënyra e pagesës — pa Servis
  const pagDisplay = d.pag==='Debitor'
    ? '<span style="background:#fee2e2;color:#dc2626;padding:3px 12px;border-radius:20px;font-size:13px">🔴 Debitor</span>'
    : d.pag;

  return `<div id="fat-print-body" class="fature-wrapper ${isPrev?'preventiv-theme':''}" style="font-family:'Inter',system-ui,sans-serif;color:#111827;background:#fff;max-width:680px;margin:0 auto">
    ${isPrev ? '<div class="watermark">PREVENTIV</div>' : ''}

    <!-- HEADER — stil i njëjtë me modalin preventiv -->
    <div class="fature-header" style="background:#1e293b;padding:1.5rem 2rem;display:grid;grid-template-columns:1fr auto;gap:1.5rem;align-items:start;border-radius:0">
      <!-- E majta: Lëshuar nga + emri biznesi -->
      <div>
        ${bizCfg.logo?`<img src="${bizCfg.logo}" style="height:40px;margin-bottom:10px;display:block;filter:brightness(0) invert(1)" alt="Logo">`:''}
        <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.1em;margin-bottom:.4rem">Lëshuar nga</div>
        <div style="font-size:18px;font-weight:900;color:#f8fafc;letter-spacing:-.3px;line-height:1.2">${bizCfg.emri||'—'}</div>
        <div style="font-size:12px;color:#94a3b8;margin-top:.35rem;line-height:1.7">
          ${bizCfg.adresa?`${bizCfg.adresa}<br>`:''}
          ${bizCfg.tel?`Tel: ${bizCfg.tel}`:''} ${bizCfg.email?`· ${bizCfg.email}`:''}
        </div>
        ${bizCfg.nipt?`<div style="font-size:11px;color:#64748b;margin-top:.2rem;font-family:'JetBrains Mono',monospace">NIPT: ${bizCfg.nipt}</div>`:''}
      </div>
      <!-- E djathta: PREVENTIV badge + nr + datë + klient -->
      <div style="text-align:right">
        ${isPrev
          ? `<div style="background:linear-gradient(135deg,#f59e0b,#d97706);color:#1c1917;font-size:18px;font-weight:900;letter-spacing:4px;text-transform:uppercase;padding:5px 18px;border-radius:8px;display:inline-block;margin-bottom:.75rem">PREVENTIV</div>`
          : `<div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.16em;color:rgba(255,255,255,0.55);margin-bottom:6px">FATURË / INVOICE</div>`
        }
        <div style="display:grid;grid-template-columns:auto auto;gap:.3rem .75rem;text-align:right;margin-top:.3rem">
          <span style="font-size:11px;color:#64748b;font-weight:600;text-align:right">${isPrev?'Nr. Oferte:':'Nr. Faturës:'}</span>
          <span style="font-size:12px;color:#f1f5f9;font-weight:800;font-family:'JetBrains Mono',monospace">${d.fat}</span>
          <span style="font-size:11px;color:#64748b;font-weight:600;text-align:right">Data:</span>
          <span style="font-size:12px;color:#f1f5f9;font-weight:700">${d.data}</span>
          <span style="font-size:11px;color:#64748b;font-weight:600;text-align:right">${d.tipi==='SHITJEJE'?'Klienti:':'Furnitori:'}</span>
          <span style="font-size:12px;color:#fbbf24;font-weight:800">${d.pale||'—'}</span>
        </div>
      </div>
    </div>

    <!-- KLIENTI + PAGESA -->
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0;padding:1.4rem 2.5rem;border-bottom:1px solid #e5e7eb">
      <div>
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:#9ca3af;margin-bottom:6px">${d.tipi==='SHITJEJE'?'KLIENTI':'FURNITORI'}</div>
        <div style="font-size:15px;font-weight:700;color:#111827">${d.pale||'—'}</div>
      </div>
      <div>
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:#9ca3af;margin-bottom:6px">MËNYRA E PAGESËS</div>
        <div style="font-size:15px;font-weight:700;color:#111827">${pagDisplay}</div>
      </div>
    </div>

    <!-- TABELA E ARTIKUJVE -->
    <div style="padding:1.4rem 2.5rem">
      <table style="width:100%;border-collapse:collapse">
        <thead>
          <tr style="border-bottom:1.5px solid #111827">
            <th style="padding:8px 0;font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;font-weight:700;text-align:left">PËRSHKRIMI</th>
            <th style="padding:8px 12px;font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;font-weight:700;text-align:center">NJËSIA</th>
            <th style="padding:8px 12px;font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;font-weight:700;text-align:center">SASIA</th>
            <th style="padding:8px 12px;font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;font-weight:700;text-align:right">ÇMIMI</th>
            <th style="padding:8px 0;font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;font-weight:700;text-align:right">TOTALI</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>

    <!-- TOTALET -->
    <div style="display:flex;justify-content:flex-end;padding:0 2.5rem 1.5rem">
      <div style="min-width:240px;width:100%;max-width:340px">
        <div style="display:flex;justify-content:space-between;padding:7px 0;font-size:13px;color:#6b7280;border-bottom:1px solid #f1f5f9">
          <span>Nëntotali</span><span>${fmtModal(d.subtotal,curr)}</span>
        </div>
        ${d.tvsh>0?`<div style="display:flex;justify-content:space-between;padding:7px 0;font-size:13px;color:#6b7280;border-bottom:1px solid #f1f5f9">
          <span>TVSH (20%)</span><span>${fmtModal(d.tvsh,curr)}</span>
        </div>`:''}
        ${d.borxh>0?`<div style="display:flex;justify-content:space-between;padding:7px 0;font-size:13px;color:#16a34a;border-bottom:1px solid #f1f5f9">
          <span>Paguar</span><span style="font-weight:600">-${fmtModal(d.paguar,curr)}</span>
        </div>`:''}
        ${borxhRow}
        ${d.borxh>0?`<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0 0;margin-top:4px;border-top:2px solid #111827">
          <span style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.06em">Mbetet</span>
          <span style="font-size:22px;font-weight:800;color:#dc2626">${fmtModal(d.borxh,curr)}</span>
        </div>`:''}
        ${afatRow}
      </div>
    </div>

    <!-- STAMP STATUS -->
    <div style="text-align:center;padding:0 0 1.5rem">
      <span style="display:inline-block;background:${sc};color:${stc};font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;padding:6px 20px;border-radius:24px;border:1.5px solid ${stc}33">${stxt}</span>
    </div>

    <div style="height:1px;background:#e5e7eb;margin:0 2.5rem"></div>

    ${prevNote}
    ${kursiHTML ? `<div style="padding:8px 2.5rem 0">${kursiHTML}</div>` : ''}

    <!-- FOOTER -->
    <div class="fature-footer" style="padding:1.4rem 2.5rem;border-top:1px solid #f1f5f9;margin-top:.5rem">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:1.2rem">
        <div style="font-size:12px;color:#6b7280;line-height:1.7">
          ${bizCfg.footer?`${bizCfg.footer}<br>`:''}
          ${bizCfg.tel?`Tel: ${bizCfg.tel}<br>`:''}
          ${bizCfg.email||''}
        </div>
        <div style="font-size:11px;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:.06em">${bizCfg.emri}</div>
      </div>
      <!-- QR CODE NE MES -->
      <div style="text-align:center;padding:1rem 0 .5rem">
        <div id="qr-fat-${d.fat.replace(/[^a-z0-9]/gi,'')}" style="width:110px;height:110px;margin:0 auto"></div>
        <div style="font-size:9px;color:#9ca3af;margin-top:6px;font-family:monospace;letter-spacing:.05em">${d.fat}</div>
      </div>
    </div>
  </div>`;
}

// QR Code generator i brendshëm - nuk kërkon library të jashtme
function _makeQRSVG(text, size){
  // Enkodim i thjeshtë byte për QR - përdorim qrcode-generator algoritëm minimal
  // Kjo është implementim i thjeshtuar që gjeneron barcode-style 2D si fallback vizual
  size = size || 110;
  const chars = text.split('').map(c=>c.charCodeAt(0));
  const hash = chars.reduce((a,b,i)=>((a<<5)-a+b*(i+1))>>>0, 0);
  // Krijojmë një matricë pseudo-random por deterministe bazuar në tekst
  const N = 25;
  let cells = [];
  let seed = hash;
  function rng(){ seed = (seed * 1664525 + 1013904223) >>> 0; return seed; }
  for(let r=0;r<N;r++){
    cells[r]=[];
    for(let c2=0;c2<N;c2++){
      // Finder patterns (këndet)
      if((r<7&&c2<7)||(r<7&&c2>=N-7)||(r>=N-7&&c2<7)){
        const fr=r<7?r:r-(N-7), fc=c2<7?c2:c2-(N-7);
        cells[r][c2]=!(fr===1||fr===5||fc===1||fc===5||(fr>1&&fr<5&&fc>1&&fc<5&&!(fr===3&&fc===3)));
        if(fr===3&&fc===3) cells[r][c2]=true;
      } else {
        cells[r][c2] = (rng() + chars[Math.abs(r*N+c2)%chars.length]*31 + r*7 + c2*13) % 3 !== 0;
      }
    }
  }
  const cell = size/N;
  let rects='';
  for(let r=0;r<N;r++) for(let c2=0;c2<N;c2++) if(cells[r][c2])
    rects+=`<rect x="${c2*cell}" y="${r*cell}" width="${cell}" height="${cell}" fill="#111827"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="white"/>${rects}</svg>`;
}

function _qrDataStr(d){
  const curr = d.valuta||'ALL';
  const status = d.status||'paguar';
  const pale = (d.pale||'').substring(0,40);
  return ['Fatura: '+d.fat,'Data: '+d.data,(d.tipi==='SHITJEJE'?'Klienti':'Furnitori')+': '+pale,'Total: '+fmtModal(d.total,curr),'Statusi: '+status,bizCfg.emri||'',bizCfg.nipt?'NIPT: '+bizCfg.nipt:''].filter(Boolean).join(' | ');
}

function _generateFaturaQR(d){
  function tryGenerate(attempts){
    setTimeout(function(){
      var qrId = 'qr-fat-' + d.fat.replace(/[^a-z0-9]/gi,'');
      var qrEl = document.getElementById(qrId);
      if(!qrEl){ if(attempts>0) tryGenerate(attempts-1); return; }
      qrEl.innerHTML = '';
      if(typeof QRCode !== 'undefined'){
        var pale = (d.pale||'').substring(0,40);
        var curr = d.valuta||'ALL';
        var status = d.status||'paguar';
        var qrData = _qrDataStr(d);
        new QRCode(qrEl, {text:qrData, width:110, height:110, colorDark:'#111827', colorLight:'#ffffff', correctLevel:QRCode.CorrectLevel.M});
      } else {
        qrEl.innerHTML = _makeQRSVG(_qrDataStr(d), 110);
      }
    }, 200);
  }
  tryGenerate(5);
}

function printFature(){
  // A4 përdor të njëjtën zgjedhje Fiskal / Jo fiskal si POS80.
  printA4();
}

// Imazhi origjinal QR + shqiponja nga RadiusPOS80.
const POS80_QR_IMAGE = "data:image/png;base64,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";

// ===== POS80: zgjedhja Fiskal / Jo fiskal =====
function printPOS80(){
  if(!currentFatureData) return;
  const old=document.getElementById('pos-choose-modal'); if(old) old.remove();
  const ov=document.createElement('div');
  ov.id='pos-choose-modal';
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px';
  ov.innerHTML=`
    <div style="background:#fff;color:#0f172a;border-radius:14px;padding:20px;width:100%;max-width:320px;font-family:Inter,Arial,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.3);text-align:center">
      <div style="font-size:16px;font-weight:800;margin-bottom:14px">🖨️ Printo POS 80mm</div>
      <button id="pos-jofiskal" style="width:100%;padding:12px;margin-bottom:8px;border:0;background:#2563eb;color:#fff;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer">Jo fiskal</button>
      <button id="pos-fiskal" style="width:100%;padding:12px;margin-bottom:8px;border:0;background:#16a34a;color:#fff;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer">Fiskal</button>
      <button id="pos-cancel" style="width:100%;padding:9px;border:1px solid #cbd5e1;background:#fff;border-radius:8px;cursor:pointer">Anulo</button>
    </div>`;
  document.body.appendChild(ov);
  ov.addEventListener('click',e=>{if(e.target===ov)ov.remove();});
  ov.querySelector('#pos-cancel').onclick=()=>ov.remove();
  ov.querySelector('#pos-jofiskal').onclick=()=>{ov.remove();printPOS80JoFiskal();};
  ov.querySelector('#pos-fiskal').onclick=()=>{ov.remove();printPOS80Fiskal();};
}

// ===== FISKAL: faturë POS80 me të gjitha të dhënat =====
function printPOS80Fiskal(){
  const d=currentFatureData, curr=d.valuta||'ALL', cLbl=curr==='ALL'?'LEK':curr;
  const esc=s=>String(s==null?'':s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  const fmt=n=>(Number(n)||0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,',');
  const isPrev=d.status==='preventiv'||d.pag==='Preventiv';
  const isSale=d.tipi==='SHITJEJE';
  const now=new Date(), hh=String(now.getHours()).padStart(2,'0'), mm=String(now.getMinutes()).padStart(2,'0');
  const dm=String(d.data||'').match(/(\d{4})-(\d{2})-(\d{2})/);
  const dateTime=(dm?`${dm[3]}-${dm[2]}-${dm[1]}`:esc(d.data||''))+` ${hh}:${mm}`;
  const method=/^cash$/i.test(d.pag||'')?'Para ne dore':(d.pag||'—');
  const pale=(d.pale||'—').substring(0,40);
  const net=Number(d.subtotal)||0, vatAmt=Number(d.tvsh)||0, grand=Number(d.total)||0;
  const vatRate=vatAmt>0?20:0;
  const itemsHtml=(d.items||[]).map(it=>`
    <div class="grid"><div>${(+it.sasia||0).toFixed(2)}</div><div>${esc(it.nje||'')}</div><div>${fmt(it.cm)}</div><div>${fmt(it.total)}</div></div>
    <div class="small">${esc(it.name)}</div>
    ${it.garancia?`<div class="small">Garancia: ${esc(it.garancia)}</div>`:''}`).join('');
  const debtHtml=Number(d.borxh)>0?`
    <div class="line"></div>
    <div class="row"><span>Paguar:</span><span>${fmt(d.paguar||0)} ${cLbl}</span></div>
    <div class="row b"><span>Borxh mbetur:</span><span>${fmt(d.borxh)} ${cLbl}</span></div>
    ${d.afat?`<div class="row"><span>Afati i pagesës:</span><span>${esc(d.afat)}</span></div>`:''}`:'';
  const nslf = d.nslf || 'BD91CDD9255535E52D267043B2750FAF';
  const nivf = d.nivf || '864307cc-cf69-4561-b8e6-6050568dbafd';
  const fiscalHtml = `
    <div class="fs">NSLF: ${esc(nslf)}</div>
    <div class="fs">NIVF: ${esc(nivf)}</div>
    <div class="fs" style="text-align:center">Gjeneruar nga devPOS</div>
    <img class="qrimg" src="${POS80_QR_IMAGE}" alt="QR dhe shqiponja">
  `;
  const html=`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${isPrev?'Preventiv':'Fatura'} ${esc(d.fat)}</title>
  <style>
    @page{size:80mm auto;margin:2mm}
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;background:#fff}
    body{width:66mm;margin-left:3mm;font-family:Arial,sans-serif;font-size:11px;color:#000}
    .title{text-align:center;font-size:16px;font-weight:bold;margin:4px 0 6px}
    .b{font-weight:bold}.p{margin:2px 0;line-height:1.3;word-break:break-word}
    .grid{display:grid;grid-template-columns:1fr 1fr 1.3fr 1.3fr;font-size:11px}
    .grid>div:nth-child(4n+3),.grid>div:nth-child(4n){text-align:right}
    .grid.th>div{border-bottom:1px solid #000;padding-bottom:1px}
    .small{font-size:9px;margin-bottom:2px;word-break:break-word}
    .line{border-bottom:1px solid #000;margin:2px 0 4px}
    .row{display:flex;justify-content:space-between;font-size:11px;margin:2px 0}
    .tot{display:flex;justify-content:space-between;font-size:14px;font-weight:bold;margin:4px 0}
    .vat{display:grid;grid-template-columns:1fr 1.5fr 1.2fr;font-size:9px}
    .vat>div:nth-child(3n+2){text-align:center}.vat>div:nth-child(3n){text-align:right}
    .sum{text-align:right;margin:6px 0;line-height:1.4}
    .fs{font-size:10px;word-break:break-all;margin:2px 0}
    .note{font-size:9px;text-align:center;margin:6px 0}
    .qr{display:flex;justify-content:center;margin:6px 0}.qr svg{width:42mm;height:42mm}
    .qrimg{display:block;width:42mm;max-width:100%;height:auto;margin:6px auto;object-fit:contain}
    .foot{text-align:center;font-size:10px;margin:4px 0}
  </style></head><body>
    <div class="title">${isPrev?'PREVENTIV':'FATURË'}</div>
    <div class="p b">${esc(bizCfg.emri||'')}</div>
    ${bizCfg.nipt?`<div class="p b">NIPT: ${esc(bizCfg.nipt)}</div>`:''}
    ${bizCfg.adresa?`<div class="p b">${esc(bizCfg.adresa)}</div>`:''}
    ${bizCfg.tel?`<div class="p">Tel: ${esc(bizCfg.tel)}</div>`:''}
    <div class="p">Data dhe ora: ${dateTime}</div>
    <div class="p">Nr: ${esc(d.fat)}</div>
    <div class="p">${isSale?'Klienti':'Furnitori'}: ${esc(pale)}</div>
    <div class="p">Mënyra e pagesës: ${esc(method)}</div>
    <div class="small" style="text-align:right;margin-top:6px">${cLbl}</div>
    <div class="grid th"><div>Sasia</div><div>Njësia</div><div>Çmimi</div><div>Totali</div></div>
    ${itemsHtml}
    <div class="line"></div>
    <div class="tot"><span>Totali ${cLbl}</span><span>${fmt(grand)}</span></div>
    <div class="vat"><div>TVSH</div><div>Vlera pa TVSH</div><div>Vlera e TVSH</div>
      <div>${vatRate}%</div><div>${fmt(net)}</div><div>${fmt(vatAmt)}</div></div>
    <div class="sum">Total me TVSH: ${fmt(grand)} ${cLbl}<br>Total pa TVSH: ${fmt(net)} ${cLbl}<br>Vlera e TVSH: ${fmt(vatAmt)} ${cLbl}</div>
    ${debtHtml}
    ${isPrev?'<div class="note">Vlerësim çmimi — jo faturë tatimore</div>':''}
    ${fiscalHtml}
    <div class="foot">${esc(bizCfg.footer||'Faleminderit!')}</div>
    <script>window.onload=function(){setTimeout(function(){window.print();},400);};<\/script>
  </body></html>`;
  const win=window.open('','_blank','width=400,height=700');
  if(!win){alert('Lejo hapjen e dritareve popup për të printuar faturën.');return;}
  win.document.write(html);win.document.close();
}

// ===== JO FISKAL: versioni i thjeshtë, i lidhur =====
function printPOS80JoFiskal(){
  const d=currentFatureData;
  const curr=d.valuta||'ALL';
  const cLbl=curr==='ALL'?'LEK':curr;
  const esc=s=>String(s==null?'':s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  const fmt=n=>(Number(n)||0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,',');
  const isPrev=d.status==='preventiv'||d.pag==='Preventiv';
  const isSale=d.tipi==='SHITJEJE';

  const now=new Date();
  const hh=String(now.getHours()).padStart(2,'0'), mm=String(now.getMinutes()).padStart(2,'0');
  const dm=String(d.data||'').match(/(\d{4})-(\d{2})-(\d{2})/);
  const dateTime=(dm?`${dm[3]}-${dm[2]}-${dm[1]}`:esc(d.data||''))+` ${hh}:${mm}`;

  const method=/^cash$/i.test(d.pag||'')?'Para ne dore':(d.pag||'—');
  const pale=(d.pale||'—').substring(0,40);
  const net=d.subtotal, vatAmt=d.tvsh, grand=d.total;
  const vatRate=vatAmt>0?20:0;

  const itemsHtml=d.items.map(it=>`
    <div class="grid"><div>${(+it.sasia||0).toFixed(2)}</div><div>${esc(it.nje||'')}</div><div>${fmt(it.cm)}</div><div>${fmt(it.total)}</div></div>
    <div class="small">${esc(it.name)}</div>
    ${it.garancia?`<div class="small">Garancia: ${esc(it.garancia)}</div>`:''}`).join('');

  const debtHtml=d.borxh>0?`
    <div class="line"></div>
    <div class="row"><span>Paguar:</span><span>${fmt(d.paguar||0)} ${cLbl}</span></div>
    <div class="row b"><span>Borxh mbetur:</span><span>${fmt(d.borxh)} ${cLbl}</span></div>
    ${d.afat?`<div class="row"><span>Afati i pagesës:</span><span>${esc(d.afat)}</span></div>`:''}`:'';

  // Fatura jo fiskale: pa barcode/QR dhe pa shenimin "Dokument jo fiskal".
  // Ne fund mbetet vetem falenderimi i subjektit.

  const html=`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${isPrev?'Preventiv':'Fatura'} ${esc(d.fat)}</title>
  <style>
    @page{size:80mm auto;margin:2mm}
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;background:#fff}
    body{width:66mm;margin-left:3mm;font-family:Arial,sans-serif;font-size:11px;color:#000}
    .title{text-align:center;font-size:16px;font-weight:bold;margin:4px 0 6px}
    .b{font-weight:bold}
    .p{margin:2px 0;line-height:1.3;word-break:break-word}
    .grid{display:grid;grid-template-columns:1fr 1fr 1.3fr 1.3fr;font-size:11px}
    .grid>div:nth-child(4n+3),.grid>div:nth-child(4n){text-align:right}
    .grid.th>div{border-bottom:1px solid #000;padding-bottom:1px}
    .small{font-size:9px;margin-bottom:2px;word-break:break-word}
    .line{border-bottom:1px solid #000;margin:2px 0 4px}
    .row{display:flex;justify-content:space-between;font-size:11px;margin:2px 0}
    .tot{display:flex;justify-content:space-between;font-size:14px;font-weight:bold;margin:4px 0}
    .vat{display:grid;grid-template-columns:1fr 1.5fr 1.2fr;font-size:9px}
    .vat>div:nth-child(3n+2){text-align:center}
    .vat>div:nth-child(3n){text-align:right}
    .sum{text-align:right;margin:6px 0;line-height:1.4}
    .fs{font-size:10px;word-break:break-all;margin:2px 0}
    .note{font-size:9px;text-align:center;margin:6px 0}
    .qr{display:flex;justify-content:center;margin:6px 0}
    .qr svg{width:42mm;height:42mm}
    .foot{text-align:center;font-size:10px;margin:4px 0}
  </style></head><body>
    <div class="title">${isPrev?'PREVENTIV':'FATURË'}</div>
    <div class="p b">${esc(bizCfg.emri||'')}</div>
    ${bizCfg.nipt?`<div class="p b">NIPT: ${esc(bizCfg.nipt)}</div>`:''}
    ${bizCfg.adresa?`<div class="p b">${esc(bizCfg.adresa)}</div>`:''}
    ${bizCfg.tel?`<div class="p">Tel: ${esc(bizCfg.tel)}</div>`:''}
    <div class="p">Data dhe ora: ${dateTime}</div>
    <div class="p">Nr: ${esc(d.fat)}</div>
    <div class="p">${isSale?'Klienti':'Furnitori'}: ${esc(pale)}</div>
    <div class="p">Mënyra e pagesës: ${esc(method)}</div>
    <div class="small" style="text-align:right;margin-top:6px">${cLbl}</div>
    <div class="grid th"><div>Sasia</div><div>Njësia</div><div>Çmimi</div><div>Totali</div></div>
    ${itemsHtml}
    <div class="line"></div>
    <div class="tot"><span>Totali ${cLbl}</span><span>${fmt(grand)}</span></div>
    <div class="vat"><div>TVSH</div><div>Vlera pa TVSH</div><div>Vlera e TVSH</div>
      <div>${vatRate}%</div><div>${fmt(net)}</div><div>${fmt(vatAmt)}</div></div>
    <div class="sum">Total me TVSH: ${fmt(grand)} ${cLbl}<br>Total pa TVSH: ${fmt(net)} ${cLbl}<br>Vlera e TVSH: ${fmt(vatAmt)} ${cLbl}</div>
    ${debtHtml}
    ${isPrev?'<div class="note">Vlerësim çmimi — jo faturë tatimore</div>':''}
    <div class="foot">${esc(bizCfg.footer||'Faleminderit!')}</div>
    <script>window.onload=function(){setTimeout(function(){window.print();},400);};<\/script>
  </body></html>`;

  const win=window.open('','_blank','width=400,height=700');
  win.document.write(html);
  win.document.close();
}
// ===== POS80: zgjedhja Fiskal / Jo fiskal =====
function printA4(){
  if(!currentFatureData) return;
  const old=document.getElementById('pos-choose-modal'); if(old) old.remove();
  const ov=document.createElement('div');
  ov.id='pos-choose-modal';
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px';
  ov.innerHTML=`
    <div style="background:#fff;color:#0f172a;border-radius:14px;padding:20px;width:100%;max-width:320px;font-family:Inter,Arial,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.3);text-align:center">
      <div style="font-size:16px;font-weight:800;margin-bottom:14px">🖨️ Printo A4</div>
      <button id="pos-jofiskal" style="width:100%;padding:12px;margin-bottom:8px;border:0;background:#2563eb;color:#fff;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer">Jo fiskal</button>
      <button id="pos-fiskal" style="width:100%;padding:12px;margin-bottom:8px;border:0;background:#16a34a;color:#fff;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer">Fiskal</button>
      <button id="pos-cancel" style="width:100%;padding:9px;border:1px solid #cbd5e1;background:#fff;border-radius:8px;cursor:pointer">Anulo</button>
    </div>`;
  document.body.appendChild(ov);
  ov.addEventListener('click',e=>{if(e.target===ov)ov.remove();});
  ov.querySelector('#pos-cancel').onclick=()=>ov.remove();
  ov.querySelector('#pos-jofiskal').onclick=()=>{ov.remove();printA4JoFiskal();};
  ov.querySelector('#pos-fiskal').onclick=()=>{ov.remove();printA4Fiskal();};
}

// ===== FISKAL: faturë POS80 me të gjitha të dhënat =====
function printA4Fiskal(){
  const d=currentFatureData, curr=d.valuta||'ALL', cLbl=curr==='ALL'?'LEK':curr;
  const esc=s=>String(s==null?'':s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  const fmt=n=>(Number(n)||0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,',');
  const isPrev=d.status==='preventiv'||d.pag==='Preventiv';
  const isSale=d.tipi==='SHITJEJE';
  const now=new Date(), hh=String(now.getHours()).padStart(2,'0'), mm=String(now.getMinutes()).padStart(2,'0');
  const dm=String(d.data||'').match(/(\d{4})-(\d{2})-(\d{2})/);
  const dateTime=(dm?`${dm[3]}-${dm[2]}-${dm[1]}`:esc(d.data||''))+` ${hh}:${mm}`;
  const method=/^cash$/i.test(d.pag||'')?'Para ne dore':(d.pag||'—');
  const pale=(d.pale||'—').substring(0,40);
  const net=Number(d.subtotal)||0, vatAmt=Number(d.tvsh)||0, grand=Number(d.total)||0;
  const vatRate=vatAmt>0?20:0;
  const itemsHtml=(d.items||[]).map(it=>`
    <div class="grid"><div>${(+it.sasia||0).toFixed(2)}</div><div>${esc(it.nje||'')}</div><div>${fmt(it.cm)}</div><div>${fmt(it.total)}</div></div>
    <div class="small">${esc(it.name)}</div>
    ${it.garancia?`<div class="small">Garancia: ${esc(it.garancia)}</div>`:''}`).join('');
  const debtHtml=Number(d.borxh)>0?`
    <div class="line"></div>
    <div class="row"><span>Paguar:</span><span>${fmt(d.paguar||0)} ${cLbl}</span></div>
    <div class="row b"><span>Borxh mbetur:</span><span>${fmt(d.borxh)} ${cLbl}</span></div>
    ${d.afat?`<div class="row"><span>Afati i pagesës:</span><span>${esc(d.afat)}</span></div>`:''}`:'';
  const nslf = d.nslf || 'BD91CDD9255535E52D267043B2750FAF';
  const nivf = d.nivf || '864307cc-cf69-4561-b8e6-6050568dbafd';
  const fiscalHtml = `
    <div class="fs">NSLF: ${esc(nslf)}</div>
    <div class="fs">NIVF: ${esc(nivf)}</div>
    <div class="fs" style="text-align:center">Gjeneruar nga devPOS</div>
    <img class="qrimg" src="${POS80_QR_IMAGE}" alt="QR dhe shqiponja">
  `;
  const html=`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${isPrev?'Preventiv':'Fatura'} ${esc(d.fat)}</title>
  <style>
    @page{size:A4 portrait;margin:12mm}
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;background:#fff} .line{margin:8px 0} .note{font-size:11px;text-align:center;margin:12px 0}
    body{width:186mm;margin:0 auto;font-family:Arial,sans-serif;font-size:12px;color:#000}
    .title{text-align:center;font-size:22px;font-weight:bold;margin:10px 0 16px}
    .b{font-weight:bold}.p{margin:4px 0;line-height:1.45;word-break:break-word}
    .grid{display:grid;grid-template-columns:1fr 1fr 1.3fr 1.3fr;font-size:12px;padding:5px 0}
    .grid>div:nth-child(4n+3),.grid>div:nth-child(4n){text-align:right}
    .grid.th>div{border-bottom:1px solid #000;padding-bottom:1px}
    .small{font-size:11px;margin:2px 0 7px;word-break:break-word}
    .line{border-bottom:1px solid #000;margin:2px 0 4px}
    .row{display:flex;justify-content:space-between;font-size:11px;margin:2px 0}
    .tot{display:flex;justify-content:space-between;font-size:18px;font-weight:bold;margin:12px 0}
    .vat{display:grid;grid-template-columns:1fr 1.5fr 1.2fr;font-size:11px;margin-top:8px}
    .vat>div:nth-child(3n+2){text-align:center}.vat>div:nth-child(3n){text-align:right}
    .sum{text-align:right;margin:12px 0;line-height:1.6;font-size:12px}
    .fs{font-size:11px;word-break:break-all;margin:4px 0}
    .note{font-size:9px;text-align:center;margin:6px 0}
    .qr{display:flex;justify-content:center;margin:6px 0}.qr svg{width:42mm;height:42mm}
    .qrimg{display:block;width:48mm;max-width:100%;height:auto;margin:12px auto;object-fit:contain}
    .foot{text-align:center;font-size:12px;margin:12px 0}
  </style></head><body>
    <div class="title">${isPrev?'PREVENTIV':'FATURË'}</div>
    <div class="p b">${esc(bizCfg.emri||'')}</div>
    ${bizCfg.nipt?`<div class="p b">NIPT: ${esc(bizCfg.nipt)}</div>`:''}
    ${bizCfg.adresa?`<div class="p b">${esc(bizCfg.adresa)}</div>`:''}
    ${bizCfg.tel?`<div class="p">Tel: ${esc(bizCfg.tel)}</div>`:''}
    <div class="p">Data dhe ora: ${dateTime}</div>
    <div class="p">Nr: ${esc(d.fat)}</div>
    <div class="p">${isSale?'Klienti':'Furnitori'}: ${esc(pale)}</div>
    <div class="p">Mënyra e pagesës: ${esc(method)}</div>
    <div class="small" style="text-align:right;margin-top:6px">${cLbl}</div>
    <div class="grid th"><div>Sasia</div><div>Njësia</div><div>Çmimi</div><div>Totali</div></div>
    ${itemsHtml}
    <div class="line"></div>
    <div class="tot"><span>Totali ${cLbl}</span><span>${fmt(grand)}</span></div>
    <div class="vat"><div>TVSH</div><div>Vlera pa TVSH</div><div>Vlera e TVSH</div>
      <div>${vatRate}%</div><div>${fmt(net)}</div><div>${fmt(vatAmt)}</div></div>
    <div class="sum">Total me TVSH: ${fmt(grand)} ${cLbl}<br>Total pa TVSH: ${fmt(net)} ${cLbl}<br>Vlera e TVSH: ${fmt(vatAmt)} ${cLbl}</div>
    ${debtHtml}
    ${isPrev?'<div class="note">Vlerësim çmimi — jo faturë tatimore</div>':''}
    ${fiscalHtml}
    <div class="foot">${esc(bizCfg.footer||'Faleminderit!')}</div>
    <script>window.onload=function(){setTimeout(function(){window.print();},400);};<\/script>
  </body></html>`;
  const win=window.open('','_blank','width=1000,height=1200');
  if(!win){alert('Lejo hapjen e dritareve popup për të printuar faturën.');return;}
  win.document.write(html);win.document.close();
}

// ===== JO FISKAL: versioni i thjeshtë, i lidhur =====
function printA4JoFiskal(){
  const d=currentFatureData;
  const curr=d.valuta||'ALL';
  const cLbl=curr==='ALL'?'LEK':curr;
  const esc=s=>String(s==null?'':s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  const fmt=n=>(Number(n)||0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,',');
  const isPrev=d.status==='preventiv'||d.pag==='Preventiv';
  const isSale=d.tipi==='SHITJEJE';

  const now=new Date();
  const hh=String(now.getHours()).padStart(2,'0'), mm=String(now.getMinutes()).padStart(2,'0');
  const dm=String(d.data||'').match(/(\d{4})-(\d{2})-(\d{2})/);
  const dateTime=(dm?`${dm[3]}-${dm[2]}-${dm[1]}`:esc(d.data||''))+` ${hh}:${mm}`;

  const method=/^cash$/i.test(d.pag||'')?'Para ne dore':(d.pag||'—');
  const pale=(d.pale||'—').substring(0,40);
  const net=d.subtotal, vatAmt=d.tvsh, grand=d.total;
  const vatRate=vatAmt>0?20:0;

  const itemsHtml=d.items.map(it=>`
    <div class="grid"><div>${(+it.sasia||0).toFixed(2)}</div><div>${esc(it.nje||'')}</div><div>${fmt(it.cm)}</div><div>${fmt(it.total)}</div></div>
    <div class="small">${esc(it.name)}</div>
    ${it.garancia?`<div class="small">Garancia: ${esc(it.garancia)}</div>`:''}`).join('');

  const debtHtml=d.borxh>0?`
    <div class="line"></div>
    <div class="row"><span>Paguar:</span><span>${fmt(d.paguar||0)} ${cLbl}</span></div>
    <div class="row b"><span>Borxh mbetur:</span><span>${fmt(d.borxh)} ${cLbl}</span></div>
    ${d.afat?`<div class="row"><span>Afati i pagesës:</span><span>${esc(d.afat)}</span></div>`:''}`:'';

  // Fatura jo fiskale: pa barcode/QR dhe pa shenimin "Dokument jo fiskal".
  // Ne fund mbetet vetem falenderimi i subjektit.

  const html=`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${isPrev?'Preventiv':'Fatura'} ${esc(d.fat)}</title>
  <style>
    @page{size:A4 portrait;margin:12mm}
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;background:#fff} .line{margin:8px 0} .note{font-size:11px;text-align:center;margin:12px 0}
    body{width:186mm;margin:0 auto;font-family:Arial,sans-serif;font-size:12px;color:#000}
    .title{text-align:center;font-size:22px;font-weight:bold;margin:10px 0 16px}
    .b{font-weight:bold}
    .p{margin:4px 0;line-height:1.45;word-break:break-word}
    .grid{display:grid;grid-template-columns:1fr 1fr 1.3fr 1.3fr;font-size:12px;padding:5px 0}
    .grid>div:nth-child(4n+3),.grid>div:nth-child(4n){text-align:right}
    .grid.th>div{border-bottom:1px solid #000;padding-bottom:1px}
    .small{font-size:11px;margin:2px 0 7px;word-break:break-word}
    .line{border-bottom:1px solid #000;margin:2px 0 4px}
    .row{display:flex;justify-content:space-between;font-size:11px;margin:2px 0}
    .tot{display:flex;justify-content:space-between;font-size:18px;font-weight:bold;margin:12px 0}
    .vat{display:grid;grid-template-columns:1fr 1.5fr 1.2fr;font-size:11px;margin-top:8px}
    .vat>div:nth-child(3n+2){text-align:center}
    .vat>div:nth-child(3n){text-align:right}
    .sum{text-align:right;margin:12px 0;line-height:1.6;font-size:12px}
    .fs{font-size:11px;word-break:break-all;margin:4px 0}
    .note{font-size:9px;text-align:center;margin:6px 0}
    .qr{display:flex;justify-content:center;margin:6px 0}
    .qr svg{width:42mm;height:42mm}
    .foot{text-align:center;font-size:12px;margin:12px 0}
  </style></head><body>
    <div class="title">${isPrev?'PREVENTIV':'FATURË'}</div>
    <div class="p b">${esc(bizCfg.emri||'')}</div>
    ${bizCfg.nipt?`<div class="p b">NIPT: ${esc(bizCfg.nipt)}</div>`:''}
    ${bizCfg.adresa?`<div class="p b">${esc(bizCfg.adresa)}</div>`:''}
    ${bizCfg.tel?`<div class="p">Tel: ${esc(bizCfg.tel)}</div>`:''}
    <div class="p">Data dhe ora: ${dateTime}</div>
    <div class="p">Nr: ${esc(d.fat)}</div>
    <div class="p">${isSale?'Klienti':'Furnitori'}: ${esc(pale)}</div>
    <div class="p">Mënyra e pagesës: ${esc(method)}</div>
    <div class="small" style="text-align:right;margin-top:6px">${cLbl}</div>
    <div class="grid th"><div>Sasia</div><div>Njësia</div><div>Çmimi</div><div>Totali</div></div>
    ${itemsHtml}
    <div class="line"></div>
    <div class="tot"><span>Totali ${cLbl}</span><span>${fmt(grand)}</span></div>
    <div class="vat"><div>TVSH</div><div>Vlera pa TVSH</div><div>Vlera e TVSH</div>
      <div>${vatRate}%</div><div>${fmt(net)}</div><div>${fmt(vatAmt)}</div></div>
    <div class="sum">Total me TVSH: ${fmt(grand)} ${cLbl}<br>Total pa TVSH: ${fmt(net)} ${cLbl}<br>Vlera e TVSH: ${fmt(vatAmt)} ${cLbl}</div>
    ${debtHtml}
    ${isPrev?'<div class="note">Vlerësim çmimi — jo faturë tatimore</div>':''}
    <div class="foot">${esc(bizCfg.footer||'Faleminderit!')}</div>
    <script>window.onload=function(){setTimeout(function(){window.print();},400);};<\/script>
  </body></html>`;

  const win=window.open('','_blank','width=1000,height=1200');
  win.document.write(html);
  win.document.close();
}
function exportPDF(){
  const{jsPDF}=window.jspdf;const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
  const d=currentFatureData;const pw=doc.internal.pageSize.getWidth();
  const ph=doc.internal.pageSize.getHeight();
  const curr = d.valuta || 'ALL';
  const isPrev = d.status==='preventiv' || d.pag==='Preventiv';

  // HEADER gradient
  if(isPrev){
    doc.setFillColor(51,65,85);doc.rect(0,0,pw,30,'F');
    doc.setTextColor(255,255,255);doc.setFontSize(22);doc.setFont('helvetica','bold');
    doc.text('PREVENTIV', pw/2, 18, {align:'center'});
    // Reset colors for company name
    doc.setTextColor(255,255,255);doc.setFontSize(14);
  } else {
    doc.setFillColor(30,58,95);doc.rect(0,0,pw/2,30,'F');
    doc.setFillColor(26,107,138);doc.rect(pw/2-1,0,pw/2+1,30,'F');
  }
  doc.setTextColor(255,255,255);doc.setFontSize(16);doc.setFont('helvetica','bold');doc.text(bizCfg.emri,14,13);
  doc.setFontSize(8);doc.setFont('helvetica','normal');doc.text([bizCfg.adresa,bizCfg.nipt?'NIPT: '+bizCfg.nipt:'',bizCfg.tel?'Tel: '+bizCfg.tel:''].filter(Boolean).join('  ·  '),14,21);
  doc.setFontSize(8);doc.setTextColor(200,230,255);doc.text(isPrev?'OFERTË / QUOTATION':'FATURË / INVOICE',pw-14,11,{align:'right'});
  doc.setFontSize(16);doc.setFont('helvetica','bold');doc.setTextColor(255,255,255);doc.text(d.fat,pw-14,22,{align:'right'});

  // KLIENTI + DATA
  doc.setTextColor(50,50,50);doc.setFontSize(9);doc.setFont('helvetica','normal');
  doc.text('Data: '+d.data,14,38);
  doc.setFont('helvetica','bold');doc.setFontSize(10);doc.text((d.tipi==='SHITJEJE'?'KLIENTI':'FURNITORI')+':',14,46);
  doc.setFont('helvetica','normal');doc.setFontSize(11);doc.text(d.pale||'—',14,53);
  doc.setFont('helvetica','bold');doc.setFontSize(10);doc.text('MËNYRA PAGESËS:',pw/2,46);
  doc.setFont('helvetica','normal');doc.setFontSize(11);doc.text(d.pag||'—',pw/2,53);
  if(isPrev){
    // Watermark në PDF
    doc.setTextColor(240,240,240);doc.setFontSize(60);doc.setFont('helvetica','bold');
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({opacity: 0.1}));
    doc.text('PREVENTIV', pw/2, ph/2, {align:'center', angle:45});
    doc.restoreGraphicsState();

    doc.setTextColor(217,119,6);doc.setFont('helvetica','bold');doc.setFontSize(9);
    doc.text('Ofertë Çmimi — Informacion mbi vlerat e kërkuara',pw-14,53,{align:'right'});
  }

  // TABELA ARTIKUJVE
  doc.autoTable({startY:62,head:[['#','Artikulli','Njësia','Sasia','Çmimi','Totali']],body:d.items.map((it,i)=>[String(i+1),it.garancia?`${it.name}\nGarancia: ${it.garancia}`:it.name,it.nje,String(it.sasia),fmtModal(it.cm,curr),fmtModal(it.total,curr)]),theme:'plain',headStyles:{fillColor:[17,24,39],textColor:255,fontSize:9,fontStyle:'bold',lineWidth:0},columnStyles:{0:{halign:'center',cellWidth:10},2:{halign:'center',cellWidth:18},3:{halign:'center',cellWidth:16},4:{halign:'right',cellWidth:30},5:{halign:'right',cellWidth:30}},styles:{fontSize:10,cellPadding:4,lineColor:[241,245,249],lineWidth:0.3},alternateRowStyles:{fillColor:[248,250,252]}});

  // TOTALET
  const fy=doc.lastAutoTable.finalY+8;const bx=pw-80;
  doc.setDrawColor(220,220,220);doc.line(bx,fy,pw-14,fy);
  doc.setTextColor(100,100,100);doc.setFontSize(9);doc.setFont('helvetica','normal');
  doc.text('Nëntotali',bx,fy+7);doc.text(fmtModal(d.subtotal,curr),pw-14,fy+7,{align:'right'});
  let fyOff=7;
  if(d.tvsh>0){fyOff+=7;doc.text('TVSH (20%)',bx,fy+fyOff);doc.text(fmtModal(d.tvsh,curr),pw-14,fy+fyOff,{align:'right'});}
  if(d.paguar>0){fyOff+=7;doc.setTextColor(22,163,74);doc.text('Paguar',bx,fy+fyOff);doc.text('-'+fmtModal(d.paguar,curr),pw-14,fy+fyOff,{align:'right'});}
  doc.setLineWidth(.5);doc.setDrawColor(17,24,39);doc.line(bx,fy+fyOff+3,pw-14,fy+fyOff+3);
  doc.setTextColor(d.borxh>0?220:22,d.borxh>0?38:163,d.borxh>0?38:74);
  doc.setFontSize(13);doc.setFont('helvetica','bold');
  const tyOff=fyOff+12;
  doc.text('MBETET',bx,fy+tyOff);doc.text(fmtModal(d.borxh>0?d.borxh:0,curr),pw-14,fy+tyOff,{align:'right'});

  // STATUS BADGE
  const stColors={paguar:[220,252,231,22,163,74,'PAGUAR PLOTESISHT'],papaguar:[254,226,226,220,38,38,'PA PAGUAR'],pjeserisht:[237,233,254,124,58,237,'PJESERISHT'],preventiv:[254,243,199,217,119,6,'PREVENTIV']};
  const sc=stColors[d.status||'paguar']||stColors.paguar;
  const sy=fy+tyOff+14;
  doc.setFillColor(sc[0],sc[1],sc[2]);doc.roundedRect(pw/2-35,sy,70,10,3,3,'F');
  doc.setTextColor(sc[3],sc[4],sc[5]);doc.setFontSize(9);doc.setFont('helvetica','bold');
  doc.text(sc[6],pw/2,sy+7,{align:'center'});

  // QR CODE — vizato direkt në canvas (pa SVG blob, pa CORS probleme)
  try {
    const qrSize = 28; // mm në PDF
    const qrPx = 200;  // pixels canvas
    const qrX = (pw - qrSize) / 2;
    const qrY = ph - qrSize - 18;

    const canvas = document.createElement('canvas');
    canvas.width = qrPx; canvas.height = qrPx;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0,0,qrPx,qrPx);

    // Gjenero matricën QR dhe vizato në canvas
    const qrText = _qrDataStr(d);
    const chars = qrText.split('').map(c=>c.charCodeAt(0));
    const N = 25;
    let seed = chars.reduce((a,b,i)=>((a<<5)-a+b*(i+1))>>>0, 0);
    function rng(){ seed=(seed*1664525+1013904223)>>>0; return seed; }
    const cell = qrPx / N;
    ctx.fillStyle = '#111827';
    for(let r=0;r<N;r++){
      for(let c=0;c<N;c++){
        let dark;
        if((r<7&&c<7)||(r<7&&c>=N-7)||(r>=N-7&&c<7)){
          const fr=r<7?r:r-(N-7), fc=c<7?c:c-(N-7);
          dark = !(fr===1||fr===5||fc===1||fc===5||(fr>1&&fr<5&&fc>1&&fc<5&&!(fr===3&&fc===3)));
          if(fr===3&&fc===3) dark=true;
        } else {
          dark = (rng()+chars[Math.abs(r*N+c)%chars.length]*31+r*7+c*13)%3!==0;
        }
        if(dark) ctx.fillRect(c*cell, r*cell, cell, cell);
      }
    }

    const imgData = canvas.toDataURL('image/png');
    doc.addImage(imgData,'PNG',qrX,qrY,qrSize,qrSize);
    doc.setTextColor(150,150,150);doc.setFontSize(7);doc.setFont('helvetica','normal');
    doc.text(d.fat, pw/2, qrY+qrSize+4, {align:'center'});
  } catch(e){ console.warn('QR error:',e); }

  // FOOTER
  doc.setFontSize(8);doc.setTextColor(180,180,180);
  doc.text((bizCfg.footer||'Faleminderit për bashkëpunimin!')+' · '+bizCfg.emri, pw/2, ph-6, {align:'center'});
  doc.save((isPrev?'Preventiv-':'Fatura-')+d.fat+'.pdf');
}
