/* nabildev.com — case-study pages. Loaded after site.js. */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const restart = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
  const whileVisible = (el, fn, threshold = 0.3) => {
    if (!('IntersectionObserver' in window)) return fn(true);
    new IntersectionObserver(([e]) => fn(e.isIntersecting), { threshold }).observe(el);
  };

  /* ---------- Section nav: highlight the section in view ---------- */
  const nav = document.querySelector('[data-case-nav]');
  if (nav && 'IntersectionObserver' in window) {
    const links = [...nav.querySelectorAll('a')];
    const sections = links.map((a) => document.querySelector(a.hash));
    const set = (i) => links.forEach((a, k) => {
      if (k === i) {
        a.setAttribute('aria-current', 'true');
        a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else a.removeAttribute('aria-current');
    });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) set(sections.indexOf(e.target)); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => s && io.observe(s));
  }

  /* ---------- Architecture flow: a request travels node to node ---------- */
  document.querySelectorAll('[data-arch]').forEach((el) => {
    const flows = JSON.parse(el.querySelector('[data-arch-data]').textContent);
    const icons = JSON.parse(el.querySelector('[data-arch-icons]').textContent);
    const stage = el.querySelector('.arch-stage');
    const info = el.querySelector('.arch-info');
    const tabs = [...el.querySelectorAll('[data-flow]')];
    const replay = el.querySelector('[data-arch-replay]');
    let flow = 0, current = -1, timer = null, auto = true, visible = false, pulse;

    const render = () => {
      const nodes = flows[flow];
      stage.style.setProperty('--n', nodes.length);
      stage.innerHTML = nodes.map((n, i) => `<button class="arch-node sweep" type="button" data-i="${i}" aria-label="${n.title}: ${n.label}"><span class="node-icon">${icons[n.icon] || ''}</span><strong>${n.title}</strong><small>${n.sub}</small></button>`).join('') + '<span class="arch-pulse" aria-hidden="true"></span>';
      pulse = stage.querySelector('.arch-pulse');
      stage.querySelectorAll('.arch-node').forEach((b) => b.addEventListener('click', () => { auto = false; clearTimeout(timer); select(+b.dataset.i); }));
      current = -1;
    };
    const place = (i) => {
      const n = stage.querySelectorAll('.arch-node')[i];
      if (!n || !pulse) return;
      const narrow = window.matchMedia('(max-width: 760px)').matches;
      const x = narrow ? n.offsetLeft + 32 : n.offsetLeft + n.offsetWidth / 2;
      const y = narrow ? n.offsetTop - 7 : n.offsetTop - 12;
      pulse.style.transform = `translate(${x}px, ${y}px)`;
    };
    const select = (i) => {
      const nodes = flows[flow];
      const btns = stage.querySelectorAll('.arch-node');
      btns.forEach((b, k) => {
        b.classList.toggle('is-active', k === i);
        b.classList.toggle('is-visited', k < i);
        b.setAttribute('aria-pressed', String(k === i));
      });
      if (!reduce && btns[i]) restart(btns[i], 'is-arriving');
      if (pulse && !reduce) { pulse.style.opacity = '1'; place(i); }
      const n = nodes[i];
      info.innerHTML = `<div><span class="arch-label">${String(i + 1).padStart(2, '0')} / ${String(nodes.length).padStart(2, '0')} · ${n.label}</span><h3>${n.title}</h3><p>${n.desc}</p></div><ul>${n.points.map((p) => `<li>${p}</li>`).join('')}</ul>`;
      if (!reduce) restart(info, 'is-swapping');
      current = i;
    };
    const schedule = () => {
      clearTimeout(timer);
      if (!auto || !visible || reduce) return;
      timer = setTimeout(() => {
        if (current < flows[flow].length - 1) { select(current + 1); schedule(); }
        else timer = setTimeout(() => { setFlow((flow + 1) % flows.length); select(0); schedule(); }, 2600);
      }, current < 0 ? 300 : 1900);
    };
    const setFlow = (f) => {
      flow = f;
      tabs.forEach((t, k) => t.setAttribute('aria-selected', String(k === f)));
      render();
    };
    tabs.forEach((t, k) => t.addEventListener('click', () => { auto = true; setFlow(k); select(0); schedule(); }));
    replay?.addEventListener('click', () => { auto = true; render(); select(0); schedule(); });
    window.addEventListener('resize', () => current >= 0 && place(current));

    setFlow(0);
    const start = flows[0].findIndex((n) => n.def);
    if (reduce) select(Math.max(0, start));
    else select(0);
    whileVisible(el, (v) => { visible = v; if (v) schedule(); else clearTimeout(timer); }, 0.4);
  });

  /* ---------- Terminal: type the commands once, when it scrolls into view ---------- */
  document.querySelectorAll('[data-term]').forEach((term) => {
    const lines = JSON.parse(term.dataset.term);
    const out = term.querySelector('pre');
    const lineEl = (text) => {
      const d = document.createElement('div');
      if (text.startsWith('$ ')) { d.className = 'cmd'; d.textContent = text.slice(2); }
      else { if (text.startsWith('✓')) d.className = 'ok'; d.textContent = text; }
      return d;
    };
    if (reduce) { lines.forEach((t) => out.append(lineEl(t))); return; }
    let done = false;
    whileVisible(term, async (v) => {
      if (!v || done) return;
      done = true;
      for (const t of lines) {
        if (t.startsWith('$ ')) {
          const d = document.createElement('div'); d.className = 'cmd';
          const txt = document.createTextNode(''); const caret = document.createElement('span'); caret.className = 'caret';
          d.append(txt, caret); out.append(d);
          for (const ch of t.slice(2)) { txt.data += ch; await new Promise((r) => setTimeout(r, 26)); }
          await new Promise((r) => setTimeout(r, 380));
          caret.remove();
        } else {
          out.append(lineEl(t));
          await new Promise((r) => setTimeout(r, 260));
        }
      }
    }, 0.5);
  });
})();
