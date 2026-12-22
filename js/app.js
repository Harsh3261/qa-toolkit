// QA Toolkit v2.3.1 App Shell — Sidebar, Recent Tools, Cmd+K Quick Jump, 1-Tap Copy Summary,
// Sticky Mobile Verdict Bar, Global mm/in Switch, Categorized Home, Offline PWA.
import { APP_VERSION, CATEGORIES, MODULES } from './registry.js?v=2.3.1';
import { $, esc, toast } from './ui.js?v=2.3.1';
import { initRouter, navigate } from './router.js?v=2.3.1';
import { getGlobalUnit, setGlobalUnit, onUnitChange } from './units.js?v=2.3.1';
import { ICONS } from './icons.js?v=2.3.1';

const RECENT_KEY = 'qatoolkit.recent.v1';

function getRecentIds() {
  try {
    const arr = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(arr) ? arr.filter(id => MODULES.some(m => m.id === id)).slice(0, 4) : [];
  } catch { return []; }
}
function recordRecent(id) {
  if (!id || id === 'home' || !MODULES.some(m => m.id === id)) return;
  const next = [id, ...getRecentIds().filter(x => x !== id)].slice(0, 4);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { }
}

function closeDrawer() {
  $('#sidebar')?.classList.remove('open');
  $('#sbBackdrop')?.classList.remove('open');
}
function openDrawer() {
  $('#sidebar')?.classList.add('open');
  $('#sbBackdrop')?.classList.add('open');
}

function renderSidebar(activeId, filterText = '') {
  const nav = $('#sbNav');
  if (!nav) return;
  const q = filterText.trim().toLowerCase();

  const sections = [];
  if (!q || 'home overview dashboard'.includes(q)) {
    sections.push(`
      <div>
        <div class="sb-group-label">Overview</div>
        <div class="sb-list">
          <a href="#/" class="sb-item ${activeId === 'home' ? 'active' : ''}" data-nav="home">
            <span class="sb-ico">${ICONS.home}</span>
            <span class="sb-item-lbl">Home Dashboard</span>
            <span class="sb-item-num">ALL</span>
          </a>
        </div>
      </div>
    `);
  }

  for (const cat of CATEGORIES) {
    const mods = MODULES.filter(m => m.category === cat.id && (!q || `${m.name} ${m.shortName} ${m.tagline}`.toLowerCase().includes(q)));
    if (!mods.length) continue;
    sections.push(`
      <div>
        <div class="sb-group-label">${esc(cat.label)}</div>
        <div class="sb-list">
          ${mods.map(m => `
            <a href="#/${m.id}" class="sb-item ${activeId === m.id ? 'active' : ''}" data-nav="${m.id}">
              <span class="sb-ico">${ICONS[m.id] || ''}</span>
              <span class="sb-item-lbl">${esc(m.shortName)}</span>
              <span class="sb-item-num">${m.num}</span>
            </a>
          `).join('')}
        </div>
      </div>
    `);
  }

  nav.innerHTML = sections.join('') || '<p class="hint" style="padding:8px">No tools match that filter.</p>';
}

