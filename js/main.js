/* The Long Rally · interactions */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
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

  /* ---- Split chapter headings into words (mask reveal) ---- */
  const wordify = h => {
    let n = 0;
    const walk = node => {
      [...node.childNodes].forEach(c => {
        if (c.nodeType === 3) {
          const frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            const inner = document.createElement('span'); inner.textContent = part; inner.style.setProperty('--i', n++);
            w.appendChild(inner); frag.appendChild(w);
          });
          c.replaceWith(frag);
        } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c);
      });
    };
    walk(h);
    h.classList.add('words');
  };
  if (!reduce) $$('.chapter h2.reveal').forEach(wordify);

  /* ---- Rackets (used by the match and the hero toy) ---- */
  const rL = $('.racket-l'), rR = $('.racket-r');
  function swing(side) {
    const r = side === 'l' ? rL : rR;
    if (!r) return;
    r.classList.add('swing');
    setTimeout(() => r.classList.remove('swing'), 230);
  }

  /* ---- Curtain then start ---- */
  let started = false;
  const start = () => {
    if (started) return; started = true;
    document.body.classList.add('loaded');
    document.body.classList.remove('is-loading');
    setTimeout(() => $$('.split-text').forEach(s => s.classList.add('go')), reduce ? 0 : 450);
    setTimeout(() => swing('l'), 900);
  };
  if (reduce || sessionStorage.getItem('seen')) start();
  else { sessionStorage.setItem('seen', '1'); addEventListener('load', () => setTimeout(start, 900)); setTimeout(start, 3000); }

  /* ---- Reveal on scroll ---- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal').forEach(el => {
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

  /* ---- Nav ---- */
  const nav = $('#nav'), list = $('#navList'), toggle = $('.nav-toggle');
  const links = $$('#navList a[href^="#"]');
  const navTargets = links.map(a => $(a.getAttribute('href'))).filter(Boolean);
  let lastY = 0;
  addEventListener('scroll', () => {
    const y = scrollY;
    nav.classList.toggle('scrolled', y > 40);
    nav.classList.toggle('hide', y > lastY && y > 500 && !list.classList.contains('open'));
    lastY = y;
    let current = null;
    navTargets.forEach(s => { if (s.getBoundingClientRect().top < innerHeight * 0.4) current = s.id; });
    links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + current));
  }, { passive: true });
  toggle.addEventListener('click', () => {
    const open = list.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
  links.forEach(a => a.addEventListener('click', () => { list.classList.remove('open'); toggle.setAttribute('aria-expanded', false); }));

  /* =========================================================
     THE MATCH
     Each section is one shot. As you scroll through a section
     the shuttle flies from one racket to the other.
     ========================================================= */
  const shotSections = $$('[data-shot]');
  const shuttle = $('.match-shuttle'), trail = $('#trail'), call = $('.shot-call');
  const matchEl = $('.match'), card = $('.scorecard'), scMe = $('#scMe'), scShot = $('#scShot'), gameOver = $('.game-over');
  // y0: start height, y1: end height, h: arc height (fractions of the viewport)
  const profiles = {
    'Serve':       { y0: .68, y1: .40, h: .24 },
    'Clear':       { y0: .40, y1: .30, h: .34 },
    'Drop shot':   { y0: .30, y1: .60, h: .10 },
    'Smash':       { y0: .60, y1: .78, h: 0 },
    'Net play':    { y0: .78, y1: .70, h: .10 },
    'Drive':       { y0: .70, y1: .56, h: .03 },
    'Lift':        { y0: .56, y1: .30, h: .30 },
    'Match point': { y0: .30, y1: .82, h: 0 }
  };
  let curShot = -1, points = 0, gameShown = false;
  const pos = { x: 0, y: 0, a: 0, init: false };
  const hist = [];
  const rk = { l: 0, r: 0, init: false };
  const RK_HEAD = 39;   // px from the racket's top edge to the centre of its head

  function target() {
    const focus = innerHeight * 0.55;
    let i = 0;
    shotSections.forEach((s, k) => { if (s.getBoundingClientRect().top <= focus) i = k; });
    const r = shotSections[i].getBoundingClientRect();
    const t = Math.max(0, Math.min(1, (focus - r.top) / r.height));
    const p = profiles[shotSections[i].dataset.shot] || profiles.Drive;
    const W = innerWidth, H = innerHeight, m = W < 760 ? 0.08 : 0.055;
    const xA = W * m, xB = W * (1 - m);
    const ltr = i % 2 === 0;
    const at = tt => ({
      x: ltr ? xA + (xB - xA) * tt : xB - (xB - xA) * tt,
      y: H * (p.y0 + (p.y1 - p.y0) * tt - p.h * 4 * tt * (1 - tt))
    });
    const a = at(t), b = at(Math.min(1, t + 0.01)), c = at(Math.max(0, t - 0.01));
    const ang = Math.atan2(b.y - c.y, b.x - c.x) * 180 / Math.PI - 90;
    const s0 = at(0), s1 = at(1);
    const yL = ltr ? s0.y : s1.y, yR = ltr ? s1.y : s0.y;
    return { i, t, x: a.x, y: a.y, ang, ltr, yL, yR };
  }
  function onShot(i, ltr, dir) {
    swing(dir >= 0 ? (ltr ? 'l' : 'r') : (ltr ? 'r' : 'l'));
    const name = shotSections[i].dataset.shot;
    scShot.textContent = name;
    if (i > 0) { call.textContent = name + (i === shotSections.length - 1 ? '' : '!'); call.classList.remove('show'); void call.offsetWidth; call.classList.add('show'); }
    if (i !== points) { points = i; scMe.textContent = String(points).padStart(2, '0'); scMe.classList.remove('bump'); void scMe.offsetWidth; scMe.classList.add('bump'); }
  }
  function gameDone() {
    if (gameShown) return; gameShown = true;
    points = shotSections.length; scMe.textContent = String(points).padStart(2, '0');
    scMe.classList.remove('bump'); void scMe.offsetWidth; scMe.classList.add('bump');
    gameOver.classList.add('show');
    for (let k = 0; k < 26; k++) {
      const s = document.createElement('span');
      s.className = 'confetti shuttle-icon';
      s.style.left = Math.random() * 100 + 'vw';
      document.body.appendChild(s);
      s.animate([
        { transform: `translateY(0) rotate(${Math.random() * 360}deg)` },
        { transform: `translate(${(Math.random() - .5) * 200}px, ${innerHeight + 80}px) rotate(${Math.random() * 720}deg)` }
      ], { duration: 1800 + Math.random() * 1400, delay: Math.random() * 400, easing: 'cubic-bezier(.3,.1,.6,1)' }).onfinish = () => s.remove();
    }
    setTimeout(() => gameOver.classList.remove('show'), 2200);
  }
  function frame() {
    const tg = target();
    if (!pos.init) Object.assign(pos, { x: tg.x, y: tg.y, a: tg.ang, init: true });
    pos.x += (tg.x - pos.x) * 0.16;
    pos.y += (tg.y - pos.y) * 0.16;
    let da = tg.ang - pos.a; da = ((da + 540) % 360) - 180; pos.a += da * 0.2;
    shuttle.style.transform = `translate(${pos.x}px, ${pos.y}px) rotate(${pos.a}deg)`;
    call.style.left = pos.x + 'px'; call.style.top = pos.y + 'px';
    hist.push([(pos.x / innerWidth * 100).toFixed(2), (pos.y / innerHeight * 100).toFixed(2)]);
    if (hist.length > 26) hist.shift();
    trail.setAttribute('points', hist.map(p => p.join(',')).join(' '));
    if (!rk.init) Object.assign(rk, { l: tg.yL, r: tg.yR, init: true });
    rk.l += (tg.yL - rk.l) * 0.12; rk.r += (tg.yR - rk.r) * 0.12;
    if (rL) rL.style.translate = `0 ${(rk.l - RK_HEAD).toFixed(1)}px`;
    if (rR) rR.style.translate = `0 ${(rk.r - RK_HEAD).toFixed(1)}px`;
    if (tg.i !== curShot) {
      const dir = curShot < 0 ? 1 : Math.sign(tg.i - curShot);
      curShot = tg.i; onShot(tg.i, tg.ltr, dir);
      if (tg.i < shotSections.length - 1 && gameShown) { gameShown = false; gameOver.classList.remove('show'); }
    }
    card.classList.toggle('on', scrollY > innerHeight * 0.5);
    matchEl.classList.toggle('on-dark', shotSections[tg.i].classList.contains('dark'));
    if (tg.i === shotSections.length - 1 && (tg.t > 0.55 || scrollY + innerHeight >= document.documentElement.scrollHeight - 4)) gameDone();
    requestAnimationFrame(frame);
  }
  if (!reduce && shuttle) requestAnimationFrame(frame);
  else if ($('.match')) $('.match').style.display = 'none';

  /* ---- Hero parallax ---- */
  const hv = $('#heroVisual');
  if (hv && !reduce && fine) {
    const layers = $$('[data-depth]', hv);
    hv.parentElement.addEventListener('mousemove', e => {
      const r = hv.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) / r.width;
      const y = (e.clientY - r.top - r.height / 2) / r.height;
      layers.forEach(l => { const d = +l.dataset.depth; l.style.translate = `${x * d * 14}px ${y * d * 14}px`; });
    });
  }

  /* ---- Scroll parallax for [data-speed] ---- */
  const speedEls = $$('[data-speed]');
  if (!reduce && speedEls.length) {
    const par = () => speedEls.forEach(el => {
      const r = el.getBoundingClientRect();
      el.style.translate = `0 ${-(r.top + r.height / 2 - innerHeight / 2) * +el.dataset.speed}px`;
    });
    addEventListener('scroll', par, { passive: true }); par();
  }

  /* ---- Magnetic buttons + tilt cards ---- */
  if (!reduce && fine) {
    $$('.magnetic').forEach(b => {
      b.addEventListener('mousemove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.2}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
      });
      b.addEventListener('mouseleave', () => { b.style.transform = ''; });
    });
    $$('.interest, .card').forEach(c => {
      c.addEventListener('mousemove', e => {
        const r = c.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        c.style.transform = `perspective(900px) rotateX(${-y * 6}deg) rotateY(${x * 6}deg) translateY(-4px)`;
      });
      c.addEventListener('mouseleave', () => { c.style.transform = ''; });
    });
  }

  /* ---- Hero shuttle toy ---- */
  const toy = $('.shuttle-toy'), countEl = $('.rally-count');
  let hits = 0;
  const lines = ['nice shot', 'rally: 2', 'rally: 3. keep going', 'rally: 4', 'rally: 5. consistency', 'rally: 6', 'rally: 7. discipline', 'okay, you win', 'now scroll. the match is on'];
  toy && toy.addEventListener('click', () => {
    const r = toy.getBoundingClientRect();
    const s = document.createElement('span');
    s.className = 'confetti shuttle-icon';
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
    swing('r');
    countEl.textContent = lines[Math.min(hits++, lines.length - 1)];
  });

  /* ---- Journey navigator: scroll (or tap) through career phases ---- */
  const journey = $('#journey'), pin = $('#journeyPin');
  const tabs = $$('.timeline [role="tab"]'), panels = $$('.phase');
  const fill = $('.timeline-fill'), marker = $('.timeline-marker'), tmLabel = $('.tm-label');
  const dots = $$('.tl-dot'), pinCount = $('.pin-count b');
  const N = tabs.length;
  let curPhase = 0;
  const canPin = () => !reduce && matchMedia('(min-width: 900px) and (min-height: 640px)').matches;
  const setMarker = f => {            // f: 0..1 along the track
    const pct = (0.1 + f * 0.8) * 100;
    fill.style.width = pct + '%';
    marker.style.left = pct + '%';
    dots.forEach((d, k) => d.classList.toggle('passed', (0.1 + k * 0.2) * 100 <= pct + 0.5));
  };
  const select = (i, focus) => {
    if (i !== curPhase && panels[curPhase] && !reduce) {
      const old = panels[curPhase];
      old.classList.add('leaving');
      setTimeout(() => old.classList.remove('leaving'), 450);
    }
    curPhase = i;
    tabs.forEach((t, j) => { t.setAttribute('aria-selected', i === j); t.tabIndex = i === j ? 0 : -1; });
    panels.forEach((p, j) => { p.hidden = i !== j; p.classList.toggle('is-active', i === j); });
    dots.forEach((d, k) => d.classList.toggle('current', k === i));
    tmLabel.textContent = $('.mono', tabs[i]).textContent;
    if (pinCount) pinCount.textContent = String(i + 1).padStart(2, '0');
    if (!journey.classList.contains('pinned')) setMarker(i / (N - 1));
    if (focus) tabs[i].focus();
  };
  const range = () => pin.offsetHeight - (innerHeight - 64);
  const pinTop = () => pin.getBoundingClientRect().top + scrollY - 64;
  const onJourneyScroll = () => {
    if (!journey.classList.contains('pinned')) return;
    const p = Math.max(0, Math.min(1, (scrollY - pinTop()) / range()));
    setMarker(p);
    const i = Math.min(N - 1, Math.floor(p * N));
    if (i !== curPhase) select(i);
  };
  const setupPin = () => {
    const pinned = canPin();
    journey.classList.toggle('pinned', pinned);
    fill.style.transition = pinned ? 'none' : '';
    marker.style.transition = pinned ? 'none' : 'left .7s cubic-bezier(.2,.7,.1,1)';
    if (pinned) onJourneyScroll(); else setMarker(curPhase / (N - 1));
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => {
      if (journey.classList.contains('pinned')) scrollTo({ top: pinTop() + range() * ((i + 0.5) / N), behavior: reduce ? 'auto' : 'smooth' });
      else select(i);
    });
    t.addEventListener('keydown', e => {
      const go = k => { e.preventDefault(); tabs[k].click(); tabs[k].focus(); };
      if (e.key === 'ArrowRight') go((i + 1) % N);
      if (e.key === 'ArrowLeft') go((i - 1 + N) % N);
    });
  });
  addEventListener('scroll', onJourneyScroll, { passive: true });
  addEventListener('resize', setupPin);
  select(0); setupPin();


  /* ---- Page navigator: sticky after the journey, follows the reader ---- */
  const pnStops = $$('.pn-stops li'), pnFill = $('.pn-fill'), pnMarker = $('.pn-marker');
  const pnTargets = $$('.pn-stops a').map(a => $(a.getAttribute('href')));
  const journeyEnd = () => { const j = $('#journey'); return j.getBoundingClientRect().bottom; };
  const pnUpdate = () => {
    const show = journeyEnd() < 140;
    document.body.classList.toggle('pn-on', show);
    const focus = innerHeight * 0.35;
    let i = 0;
    pnTargets.forEach((t, k) => { if (t && t.getBoundingClientRect().top <= focus) i = k; });
    const last = pnTargets.length - 1;
    let f = i;
    if (i < last) {
      const a = pnTargets[i].getBoundingClientRect().top, b = pnTargets[i + 1].getBoundingClientRect().top;
      f = i + Math.max(0, Math.min(1, (focus - a) / (b - a)));
    }
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) f = last;
    const pct = f / last * 100;
    pnFill.style.width = pct + '%';
    pnMarker.style.left = pct + '%';
    pnStops.forEach((li, k) => { li.classList.toggle('passed', k <= f + 0.001); li.classList.toggle('current', k === Math.round(f)); });
  };
  addEventListener('scroll', pnUpdate, { passive: true });
  addEventListener('resize', pnUpdate);
  pnUpdate();

  /* ---- Moments reel: drag to scroll ---- */
  const reel = $('#reel');
  if (reel) {
    let down = false, sx = 0, sl = 0, moved = 0;
    reel.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; moved = 0; sx = e.clientX; sl = reel.scrollLeft; reel.classList.add('dragging'); });
    addEventListener('pointerup', () => { down = false; reel.classList.remove('dragging'); });
    reel.addEventListener('pointermove', e => { if (!down) return; moved = Math.abs(e.clientX - sx); reel.scrollLeft = sl - (e.clientX - sx); });
    reel.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
  }

  /* ---- Lightbox (photos and certificates) ---- */
  const lb = $('#lightbox'), lbImg = $('img', lb), lbCap = $('.lb-cap', lb);
  let lastFocus = null;
  const openLb = (src, alt, cap, from) => {
    lastFocus = from; lbImg.src = src; lbImg.alt = alt; lbCap.textContent = cap;
    lb.hidden = false; $('.lb-close', lb).focus();
  };
  $$('.frame-btn').forEach(b => b.addEventListener('click', () =>
    openLb(b.dataset.full, $('img', b).alt, b.parentElement.querySelector('figcaption').textContent.replace(/^\d+\s*/, ''), b)));
  $$('.cert-thumb').forEach(b => b.addEventListener('click', () => {
    const c = b.closest('.cert');
    openLb(b.dataset.full, 'Certificate: ' + $('h3', c).textContent, $('h3', c).textContent + ' · ' + $('.cert-org', c).textContent, b);
  }));
  const closeLb = () => { lb.hidden = true; lastFocus && lastFocus.focus(); };
  $('.lb-close', lb).addEventListener('click', closeLb);
  lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !lb.hidden) closeLb(); });

  /* ---- Values: one open at a time ---- */
  const vals = $$('.value');
  vals.forEach(v => v.addEventListener('toggle', () => { if (v.open) vals.forEach(o => { if (o !== v) o.open = false; }); }));

  /* ---- Experience cards and filters ---- */
  $$('.card').forEach(c => {
    c.addEventListener('click', () => c.classList.toggle('flipped'));
    c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.classList.toggle('flipped'); } });
  });
  const pop = el => { if (!reduce) el.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'ease-out' }); };
  $$('.filter:not(.cert-filter) button').forEach(b => b.addEventListener('click', () => {
    $$('.filter:not(.cert-filter) button').forEach(x => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b); });
    const f = b.dataset.filter;
    $$('.card').forEach(c => { const show = f === 'all' || c.dataset.type.split(' ').includes(f); c.classList.toggle('out', !show); if (show) pop(c); });
  }));
  const certList = $('.certs'), certMore = $('#certMore'), certFilter = $('.cert-filter');
  const certBtns = $$('.cert-filter button');
  const showCat = f => {
    certBtns.forEach(x => { x.classList.toggle('is-on', x.dataset.cert === f); x.setAttribute('aria-pressed', x.dataset.cert === f); });
    $$('.cert').forEach(c => { const show = f === 'all' || c.dataset.cat === f; c.classList.toggle('out', !show); if (show) pop(c); });
  };
  certBtns.forEach(b => b.addEventListener('click', () => showCat(b.dataset.cert)));
  certMore && certMore.addEventListener('click', () => {
    const open = certMore.getAttribute('aria-expanded') !== 'true';
    certMore.setAttribute('aria-expanded', open);
    certList.classList.toggle('all', open);
    certFilter.hidden = !open;
    if (!open) showCat('all');
    certMore.textContent = open ? 'Show fewer' : 'See all 27 certificates';
    if (!open) $('#training').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });

  /* ---- Departure board: letters shuffle in when seen ---- */
  const flaps = $$('.flap');
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const flapIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    flapIO.unobserve(e.target);
    const el = e.target, final = el.dataset.text;
    if (reduce) return;
    let f = 0;
    const iv = setInterval(() => {
      el.textContent = [...final].map((c, k) => (c === ' ' || k < f / 2) ? c : chars[Math.floor(Math.random() * 26)]).join('');
      if (++f > final.length * 2 + 4) { clearInterval(iv); el.textContent = final; }
    }, 55);
  }), { threshold: 0.6 });
  flaps.forEach(f => flapIO.observe(f));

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

  console.log('%cHarish Rajasekaran', 'font: italic 20px Georgia; color:#CB4B2F', '\nYou opened the console. Curious. I like that. Say hello: dcp26harishrajasekaran@imt.ac.in');
})();

