// UI: menu, tabs, reveal, lightbox, video, contact form
(function () {
  const $ = (s, r = document) => r.querySelector(s);

  // intro: name in the sun, a quick count, then everything bursts out. Once per visit, any tap skips it.
  const intro = document.getElementById('intro');
  if (intro) {
    const num = $('#introNum'), bar = $('#introBar');
    const letters = [...intro.querySelectorAll('.intro-name span')], stripes = [...intro.querySelectorAll('.intro-sun i')];
    const t0 = performance.now(), MIN = 950, MAX = 2200;   // leaves at MIN if the 3D is ready, at MAX regardless
    let done = false;
    const finish = () => {
      if (done) return; done = true;
      letters.forEach(l => l.classList.add('live'));
      void intro.offsetWidth;                              // commit the resting pose so the scatter animates
      const fl = document.createElement('i'); fl.className = 'flash'; intro.querySelector('.intro-stage').appendChild(fl);
      letters.forEach(l => {
        const a = Math.random() * Math.PI * 2, d = 400 + Math.random() * 500;
        l.style.transform = `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) rotate(${Math.random() * 360 - 180}deg) scale(${.6 + Math.random()})`;
      });
      if (window.__introBurst) window.__introBurst();
      intro.classList.add('burst');
      document.documentElement.classList.remove('intro-on');
      try { sessionStorage.setItem('introSeen', '1'); } catch (e) {}
      setTimeout(() => intro.remove(), 2300);
    };
    const tick = () => {
      if (done) return;
      const el = performance.now() - t0, ready = !!window.__introBurst;
      const v = el >= MIN && (ready || el >= MAX) ? 100 : Math.min(99, Math.round(el / MIN * 100));
      num.textContent = String(v).padStart(2, '0'); bar.style.width = v + '%';
      stripes.forEach((s, i) => { s.style.height = v > 20 * (i + 1) ? ['4%', '5.5%', '7%', '9%'][i] : '0'; });
      if (v === 100) { finish(); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    intro.addEventListener('click', finish);
    addEventListener('keydown', e => { if (!done && (e.key === 'Escape' || e.key === 'Enter')) finish(); });
  }

  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // light / dark theme
  const root = document.documentElement, tb = $('#themeBtn');
  const setLbl = () => { const d = root.dataset.theme === 'dark'; tb.querySelector('.lbl').textContent = d ? 'Light' : 'Dark'; tb.setAttribute('aria-pressed', d); $('#themeColor').content = d ? '#191613' : '#F1EADB'; };
  setLbl();
  const flip = () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
    setLbl(); dispatchEvent(new Event('themechange'));
  };
  tb.addEventListener('click', () => {
    if (!document.startViewTransition || reduce) { flip(); return; }
    // the new theme opens as a circle from the button
    const r = tb.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('theming');
    const vt = document.startViewTransition(flip);
    vt.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 550, easing: 'cubic-bezier(.6,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    vt.finished.finally(() => root.classList.remove('theming'));
  });

  // mobile menu
  const btn = $('#menuBtn'), menu = $('#menu');
  btn.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    btn.setAttribute('aria-expanded', open);
  });
  $$('#menu a').forEach(a => a.addEventListener('click', () => { menu.classList.remove('open'); btn.setAttribute('aria-expanded', false); }));

  // reveal on scroll
  const rvTargets = $$('.sec-head, .proj, .facts > div, .tool-grid li, .about > *, .timeline li, .award-list li, .cert, .edu, .contact-in, .off .ph');
  if (!reduce && 'IntersectionObserver' in window) {
    rvTargets.forEach(el => el.classList.add('rv'));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const t = e.target; t.classList.add('in'); io.unobserve(t); setTimeout(() => t.classList.remove('rv', 'in'), 800); } }), { rootMargin: '0px 0px -8% 0px' });
    rvTargets.forEach(el => io.observe(el));
  }

  // lightbox
  const lb = $('#lightbox'), lbImg = $('#lbImg');
  $$('.zoom').forEach(z => z.addEventListener('click', () => {
    const img = $('img', z);
    lbImg.src = z.dataset.full;
    lbImg.alt = (img && img.alt) || (z.textContent || '').trim().replace(/\s+/g, ' ');
    if (lb.showModal) lb.showModal(); else window.open(z.dataset.full, '_blank');
  }));
  $('#lbClose').addEventListener('click', () => lb.close());
  lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });

  // contact form (Formspree, no page reload)
  const f = $('#cform'), msg = $('#formMsg');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    msg.textContent = 'Sending…';
    try {
      const r = await fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } });
      if (r.ok) { f.reset(); msg.textContent = 'Sent. I’ll get back to you soon.'; }
      else msg.textContent = 'Could not send. Please email me directly.';
    } catch { msg.textContent = 'Could not send. Please email me directly.'; }
  });

  // cycling roles under the name: [lead-in, role]
  const roles = [["I'm a", 'Mechatronics Engineering student'], ["I'm a", 'Certified WRO coach'], ["I'm a", 'Web3 bug hunter'], ["I'm an", 'embedded & IoT tinkerer'], ["I'm the", 'COO of WAE Tambak'], ["I'm a", 'robotics instructor'], ["I'm a", 'ROS 2 explorer']];
  const rl = $('#roleLine'), rp = $('#rolePre'), rw = $('#roleWord');
  if (rl && !reduce) {
    let i = 0;
    setInterval(() => {
      if (document.hidden) return;
      rl.classList.add('out');
      setTimeout(() => {
        i = (i + 1) % roles.length; rp.textContent = roles[i][0]; rw.textContent = roles[i][1];
        rl.classList.remove('out'); rl.classList.add('pre');
        requestAnimationFrame(() => requestAnimationFrame(() => rl.classList.remove('pre')));
      }, 300);
    }, 2400);
  }

  // where am I: progress line + current section in the menu
  const prog = $('#prog'), links = $$('#menu a[href^="#"]'), secs = links.map(a => $(a.getAttribute('href')));
  let queued = false;
  const onScroll = () => {
    queued = false;
    const max = root.scrollHeight - innerHeight;
    prog.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    let cur = -1;
    secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * .4) cur = i; });
    if (max - scrollY < 4) cur = secs.length - 1;
    links.forEach((a, i) => { if (i === cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll); onScroll();

  // custom cursor, mouse only: dot = exact point, ring trails behind, tag says what a click does
  const cur = $('#cur');
  if (cur && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const [ring, dot, tag] = cur.children;
    let x = 0, y = 0, rx = 0, ry = 0, on = false, raf = 0;
    const place = (el, px, py) => { el.style.transform = `translate(${px}px,${py}px)`; };
    const loop = () => {
      rx += (x - rx) * (reduce ? 1 : .22); ry += (y - ry) * (reduce ? 1 : .22);
      place(ring, rx, ry);
      raf = Math.hypot(x - rx, y - ry) > .1 ? requestAnimationFrame(loop) : 0;
    };
    const look = t => {
      const el = t && t.closest ? t : root;
      const native = el.closest('input, textarea, dialog');   // keep the I-beam in fields; dialogs sit above the cursor layer
      const link = el.closest('a, button, .zoom, .intro');
      cur.classList.toggle('off', !!native);
      cur.classList.toggle('link', !!link);
      tag.textContent = native ? '' : el.closest('.intro') ? 'skip' : el.closest('.zoom') ? 'open' : el.closest('.tool-grid a') ? 'visit' : el.closest('[download]') ? 'download' : el.tagName === 'CANVAS' ? (el.classList.contains('aim') || el.closest('.driving') ? '' : 'drag') : '';
    };
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      if (!on) { on = true; rx = x; ry = y; cur.hidden = false; root.classList.add('has-cur'); }
      cur.classList.remove('gone');
      place(dot, x, y); place(tag, x, y); look(e.target);
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    addEventListener('scroll', () => { if (on) look(document.elementFromPoint(x, y)); }, { passive: true });
    addEventListener('pointerdown', () => cur.classList.add('down'));
    ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => cur.classList.remove('down')));
    root.addEventListener('mouseleave', () => cur.classList.add('gone'));
  }

  // photos: the picture drifts a little inside its frame while the page scrolls
  // gallery: held in place while scrolling moves the photos sideways
  const off = $('#off');
  if (off && !reduce) {
    const view = $('.off-view', off), track = $('.off-grid', off), cards = $$('.ph', track).map(f => ({ f, img: $('img', f) }));
    off.classList.add('slide');
    let W = 0, run = 0, busy = false;
    const move = () => {
      busy = false;
      const r = off.getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0) return;
      const x = Math.min(run, Math.max(0, -r.top));
      track.style.transform = `translate3d(${-x}px,0,0)`;
      cards.forEach(c => { const q = (c.x - x + c.w / 2) / W - .5; if (q > -1 && q < 1) c.img.style.transform = `translate3d(${(-q * 9).toFixed(2)}%,0,0) scale(1.14)`; });
    };
    const size = () => {
      W = document.documentElement.clientWidth; run = Math.max(0, track.scrollWidth - W);
      off.style.height = view.offsetHeight + run + 'px';
      cards.forEach(c => { c.x = c.f.offsetLeft; c.w = c.f.offsetWidth; });
      move();
    };
    size(); addEventListener('resize', size); addEventListener('load', size); document.fonts?.ready.then(size);
    addEventListener('scroll', () => { if (!busy) { busy = true; requestAnimationFrame(move); } }, { passive: true });
  }
  const drift = $$('.ph-in img').filter(img => reduce || !img.closest('.off')).map(img => ({ img, box: img.parentElement, on: false }));
  const place = d => { const r = d.box.getBoundingClientRect(), p = (r.top + r.height / 2 - innerHeight / 2) / (innerHeight + r.height); d.img.style.transform = `translateY(${(p * 11).toFixed(2)}%) scale(1.12)`; };
  if (!reduce && 'IntersectionObserver' in window) {
    const dio = new IntersectionObserver(es => es.forEach(e => { const d = drift.find(x => x.box === e.target); d.on = e.isIntersecting; if (d.on) place(d); }), { rootMargin: '15%' });
    drift.forEach(d => dio.observe(d.box));
    let q = false;
    addEventListener('scroll', () => { if (!q) { q = true; requestAnimationFrame(() => { q = false; drift.forEach(d => d.on && place(d)); }); } }, { passive: true });
  }

  $('#yr').textContent = new Date().getFullYear();
})();
