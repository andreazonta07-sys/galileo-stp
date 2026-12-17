/* Galileo STP — animazioni e comandi.
   Senza GSAP (o con "riduci movimento") la pagina resta nello stato finale e funziona lo stesso. */
(function () {
  'use strict';

  var root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var anim = !REDUCED && !!(window.gsap && window.ScrollTrigger && window.CustomEase);
  var lenis = null;

  if (anim) {
    root.classList.add('anim');
    gsap.registerPlugin(ScrollTrigger, CustomEase);
    CustomEase.create('spira', 'M0,0 C0.12,0.82 0.28,1 1,1');   /* entrate */
    CustomEase.create('flusso', 'M0,0 C0.62,0 0.18,1 1,1');     /* passaggi */
    CustomEase.create('scatto', 'M0,0 C0.3,1.3 0.6,1 1,1');     /* comandi */
  }

  /* ================= la spirale come forma a spessore variabile ================= */
  var LINE = window.SPIRAL || [];
  function spiralShape(p, wf) {
    var N = LINE.length;
    if (!N || p <= 0) return '';
    var n = Math.min(1, p) * (N - 1), last = Math.floor(n), f = n - last;
    var left = [], right = [];
    function add(x, y, w, i) {
      var a = LINE[Math.max(0, i - 1)], b = LINE[Math.min(N - 1, i + 1)];
      var tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
      var nx = -ty / l * w * (wf || 1) / 2, ny = tx / l * w * (wf || 1) / 2;
      left.push((x + nx).toFixed(1) + ' ' + (y + ny).toFixed(1));
      right.push((x - nx).toFixed(1) + ' ' + (y - ny).toFixed(1));
    }
    for (var i = 0; i <= last; i++) add(LINE[i][0], LINE[i][1], LINE[i][2], i);
    if (f > 0 && last < N - 1) {
      var a = LINE[last], b = LINE[last + 1];
      add(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, last + 1);
    }
    if (left.length < 2) return '';
    return 'M' + left.join('L') + 'L' + right.reverse().join('L') + 'Z';
  }

  var exactSpiral = $('.brand-logo .lg-spiral').getAttribute('d');
  var exactWord = $('.brand-logo .lg-word').getAttribute('d');

  $$('.mini-spiral').forEach(function (svg) {
    var ghost = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    ghost.setAttribute('d', spiralShape(1));
    ghost.setAttribute('style', 'fill:#d8e2d0');
    svg.insertBefore(ghost, svg.firstChild);
    svg.lastElementChild.setAttribute('d', spiralShape(+svg.dataset.p));
  });
  $('.srv-index .ghost').setAttribute('d', spiralShape(1));
  var indexFill = $('.srv-index .fill');
  var index = { p: .2 };
  function drawIndex() { indexFill.setAttribute('d', spiralShape(index.p)); }
  drawIndex();

  /* isoterme di sfondo nei contatti */
  var bg = $('.bg-spiral');
  bg.innerHTML = '';
  var contours = [.14, .38, .64, .92, 1.22, 1.56].map(function (wf) {
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', spiralShape(1, wf));
    bg.appendChild(p);
    return p;
  });

  /* ================= scorrimento ================= */
  if (anim && window.Lenis) {
    lenis = new Lenis({ lerp: .09, wheelMultiplier: .9 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }
  function scrollToY(y) {
    if (lenis) lenis.scrollTo(y, { duration: 1.2, easing: gsap.parseEase('flusso'), force: true });
    else window.scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
  }

  /* ================= video: girano solo quando si vedono ================= */
  var section = $('#servizi');
  var videos = $$('video[data-auto]');
  var seen = new Set();
  function syncVideos() {
    videos.forEach(function (v) {
      var a = v.closest('.srv');
      var on = !REDUCED && seen.has(v) && (!a || !section.classList.contains('pinned') || a.classList.contains('on'));
      if (on) { v.muted = true; var p = v.play(); if (p) p.catch(function () {}); }
      else v.pause();
    });
  }
  var vio = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
    syncVideos();
  });
  videos.forEach(function (v) { vio.observe(v); });
  /* con "riduci movimento" i video restano sul poster */
  if (REDUCED) videos.forEach(function (v) { v.removeAttribute('autoplay'); v.pause(); v.load(); });

  /* ================= testata ================= */
  var header = $('.top');
  var lastY = window.scrollY, menuOpen = false;
  function onScroll() {
    var y = window.scrollY;
    header.classList.toggle('solid', !menuOpen && y > innerHeight * .75);
    if (Math.abs(y - lastY) > 6) {
      header.classList.toggle('gone', !menuOpen && y > lastY && y > 260);
      lastY = y;
    }
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* menu a tendina (desktop) */
  var drop = $('.drop'), dropMenu = $('.drop-menu'), toggle = $('.drop-toggle'), dropTimer = 0;
  function dropSet(open) {
    clearTimeout(dropTimer);
    var was = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', open);
    if (!anim || was === open) return;
    gsap.to(dropMenu, { autoAlpha: open ? 1 : 0, scaleY: open ? 1 : .7, duration: open ? .45 : .28, ease: open ? 'scatto' : 'flusso', overwrite: true });
    if (open) gsap.fromTo(dropMenu.children, { rotation: -4, x: -10, transformOrigin: '0% 100%' }, { rotation: 0, x: 0, duration: .45, stagger: .04, ease: 'spira', overwrite: true });
  }
  if (anim) gsap.set(dropMenu, { scaleY: .7, transformOrigin: '50% 0%' });
  drop.addEventListener('mouseenter', function () { dropSet(true); });
  drop.addEventListener('mouseleave', function () { dropTimer = setTimeout(function () { dropSet(false); }, 150); });
  drop.addEventListener('focusin', function () { dropSet(true); });
  drop.addEventListener('focusout', function (e) { if (!drop.contains(e.relatedTarget)) dropSet(false); });

  /* menu a tutto schermo (telefono): si apre con la forma della spirale */
  var menu = $('#mmenu'), burger = $('.burger'), clip = $('#menuclip-path');
  var menuState = { k: 0 }, menuTl = null;
  function menuClip() {
    var r = burger.getBoundingClientRect();
    var bx = r.left + r.width / 2, by = r.top + r.height / 2;
    var far = Math.hypot(Math.max(bx, innerWidth - bx), Math.max(by, innerHeight - by));
    var s = Math.exp(Math.log(.02) + (Math.log(far / 30 * 1.1) - Math.log(.02)) * menuState.k);
    clip.setAttribute('transform', 'translate(' + bx + ' ' + by + ') rotate(' + (-90 * (1 - menuState.k)) + ') scale(' + s + ') translate(-248.5 -141)');
  }
  function setMenu(open, instant) {
    if (open === menuOpen) return;
    menuOpen = open;
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Chiudi il menu' : 'Apri il menu');
    menu.setAttribute('aria-hidden', !open);
    menu.inert = !open;
    header.classList.toggle('menu-open', open);
    header.classList.remove('gone');
    root.style.overflow = open ? 'hidden' : '';
    if (lenis) lenis[open ? 'stop' : 'start']();
    onScroll();
    if (menuTl) menuTl.kill();
    if (!anim || instant) { menu.style.visibility = open ? 'visible' : 'hidden'; menu.style.clipPath = 'none'; menuState.k = open ? 1 : 0; return; }
    menu.style.visibility = 'visible';
    menu.style.clipPath = 'url(#menuclip)';
    menuClip();
    menuTl = gsap.timeline({
      onComplete: function () {
        if (menuOpen) menu.style.clipPath = 'none';
        else menu.style.visibility = 'hidden';
      }
    });
    menuTl.to(menuState, { k: open ? 1 : 0, duration: open ? .8 : .5, ease: 'flusso', onUpdate: menuClip }, 0);
    if (open) menuTl.fromTo($$('a', menu), { rotation: -6, x: -16, autoAlpha: 0, transformOrigin: '0% 100%' }, { rotation: 0, x: 0, autoAlpha: 1, duration: .7, stagger: .035, ease: 'spira' }, .2);
  }
  burger.addEventListener('click', function () { setMenu(!menuOpen); });
  matchMedia('(min-width: 900px)').addEventListener('change', function (e) { if (e.matches) setMenu(false, true); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') { setMenu(false); dropSet(false); } });

  /* ================= servizi ================= */
  var articles = $$('.srv'), pinST = null, current = 0;
  var tabs = document.createElement('div');
  tabs.className = 'srv-tabs';
  ['Impianti', 'CasaClima', 'Diagnosi', 'Certificazione', 'Geotermia'].forEach(function (n, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = n;
    b.setAttribute('aria-current', i === 0);
    b.addEventListener('click', function () { jumpService(i); });
    tabs.appendChild(b);
  });
  $('.srv-head').after(tabs);
  $$('.srv-num').forEach(function (n) { n.innerHTML = '<span style="display:block">' + n.textContent + '</span>'; });

  /* salendo la testata ricompare: si lascia lo spazio perché non copra il titolo */
  function yOf(el, margin) {
    var y = el.getBoundingClientRect().top + window.scrollY;
    return y - (y < window.scrollY ? margin : 0);
  }
  function jumpService(i) {
    if (pinST) scrollToY(Math.ceil(pinST.start + i / 4 * (pinST.end - pinST.start)));
    else scrollToY(yOf(articles[i], header.offsetHeight + 12) - 12);
  }

  /* telefono: il testo di ogni servizio deve stare nello spazio sotto le foto, si rimpicciolisce finché ci sta */
  function fitText() {
    if (!section.classList.contains('m')) return;
    articles.forEach(function (a) {
      var t = $('.srv-text', a), fs = Math.min(17, Math.max(14, innerWidth * .04));
      t.style.setProperty('--fs', fs + 'px');
      while (t.scrollHeight > t.clientHeight + 1 && fs > 11) { fs -= .5; t.style.setProperty('--fs', fs + 'px'); }
    });
  }

  function parts(a) {
    return { media: $$('.srv-media .media', a), text: $$('.srv-text > *:not(.srv-num):not(.mini-spiral)', a), num: $('.srv-num span', a) };
  }
  function goService(i) {
    if (i === current) return;
    var dir = i > current ? 1 : -1, prev = articles[current], next = articles[i];
    var origin = -Math.round(innerWidth * .8) + 'px 50%';
    current = i;
    articles.forEach(function (a, j) {
      a.classList.toggle('on', j === i);
      if (a !== prev && a !== next) gsap.set(a, { autoAlpha: 0 });
    });
    $$('button', tabs).forEach(function (b, j) { b.setAttribute('aria-current', j === i); });
    if (tabs.scrollWidth > tabs.clientWidth) tabs.scrollTo({ left: tabs.children[i].offsetLeft - 8, behavior: 'smooth' });
    var o = parts(prev), n = parts(next);
    gsap.to(o.text.concat(o.num), { autoAlpha: 0, x: -14, duration: .25, ease: 'flusso', overwrite: true });
    gsap.to(o.media, {
      rotation: -10 * dir, yPercent: -30 * dir, autoAlpha: 0, transformOrigin: origin, duration: .6, stagger: .06, ease: 'flusso', overwrite: true,
      onComplete: function () { if (articles[current] !== prev) gsap.set(prev, { autoAlpha: 0 }); }
    });
    gsap.set(next, { autoAlpha: 1 });
    gsap.fromTo(n.media, { rotation: 10 * dir, yPercent: 30 * dir, autoAlpha: 0, transformOrigin: origin },
      { rotation: 0, yPercent: 0, autoAlpha: 1, duration: .9, stagger: .06, delay: .12, ease: 'spira', overwrite: true });
    gsap.fromTo(n.text, { autoAlpha: 0, x: -14 }, { autoAlpha: 1, x: 0, duration: .8, stagger: .05, delay: .18, ease: 'spira', overwrite: true });
    gsap.fromTo(n.num, { autoAlpha: 1, x: 0, yPercent: 100 * dir }, { yPercent: 0, duration: .8, delay: .1, ease: 'spira', overwrite: true });
    gsap.to(index, { p: (i + 1) / 5, duration: .9, ease: 'spira', onUpdate: drawIndex, overwrite: true });
    syncVideos();
  }

  if (anim) {
    var mm = gsap.matchMedia();
    mm.add({ wide: '(min-width: 1024px) and (min-height: 620px)', phone: '(max-width: 899px) and (min-height: 520px)' }, function (ctx) {
      var phone = !!ctx.conditions.phone;
      section.classList.add('pinned');
      section.classList.toggle('m', phone);
      if (phone) { fitText(); ScrollTrigger.addEventListener('refreshInit', fitText); }
      current = 0;
      articles.forEach(function (a, j) { a.classList.toggle('on', j === 0); if (j) gsap.set(a, { autoAlpha: 0 }); });
      $$('button', tabs).forEach(function (b, j) { b.setAttribute('aria-current', j === 0); });
      index.p = .2; drawIndex();
      pinST = ScrollTrigger.create({
        trigger: '.srv-pin', start: 'top top', end: '+=400%', pin: true, anticipatePin: 1, refreshPriority: 1,
        onUpdate: function (s) { goService(Math.round(s.progress * 4)); }
      });
      syncVideos();
      return function () {
        pinST = null;
        ScrollTrigger.removeEventListener('refreshInit', fitText);
        section.classList.remove('pinned', 'm');
        articles.forEach(function (a) { $('.srv-text', a).style.removeProperty('--fs'); });
        articles.forEach(function (a) {
          var p = parts(a);
          gsap.killTweensOf(p.media.concat(p.text, p.num));
          gsap.set([a, p.num].concat(p.media, p.text), { clearProps: 'all' });
        });
        syncVideos();
      };
    });
  }

  /* puntini dei caroselli su telefono */
  $$('.srv-media').forEach(function (track) {
    var items = $$('.media', track), dots = document.createElement('div');
    dots.className = 'dots';
    dots.setAttribute('aria-hidden', 'true');
    dots.innerHTML = items.map(function (_, i) { return '<i' + (i ? '' : ' class="on"') + '></i>'; }).join('');
    track.after(dots);
    track.addEventListener('scroll', function () {
      var max = track.scrollWidth - track.clientWidth;
      var k = max > 0 ? Math.round(track.scrollLeft / max * (items.length - 1)) : 0;
      $$('i', dots).forEach(function (d, i) { d.classList.toggle('on', i === k); });
    }, { passive: true });
  });

  /* ================= collegamenti interni ================= */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href').slice(1), target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    setMenu(false);
    dropSet(false);
    var i = articles.indexOf(target);
    if (a.dataset.srv !== undefined || i > -1) jumpService(i > -1 ? i : +a.dataset.srv);
    else scrollToY(id === 'home' ? 0 : yOf(target, Math.max(0, header.offsetHeight + 16 - parseFloat(getComputedStyle(target).paddingTop))));
    if (id === 'studio' && a.classList.contains('skiplink')) { target.tabIndex = -1; target.focus({ preventScroll: true }); }
  });

  /* ================= modulo e mappa ================= */
  var form = $('#form'), msg = $('.form-msg', form);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = 0;
    $$('input, textarea', form).forEach(function (f) {
      var ok = f.type === 'checkbox' ? f.checked : f.checkValidity() && (!f.required || f.value.trim() !== '');
      f.classList.toggle('invalid', !ok);
      f.setAttribute('aria-invalid', !ok);
      if (!ok) bad++;
    });
    msg.classList.toggle('err', bad > 0);
    if (bad) { msg.textContent = 'Compila i campi evidenziati e accetta l’informativa.'; return; }
    var d = new FormData(form);
    var subject = 'Richiesta dal sito – ' + d.get('nome') + ' ' + d.get('cognome');
    var body = d.get('messaggio') + '\n\n' + d.get('nome') + ' ' + d.get('cognome') + '\n' + d.get('email') + (d.get('telefono') ? '\nTel. ' + d.get('telefono') : '');
    location.href = 'mailto:info@galileotn.it?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    msg.textContent = 'Si sta aprendo il programma di posta. Se non succede, scrivi a info@galileotn.it.';
  });

  if (!anim) { root.classList.remove('intro-pending'); return; }

  /* ================= titoli ================= */
  function split(h) {
    var words = h.textContent.trim().split(/\s+/);
    h.textContent = '';
    return words.map(function (w, i) {
      var s = document.createElement('span');
      s.className = 'w';
      s.textContent = w;
      if (i) h.appendChild(document.createTextNode(' '));
      h.appendChild(s);
      return s;
    });
  }
  var HIDDEN = { autoAlpha: 0, x: 14, y: '.35em', backgroundPosition: '100% 0%' };
  var SHOWN = { autoAlpha: 1, x: 0, y: 0, backgroundPosition: '0% 0%', duration: 1.2, stagger: .06, ease: 'spira' };

  /* ---------- ingresso della copertina ---------- */
  var heroWords = split($('#home h1'));
  var heroBits = [$('.hero-text .kicker'), $('.hero-text .lead'), $('.hero-text .btns')];
  gsap.set(heroWords, HIDDEN);
  gsap.set(heroBits, { autoAlpha: 0, x: -14 });
  var heroDone = false;
  function heroIn() {
    if (heroDone) return;
    heroDone = true;
    gsap.to(heroWords, SHOWN);
    gsap.to(heroBits, { autoAlpha: 1, x: 0, duration: .9, stagger: .12, delay: .2, ease: 'spira' });
    gsap.fromTo('.hero-video', { scale: 1.12 }, { scale: 1, duration: 2.2, ease: 'spira' });
  }

  /* ---------- comparse ---------- */
  function once(trigger, start, fn) { ScrollTrigger.create({ trigger: trigger, start: start, once: true, onEnter: fn }); }

  $$('h2.heat').forEach(function (h) {
    var w = split(h);
    gsap.set(w, HIDDEN);
    once(h, 'top 82%', function () { gsap.to(w, SHOWN); });
  });

  $$('.rise, .contact-grid > *, .lab > *, .srv-head .kicker').forEach(function (el) {
    gsap.set(el, { autoAlpha: 0, rotation: 1.5, x: -14, transformOrigin: '0% 100%' });
    once(el, 'top 86%', function () { gsap.to(el, { autoAlpha: 1, rotation: 0, x: 0, duration: .9, ease: 'spira', clearProps: 'transform' }); });
  });

  $$('.stats li').forEach(function (li, i) {
    var b = $('b', li), bar = $('i', li), from = +b.dataset.from, to = +b.dataset.to;
    var o = { v: from };
    if (b.dataset.to) b.textContent = from;
    gsap.set(bar, { scaleX: 0, transformOrigin: '0% 50%' });
    gsap.set(li, { autoAlpha: 0, x: -14 });
    once('.stats', 'top 88%', function () {
      var d = i * .12;
      gsap.to(li, { autoAlpha: 1, x: 0, duration: .9, delay: d, ease: 'spira' });
      gsap.to(bar, { scaleX: 1, duration: 1.4, delay: d, ease: 'flusso' });
      if (b.dataset.to) gsap.to(o, { v: to, duration: 1.6, delay: d, ease: 'flusso', onUpdate: function () { b.textContent = String(Math.round(o.v)); } });
    });
  });

  /* foto: lamelle frangisole che si aprono (fuori dai servizi, che hanno il loro movimento) */
  $$('.media').forEach(function (fig) {
    if (fig.closest('.srv')) return;
    var frame = $('.frame', fig), shot = frame.firstElementChild;
    var slats = document.createElement('div');
    slats.className = 'slats';
    slats.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i>';
    frame.appendChild(slats);
    gsap.set(shot, { scale: 1.12 });
    once(frame, 'top 84%', function () {
      gsap.to(slats.children, { rotationX: 90, transformOrigin: '50% 0%', duration: .8, stagger: .05, ease: 'flusso', onComplete: function () { slats.remove(); } });
      gsap.to(shot, { scale: 1, duration: 1.3, ease: 'spira' });
    });
  });

  /* lente termica sulle foto, al passaggio del mouse */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('.media .frame > img').forEach(function (img) {
      var frame = img.parentElement, lens = null;
      frame.addEventListener('pointerenter', function () {
        if (!lens) {
          lens = img.cloneNode();
          lens.className = 'lens';
          lens.alt = '';
          lens.setAttribute('aria-hidden', 'true');
          lens.loading = 'eager';
          img.after(lens);
        }
        gsap.to(lens, { '--r': '110px', duration: .45, ease: 'scatto', overwrite: 'auto' });
        gsap.to([img, lens], { scale: 1.04, duration: .9, ease: 'spira', overwrite: 'auto' });
      });
      frame.addEventListener('pointermove', function (e) {
        if (!lens) return;
        var r = lens.getBoundingClientRect();
        lens.style.setProperty('--x', (e.clientX - r.left) / r.width * 100 + '%');
        lens.style.setProperty('--y', (e.clientY - r.top) / r.height * 100 + '%');
      });
      frame.addEventListener('pointerleave', function () {
        if (!lens) return;
        gsap.to(lens, { '--r': '0px', duration: .45, ease: 'flusso', overwrite: 'auto' });
        gsap.to([img, lens], { scale: 1, duration: .9, ease: 'spira', overwrite: 'auto' });
      });
    });
  }

  /* ---------- passaggi tra le sezioni ---------- */
  function scrub(target, from, to, st) {
    to.ease = 'flusso';
    st.scrub = .6;
    to.scrollTrigger = st;
    return gsap.fromTo(target, from, to);
  }
  scrub('.hero-warm', { opacity: 0 }, { opacity: .85 }, { trigger: '.hero', start: 'top top', end: 'bottom top' });

  gsap.matchMedia().add('(min-width: 900px)', function () {
    $$('.hero-cards .media').forEach(function (c, i) {
      scrub(c, { y: 24 + i * 28 }, { y: 0 }, { trigger: '.hero-cards', start: 'top bottom', end: 'top 66%' });
    });
    scrub('.swoosh', { rotation: -3, transformOrigin: '0% 100%' }, { rotation: 0 }, { trigger: '#studio', start: 'top bottom', end: 'top 25%' });
    scrub('.studio-in', { rotation: 0, opacity: 1, transformOrigin: '0% 100%' }, { rotation: -3, opacity: .4, immediateRender: false }, { trigger: '#servizi', start: 'top 55%', end: 'top top' });
  });

  scrub('.front', { '--p': 62 }, { '--p': 10 }, { trigger: '.front', start: 'top bottom', end: 'bottom top' });
  scrub('#contatti', { backgroundColor: '#0B2A3A' }, { backgroundColor: '#ffffff' }, { trigger: '#contatti', start: 'top bottom', end: 'top 72%' });
  contours.forEach(function (p, i) {
    var len = p.getTotalLength() * 2;
    p.style.vectorEffect = 'none';
    p.style.strokeWidth = '.9px';
    gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
    scrub(p, { strokeDashoffset: len }, { strokeDashoffset: len * .5 }, { trigger: '#contatti', start: 'top ' + (90 - i * 7) + '%', end: 'center ' + (60 - i * 6) + '%' });
  });

  /* ingresso dell'analisi: scansione dal basso */
  if (window.Thermo) {
    Thermo.prepare();
    once('#thermo', 'top 60%', function () { Thermo.enter(); });
  }

  addEventListener('load', function () { ScrollTrigger.refresh(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });

  /* ================= intro "Accensione" ================= */
  function intro() {
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    var W = innerWidth, H = innerHeight;
    var el = document.createElement('div');
    el.className = 'intro';
    var wave = 'M-120 0' + new Array(12).join('q15 -10 30 0t30 0') + 'V220H-120Z';
    el.innerHTML =
      '<svg class="intro-bg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs><mask id="imask" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '">' +
      '<rect width="' + W + '" height="' + H + '" fill="#fff"/><path class="hole" d="' + exactSpiral + '" fill="#fff"/></mask></defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="#0B2A3A" mask="url(#imask)"/></svg>' +
      '<svg class="intro-logo" viewBox="0 0 396 350" aria-hidden="true"><defs>' +
      '<radialGradient id="ihalo"><stop offset="0" stop-color="#F6B04A" stop-opacity=".85"/><stop offset="1" stop-color="#F6B04A" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="ihead" gradientUnits="userSpaceOnUse" x1="182" y1="58" x2="180" y2="57"><stop offset="0" stop-color="#F6B04A"/><stop offset="1" stop-color="#95C236"/></linearGradient>' +
      '<clipPath id="iwave"><path class="wave" d="' + wave + '" transform="translate(0 362)"/></clipPath></defs>' +
      new Array(4).join('<circle class="iso" cx="178" cy="82" r="20" fill="none" stroke="#95C236" stroke-width="1.2" opacity="0"/>') +
      '<path class="draw" fill="url(#ihead)"/><path class="exact" d="' + exactSpiral + '" fill="#95C236" opacity="0"/>' +
      '<g clip-path="url(#iwave)"><path d="' + exactWord + '" fill="#fff"/></g>' +
      '<g class="spark"><circle class="halo" r="34" fill="url(#ihalo)"/><circle r="4.5" fill="#F6B04A"/></g></svg>' +
      '<p class="intro-tag">Progettazione impianti · Lavis (Trento)</p>' +
      '<div class="intro-temp" aria-hidden="true"><b>−8 °C</b><small>esterni</small><i></i></div>' +
      '<button type="button" class="intro-skip">Salta</button>';
    document.body.appendChild(el);

    var logo = $('.intro-logo', el), hole = $('.hole', el), draw = $('.draw', el), exact = $('.exact', el);
    var grad = $('#ihead', el), spark = $('.spark', el), wavePath = $('.wave', el), tag = $('.intro-tag', el);
    var temp = $('.intro-temp', el), skip = $('.intro-skip', el), headerLogo = $('.brand-logo');

    var lw = logo.getBoundingClientRect().width, lh = lw * 350 / 396;
    var left = (W - lw) / 2, top = Math.max(20, (H - lh) / 2 - 24);
    gsap.set(logo, { left: left, top: top, height: lh, transformOrigin: '0 0' });
    gsap.set(tag, { top: top + lh + 20 });
    gsap.set(headerLogo, { autoAlpha: 0 });
    root.classList.remove('intro-pending');
    if (lenis) lenis.stop();

    var s0 = lw / 396, ax = left + 248.5 * s0, ay = top + 141 * s0;
    var far = Math.hypot(Math.max(ax, W - ax), Math.max(ay, H - ay));
    var F = far / (31 * s0) * 1.1;
    var h = { k: 0 };
    function holeAt() {
      var f = Math.exp(Math.log(F) * h.k);
      hole.setAttribute('transform', 'translate(' + ax + ' ' + ay + ') rotate(' + 35 * h.k + ') scale(' + s0 * f + ') translate(-248.5 -141)');
    }
    holeAt();

    var d = { p: 0 };
    function drawAt() {
      draw.setAttribute('d', spiralShape(d.p));
      var n = d.p * (LINE.length - 1), i = Math.floor(n), k = n - i;
      var a = LINE[i], b = LINE[Math.min(LINE.length - 1, i + 1)], t = LINE[Math.max(0, i - 16)];
      var x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k;
      spark.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
      grad.setAttribute('x1', x); grad.setAttribute('y1', y);
      grad.setAttribute('x2', t[0] === x ? x - 1 : t[0]); grad.setAttribute('y2', t[1]);
    }
    drawAt();

    var tv = { v: -8 }, wv = { y: 362, x: 0 };
    var tl = gsap.timeline({
      onComplete: function () {
        gsap.set(headerLogo, { autoAlpha: 1 });
        el.remove();
        removeEventListener('keydown', onKey);
        if (lenis && !menuOpen) lenis.start();
        heroIn();
      }
    });
    tl.fromTo(spark.children, { scale: 0, autoAlpha: 0, transformOrigin: '50% 50%' }, { scale: 1, autoAlpha: 1, duration: .25, ease: 'spira' }, 0)
      .to(d, { p: 1, duration: 1.4, ease: 'flusso', onUpdate: drawAt }, .25)
      .to(spark, { opacity: 0, duration: .3 }, 1.45)
      .fromTo($$('.iso', el), { attr: { r: 20 }, opacity: .55 }, { attr: { r: function (i) { return [140, 200, 260][i]; } }, opacity: 0, duration: 1.2, stagger: .3, ease: 'spira', immediateRender: false }, .25)
      .to(tv, {
        v: 20, duration: 1.6, ease: 'flusso', onUpdate: function () {
          $('b', temp).textContent = String(Math.round(tv.v)).replace('-', '−') + ' °C';
          $('small', temp).textContent = tv.v < 10 ? 'esterni' : 'in casa';
        }
      }, .3)
      .fromTo($('i', temp), { scaleX: 0 }, { scaleX: 1, duration: 1.6, ease: 'flusso' }, .3)
      .to(exact, { opacity: 1, duration: .18 }, 1.65)
      .to(draw, { opacity: 0, duration: .18 }, 1.7)
      .to(wv, { y: 214, x: -60, duration: .75, ease: 'spira', onUpdate: function () { wavePath.setAttribute('transform', 'translate(' + wv.x + ' ' + wv.y + ')'); } }, 1.2)
      .fromTo(tag, { autoAlpha: 0, letterSpacing: '.4em' }, { autoAlpha: 1, letterSpacing: '.08em', duration: .75, ease: 'spira' }, 1.2)
      .addLabel('uscita', 1.95)
      .to(hole, { attr: { fill: '#000' }, duration: .22 }, 'uscita')
      .to(h, { k: 1, duration: 1.15, ease: 'flusso', onUpdate: holeAt }, 'uscita')
      .to([temp, tag, skip], { autoAlpha: 0, duration: .3 }, 'uscita')
      .to(logo, {
        x: function () { return headerLogo.getBoundingClientRect().left - left; },
        y: function () { return headerLogo.getBoundingClientRect().top - top; },
        scale: function () { return headerLogo.getBoundingClientRect().width / lw; },
        duration: 1, ease: 'flusso'
      }, 'uscita+=.1')
      .call(heroIn, null, 2.6);

    var skipping = false;
    function doSkip() {
      if (skipping) return;
      skipping = true;
      if (tl.time() < tl.labels.uscita) {
        tl.timeScale(5);
        tl.call(function () { tl.timeScale(1.5); }, null, 'uscita');
      } else tl.timeScale(2);
    }
    function onKey(e) { if (e.key === 'Escape') doSkip(); }
    skip.addEventListener('click', doSkip);
    addEventListener('keydown', onKey);
    gsap.fromTo(skip, { autoAlpha: 0 }, { autoAlpha: 1, duration: .3, delay: .4 });
    window.__intro = tl;
  }

  var deep = location.hash && document.getElementById(location.hash.slice(1));
  if (!location.hash) {
    try { intro(); }
    catch (err) {
      console.warn('Intro saltata:', err);
      var x = $('.intro'); if (x) x.remove();
      gsap.set('.brand-logo', { autoAlpha: 1 });
      root.classList.remove('intro-pending');
      if (lenis) lenis.start();
      heroIn();
    }
  } else {
    root.classList.remove('intro-pending');
    heroIn();
    if (deep) addEventListener('load', function () {
      ScrollTrigger.refresh();
      var i = articles.indexOf(deep);
      if (i > -1) jumpService(i);
      else window.scrollTo(0, deep.getBoundingClientRect().top + window.scrollY);
    });
  }
})();
