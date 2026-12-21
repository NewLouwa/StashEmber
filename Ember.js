/* Stash Ember • optional scene search. No third-party dependencies. */
(() => {
  function mount() {
    const nav = document.querySelector('.top-nav');
    if (!nav || nav.querySelector('.ember-search')) return;
    const form = document.createElement('form');
    form.className = 'ember-search';
    form.role = 'search';
    form.action = '/scenes';
    const input = document.createElement('input');
    input.type = 'search';
    input.name = 'q';
    input.placeholder = (nav.querySelector('.nav-link span')?.textContent === 'Scènes' ? 'fr' : navigator.language).startsWith('fr')
      ? 'Rechercher des vidéos' : 'Search videos';
    input.setAttribute('aria-label', input.placeholder);
    const button = document.createElement('button');
    button.type = 'submit';
    button.setAttribute('aria-label', input.placeholder);
    button.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="10" cy="10" r="7"/><path d="M15 15L22 22"/></svg>';
    form.append(input, button);
    nav.append(form);
  }
  mount();
  new MutationObserver(mount).observe(document.documentElement, {subtree:true, childList:true});
})();

/* Convert the native studio artwork to a compact, linked name. */
;(() => {
  function label(img) {
    const link = img.closest('.scene-card .studio-overlay a');
    if (!link) return;
    if (img.alt) link.dataset.emberName = img.alt;
    else delete link.dataset.emberName;
  }
  const selector = '.studio-overlay img';
  document.querySelectorAll(selector).forEach(label);
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') label(record.target);
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches(selector)) label(node);
        else node.querySelectorAll(selector).forEach(label);
      }
    }
  }).observe(document.documentElement, {subtree:true, childList:true, attributeFilter:['alt']});
})();

/* Detect an existing collapsed library menu without changing its entries. */
;(() => {
  let last;
  const refresh = () => {
    const toggle = document.querySelector('.top-nav .nav-menu-toggle');
    last = toggle;
    document.documentElement.classList.toggle('ember-library-menu',
      !!toggle && innerWidth >= 1200 && getComputedStyle(toggle).display !== 'none');
  };
  new MutationObserver(() => {
    if (!last?.isConnected) refresh();
  }).observe(document.documentElement, {subtree:true, childList:true});
  window.addEventListener('resize', refresh, {passive:true});
  window.addEventListener('load', refresh, {once:true});
  refresh();
})();

/* Display preferences only. Reuse the configuration already cached by Stash. */
;(() => {
  const api = window.PluginApi;
  if (!api?.GQL?.useConfigurationQuery || !api.patch?.before) return;
  const { React } = api;
  function Appearance() {
    const { data } = api.GQL.useConfigurationQuery({fetchPolicy:'cache-only'});
    const opts = data?.configuration?.plugins?.['stash-ember'];
    const locale = data?.configuration?.interface?.language;
    React.useEffect(() => {
      const root = document.documentElement;
      for (const [option, cls] of [
        ['compactGrid','ember-dense'],
        ['plainHeaders','ember-plain'],
        ['hideSearch','ember-no-search'],
        ['reduceMotion','ember-still']
      ]) root.classList.toggle(cls, opts?.[option] === true);
      if (locale) root.dataset.emberLocale = locale;
    }, [opts,locale]);
    return null;
  }
  api.patch.before('MainNavBar.MenuItems', props => [{
    ...props, children:React.createElement(React.Fragment,null,props.children,React.createElement(Appearance))
  }]);
})();