function renderHome(root) {
  const recents = getRecentIds().map(id => MODULES.find(m => m.id === id)).filter(Boolean);
  const recentHtml = recents.length ? `
    <div class="recent-strip" aria-label="Recently used tools">
      <span class="recent-lbl">Recent</span>
      ${recents.map(m => `
        <a href="#/${m.id}" class="recent-chip">
          ${ICONS[m.id] || ''}
          <span>${esc(m.shortName)}</span>
        </a>
      `).join('')}
    </div>
  ` : '';

  root.innerHTML = `
    <div class="home-shell">
      <section class="home-hero">
        <div class="hero-copy">
          <div class="hero-kicker">CLIENT-SIDE · ZERO ACCOUNTS · METRIC &amp; IMPERIAL · OFFLINE PWA</div>
          <div class="hero-title-row">
            <img src="icon.svg?v=2.3.1" alt="" class="hero-crest" width="52" height="52">
            <h1><span class="brand-qa">QA</span> Toolkit</h1>
          </div>
          <p class="hero-sub">Precision metrology, Minitab-class SPC &amp; statistics, ASME Y14.5 GD&amp;T, and verified engineering standard calculators. Full float64 accuracy, hand-checkable formulas, saved privately on your device.</p>
        </div>
        <div class="hero-actions">
          <a href="#/gdt" class="btn primary">GD&amp;T Suite</a>
          <a href="#/statistics" class="btn">SPC &amp; Statistics</a>
          <a href="#/torque" class="btn">Bolt Torque</a>
        </div>
      </section>

      ${recentHtml}

      ${CATEGORIES.map(cat => {
        const mods = MODULES.filter(m => m.category === cat.id);
        return `
          <section class="home-section">
            <div class="sec-h">
              <h2>${esc(cat.label)}</h2>
              <span class="count-pill">${mods.length} tool${mods.length === 1 ? '' : 's'}</span>
            </div>
            <div class="mod-grid">
              ${mods.map(m => `
                <a href="#/${m.id}" class="mod-card mod-live" data-module="${m.id}">
                  <div class="mod-top">
                    <span class="mod-ico-box">${ICONS[m.id] || ''}</span>
                    <span class="mod-num">MODULE ${m.num}</span>
                    <span class="mod-tag">${esc(cat.label.split(' ')[0])}</span>
                  </div>
                  <h3>${esc(m.name)}</h3>
                  <p>${esc(m.tagline)}</p>
                  <span class="mod-cta">Open Tool →</span>
                </a>
              `).join('')}
            </div>
          </section>
        `;
      }).join('')}
    </div>
  `;
}

function buildCopySummary(mod) {
  const root = $('#viewRoot');
  if (!root || !mod) return '';
  const lines = [`QA Toolkit v${APP_VERSION} — ${mod.name} (${getGlobalUnit()})`];
  const pill = root.querySelector('.col-right .pill, .eval-card .pill, .card .pill');
  if (pill) lines.push(`Verdict: ${pill.textContent.trim()}`);
  const metrics = [...root.querySelectorAll('.col-right .metric, #viewRoot .metric')].slice(0, 6);
  for (const m of metrics) {
    const lbl = m.querySelector('.m-label')?.textContent?.trim();
    const val = m.querySelector('.m-val')?.textContent?.trim();
    const sub = m.querySelector('.m-sub')?.textContent?.trim();
    if (lbl && val) lines.push(`- ${lbl}: ${val}${sub ? ` (${sub})` : ''}`);
  }
  const fcf = root.querySelector('.fcf-frame');
  if (fcf) {
    const cells = [...fcf.querySelectorAll('.fcf-cell')].map(c => c.textContent.trim()).join(' | ');
    lines.splice(1, 0, `FCF: [ ${cells} ]`);
  }
  return lines.join('\n');
}

function updateMobileVerdictBar(currentId) {
  const bar = $('#mobileVerdictBar');
  const root = $('#viewRoot');
  if (!bar || !root) return;
  if (!currentId || currentId === 'home') { bar.hidden = true; return; }

  const pill = root.querySelector('.col-right .pill.pass, .col-right .pill.fail, .col-right .pill.warn, .card .pill.pass, .card .pill.fail, .card .pill.warn');
  const firstMetric = root.querySelector('.col-right .metric, #viewRoot .metric');
  if (!pill && !firstMetric) { bar.hidden = true; return; }

  const cls = pill ? (pill.classList.contains('fail') ? 'fail' : pill.classList.contains('warn') ? 'warn' : 'pass') : '';
  const pillHtml = pill ? `<span class="pill ${cls}">${esc(pill.textContent.trim())}</span>` : '';
  const mLbl = firstMetric?.querySelector('.m-label')?.textContent?.trim() || '';
  const mVal = firstMetric?.querySelector('.m-val')?.textContent?.trim() || '';
  const metricText = mVal ? `${mLbl ? mLbl + ': ' : ''}${mVal}` : 'Live Result Ready';

  bar.innerHTML = `
    <div class="mv-left">${pillHtml}<span class="mv-metric">${esc(metricText)}</span></div>
    <span class="mv-cta">Results ↓</span>
  `;
  bar.hidden = false;
}

