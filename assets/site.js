/* nabildev.com — one script for the main pages. No dependencies. */
(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Restart a one-shot CSS animation on an element */
  const arrive = (node) => {
    if (!node) return;
    node.classList.remove('is-arriving');
    void node.offsetWidth;
    node.classList.add('is-arriving');
  };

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

  /* ---------- Hero pipeline ---------- */
  const pipeline = document.querySelector('[data-pipeline]');
  if (pipeline) runPipeline(pipeline);

  function runPipeline(el) {
    const steps = [...el.querySelectorAll('.step')];
    const list = el.querySelector('.steps');
    const state = el.querySelector('[data-pipeline-state]');
    const log = el.querySelector('[data-pipeline-log]');
    const signal = el.querySelector('.signal');
    const STEP_MS = 1400;
    const moveSignal = (step) => { if (signal) signal.style.setProperty('--signal-y', `${step.offsetTop + step.offsetHeight / 2}px`); };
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
      if (signal) { signal.style.transition = 'none'; moveSignal(steps[0]); void signal.offsetWidth; signal.style.transition = ''; }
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
        moveSignal(next);
        arrive(next.querySelector('.step-icon'));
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

  /* ---------- Architecture map ---------- */
  const map = document.querySelector('[data-map]');
  if (map) runMap(map);

  function runMap(el) {
    const data = JSON.parse(el.querySelector('[data-map-data]').textContent);
    const nodes = [...el.querySelectorAll('.map-node')];
    const links = [...el.querySelectorAll('.map-link')];
    const bars = [...el.querySelectorAll('.map-progress span')];
    const tabs = [...el.querySelectorAll('[data-mode]')];
    const caption = el.querySelector('[data-map-caption]');
    const zoneA = el.querySelector('[data-zone-a]');
    const zoneB = el.querySelector('[data-zone-b]');
    const replay = el.querySelector('[data-map-replay]');
    const icons = JSON.parse(el.querySelector('[data-map-icons]').textContent);
    const HOP = reduceMotion ? 0 : 560, DWELL = 2200;
    let mode = 'request';
    let step = -1;
    let timer = null;

    const render = () => {
      const flow = data[mode];
      zoneA.textContent = flow.zones[0];
      zoneB.textContent = flow.zones[1];
      nodes.forEach((n, i) => {
        const d = flow.steps[i];
        n.querySelector('.node-icon').innerHTML = icons[d.icon];
        n.querySelector('.node-name').textContent = d.name;
        n.querySelector('.node-meta').textContent = d.meta;
        n.setAttribute('aria-label', `Step ${i + 1}: ${d.name}`);
      });
    };
    const paintCaption = (i) => {
      const d = data[mode].steps[i];
      caption.innerHTML = `<div><span class="map-step">${String(i + 1).padStart(2, '0')} / ${String(nodes.length).padStart(2, '0')}</span><h3>${d.title}</h3><p>${d.text}</p></div><ul class="map-facts">${d.facts.map((f) => `<li>${f}</li>`).join('')}</ul>`;
      caption.classList.remove('map-swap'); void caption.offsetWidth; caption.classList.add('map-swap');
    };
    const setState = (i, animate) => {
      nodes.forEach((n, k) => {
        n.classList.toggle('is-visited', k < i);
        n.classList.toggle('is-active', k === i);
        n.setAttribute('aria-pressed', String(k === i));
      });
      links.forEach((l, k) => {
        const fill = k < i;
        if (!fill) l.classList.remove('is-filled', 'is-travelling');
        else l.classList.add('is-filled');
      });
      bars.forEach((b, k) => b.classList.toggle('is-on', k <= i));
      if (animate) arrive(nodes[i]);
      paintCaption(i);
      step = i;
    };
    const stop = () => { clearTimeout(timer); timer = null; };
    let finished = false;
    // Advance one hop at a time from the current step: the signal travels
    // along the link first, then the next node lights up.
    const next = () => {
      const i = step + 1;
      if (i >= nodes.length) { timer = null; finished = true; return; }
      if (i === 0) { setState(0, true); timer = setTimeout(next, DWELL); return; }
      const link = links[i - 1];
      link.classList.remove('is-travelling'); void link.offsetWidth;
      link.classList.add('is-filled', 'is-travelling');
      timer = setTimeout(() => { setState(i, true); timer = setTimeout(next, DWELL); }, HOP);
    };
    const play = () => {
      stop();
      finished = false;
      links.forEach((l) => l.classList.remove('is-filled', 'is-travelling'));
      step = -1;
      next();
    };
    const resume = () => { if (!timer && !finished) timer = setTimeout(next, step < 0 ? 0 : 900); };

    nodes.forEach((n, i) => n.addEventListener('click', () => { stop(); finished = true; setState(i, !reduceMotion); }));
    tabs.forEach((t) => t.addEventListener('click', () => {
      if (t.dataset.mode === mode) return;
      mode = t.dataset.mode;
      tabs.forEach((b) => b.setAttribute('aria-selected', String(b === t)));
      render();
      reduceMotion ? setState(nodes.length - 1, false) : play();
    }));
    replay?.addEventListener('click', () => (reduceMotion ? setState(0, false) : play()));

    render();
    setState(0, false);
    step = -1;
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) resume();
      else stop();
    }, { threshold: 0.45 }).observe(el);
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
