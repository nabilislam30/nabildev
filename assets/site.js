/* nabildev.com — one script for the main pages. No dependencies. */
(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Theme ---------- */
  const themeBtn = document.querySelector('[data-theme-toggle]');
  const syncThemeLabel = () => {
    if (!themeBtn) return;
    const light = root.dataset.theme === 'light';
    themeBtn.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
  };
  syncThemeLabel();
  themeBtn?.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('nabil-theme', next); } catch (_) {}
    syncThemeLabel();
  });

  /* ---------- Header state ---------- */
  const header = document.querySelector('.site-header');
  const onScroll = () => header?.classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Mobile menu ---------- */
  const menuBtn = document.querySelector('[data-menu-toggle]');
  const menu = document.querySelector('[data-mobile-menu]');
  const setMenu = (open) => {
    if (!menu || !menuBtn) return;
    menu.classList.toggle('is-open', open);
    menu.inert = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    header?.classList.toggle('is-scrolled', open || window.scrollY > 8);
  };
  if (menu) menu.inert = true;
  menuBtn?.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
  menu?.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  window.addEventListener('resize', () => { if (window.innerWidth > 860) setMenu(false); });

  /* ---------- Reveal on scroll ---------- */
  document.querySelectorAll('[data-stagger]').forEach((group) => {
    [...group.children].forEach((child, i) => {
      child.setAttribute('data-reveal', '');
      child.style.setProperty('--i', Math.min(i, 5));
    });
  });
  const revealEls = document.querySelectorAll('[data-reveal]');
  const scrollDriven = root.classList.contains('scroll-driven');
  if (scrollDriven) {
    /* CSS animation-timeline drives the reveals */
  } else if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    revealEls.forEach((el) => io.observe(el));
  }

  /* ---------- Chapter rail ---------- */
  const rail = document.querySelector('[data-rail]');
  if (rail && 'IntersectionObserver' in window) {
    const links = [...rail.querySelectorAll('a')];
    const sections = links.map((a) => document.querySelector(a.hash));
    const hero = document.querySelector('.hero');
    let current = -1;
    let heroVisible = true;
    const publish = () => {
      const show = !heroVisible && current >= 0;
      rail.classList.toggle('is-visible', show);
      rail.inert = !show;
    };
    const select = (index) => {
      if (index === current) return;
      current = index;
      links.forEach((a, i) => {
        a.classList.toggle('is-past', i < index);
        if (i === index) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      });
      rail.style.setProperty('--rail-progress', `${(index / (links.length - 1)) * 100}%`);
      publish();
    };
    rail.hidden = false;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) select(sections.indexOf(entry.target)); });
    }, { rootMargin: '-49% 0px -49% 0px' });
    sections.forEach((sec) => sec && io.observe(sec));
    if (hero) new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; publish(); }, { rootMargin: '-72px 0px 0px 0px' }).observe(hero);
    const startIndex = sections.findLastIndex((sec) => sec && sec.getBoundingClientRect().top <= innerHeight * 0.5);
    if (startIndex >= 0) select(startIndex);
  }

  /* ---------- Project rows: light the flow chips on arrival and hover ---------- */
  const rows = document.querySelectorAll('.project-row');
  rows.forEach((row) => {
    [...row.querySelectorAll('.flow span, .flow i')].forEach((n) => {
      const idx = [...n.parentNode.querySelectorAll(n.tagName)].indexOf(n);
      n.style.setProperty('--n', idx);
    });
    row.addEventListener('mouseenter', () => {
      if (reduceMotion) return;
      row.classList.remove('is-live');
      void row.offsetWidth;
      row.classList.add('is-live');
    });
  });
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const rowIO = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-live'); rowIO.unobserve(e.target); }
    }), { threshold: 0.6 });
    rows.forEach((r) => rowIO.observe(r));
  }

  /* ---------- Cards: pointer light ---------- */
  if (window.matchMedia('(hover: hover)').matches) {
    document.addEventListener('pointermove', (e) => {
      const card = e.target.closest?.('.card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    }, { passive: true });
  }

  /* ---------- Search (Ctrl/⌘ K) ---------- */
  const PAGES = [
    { url: '/', title: 'Home', text: 'Overview of my work' },
    { url: '/projects', title: 'Projects', text: 'Case studies: EKS, ECS, Terraform, Docker' },
    { url: '/lab', title: 'Kubernetes lab', text: 'Hands-on Kubernetes exercises' },
    { url: '/experience', title: 'Experience', text: 'Fimatix, CoderCo and second-line support' },
    { url: '/articles', title: 'Articles', text: 'Technical writing on Amazon EKS and Kubernetes' },
    { url: '/about', title: 'About', text: 'How I got into DevOps' },
    { url: '/contact', title: 'Contact', text: 'Send me a message' },
    { url: '/assets/Nabil-Islam-CV.pdf', title: 'CV', text: 'Download my CV (PDF)' },
    { url: 'https://github.com/nabilislam30', title: 'GitHub', text: 'Public repositories', external: true },
    { url: 'https://uk.linkedin.com/in/nabilbislam', title: 'LinkedIn', text: 'Professional profile', external: true }
  ];
  const dialog = document.querySelector('[data-search]');
  const input = dialog?.querySelector('input');
  const results = dialog?.querySelector('[data-search-results]');
  let selected = 0;
  let lastFocus = null;
  let pagefind = null;
  let searchToken = 0;

  const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const linkHtml = (r) => `<li><a href="${r.url}"${r.external ? ' target="_blank" rel="noopener noreferrer"' : ''}><strong>${escapeHtml(r.title)}</strong><small>${r.excerpt || escapeHtml(r.text || '')}</small></a></li>`;
  const paint = () => {
    const links = [...results.querySelectorAll('a')];
    links.forEach((a, i) => a.classList.toggle('is-selected', i === selected));
    links[selected]?.scrollIntoView({ block: 'nearest' });
  };
  const render = async (q) => {
    const token = ++searchToken;
    const query = q.trim().toLowerCase();
    const pages = PAGES.filter((p) => !query || `${p.title} ${p.text}`.toLowerCase().includes(query));
    let html = pages.length ? `<li class="search-group">Pages</li>${pages.map(linkHtml).join('')}` : '';
    results.innerHTML = html || '<li class="search-empty">Searching…</li>';
    selected = 0; paint();
    if (query.length < 2) return;
    try {
      pagefind = pagefind || await import('/pagefind/pagefind.js');
      const search = await pagefind.search(query);
      const data = await Promise.all(search.results.slice(0, 6).map((r) => r.data()));
      if (token !== searchToken) return;
      const content = data.map((d) => ({ url: d.url.replace(/\.html$/, ''), title: d.meta?.title?.replace(/\s+[—|-]\s+Nabil Islam.*$/, '') || d.url, excerpt: d.excerpt }));
      if (content.length) html += `<li class="search-group">Content</li>${content.map(linkHtml).join('')}`;
    } catch (_) { /* pagefind is only present in the built site */ }
    if (token !== searchToken) return;
    results.innerHTML = html || '<li class="search-empty">No results.</li>';
    selected = 0; paint();
  };
  const openSearch = () => {
    if (!dialog) return;
    lastFocus = document.activeElement;
    dialog.hidden = false;
    requestAnimationFrame(() => dialog.classList.add('is-open'));
    input.value = '';
    render('');
    setTimeout(() => input.focus(), 30);
  };
  const closeSearch = () => {
    if (!dialog || dialog.hidden) return;
    dialog.classList.remove('is-open');
    setTimeout(() => { dialog.hidden = true; }, 260);
    lastFocus?.focus?.();
  };
  document.querySelectorAll('[data-search-open]').forEach((b) => b.addEventListener('click', openSearch));
  dialog?.addEventListener('click', (e) => { if (e.target === dialog) closeSearch(); });
  let debounce;
  input?.addEventListener('input', () => { clearTimeout(debounce); debounce = setTimeout(() => render(input.value), 120); });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      dialog?.hidden ? openSearch() : closeSearch();
      return;
    }
    if (!dialog || dialog.hidden) {
      if (e.key === 'Escape' && menu?.classList.contains('is-open')) setMenu(false);
      return;
    }
    const links = [...results.querySelectorAll('a')];
    if (e.key === 'Escape') closeSearch();
    else if (e.key === 'ArrowDown') { e.preventDefault(); selected = Math.min(selected + 1, links.length - 1); paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); selected = Math.max(selected - 1, 0); paint(); }
    else if (e.key === 'Enter' && links[selected]) { e.preventDefault(); links[selected].click(); }
  });
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || '');
  document.querySelectorAll('[data-mod-key]').forEach((k) => { k.textContent = isMac ? '⌘K' : 'Ctrl K'; });

  /* ---------- Contact form ---------- */
  const form = document.querySelector('[data-contact-form]');
  if (form) {
    const submit = form.querySelector('button[type="submit"]');
    const status = form.querySelector('[data-form-status]');
    const setStatus = (msg, type = '') => {
      status.textContent = msg;
      status.classList.toggle('is-success', type === 'success');
      status.classList.toggle('is-error', type === 'error');
    };
    if (new URLSearchParams(location.search).get('sent') === '1') setStatus('Thanks, your message has been sent.', 'success');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      if (form.querySelector('[name="_honey"]')?.value) { form.reset(); setStatus('Thanks, your message has been sent.', 'success'); return; }
      submit.disabled = true;
      const label = submit.textContent;
      submit.textContent = 'Sending…';
      setStatus('');
      try {
        const res = await fetch(form.dataset.endpoint || form.action, {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(new FormData(form).entries()))
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json.success === false || json.success === 'false') throw new Error('failed');
        form.reset();
        setStatus('Thanks, your message has been sent. I’ll reply by email.', 'success');
      } catch (_) {
        setStatus('That didn’t go through. Please try again, or message me on LinkedIn.', 'error');
      } finally {
        submit.disabled = false;
        submit.textContent = label;
      }
    });
  }

  /* ---------- Footer year ---------- */
  document.querySelectorAll('[data-year]').forEach((n) => { n.textContent = new Date().getFullYear(); });
})();
