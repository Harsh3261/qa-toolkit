// QA Toolkit App Shell — Home dashboard, navigation, modular router, PWA registration.
import { APP_VERSION, MODULES } from './registry.js?v=1.1.0';
import { $, esc } from './ui.js?v=1.1.0';
import { initRouter, navigate } from './router.js?v=1.1.0';

function renderNav(activeId) {
  const nav = $('#topNav');
  if (!nav) return;
  const items = [
    `<a href="#/" class="nav-pill ${activeId === 'home' ? 'active' : ''}" data-nav="home">Home</a>`,
    ...MODULES.filter(m => m.status === 'live').map(m =>
      `<a href="#/${m.id}" class="nav-pill ${activeId === m.id ? 'active' : ''}" data-nav="${m.id}">${esc(m.shortName)}</a>`
    ),
  ];
  nav.innerHTML = items.join('');
}

function renderHome(root) {
  const liveMods = MODULES.filter(m => m.status === 'live');
  const soonMods = MODULES.filter(m => m.status !== 'live');

  root.innerHTML = `
    <div class="home-shell">
      <section class="home-hero">
        <div class="hero-kicker">100% CLIENT-SIDE · ZERO ACCOUNTS · OFFLINE READY</div>
        <h1>QA Toolkit</h1>
        <p class="hero-sub">Precision engineering &amp; quality calculators built for the shop floor and design review. Pure math, no rounding drift, saved privately on your device.</p>
      </section>

      <section class="home-section">
        <div class="sec-h">
          <h2>Available Now</h2>
          <span class="count-pill">${liveMods.length} module${liveMods.length === 1 ? '' : 's'} live</span>
        </div>
        <div class="mod-grid live-grid">
          ${liveMods.map(m => `
            <a href="#/${m.id}" class="mod-card mod-live" data-module="${m.id}">
              <div class="mod-top">
                <span class="mod-ico" aria-hidden="true">${m.icon}</span>
                <span class="mod-num mono">MODULE ${m.num}</span>
                <span class="mod-badge live">LIVE · v1</span>
              </div>
              <h3>${esc(m.name)}</h3>
              <p>${esc(m.tagline)}</p>
              <span class="mod-cta">Open Calculator →</span>
            </a>
          `).join('')}
        </div>
      </section>

      <section class="home-section">
        <div class="sec-h">
          <h2>Planned Modules</h2>
          <span class="hint">In roadmap · coming soon</span>
        </div>
        <div class="mod-grid soon-grid">
          ${soonMods.map(m => `
            <div class="mod-card mod-soon" data-module="${m.id}" aria-disabled="true">
              <div class="mod-top">
                <span class="mod-ico soon" aria-hidden="true">${m.icon}</span>
                <span class="mod-num mono">MODULE ${m.num}</span>
                <span class="mod-badge soon">COMING SOON</span>
              </div>
              <h3>${esc(m.name)}</h3>
              <p>${esc(m.tagline)}</p>
            </div>
          `).join('')}
        </div>
      </section>
    </div>
  `;
}

function boot() {
  $('#appVer').textContent = `Version ${APP_VERSION}`;
  const router = initRouter({
    root: $('#viewRoot'),
    actionsRoot: $('#topModuleActions'),
    renderHome,
    onRouteChange: (id, mod) => {
      renderNav(id);
      $('#brandSub').textContent = mod ? mod.name : 'Precision Metrology Suite';
    },
  });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => { });
  }

  window.__qatoolkit = {
    version: APP_VERSION,
    modules: MODULES.map(m => ({ id: m.id, name: m.name, status: m.status })),
    navigate,
    getCurrentRoute: router.getCurrentRoute,
  };
}

boot();