/* Back to top button (v8) */
(function () {
  var b = document.getElementById('toTop');
  if (!b) return;
  var tick = false;
  function upd() { b.classList.toggle('on', window.scrollY > window.innerHeight * 0.9); tick = false; }
  window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
  b.addEventListener('click', function (e) {
    e.preventDefault();
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    if (history.replaceState) history.replaceState(null, '', location.pathname);
  });
  upd();
})();

/* v10: court scoreboard rally + net divider */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function arcFrames(x0, y0, x1, y1, h, rot0, rot1) {
    var f = [];
    for (var k = 0; k <= 12; k++) {
      var t = k / 12, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t - h * 4 * t * (1 - t);
      f.push({ transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + (rot0 + (rot1 - rot0) * t) + 'deg)', opacity: k === 0 ? 0 : (k === 12 ? 0 : 1), offset: t });
    }
    return f;
  }

  /* Court: draw the lines, raise the net, then play one shot from my back court into DXB */
  var court = document.querySelector('.court');
  if (court) {
    var played = false;
    var playShot = function () {
      var sh = court.querySelector('.court-shuttle'), land = court.querySelector('.court-landing');
      var nx = court.querySelector('.score-next'), first = court.querySelector('.score');
      if (!sh || !nx || reduce) return;
      var cr = court.getBoundingClientRect(), a = first.getBoundingClientRect(), b = nx.getBoundingClientRect();
      var x0 = a.left - cr.left + 24, y0 = a.bottom - cr.top - 30;
      var x1 = b.left - cr.left + b.width * 0.62, y1 = b.top - cr.top + b.height * 0.55;
      var anim = sh.animate(arcFrames(x0, y0, x1, y1, cr.height * 0.9 + 40, 60, 150), { duration: 1500, easing: 'cubic-bezier(.35,.1,.45,1)' });
      anim.onfinish = function () {
        land.style.left = x1 + 11 + 'px'; land.style.top = y1 + 11 + 'px';
        land.classList.remove('hit'); void land.offsetWidth; land.classList.add('hit');
      };
    };
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        court.classList.add('in');
        if (!played) { played = true; setTimeout(playShot, 1500); }
      });
    }, { threshold: 0.5 });
    io.observe(court);
    court.addEventListener('click', function (e) { if (!e.target.closest('a')) playShot(); });
  }

  /* Net: a shuttle clears the tape and lights each value as it passes, then the net ripples */
  var band = document.querySelector('.netband');
  if (band) {
    var spans = [].slice.call(band.querySelectorAll('.net-tape span'));
    var busy = false;
    var rally = function () {
      if (busy) return;
      var vis = spans.filter(function (s) { return s.offsetParent !== null; });
      if (reduce) { vis.forEach(function (s) { s.classList.add('lit'); }); band.classList.add('done'); return; }
      busy = true;
      spans.forEach(function (s) { s.classList.remove('lit'); });
      band.classList.remove('done');
      var br = band.getBoundingClientRect(), tape = band.querySelector('.net-tape').getBoundingClientRect();
      var W = br.width, D = 2400, yTape = tape.top - br.top;
      var sh = band.querySelector('.net-shuttle');
      sh.animate(arcFrames(-30, yTape + 10, W + 10, yTape + 30, Math.max(24, yTape + 4), 70, 120), { duration: D, easing: 'linear' });
      vis.forEach(function (s) {
        var r = s.getBoundingClientRect(), f = (r.left + r.width / 2 - br.left + 30) / (W + 40);
        setTimeout(function () { s.classList.add('lit'); }, D * f);
      });
      setTimeout(function () {
        band.classList.remove('ripple'); void band.offsetWidth; band.classList.add('ripple', 'done');
        busy = false;
      }, D * 0.9);
    };
    new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) rally(); });
    }, { threshold: 0.6 }).observe(band);
    spans.forEach(function (s) {
      s.addEventListener('mouseenter', function () { band.classList.remove('ripple'); void band.offsetWidth; band.classList.add('ripple'); });
    });
  }
})();