function initCommandPalette() {
  const backdrop = $('#cmdBackdrop');
  const input = $('#cmdInput');
  const listEl = $('#cmdList');
  if (!backdrop || !input || !listEl) return { open: () => {}, close: () => {} };

  const entries = [
    { id: 'home', name: 'Home Dashboard', sub: 'All 10 QA Toolkit modules', cat: 'HOME', icon: ICONS.home, keywords: 'home dashboard overview' },
    ...MODULES.map(m => ({
      id: m.id, name: m.name, sub: m.tagline, cat: `MOD ${m.num}`, icon: ICONS[m.id] || '',
      keywords: `${m.name} ${m.shortName} ${m.tagline} ${m.id}`.toLowerCase(),
    })),
    { id: 'gdt', name: 'True Position & MMC Bonus', sub: 'ASME Y14.5 FCF, Virtual & Resultant Condition', cat: 'GD&T', icon: ICONS.gdt, keywords: 'true position mmc lmc bonus virtual condition fcf' },
    { id: 'gdt', name: 'Floating & Fixed Fastener Holes', sub: 'ASME Y14.5 Appendix B + ±X/Y Converter', cat: 'GD&T', icon: ICONS.gdt, keywords: 'fastener floating fixed hole coordinate bilateral' },
    { id: 'tools', name: 'Thermal Expansion (20 °C)', sub: 'ISO 1 part & gage-block thermal error compensation', cat: 'HELPERS', icon: ICONS.tools, keywords: 'thermal expansion temperature cte 20c 68f aluminum steel' },
    { id: 'tools', name: 'Surface Finish (Ra / Rz / N-Grade)', sub: 'Exact Ra µm ↔ µin, Rq RMS, Rz range & ISO N1–N12', cat: 'HELPERS', icon: ICONS.tools, keywords: 'surface finish roughness ra rz rms rq n-grade microinch' },
    { id: 'tools', name: 'Sample Size & ANSI Z1.4 AQL', sub: 'Mean/Proportion n, Z1.4 Level II, Binomial OC', cat: 'HELPERS', icon: ICONS.tools, keywords: 'sample size aql z1.4 binomial acceptance sampling' },
    { id: 'statistics', name: 'Process Capability (Cp / Cpk / Pp / Ppk)', sub: 'Within & overall sigma, PPM, histogram', cat: 'SPC', icon: ICONS.statistics, keywords: 'cp cpk pp ppk capability ppm histogram' },
    { id: 'statistics', name: 'Control Charts (X̄–R, I–MR, p, c)', sub: 'AIAG Western Electric rules & out-of-control log', cat: 'SPC', icon: ICONS.statistics, keywords: 'control chart xbar imr spc western electric' },
    { id: 'statistics', name: 'Gage R&R (Crossed ANOVA)', sub: 'Repeatability, Reproducibility, %SV & AIAG ndc', cat: 'MSA', icon: ICONS.statistics, keywords: 'gage r&r msa anova ndc repeatability reproducibility' },
  ];

  let activeIdx = 0;
  let filtered = entries;

  const render = () => {
    const q = input.value.trim().toLowerCase();
    filtered = q ? entries.filter(e => e.keywords.includes(q) || e.name.toLowerCase().includes(q)) : entries.slice(0, 11);
    if (activeIdx >= filtered.length) activeIdx = 0;
    listEl.innerHTML = filtered.length
      ? filtered.map((e, i) => `
          <button type="button" class="cmd-item ${i === activeIdx ? 'active' : ''}" data-cidx="${i}">
            <div class="cmd-item-l">
              ${e.icon}
              <div>
                <div class="cmd-item-name">${esc(e.name)}</div>
                <div class="cmd-item-sub">${esc(e.sub)}</div>
              </div>
            </div>
            <span class="cmd-item-cat">${esc(e.cat)}</span>
          </button>
        `).join('')
      : '<p class="hint" style="padding:12px">No matching tools found.</p>';
  };

  const close = () => { backdrop.hidden = true; };
  const open = () => {
    backdrop.hidden = false;
    input.value = '';
    activeIdx = 0;
    render();
    setTimeout(() => input.focus(), 10);
  };
  const choose = (idx) => {
    const item = filtered[idx];
    if (!item) return;
    close();
    navigate(item.id);
  };

  input.addEventListener('input', () => { activeIdx = 0; render(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); activeIdx = (activeIdx + 1) % Math.max(1, filtered.length); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); activeIdx = (activeIdx - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length); render(); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(activeIdx); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  listEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cidx]');
    if (b) choose(Number(b.dataset.cidx));
  });
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (backdrop.hidden) open(); else close();
    } else if (e.key === 'Escape' && !backdrop.hidden) {
      close();
    }
  });

  return { open, close };
}

