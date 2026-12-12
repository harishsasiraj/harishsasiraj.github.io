/* The Long Rally · interactions */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---- Split hero title into letters ---- */
  $$('.split-text').forEach((el, li) => {
    const words = el.textContent.split(' ');
    el.textContent = '';
    let i = 0;
    words.forEach((w, wi) => {
      const span = document.createElement('span');
      span.style.whiteSpace = 'nowrap';
      [...w].forEach(c => {
        const ch = document.createElement('span');
        ch.className = 'ch';
        ch.textContent = c;
        ch.style.transitionDelay = (li * 0.35 + i++ * 0.022) + 's';
        span.appendChild(ch);
      });
      el.appendChild(span);
      if (wi < words.length - 1) el.appendChild(document.createTextNode(' '));
    });
  });

  /* ---- Curtain then start ---- */
  const start = () => {
    document.body.classList.add('loaded');
    document.body.classList.remove('is-loading');
    setTimeout(() => $$('.split-text').forEach(s => s.classList.add('go')), reduce ? 0 : 450);
  };
  if (reduce || sessionStorage.getItem('seen')) { start(); }
  else { sessionStorage.setItem('seen', '1'); window.addEventListener('load', () => setTimeout(start, 900)); setTimeout(start, 3000); }

  /* ---- Reveal on scroll ---- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal').forEach((el, i) => {
    const sib = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
    if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', Math.min(sib.indexOf(el), 6) * 0.07 + 's');
    io.observe(el);
  });

  /* ---- Counters ---- */
  const countIO = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target, to = +el.dataset.to, t0 = performance.now(), dur = 1400;
      const tick = now => {
        const p = Math.min((now - t0) / dur, 1);
        el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      };
      if (!reduce) requestAnimationFrame(tick);
      countIO.unobserve(el);
    });
  }, { threshold: 0.6 });
  $$('.count').forEach(c => countIO.observe(c));

  /* ---- Nav: scrolled state, hide on scroll down, active link ---- */
  const nav = $('#nav');
  let lastY = 0;
  const links = $$('#navList a[href^="#"]');
  const sections = links.map(a => $(a.getAttribute('href'))).filter(Boolean);
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle('scrolled', y > 40);
    nav.classList.toggle('hide', y > lastY && y > 500 && !$('#navList').classList.contains('open'));
    lastY = y;
    let current = null;
    sections.forEach(s => { if (s.getBoundingClientRect().top < innerHeight * 0.4) current = s.id; });
    links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + current));
    moveShuttle();
  };
  addEventListener('scroll', onScroll, { passive: true });

  /* ---- Mobile menu ---- */
  const toggle = $('.nav-toggle'), list = $('#navList');
  toggle.addEventListener('click', () => {
    const open = list.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
  links.forEach(a => a.addEventListener('click', () => { list.classList.remove('open'); toggle.setAttribute('aria-expanded', false); }));

  /* ---- Rally progress shuttle ---- */
  const path = $('#rallyPath'), shuttle = $('.rally-shuttle'), rally = $('.rally');
  function moveShuttle() {
    if (!path || !rally.offsetParent) return;
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = Math.max(0, Math.min(1, scrollY / max));
    const len = path.getTotalLength(), pt = path.getPointAtLength(len * p);
    const box = rally.getBoundingClientRect();
    shuttle.style.left = (pt.x / 40) * box.width + 'px';
    shuttle.style.top = (pt.y / 1000) * box.height + 'px';
    shuttle.style.rotate = (180 + Math.sin(p * Math.PI * 4) * 25) + 'deg';
  }
  moveShuttle();

  /* ---- Hero parallax ---- */
  const hv = $('#heroVisual');
  if (hv && !reduce && matchMedia('(pointer: fine)').matches) {
    const layers = $$('[data-depth]', hv);
    hv.parentElement.addEventListener('mousemove', e => {
      const r = hv.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) / r.width;
      const y = (e.clientY - r.top - r.height / 2) / r.height;
      layers.forEach(l => { const d = +l.dataset.depth; l.style.translate = `${x * d * 14}px ${y * d * 14}px`; });
    });
  }

  /* ---- Magnetic buttons ---- */
  if (!reduce && matchMedia('(pointer: fine)').matches) {
    $$('.magnetic').forEach(b => {
      b.addEventListener('mousemove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.2}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
      });
      b.addEventListener('mouseleave', () => { b.style.transform = ''; });
    });
  }

  /* ---- Shuttle toy: hit it ---- */
  const toy = $('.shuttle-toy'), countEl = $('.rally-count');
  let hits = 0;
  const lines = ['nice shot', 'rally: 2', 'rally: 3. keep going', 'rally: 4', 'rally: 5. consistency', 'rally: 6', 'rally: 7. discipline', 'okay, you win', 'still here? scroll down'];
  toy && toy.addEventListener('click', () => {
    const r = toy.getBoundingClientRect();
    const s = document.createElement('span');
    s.className = 'flying shuttle-icon';
    s.style.left = r.left + 12 + 'px'; s.style.top = r.top + 12 + 'px';
    document.body.appendChild(s);
    const dx = -(innerWidth * (0.3 + Math.random() * 0.4)), peak = -(160 + Math.random() * 140);
    if (!reduce) {
      s.animate([
        { transform: 'translate(0,0) rotate(200deg)' },
        { transform: `translate(${dx / 2}px, ${peak}px) rotate(260deg)`, offset: 0.45 },
        { transform: `translate(${dx}px, 60px) rotate(330deg)`, opacity: 0 }
      ], { duration: 1100, easing: 'cubic-bezier(.3,.6,.4,1)' }).onfinish = () => s.remove();
    } else s.remove();
    countEl.textContent = lines[Math.min(hits++, lines.length - 1)];
  });

  /* ---- Journey timeline tabs ---- */
  const tabs = $$('.timeline [role="tab"]'), panels = $$('.phase');
  const fill = $('.timeline-fill'), tShuttle = $('.timeline-shuttle');
  const select = (i, focus) => {
    tabs.forEach((t, j) => { t.setAttribute('aria-selected', i === j); t.tabIndex = i === j ? 0 : -1; });
    panels.forEach((p, j) => { p.hidden = i !== j; p.classList.toggle('is-active', i === j); });
    const pct = ((i + 1) / tabs.length) * 100;
    fill.style.width = pct + '%';
    tShuttle.style.left = pct + '%';
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') select((i + 1) % tabs.length, true);
      if (e.key === 'ArrowLeft') select((i - 1 + tabs.length) % tabs.length, true);
    });
  });

  /* ---- Moments reel: drag to scroll + lightbox ---- */
  const reel = $('#reel');
  if (reel) {
    let down = false, sx = 0, sl = 0, moved = 0;
    reel.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; moved = 0; sx = e.clientX; sl = reel.scrollLeft; reel.classList.add('dragging'); });
    addEventListener('pointerup', () => { down = false; reel.classList.remove('dragging'); });
    reel.addEventListener('pointermove', e => { if (!down) return; moved = Math.abs(e.clientX - sx); reel.scrollLeft = sl - (e.clientX - sx); });
    reel.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
  }
  const lb = $('#lightbox'), lbImg = $('img', lb), lbCap = $('.lb-cap', lb);
  let lastFocus = null;
  $$('.frame-btn').forEach(b => b.addEventListener('click', () => {
    lastFocus = b;
    lbImg.src = b.dataset.full; lbImg.alt = $('img', b).alt;
    lbCap.textContent = b.parentElement.querySelector('figcaption').textContent.replace(/^\d+\s*/, '');
    lb.hidden = false; $('.lb-close', lb).focus();
  }));
  const closeLb = () => { lb.hidden = true; lastFocus && lastFocus.focus(); };
  $('.lb-close', lb).addEventListener('click', closeLb);
  lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !lb.hidden) closeLb(); });

  /* ---- Values: keep one open at a time ---- */
  const vals = $$('.value');
  vals.forEach(v => v.addEventListener('toggle', () => { if (v.open) vals.forEach(o => { if (o !== v) o.open = false; }); }));

  /* ---- Experience cards: tap / Enter to flip, filters ---- */
  $$('.card').forEach(c => {
    c.addEventListener('click', () => c.classList.toggle('flipped'));
    c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.classList.toggle('flipped'); } });
  });
  $$('.filter button').forEach(b => b.addEventListener('click', () => {
    $$('.filter button').forEach(x => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b); });
    const f = b.dataset.filter;
    $$('.card').forEach(c => {
      const show = f === 'all' || c.dataset.type.split(' ').includes(f);
      c.classList.toggle('out', !show);
      if (show && !reduce) c.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'ease-out' });
    });
  }));

  /* ---- Interests: tap to open on touch ---- */
  $$('.interest').forEach(i => i.addEventListener('click', () => i.classList.toggle('open')));

  /* ---- Copy email ---- */
  const toast = $('.toast');
  const showToast = msg => { toast.textContent = msg; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 2200); };
  $('.copy-email').addEventListener('click', e => {
    const em = e.currentTarget.dataset.email;
    (navigator.clipboard ? navigator.clipboard.writeText(em) : Promise.reject())
      .then(() => showToast('Email copied. Talk soon.'))
      .catch(() => showToast(em));
  });

  /* ---- Small hello in the console ---- */
  console.log('%cHarish Rajasekaran', 'font: italic 20px Georgia; color:#CB4B2F', '\nYou opened the console. Curious. I like that. Say hello: dcp26harishrajasekaran@imt.ac.in');
})();
