/* Coin toss front door + Challenge (line call review) */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function remember(v) { try { localStorage.setItem('hr_toss', v); } catch (e) {} }

  /* ---- Coin toss ---- */
  var toss = document.getElementById('toss');
  if (toss && !toss.hidden) {
    var coin = document.getElementById('coin'), btn = document.getElementById('tossBtn'),
        pick = document.getElementById('tossPick'), res = document.getElementById('tossRes'),
        serve = document.getElementById('optServe'), recv = document.getElementById('optRecv');
    var close = function () {
      toss.classList.add('is-out');
      document.documentElement.classList.remove('tossing');
      var t = document.querySelectorAll('.split-text');
      t.forEach(function (s) { s.classList.remove('go'); });
      setTimeout(function () { t.forEach(function (s) { s.classList.add('go'); }); }, 120);
      setTimeout(function () { toss.hidden = true; }, 650);
    };
    btn.addEventListener('click', function () {
      btn.disabled = true;
      var heads = Math.random() < 0.5;
      var turns = 5 * 360 + (heads ? 0 : 180);
      toss.classList.add('is-flipping');
      coin.classList.add('flipping');
      coin.style.transition = reduce ? 'none' : 'transform 1.6s cubic-bezier(.3,.7,.3,1)';
      requestAnimationFrame(function () { coin.style.transform = 'rotateY(' + turns + 'deg)'; });
      setTimeout(function () {
        btn.hidden = true;
        toss.classList.add('picked');
        res.textContent = heads ? 'Heads · the coin says serve' : 'Shuttle side · the coin says receive';
        (heads ? serve : recv).classList.add('is-pick');
        pick.hidden = false;
        (heads ? serve : recv).focus({ preventScroll: true });
      }, reduce ? 50 : 1700);
    });
    serve.addEventListener('click', function () { remember('serve'); close(); });
    recv.addEventListener('click', function () { remember('receive'); });
    document.getElementById('tossSkip').addEventListener('click', function (e) { e.preventDefault(); remember('skip'); close(); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && !toss.hidden && !toss.classList.contains('is-out')) { remember('skip'); close(); } });
  }

  /* ---- Challenge review ---- */
  var rv = document.getElementById('review');
  if (!rv) return;
  var claimEl = rv.querySelector('.rv-claim b'), imgs = rv.querySelector('.rv-imgs'), note = rv.querySelector('.rv-note'), last = null;
  function openRv(b) {
    last = b;
    claimEl.textContent = b.dataset.claim;
    note.textContent = b.dataset.note || '';
    imgs.innerHTML = '';
    b.dataset.ev.split('|').forEach(function (pair) {
      var p = pair.split('::');
      var f = document.createElement('figure');
      var i = document.createElement('img'); i.src = p[0]; i.alt = p[1] || 'Evidence photo'; i.loading = 'lazy';
      var c = document.createElement('figcaption'); c.textContent = p[1] || '';
      f.appendChild(i); f.appendChild(c); imgs.appendChild(f);
    });
    rv.classList.remove('play'); rv.hidden = false; void rv.offsetWidth; rv.classList.add('play');
    document.documentElement.style.overflow = 'hidden';
    rv.querySelector('.rv-close').focus({ preventScroll: true });
  }
  function closeRv() { rv.hidden = true; rv.classList.remove('play'); document.documentElement.style.overflow = ''; if (last) last.focus({ preventScroll: true }); }
  document.querySelectorAll('.chal[data-ev]').forEach(function (b) {
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openRv(b); });
  });
  rv.querySelector('.rv-close').addEventListener('click', closeRv);
  rv.addEventListener('click', function (e) { if (e.target === rv) closeRv(); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && !rv.hidden) closeRv(); });
})();

/* Hiring switch */
(function () {
  var box = document.querySelector('.hire'); if (!box) return;
  var tabs = box.querySelectorAll('.hire-tabs button'), panels = box.querySelectorAll('.hire-panel');
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      var r = t.getAttribute('data-role');
      tabs.forEach(function (b) { var on = b === t; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
      panels.forEach(function (p) { var on = p.getAttribute('data-role') === r; p.classList.toggle('is-on', on); p.hidden = !on; });
    });
  });
})();