function syncGlobalUnitButtons(u) {
  document.querySelectorAll('#globalUnitSeg .u-btn').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.gunit === u));
  });
}

function boot() {
  $('#appVer').textContent = `Version ${APP_VERSION}`;
  const sbVer = $('#sbVer');
  if (sbVer) sbVer.textContent = `PRECISION SUITE · v${APP_VERSION}`;

  let currentId = 'home';
  let currentMod = null;
  const searchIn = $('#sbSearch');
  const copyBtn = $('#btnCopySummary');
  const cmd = initCommandPalette();

  const router = initRouter({
    root: $('#viewRoot'),
    actionsRoot: $('#topModuleActions'),
    renderHome,
    onRouteChange: (id, mod) => {
      currentId = id;
      currentMod = mod || null;
      recordRecent(id);
      closeDrawer();
      renderSidebar(id, searchIn?.value || '');
      $('#crumbTitle').textContent = mod ? mod.name : 'Home Dashboard';
      const cat = mod ? CATEGORIES.find(c => c.id === mod.category) : null;
      $('#crumbCat').textContent = cat ? cat.label : `${MODULES.length} Tools Ready`;
      if (copyBtn) copyBtn.hidden = !mod;
      setTimeout(() => updateMobileVerdictBar(id), 40);
    },
  });

  // Live sync sticky mobile verdict bar whenever module DOM recalculates
  const viewRoot = $('#viewRoot');
  if (viewRoot && typeof MutationObserver !== 'undefined') {
    let timer = null;
    const obs = new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => updateMobileVerdictBar(currentId), 60);
    });
    obs.observe(viewRoot, { childList: true, subtree: true, characterData: true });
  }

  $('#mobileVerdictBar')?.addEventListener('click', () => {
    const target = $('#viewRoot .col-right') || $('#viewRoot .card:last-child');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('#btnCmdOpen')?.addEventListener('click', cmd.open);

  copyBtn?.addEventListener('click', async () => {
    const txt = buildCopySummary(currentMod);
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(txt);
      toast('Summary copied to clipboard');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); toast('Summary copied to clipboard'); } catch { toast('Copy blocked by browser'); }
      ta.remove();
    }
  });

  $('#btnMenu')?.addEventListener('click', openDrawer);
  $('#btnCloseSb')?.addEventListener('click', closeDrawer);
  $('#sbBackdrop')?.addEventListener('click', closeDrawer);

  searchIn?.addEventListener('input', (e) => renderSidebar(currentId, e.target.value));

  syncGlobalUnitButtons(getGlobalUnit());
  $('#globalUnitSeg')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-gunit]');
    if (!b) return;
    setGlobalUnit(b.dataset.gunit);
  });
  onUnitChange(syncGlobalUnitButtons);

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => { });
  }

  window.__qatoolkit = {
    version: APP_VERSION,
    modules: MODULES.map(m => ({ id: m.id, name: m.name, status: m.status })),
    navigate,
    getGlobalUnit,
    setGlobalUnit,
    getCurrentRoute: router.getCurrentRoute,
    openCommandPalette: cmd.open,
    buildCopySummary: () => buildCopySummary(currentMod),
  };
}

boot();
