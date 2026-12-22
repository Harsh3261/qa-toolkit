// Lightweight hash router for QA Toolkit (#/ home, #/<moduleId>).
import { getModule } from './registry.js?v=2.0.0';
import { toast } from './ui.js?v=2.0.0';

let activeCleanup = null;
let currentRoute = 'home';

export function getRouteId() {
  const raw = (location.hash || '').replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
  return raw || 'home';
}

export function navigate(routeId) {
  const target = !routeId || routeId === 'home' ? '#/' : `#/${routeId}`;
  if (location.hash !== target) location.hash = target;
  else window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function initRouter({ root, actionsRoot, renderHome, onRouteChange }) {
  const run = async () => {
    const id = getRouteId();
    if (activeCleanup) {
      try { activeCleanup(); } catch { }
      activeCleanup = null;
    }
    actionsRoot.innerHTML = '';
    root.innerHTML = '';

    if (id === 'home') {
      currentRoute = 'home';
      document.title = 'QA Toolkit — Metrology, SPC & Engineering Suite';
      renderHome(root);
      onRouteChange('home', null);
      window.scrollTo(0, 0);
      return;
    }

    const mod = getModule(id);
    if (!mod) {
      navigate('home');
      return;
    }
    if (mod.status !== 'live' || !mod.load) {
      toast(`${mod.name} is not available.`);
      navigate('home');
      return;
    }

    currentRoute = mod.id;
    document.title = `${mod.name} · QA Toolkit`;
    onRouteChange(mod.id, mod);
    try {
      const m = await mod.load();
      activeCleanup = m.mount(root, { actionsRoot, navigate, toast, mod }) || null;
      window.scrollTo(0, 0);
    } catch (err) {
      console.error(err);
      root.innerHTML = `<div class="shell-single"><div class="card"><p class="hint">Could not load module: ${err.message}</p></div></div>`;
    }
  };

  window.addEventListener('hashchange', run);
  run();
  return { getCurrentRoute: () => currentRoute };
}
