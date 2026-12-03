/* nabildev.com — homepage motion. Loaded only on the homepage, after site.js. */
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = (name) => getComputedStyle(root).getPropertyValue(name).trim();
  const restart = (node, cls = 'is-arriving') => { if (!node) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
  const swap = (node) => restart(node, 'map-swap');

  /* Run a callback only while an element is on screen */
  const whileVisible = (el, onChange, threshold = 0.25) => {
    if (!('IntersectionObserver' in window)) { onChange(true); return; }
    new IntersectionObserver(([e]) => onChange(e.isIntersecting), { threshold }).observe(el);
  };

  /* Cancellable, pausable timeline helper for scripted sequences */
  function timeline() {
    let token = 0;
    let paused = false;
    const t = {
      cancel() { token += 1; },
      get token() { return token; },
      set paused(v) { paused = v; },
      get paused() { return paused; },
      wait(ms, mine = token) {
        return new Promise((resolve, reject) => {
          const tick = (left) => {
            if (mine !== token) return reject(new Error('cancelled'));
            if (paused || document.hidden) return setTimeout(() => tick(left), 200);
            if (left <= 0) return resolve();
            const step = Math.min(left, 100);
            setTimeout(() => tick(left - step), step);
          };
          tick(ms);
        });
      },
    };
    return t;
  }

  /* Type a command, then print output lines, into a terminal-like element */
  async function typeInto(body, tl, mine, cmd, out = [], speed = 20) {
    const line = document.createElement('div');
    line.className = 'cmd';
    const caret = document.createElement('span');
    caret.className = 'caret';
    const txt = document.createTextNode('');
    line.append(txt, caret);
    body.append(line);
    for (const ch of cmd) {
      txt.data += ch;
      body.scrollTop = body.scrollHeight;
      await tl.wait(reduce ? 0 : speed, mine);
    }
    caret.remove();
    for (const [cls, text] of out) {
      await tl.wait(reduce ? 0 : 160, mine);
      const o = document.createElement('div');
      if (cls) o.className = cls;
      o.textContent = text;
      body.append(o);
      body.scrollTop = body.scrollHeight;
    }
  }

  /* ======================================================================
     Loader: a short boot sequence, once per browser session
     ====================================================================== */
  const loader = document.querySelector('[data-loader]');
  if (loader && root.classList.contains('is-loading')) {
    const lines = loader.querySelector('.loader-lines');
    const bar = loader.querySelector('.loader-bar');
    const msgs = [['', 'resolving nabildev.com'], ['', 'establishing TLS'], ['ok', '✓ ready']];
    msgs.forEach(([cls, text], i) => setTimeout(() => {
      const li = document.createElement('li');
      li.textContent = text;
      if (cls) li.className = cls;
      lines.append(li);
      bar.style.setProperty('--load', (i + 1) / msgs.length);
    }, 120 + i * 330));
    setTimeout(() => {
      loader.classList.add('is-leaving');
      root.classList.remove('is-loading');
      try { sessionStorage.setItem('nabil-loaded', '1'); } catch (_) {}
      setTimeout(() => loader.remove(), 950);
    }, 1350);
  } else {
    loader?.remove();
  }

  /* ======================================================================
     Scene: a landscape of points behind the page. The camera moves forward
     as you scroll, colour shifts from teal to amber, and in the closing
     section a set of points gathers into the >_ mark.
     ====================================================================== */
  const canvas = document.querySelector('[data-scene]');
  if (canvas && canvas.getContext) { runScene(canvas); if (!reduce) root.classList.add('has-scene'); }

  function runScene(cv) {
    const ctx = cv.getContext('2d');
    const mark = document.querySelector('.closing-mark');
    let W = 0, H = 0, dpr = 1, pts = [], targets = [], gather = [];
    let colA = [118, 214, 192], colB = [234, 146, 57], light = false;
    let mouseX = 0, camX = 0, scrollP = 0, t0 = performance.now(), raf = 0;

    const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
    const readColours = () => {
      light = root.dataset.theme === 'light';
      try {
        colA = hex(css('--signal')); colB = hex(css('--accent'));
        // On the light background, deepen the teal toward the text colour so the points read clearly
        if (light) colA = mix(colA, hex(css('--text')), 0.25);
      } catch (_) {}
    };
    const height = (x, z) => {
      const valley = Math.min(1, Math.abs(x) / 16);
      return (Math.sin(x * 0.23 + z * 0.13) * 1.8 + Math.sin(x * 0.09 - z * 0.21 + 1.3) * 2.4 + Math.sin(z * 0.43 + x * 0.37) * 0.7) * (0.35 + valley) + valley * valley * 7;
    };
    const build = () => {
      const narrow = W < 700;
      const cols = narrow ? 56 : 96, rows = narrow ? 40 : 64;
      pts = [];
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = (i / (cols - 1) - 0.5) * 64 + (Math.random() - 0.5) * 0.5;
        const z = (j / rows) * 64;
        pts.push({ x, z, y: height(x, z), r: Math.random() });
      }
      // Sample the >_ glyph for the closing mark
      const off = document.createElement('canvas');
      off.width = 220; off.height = 120;
      const o = off.getContext('2d');
      o.fillStyle = '#000';
      o.font = '700 104px "JetBrains Mono", ui-monospace, monospace';
      o.textAlign = 'center'; o.textBaseline = 'middle';
      o.fillText('>_', 110, 64);
      const data = o.getImageData(0, 0, 220, 120).data;
      targets = [];
      const step = narrow ? 5 : 4;
      for (let y = 0; y < 120; y += step) for (let x = 0; x < 220; x += step) if (data[(y * 220 + x) * 4 + 3] > 128) targets.push([x, y]);
      gather = targets.map(() => Math.floor(Math.random() * pts.length));
    };
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    };
    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - H);
      scrollP = Math.min(1, Math.max(0, window.scrollY / max));
    };
    const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

    const draw = (now) => {
      const time = reduce ? 0 : (now - t0) / 1000;
      camX += (mouseX - camX) * 0.04;
      ctx.clearRect(0, 0, W, H);
      const f = Math.max(W, H) * 0.62;
      const zShift = time * 0.9 + scrollP * 46;
      const camY = 7.5 - scrollP * 3.2;
      const horizon = H * (0.36 + scrollP * 0.12);
      const colour = mix(colA, colB, Math.min(1, scrollP * 1.25));
      const base = light ? 0.78 : 0.55;

      // Closing gather progress
      let g = 0, mx = 0, my = 0;
      if (mark && !reduce) {
        const r = mark.getBoundingClientRect();
        g = ease(Math.min(1, Math.max(0, (H * 0.85 - r.top) / (H * 0.5))));
        mx = r.left + r.width / 2 - 110; my = r.top + r.height / 2 - 60;
      }
      const gathered = g > 0 ? new Set(gather) : null;

      ctx.fillStyle = `rgb(${colour[0]},${colour[1]},${colour[2]})`;
      for (let k = 0; k < pts.length; k++) {
        if (gathered && gathered.has(k)) continue;
        const p = pts[k];
        let z = (p.z - zShift) % 64; if (z < 0) z += 64;
        const zz = z + 3;
        const sx = W / 2 + ((p.x - camX) * f) / zz;
        if (sx < -10 || sx > W + 10) continue;
        const sy = horizon + ((camY - p.y) * f) / zz * 0.55;
        if (sy < -10 || sy > H + 10) continue;
        const fade = Math.min(1, z / 6) * Math.min(1, (64 - z) / 22);
        const a = base * fade * (0.55 + p.r * 0.45) * (1 - g * 0.6);
        if (a < 0.02) continue;
        const s = light ? Math.max(1.1, Math.min(2.6, 15 / zz)) : Math.max(0.6, Math.min(2.4, 14 / zz));
        ctx.globalAlpha = a;
        ctx.fillRect(sx, sy, s, s);
      }
      if (g > 0) {
        const acc = colB;
        ctx.fillStyle = `rgb(${acc[0]},${acc[1]},${acc[2]})`;
        for (let k = 0; k < targets.length; k++) {
          const p = pts[gather[k]];
          let z = (p.z - zShift) % 64; if (z < 0) z += 64;
          const zz = z + 3;
          const sx = W / 2 + ((p.x - camX) * f) / zz;
          const sy = horizon + ((camY - p.y) * f) / zz * 0.55;
          const wob = Math.sin(time * 2 + k) * (1 - g) * 6;
          const tx = mx + targets[k][0], ty = my + targets[k][1];
          ctx.globalAlpha = Math.min(1, 0.25 + g * 0.85);
          const s = 1.2 + g * 1.3;
          ctx.fillRect(sx + (tx - sx) * g + wob, sy + (ty - sy) * g, s, s);
        }
      }
      ctx.globalAlpha = 1;
      if (!reduce) raf = requestAnimationFrame(draw);
    };

    readColours(); resize(); onScroll();
    window.addEventListener('resize', () => { resize(); if (reduce) draw(0); });
    window.addEventListener('scroll', () => { onScroll(); if (reduce) draw(0); }, { passive: true });
    window.addEventListener('pointermove', (e) => { mouseX = (e.clientX / W - 0.5) * 3; }, { passive: true });
    new MutationObserver(() => { readColours(); if (reduce) draw(0); }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-dark', 'data-light'] });
    document.addEventListener('visibilitychange', () => {
      if (reduce) return;
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(draw);
    });
    document.fonts?.ready?.then(() => build());
    raf = requestAnimationFrame(draw);
  }

  /* ======================================================================
     Hero: three terminals build infrastructure from code
     ====================================================================== */
  const consolesEl = document.querySelector('[data-consoles]');
  if (consolesEl) runConsoles(consolesEl);

  function runConsoles(wrap) {
    const panels = [...wrap.querySelectorAll('.console')];
    const bodies = panels.map((p) => p.querySelector('.console-body'));
    const states = panels.map((p) => p.querySelector('[data-state]'));
    const svg = wrap.querySelector('.console-wire');
    const dot = svg?.querySelector('circle');
    const foot = document.querySelector('[data-console-foot]');
    const stepEl = foot.querySelector('.console-step');
    const capEl = foot.querySelector('.console-caption');
    const bars = [...foot.querySelectorAll('.console-progress span')];
    const pauseBtn = document.querySelector('[data-console-pause]');
    const STEPS = [
      { p: 0, cmd: 'terraform plan', out: [['dim', 'Refreshing state...'], ['', 'Plan: 24 to add, 0 to change, 0 to destroy.']], cap: 'Terraform works out what needs to be built.' },
      { p: 0, cmd: 'terraform apply', out: [['ok', '✓ aws_vpc.main'], ['ok', '✓ aws_subnet.private'], ['ok', '✓ aws_eks_cluster.main'], ['', 'Apply complete! 24 added.']], cap: 'Terraform creates the network and the cluster.' },
      { p: 1, cmd: 'aws eks describe-cluster --name platform', out: [['', '"status": "ACTIVE"']], cap: 'AWS reports the cluster is active.' },
      { p: 1, cmd: 'aws eks update-kubeconfig --name platform', out: [['ok', '✓ context added']], cap: 'My terminal gets access to the cluster.' },
      { p: 2, cmd: 'kubectl get nodes', out: [['', 'node-a   Ready'], ['', 'node-b   Ready']], cap: 'Worker nodes have joined the cluster.' },
      { p: 2, cmd: 'kubectl apply -f app/', out: [['ok', 'deployment/web created'], ['ok', 'service/web created']], cap: 'The application is deployed.' },
      { p: 2, cmd: 'kubectl get pods', out: [['', 'web-x2   Running'], ['', 'web-k8   Running'], ['', 'web-q4   Running']], cap: 'Three pods are running. The app is live.' },
    ];
    const tl = timeline();
    let paths = [];

    const layoutWires = () => {
      if (!svg) return;
      const box = wrap.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
      [...svg.querySelectorAll('path')].forEach((p) => p.remove());
      paths = [];
      for (let i = 0; i < panels.length - 1; i++) {
        const a = panels[i].getBoundingClientRect(), b = panels[i + 1].getBoundingClientRect();
        const x1 = a.right - box.left, y1 = a.top - box.top + 56;
        const x2 = b.left - box.left, y2 = b.top - box.top + 56;
        const mid = (x1 + x2) / 2;
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', `M${x1} ${y1} C${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`);
        svg.insertBefore(p, dot);
        paths.push(p);
      }
    };
    const travel = (i, mine) => new Promise((resolve) => {
      const p = paths[i];
      if (!p || reduce || !dot || getComputedStyle(svg).display === 'none') return resolve();
      const len = p.getTotalLength();
      const start = performance.now();
      const frame = (now) => {
        if (mine !== tl.token) return resolve();
        const k = Math.min(1, (now - start) / 650);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const pt = p.getPointAtLength(len * e);
        dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y);
        dot.style.opacity = k < 0.1 ? k * 10 : k > 0.9 ? (1 - k) * 10 : 1;
        if (k < 1) requestAnimationFrame(frame); else resolve();
      };
      requestAnimationFrame(frame);
    });
    const setPanel = (i, state) => {
      panels.forEach((p, k) => {
        p.classList.toggle('is-active', k === i && state === 'running');
        if (state === 'running') p.classList.toggle('is-open', k === i);
        if (k === i && state === 'done') p.classList.add('is-done');
      });
      if (states[i]) states[i].textContent = state;
    };
    const reset = () => {
      bodies.forEach((b) => { b.classList.remove('is-clearing'); b.innerHTML = ''; });
      panels.forEach((p, k) => { p.classList.remove('is-active', 'is-done'); p.classList.toggle('is-open', k === 0); });
      states.forEach((s) => { s.textContent = 'idle'; });
      bars.forEach((b) => b.classList.remove('is-on'));
    };

    async function loop() {
      const mine = tl.token;
      try {
        for (;;) {
          reset();
          let current = -1;
          for (let s = 0; s < STEPS.length; s++) {
            const st = STEPS[s];
            if (st.p !== current) {
              if (current >= 0) { setPanel(current, 'done'); await travel(current, mine); }
              current = st.p;
              setPanel(current, 'running');
              restart(panels[current]);
            }
            stepEl.textContent = `${String(s + 1).padStart(2, '0')} / ${String(STEPS.length).padStart(2, '0')}`;
            capEl.textContent = st.cap; swap(capEl);
            bars.forEach((b, k) => b.classList.toggle('is-on', k <= s));
            await tl.wait(300, mine);
            await typeInto(bodies[st.p], tl, mine, st.cmd, st.out);
            await tl.wait(1300, mine);
          }
          setPanel(current, 'done');
          await tl.wait(3200, mine);
          bodies.forEach((b) => b.classList.add('is-clearing'));
          await tl.wait(450, mine);
        }
      } catch (_) { /* cancelled */ }
    }

    layoutWires();
    window.addEventListener('resize', layoutWires);
    document.fonts?.ready?.then(layoutWires);
    if (reduce) {
      // Static, finished state
      STEPS.forEach((st) => {
        const c = document.createElement('div'); c.className = 'cmd'; c.textContent = st.cmd; bodies[st.p].append(c);
        st.out.forEach(([cls, text]) => { const o = document.createElement('div'); if (cls) o.className = cls; o.textContent = text; bodies[st.p].append(o); });
      });
      panels.forEach((p, i) => { p.classList.add('is-done'); states[i].textContent = 'done'; });
      stepEl.textContent = '07 / 07'; capEl.textContent = STEPS[6].cap; bars.forEach((b) => b.classList.add('is-on'));
      pauseBtn?.remove();
      return;
    }
    let userPaused = false;
    pauseBtn?.addEventListener('click', () => {
      userPaused = !userPaused;
      tl.paused = userPaused;
      pauseBtn.setAttribute('aria-pressed', String(userPaused));
      pauseBtn.querySelector('span').textContent = userPaused ? 'Play' : 'Pause';
    });
    whileVisible(wrap, (v) => { tl.paused = userPaused || !v; }, 0.1);
    const start = () => setTimeout(loop, 500);
    if (root.classList.contains('is-loading')) {
      const mo = new MutationObserver(() => { if (!root.classList.contains('is-loading')) { mo.disconnect(); start(); } });
      mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    } else start();
  }

  /* ======================================================================
     System design simulator
     ====================================================================== */
  const sd = document.querySelector('[data-sd]');
  if (sd) runSystemDesign(sd);

  function runSystemDesign(el) {
    const node = (id) => el.querySelector(`[data-node="${id}"]`);
    const path = (id) => el.querySelector(`[data-path="${id}"]`);
    const inst = [...el.querySelectorAll('.sd-instance')];
    const stage = el.querySelector('.sd-stage');
    const side = el.querySelector('[data-sd-text]');
    const metric = el.querySelector('[data-sd-metric]');
    const bars = el.querySelector('.sim-progress');
    const tabs = [...el.querySelectorAll('[data-scenario]')];
    const nextBtn = el.querySelector('[data-sd-next]');
    const restartBtn = el.querySelector('[data-sd-restart]');
    const ALL_NODES = ['users', 'cdn', 'lb', 'cache', 'dbP', 'dbR'];
    const ALL_PATHS = ['u_cdn', 'u_lb', 'lb_tier', 'tier_cache', 'tier_db', 'db_rep', 'tier_dbR'];
    const inst4 = (a, b, c, d) => [a, b, c, d];
    const svg = stage.querySelector('svg');

    /* Draw each link from the real node boxes, so one diagram works at any size */
    const layout = () => {
      const box = stage.getBoundingClientRect();
      if (!box.width) return;
      svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
      const r = (id) => {
        const b = node(id).getBoundingClientRect();
        const x = b.left - box.left, y = b.top - box.top;
        return { l: x, t: y, r: x + b.width, b: y + b.height, w: b.width, h: b.height, cx: x + b.width / 2, cy: y + b.height / 2 };
      };
      const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
      el.querySelectorAll('[data-path]').forEach((p) => {
        const A = r(p.dataset.from), B = r(p.dataset.to);
        const dx = B.cx - A.cx, dy = B.cy - A.cy;
        let d;
        if (Math.abs(dx) > Math.abs(dy) * 0.9) {
          const x1 = dx > 0 ? A.r : A.l, x2 = dx > 0 ? B.l : B.r;
          const y1 = A.h > 90 ? clamp(B.cy, A.t + 34, A.b - 20) : A.cy;
          const y2 = B.h > 90 ? clamp(A.cy, B.t + 34, B.b - 20) : B.cy;
          const m = (x1 + x2) / 2;
          d = `M${x1} ${y1} C${m} ${y1}, ${m} ${y2}, ${x2} ${y2}`;
        } else {
          const y1 = dy > 0 ? A.b : A.t, y2 = dy > 0 ? B.t : B.b;
          const x1 = A.w > 160 ? clamp(B.cx, A.l + 24, A.r - 24) : A.cx;
          const x2 = B.w > 160 ? clamp(A.cx, B.l + 24, B.r - 24) : B.cx;
          const m = (y1 + y2) / 2;
          d = `M${x1} ${y1} C${x1} ${m}, ${x2} ${m}, ${x2} ${y2}`;
        }
        p.setAttribute('d', d);
      });
    };

    const S = {
      normal: [
        { flows: { u_cdn: 1.2 }, nodes: { users: 'active', cdn: 'active' }, inst: inst4('ok', 'ok', 'hidden', 'hidden'), metric: ['p95 latency', '42 ms', 'good'],
          title: 'Static files come from the CDN', text: 'Images, CSS and JavaScript are cached at edge locations close to the visitor, so most of the page never reaches my servers.' },
        { flows: { u_lb: 1, lb_tier: 1 }, nodes: { lb: 'active', tier: 'active' }, inst: inst4('ok', 'ok', 'hidden', 'hidden'), metric: ['healthy targets', '2 / 2', 'good'],
          title: 'The load balancer picks a healthy server', text: 'Requests for the app go to a load balancer, which only sends traffic to servers that are passing their health checks.' },
        { flows: { lb_tier: 1, tier_cache: 1.4 }, nodes: { cache: 'active', tier: 'active' }, inst: inst4('ok', 'ok', 'hidden', 'hidden'), metric: ['cache hit rate', '93%', 'good'],
          title: 'Most reads are answered from cache', text: 'The app checks Redis first. A cache hit comes back in a millisecond or two and keeps load off the database.' },
        { flows: { lb_tier: 0.8, tier_db: 0.8, db_rep: 0.6 }, nodes: { dbP: 'active', dbR: 'active' }, inst: inst4('ok', 'ok', 'hidden', 'hidden'), metric: ['replication lag', '< 1 s', 'good'],
          title: 'Writes go to the primary database', text: 'Writes go to the primary. Changes are copied to a replica in another Availability Zone so it is ready to take over.' },
      ],
      spike: [
        { flows: { u_lb: 3.2, lb_tier: 3.2, tier_cache: 1.5 }, nodes: { users: 'hot', lb: 'active' }, inst: inst4('ok', 'ok', 'hidden', 'hidden'), metric: ['requests / s', '3.1×', 'hot'],
          title: 'Traffic triples', text: 'A launch or a mention sends three times the usual traffic. Every request still lands on the same two servers.' },
        { flows: { u_lb: 3.2, lb_tier: 3.2, tier_cache: 1.5 }, nodes: { users: 'hot', tier: 'hot' }, inst: inst4('hot', 'hot', 'hidden', 'hidden'), metric: ['avg CPU', '86%', 'hot'],
          title: 'CPU passes the scaling target', text: 'The auto scaling group tracks average CPU and aims to keep it near 60%. At 86% it starts adding capacity.' },
        { flows: { u_lb: 3.2, lb_tier: 3.2, tier_cache: 1.5 }, nodes: { tier: 'active' }, inst: inst4('hot', 'hot', 'new', 'new'), metric: ['instances', '2 → 4', 'hot'],
          title: 'Two more servers start', text: 'New instances launch from the same image. They only receive traffic once their health checks pass.' },
        { flows: { u_lb: 3.2, lb_tier: 3.2, tier_cache: 1.5, tier_db: 0.8 }, nodes: { tier: 'good', lb: 'good' }, inst: inst4('ok', 'ok', 'ok', 'ok'), metric: ['avg CPU', '58%', 'good'],
          title: 'Load is spread across four servers', text: 'CPU settles back near the target. When traffic falls again, the group scales back in so I am not paying for idle servers.' },
      ],
      failure: [
        { flows: { lb_tier: 1, tier_db: 1 }, nodes: { dbP: 'down' }, bad: ['tier_db'], labels: { dbP: ['Primary DB', 'not responding'] }, inst: inst4('ok', 'ok', 'hidden', 'hidden'), metric: ['primary DB', 'unreachable', 'bad'],
          title: 'The primary database fails', text: 'An Availability Zone has a problem and the primary database stops responding.' },
        { flows: { lb_tier: 1, tier_db: 1, tier_cache: 1.2 }, nodes: { dbP: 'down', cache: 'active' }, bad: ['tier_db'], labels: { dbP: ['Primary DB', 'not responding'] }, inst: inst4('warn', 'warn', 'hidden', 'hidden'), metric: ['write errors', '12 / s', 'bad'],
          title: 'Writes fail for a few seconds', text: 'Health checks spot the failure. Reads from cache keep working, but writes return errors for a short time.' },
        { flows: { lb_tier: 1, tier_dbR: 1 }, nodes: { dbP: 'dim', dbR: 'active' }, show: ['tier_dbR'], hide: ['tier_db', 'db_rep'], labels: { dbR: ['Primary DB', 'promoted'], dbP: ['Old primary', 'failed'] }, inst: inst4('ok', 'ok', 'hidden', 'hidden'), metric: ['failover', '≈ 60 s', 'hot'],
          title: 'The replica is promoted', text: 'Managed failover promotes the replica to primary and points the database endpoint at it. The app’s connection string does not change.' },
        { flows: { lb_tier: 1, tier_dbR: 1, db_rep: 0.6 }, nodes: { dbR: 'good', dbP: 'good' }, show: ['tier_dbR'], hide: ['tier_db'], labels: { dbR: ['Primary DB', 'eu-west-2b'], dbP: ['Replica DB', 'rebuilt'] }, reverseRep: true, inst: inst4('ok', 'ok', 'hidden', 'hidden'), metric: ['write errors', '0 / s', 'good'],
          title: 'The app recovers', text: 'The app reconnects through the same endpoint. A new replica is built so the system can survive the next failure too.' },
      ],
    };
    const defaults = { dbP: ['Primary DB', 'eu-west-2a'], dbR: ['Replica DB', 'eu-west-2b'] };
    let scenario = 'normal', step = 0, timer = null, visible = false, auto = true;
    let flows = {}, bad = new Set(), dots = [], lastSpawn = {}, raf = 0;

    const apply = (st) => {
      ALL_NODES.forEach((id) => {
        const n = node(id);
        n.classList.remove('is-active', 'is-hot', 'is-down', 'is-good', 'is-dim');
        if (st.nodes[id]) { n.classList.add(`is-${st.nodes[id]}`); if (st.nodes[id] !== 'dim') restart(n); }
      });
      const tier = el.querySelector('.sd-tier');
      tier.classList.toggle('is-active', ['active', 'hot', 'good'].includes(st.nodes.tier));
      Object.entries(defaults).forEach(([id, [a, b]]) => {
        const [na, nb] = st.labels?.[id] || [a, b];
        node(id).querySelector('strong').textContent = na;
        node(id).querySelector('small').textContent = nb;
      });
      inst.forEach((n, i) => {
        const s = st.inst[i];
        n.className = `sd-instance is-${s}`;
        n.querySelector('i').textContent = { ok: 'healthy', hot: 'CPU 86%', new: 'starting', warn: 'db error', hidden: '' }[s];
      });
      ALL_PATHS.forEach((id) => {
        const p = path(id);
        const hidden = (id === 'tier_dbR' && !(st.show || []).includes(id)) || (st.hide || []).includes(id);
        p.classList.toggle('is-hidden', hidden);
        p.classList.toggle('is-on', !!st.flows[id]);
        p.classList.toggle('is-bad', (st.bad || []).includes(id));
      });
      path('db_rep').dataset.reverse = st.reverseRep ? '1' : '';
      flows = st.flows; bad = new Set(st.bad || []);
      const [label, value, tone] = st.metric;
      metric.innerHTML = `${label} <b>${value}</b>`;
      metric.dataset.tone = tone;
      side.querySelector('.sim-step').textContent = `Step ${step + 1} of ${S[scenario].length}`;
      side.querySelector('h3').textContent = st.title;
      side.querySelector('p').textContent = st.text;
      swap(side);
      bars.innerHTML = S[scenario].map((_, i) => `<span class="${i <= step ? 'is-on' : ''}"></span>`).join('');
    };
    const go = (i) => { step = i; apply(S[scenario][step]); };
    const schedule = () => {
      clearTimeout(timer);
      if (!auto || !visible || reduce) return;
      timer = setTimeout(() => {
        if (step < S[scenario].length - 1) { go(step + 1); schedule(); }
        else {
          const order = ['normal', 'spike', 'failure'];
          const next = order[(order.indexOf(scenario) + 1) % order.length];
          timer = setTimeout(() => { select(next); schedule(); }, 1200);
        }
      }, 3600);
    };
    const select = (name) => {
      scenario = name;
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.scenario === name)));
      go(0);
    };

    // Moving request dots
    const spawn = (id) => {
      const p = path(id);
      const d = document.createElement('span');
      d.className = `sd-dot${bad.has(id) ? ' is-bad' : id === 'db_rep' ? ' is-sync' : ''}`;
      stage.append(d);
      dots.push({ d, p, start: performance.now(), dur: id === 'db_rep' ? 1400 : 1100, len: p.getTotalLength(), rev: p.dataset.reverse === '1', bad: bad.has(id) });
    };
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;
      Object.entries(flows).forEach(([id, rate]) => {
        const gap = 900 / rate;
        if (!lastSpawn[id] || now - lastSpawn[id] > gap * (0.7 + Math.random() * 0.6)) { lastSpawn[id] = now; spawn(id); }
      });
      dots = dots.filter((o) => {
        let k = (now - o.start) / o.dur;
        if (k >= 1 || (o.bad && k > 0.62)) { o.d.remove(); return false; }
        if (o.rev) k = 1 - k;
        const pt = o.p.getPointAtLength(o.len * k);
        o.d.style.transform = `translate(${pt.x}px, ${pt.y}px)`;
        o.d.style.opacity = Math.min(1, Math.min(k, 1 - k) * 8);
        return true;
      });
    };

    tabs.forEach((t) => t.addEventListener('click', () => { auto = false; clearTimeout(timer); select(t.dataset.scenario); }));
    nextBtn.addEventListener('click', () => { auto = false; clearTimeout(timer); go((step + 1) % S[scenario].length); });
    restartBtn.addEventListener('click', () => { auto = true; select(scenario); schedule(); });
    layout();
    window.addEventListener('resize', layout);
    document.fonts?.ready?.then(layout);
    if ('ResizeObserver' in window) new ResizeObserver(layout).observe(stage);
    select('normal');
    if (!reduce) raf = requestAnimationFrame(frame);
    whileVisible(el, (v) => { visible = v; if (v) schedule(); else clearTimeout(timer); }, 0.35);
  }

  /* ======================================================================
     Kubernetes cluster simulator
     ====================================================================== */
  const k8s = document.querySelector('[data-k8s]');
  if (k8s) runCluster(k8s);

  function runCluster(el) {
    const term = el.querySelector('.k8s-term');
    const tabs = [...el.querySelectorAll('[data-k8s-scenario]')];
    const nodeEls = Object.fromEntries([...el.querySelectorAll('.k8s-node')].map((n) => [n.dataset.node, n]));
    const meta = el.querySelector('[data-k8s-meta]');
    const tl = timeline();
    let pods = [], cordoned = new Set(), seq = 0, image = 'web:v1';
    const order = ['scale', 'drain', 'rollout', 'crash'];
    const ids = ['x2', 'k8', 'q4', 'm1', 'p7', 'c3', 'z9', 'h5', 'd6', 'r2', 'n4', 'w8', 'f1', 'b5'];
    const newId = () => `web-${ids[seq++ % ids.length]}`;
    const label = { running: null, pending: 'Pending', creating: 'Creating', crash: 'CrashLoop' };

    const render = () => {
      const keep = new Set(pods.map((p) => p.id));
      el.querySelectorAll('.pod').forEach((d) => {
        if (!keep.has(d.dataset.id) && !d.classList.contains('is-leaving')) { d.classList.add('is-leaving'); setTimeout(() => d.remove(), 420); }
      });
      pods.forEach((p) => {
        let d = el.querySelector(`.pod[data-id="${p.id}"]`);
        const host = nodeEls[p.node].querySelector('.k8s-pods');
        if (!d) { d = document.createElement('div'); d.className = 'pod'; d.dataset.id = p.id; d.innerHTML = '<span></span><i></i>'; host.append(d); }
        else if (d.parentNode !== host) host.append(d);
        d.dataset.v = p.v;
        d.className = `pod${p.st !== 'running' ? ` is-${p.st}` : ''}`;
        d.querySelector('span').textContent = p.id;
        d.querySelector('i').textContent = p.st === 'crash' ? `↻ ${p.restarts}` : label[p.st] || p.v;
      });
      Object.entries(nodeEls).forEach(([name, n]) => {
        n.classList.toggle('is-cordoned', cordoned.has(name));
        n.querySelector('header i').textContent = cordoned.has(name) ? 'cordoned' : 'Ready';
      });
      const ready = pods.filter((p) => p.st === 'running').length;
      meta.innerHTML = `<span>deployment/<b>web</b></span><span>ready <b>${ready}/${pods.length}</b></span><span>image <b>${image}</b></span>`;
    };
    const leastLoaded = () => Object.keys(nodeEls).filter((n) => !cordoned.has(n)).sort((a, b) => pods.filter((p) => p.node === a).length - pods.filter((p) => p.node === b).length)[0];
    const base = (n, v = 'v1') => {
      seq = 0; cordoned = new Set(); image = `web:${v}`;
      pods = []; const names = Object.keys(nodeEls);
      for (let i = 0; i < n; i++) pods.push({ id: newId(), node: names[i % 3], v, st: 'running', restarts: 0 });
    };
    const startPod = async (mine, pod, ms = 500) => {
      pod.st = 'pending'; render(); await tl.wait(ms, mine);
      pod.st = 'creating'; render(); await tl.wait(ms + 300, mine);
      pod.st = 'running'; render();
    };
    const type = (mine, cmd, out) => typeInto(term, tl, mine, cmd, out, 24);

    const scenarios = {
      async scale(mine) {
        base(3); render();
        await type(mine, 'kubectl scale deployment web --replicas=6', [['ok', 'deployment.apps/web scaled']]);
        const added = [];
        for (let i = 0; i < 3; i++) {
          const p = { id: newId(), node: leastLoaded(), v: 'v1', st: 'pending', restarts: 0 };
          added.push(p); pods.push(p); render(); await tl.wait(260, mine);
        }
        await Promise.all(added.map((p, i) => tl.wait(i * 250, mine).then(() => startPod(mine, p))));
        await tl.wait(400, mine);
        await type(mine, 'kubectl get deploy web', [['', 'NAME  READY  UP-TO-DATE'], ['ok', 'web   6/6    6']]);
      },
      async drain(mine) {
        base(6); render();
        await type(mine, 'kubectl drain node-b --ignore-daemonsets', [['', 'node/node-b cordoned']]);
        cordoned.add('node-b'); render();
        const moving = pods.filter((p) => p.node === 'node-b');
        for (const old of moving) {
          term.insertAdjacentHTML('beforeend', `<div class="dim">evicting pod ${old.id}</div>`);
          pods = pods.filter((p) => p !== old);
          const repl = { id: newId(), node: leastLoaded(), v: 'v1', st: 'pending', restarts: 0 };
          pods.push(repl); render();
          await startPod(mine, repl, 400);
        }
        term.insertAdjacentHTML('beforeend', '<div class="ok">node/node-b drained</div>');
        await tl.wait(1400, mine);
        await type(mine, 'kubectl uncordon node-b', [['ok', 'node/node-b uncordoned']]);
        cordoned.delete('node-b'); render();
      },
      async rollout(mine) {
        base(6); render();
        await type(mine, 'kubectl set image deployment/web web=web:v2', [['ok', 'deployment.apps/web image updated']]);
        image = 'web:v2';
        const olds = [...pods];
        for (let i = 0; i < olds.length; i++) {
          const old = olds[i];
          const fresh = { id: newId(), node: old.node, v: 'v2', st: 'pending', restarts: 0 };
          pods.push(fresh); render();
          await startPod(mine, fresh, 300);
          pods = pods.filter((p) => p !== old); render();
          if (i === 2) term.insertAdjacentHTML('beforeend', '<div class="dim">Waiting for rollout: 3 of 6 updated...</div>');
          await tl.wait(200, mine);
        }
        term.insertAdjacentHTML('beforeend', '<div class="ok">deployment "web" successfully rolled out</div>');
        term.scrollTop = term.scrollHeight;
      },
      async crash(mine) {
        base(3); render();
        const bad = pods[1];
        bad.st = 'crash'; bad.restarts = 1; render();
        await type(mine, 'kubectl get pods', [['', 'web-x2  1/1  Running'], ['bad', `${bad.id}  0/1  CrashLoopBackOff`], ['', 'web-q4  1/1  Running']]);
        for (let r = 2; r <= 4; r++) { await tl.wait(500, mine); bad.restarts = r; render(); }
        await type(mine, `kubectl logs ${bad.id}`, [['bad', 'Error: DATABASE_URL is not set']]);
        await tl.wait(600, mine);
        await type(mine, 'kubectl apply -f web-config.yaml', [['ok', 'configmap/web-config configured']]);
        await type(mine, 'kubectl rollout restart deployment web', [['ok', 'deployment.apps/web restarted']]);
        pods = pods.filter((p) => p !== bad);
        const fixed = { id: newId(), node: bad.node, v: 'v1', st: 'pending', restarts: 0 };
        pods.splice(1, 0, fixed); render();
        await startPod(mine, fixed);
      },
    };

    let current = 'scale';
    let auto = true;
    const run = async (name) => {
      tl.cancel();
      const mine = tl.token;
      current = name;
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.k8sScenario === name)));
      term.innerHTML = '';
      try {
        await scenarios[name](mine);
        await tl.wait(3000, mine);
        if (auto) run(order[(order.indexOf(name) + 1) % order.length]);
      } catch (_) { /* cancelled */ }
    };
    tabs.forEach((t) => t.addEventListener('click', () => { auto = true; run(t.dataset.k8sScenario); }));

    if (reduce) {
      base(6); render();
      term.innerHTML = '<div class="cmd">kubectl get deploy web</div><div>NAME  READY  UP-TO-DATE</div><div class="ok">web   6/6    6</div>';
      return;
    }
    base(3); render();
    let started = false;
    whileVisible(el, (v) => {
      tl.paused = !v;
      if (v && !started) { started = true; run(current); }
    }, 0.3);
  }

  /* ======================================================================
     Debugging cards: reveal the fix
     ====================================================================== */
  document.querySelectorAll('[data-incident]').forEach((card) => {
    const btn = card.querySelector('.reveal-btn');
    const fix = card.querySelector('.incident-fix');
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      btn.querySelector('.label-text').textContent = open ? 'Hide the fix' : 'Show the fix';
      fix.classList.toggle('is-open', open);
      card.classList.toggle('is-solved', open);
      fix.inert = !open;
    });
    fix.inert = true;
  });
})();
