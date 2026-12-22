// UI: menu, tabs, reveal, lightbox, video, contact form
(function () {
  const $ = (s, r = document) => r.querySelector(s);

  // intro: playful loader on cream. Letters dodge the pointer, the sun leans toward it.
  const intro = document.getElementById('intro');
  if (intro) {
    const num = $('#introNum'), bar = $('#introBar'), enter = $('#introEnter'), sun = $('#introSun');
    const letters = [...intro.querySelectorAll('.intro-name span')];
    const t0 = performance.now(), MIN = 2200, AUTO = 2600, MAX = 6000;
    let loaded = document.readyState === 'complete', shown = 0, done = false, readyAt = 0, mx = -1e4, my = -1e4, tx = 0, ty = 0, sx = 0, sy = 0;
    addEventListener('load', () => { loaded = true; });
    setTimeout(() => letters.forEach(l => l.classList.add('live')), 1500);
    const move = (x, y) => { mx = x; my = y; tx = (x / innerWidth - .5) * 2; ty = (y / innerHeight - .5) * 2; };
    intro.addEventListener('pointermove', e => move(e.clientX, e.clientY));
    intro.addEventListener('touchmove', e => { const t = e.touches[0]; move(t.clientX, t.clientY); }, { passive: true });
    const finish = () => {
      if (done) return; done = true;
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
      const el = performance.now() - t0;
      const goal = loaded && el > MIN ? 100 : Math.min(92, el / MIN * 92);
      shown += (goal - shown) * .12; if (goal === 100 && shown > 99.4) shown = 100;
      const v = Math.round(shown); num.textContent = String(v).padStart(2, '0'); bar.style.width = v + '%';
      // stripes fill in with progress
      [...sun.children].forEach((s, i) => s.style.height = v > 25 * (i + 1) - 10 ? ['4%', '5.5%', '7%', '9%'][i] : '0');
      // sun leans toward the pointer
      sx += (tx - sx) * .08; sy += (ty - sy) * .08;
      sun.style.transform = `translate(calc(-50% + ${sx * 26}px), calc(-50% + ${sy * 20}px)) rotateY(${sx * 14}deg) rotateX(${-sy * 14}deg)`;
      sun.style.boxShadow = `${16 - sx * 10}px ${16 - sy * 10}px 0 var(--ink)`;
      // letters dodge the pointer
      if (el > 1500) letters.forEach(l => {
        const r = l.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const dx = cx - mx, dy = cy - my, d = Math.hypot(dx, dy), f = Math.max(0, 1 - d / 220);
        l.style.transform = f ? `translate(${dx / d * f * 46}px, ${dy / d * f * 46}px) rotate(${dx / d * f * 14}deg)` : '';
      });
      if (v >= 100 && !readyAt) { readyAt = performance.now(); enter.classList.add('ready'); }
      if ((readyAt && performance.now() - readyAt > AUTO) || el > MAX + AUTO) { finish(); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    enter.addEventListener('click', e => { e.stopPropagation(); finish(); });
    intro.addEventListener('click', () => { if (readyAt) finish(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' || (e.key === 'Enter' && readyAt)) finish(); });
  }

  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // light / dark theme
  const root = document.documentElement, tb = $('#themeBtn');
  const setLbl = () => { const d = root.dataset.theme === 'dark'; tb.querySelector('.lbl').textContent = d ? 'Light' : 'Dark'; tb.setAttribute('aria-pressed', d); };
  setLbl();
  tb.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
    setLbl(); dispatchEvent(new Event('themechange'));
  });

  // mobile menu
  const btn = $('#menuBtn'), menu = $('#menu');
  btn.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    btn.setAttribute('aria-expanded', open);
  });
  $$('#menu a').forEach(a => a.addEventListener('click', () => { menu.classList.remove('open'); btn.setAttribute('aria-expanded', false); }));

  // tabs inside each project viewer
  $$('[data-viewer]').forEach(v => {
    const tabs = $$('[role=tab]', v);
    tabs.forEach(t => t.addEventListener('click', () => {
      tabs.forEach(x => x.setAttribute('aria-selected', x === t));
      $$('.pane', v).forEach(p => p.classList.toggle('is-on', p.dataset.pane === t.dataset.tab));
      window.dispatchEvent(new Event('resize')); // let a now-visible canvas size itself
    }));
  });

  // reveal on scroll
  const rvTargets = $$('.sec-head, .proj, .facts > div, .tool-grid li, .about > *, .timeline li, .award-list li, .cert, .edu, .contact-in');
  if (!reduce && 'IntersectionObserver' in window) {
    rvTargets.forEach(el => el.classList.add('rv'));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    rvTargets.forEach(el => io.observe(el));
  }

  // autoplay the screen recording only while visible
  $$('video.vid').forEach(v => {
    if (reduce) { v.controls = true; return; }
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { v.preload = 'auto'; v.play().catch(() => { v.controls = true; }); } else v.pause();
    }), { threshold: .35 });
    io.observe(v);
  });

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

  // cycling roles under the name
  const roles = ['Mechatronics Engineering student', 'robotics coach', 'Web3 bug hunter', 'embedded & IoT tinkerer', 'COO at WAE Tambak', 'ROS 2 explorer', 'student association chair'];
  const rw = $('#roleWord');
  if (rw && !reduce) {
    let i = 0;
    setInterval(() => {
      rw.classList.add('out');
      setTimeout(() => {
        i = (i + 1) % roles.length; rw.textContent = roles[i];
        rw.classList.remove('out'); rw.classList.add('pre');
        requestAnimationFrame(() => requestAnimationFrame(() => rw.classList.remove('pre')));
      }, 350);
    }, 2400);
  }

  $('#yr').textContent = new Date().getFullYear();
})();
