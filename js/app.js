// QA Toolkit v2.1.0 App Shell — Collapsible Sidebar with Technical SVG Icons, Search, Global mm/in Switch, Categorized Home, PWA.
import { APP_VERSION, CATEGORIES, MODULES } from './registry.js?v=2.1.0';
import { $, esc } from './ui.js?v=2.1.0';
import { initRouter, navigate } from './router.js?v=2.1.0';
import { getGlobalUnit, setGlobalUnit, onUnitChange } from './units.js?v=2.1.0';
import { ICONS } from './icons.js?v=2.1.0';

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
  root.innerHTML = `
    <div class="home-shell">
      <section class="home-hero">
        <div class="hero-copy">
          <div class="hero-kicker">CLIENT-SIDE · ZERO ACCOUNTS · METRIC &amp; IMPERIAL · OFFLINE PWA</div>
          <h1>QA Toolkit</h1>
          <p class="hero-sub">Precision metrology, Minitab-class SPC &amp; statistics, and verified engineering standard calculators. Full float64 accuracy, hand-checkable formulas, saved privately on your device.</p>
        </div>
        <div class="hero-actions">
          <a href="#/tools" class="btn primary">Tool Advisor &amp; GD&amp;T</a>
          <a href="#/statistics" class="btn">SPC &amp; Statistics</a>
          <a href="#/torque" class="btn">Bolt Torque</a>
        </div>
      </section>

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

function syncGlobalUnitButtons(u) {
  document.querySelectorAll('#globalUnitSeg .u-btn').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.gunit === u));
  });
}

function boot() {
  $('#appVer').textContent = `Version ${APP_VERSION}`;
  const sbVer = $('#sbVer');
  if (sbVer) sbVer.textContent = `v${APP_VERSION}`;

  let currentId = 'home';
  const searchIn = $('#sbSearch');

  const router = initRouter({
    root: $('#viewRoot'),
    actionsRoot: $('#topModuleActions'),
    renderHome,
    onRouteChange: (id, mod) => {
      currentId = id;
      closeDrawer();
      renderSidebar(id, searchIn?.value || '');
      $('#crumbTitle').textContent = mod ? mod.name : 'Home Dashboard';
      const cat = mod ? CATEGORIES.find(c => c.id === mod.category) : null;
      $('#crumbCat').textContent = cat ? `/ ${cat.label}` : '/ 9 Tools Ready';
    },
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
  };
}

boot();
