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
      child.style.setProperty('--i', Math.min(i, 8));
    });
  });
  const revealEls = document.querySelectorAll('[data-reveal]');
  if (reduceMotion || !('IntersectionObserver' in window)) {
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

  /* ---------- Hero pipeline ---------- */
  const pipeline = document.querySelector('[data-pipeline]');
  if (pipeline) runPipeline(pipeline);

  function runPipeline(el) {
    const steps = [...el.querySelectorAll('.step')];
    const list = el.querySelector('.steps');
    const state = el.querySelector('[data-pipeline-state]');
    const log = el.querySelector('[data-pipeline-log]');
    const STEP_MS = 1400;
    const HOLD_MS = 3800;
    let index = -1;
    let timer = null;
    let visible = true;

    const writeLog = (lines) => {
      log.innerHTML = lines.slice(-2).map((l) => `<span class="log-line">${l}</span>`).join('');
    };
    const reset = () => {
      steps.forEach((s) => {
        s.classList.remove('is-active', 'is-done');
        s.querySelector('.step-status').textContent = 'queued';
      });
      list.style.setProperty('--progress', 0);
      el.dataset.state = 'running';
      state.textContent = 'running';
      writeLog(['<span class="prompt">$</span> git push origin main']);
    };
    const finishAll = () => {
      steps.forEach((s) => {
        s.classList.remove('is-active');
        s.classList.add('is-done');
        s.querySelector('.step-status').textContent = s.dataset.time;
      });
      list.style.setProperty('--progress', 1);
      el.dataset.state = 'done';
      state.textContent = 'deployed';
      writeLog([steps[steps.length - 2].dataset.log, steps[steps.length - 1].dataset.log].map((l) => `<span class="ok">✓</span> ${l}`));
    };

    if (reduceMotion) { finishAll(); return; }

    const tick = () => {
      if (!visible || document.hidden) { timer = setTimeout(tick, 500); return; }
      if (index >= 0 && index < steps.length) {
        const cur = steps[index];
        cur.classList.remove('is-active');
        cur.classList.add('is-done');
        cur.querySelector('.step-status').textContent = cur.dataset.time;
        const lines = [...log.querySelectorAll('.log-line')].map((n) => n.innerHTML);
        writeLog([...lines, `<span class="ok">✓</span> ${cur.dataset.log}`]);
      }
      index += 1;
      if (index < steps.length) {
        const next = steps[index];
        next.classList.add('is-active');
        next.querySelector('.step-status').innerHTML = '<span class="spinner" aria-hidden="true"></span>';
        list.style.setProperty('--progress', steps.length > 1 ? index / (steps.length - 1) : 1);
        timer = setTimeout(tick, STEP_MS);
      } else {
        el.dataset.state = 'done';
        state.textContent = 'deployed';
        timer = setTimeout(() => { index = -1; reset(); timer = setTimeout(tick, 900); }, HOLD_MS);
      }
    };

    reset();
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(el);
    }
    timer = setTimeout(tick, 1100);
  }

  /* ---------- Search (Ctrl/⌘ K) ---------- */
  const PAGES = [
    { url: '/', title: 'Home', text: 'Overview of my work' },
    { url: '/projects', title: 'Projects', text: 'Case studies: EKS, ECS, Terraform, Docker' },
    { url: '/lab', title: 'Kubernetes lab', text: 'Hands-on Kubernetes exercises' },
    { url: '/experience', title: 'Experience', text: 'Roles and training' },
    { url: '/articles', title: 'Articles', text: 'Technical writing on EKS, ECS and system design' },
    { url: '/about', title: 'About', text: 'How I got into DevOps' },
    { url: '/contact', title: 'Contact', text: 'Send me a message' },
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
