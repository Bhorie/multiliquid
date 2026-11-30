{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const hasGsap = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';
if (reduced || !hasGsap) document.documentElement.classList.add('reduced');

/* ---------- static content ---------- */
const track = $('.marquee-track');
const assets = track.dataset.assets.split(',');
// drop official logo files into assets/tokens/<TICKER>.svg and list them here
const logos = {USDC: 'assets/tokens/USDC.svg', ...Object.fromEntries('USDS,sUSDS,TSY,VBILL,ULTRA,WTGXX,BENJI,USTB,USCC,AA_FalconX,JTRSY,JAAA,ACRED'.split(',').map(a => [a, `assets/tokens/${a}.webp`]))};
const mark = a => logos[a] ? `<img src="${logos[a]}" alt="" width="22" height="22">` : `<span class="mono-coin" aria-hidden="true">${(w => (w[0] + w[w.length - 1]).toUpperCase())(a.replace(/[^A-Za-z]/g, ''))}</span>`;
const pills = assets.map(a => `<span class="asset">${mark(a)}${a}</span>`).join('');
track.innerHTML = pills + pills.replace(/class="asset"/g, 'class="asset" aria-hidden="true"');

$$('.meter').forEach(m => {
  const l = +m.dataset.l;
  m.innerHTML = Array.from({length: 5}, (_, i) => `<i data-on="${i < l ? 1 : 0}"></i>`).join('');
  m.setAttribute('aria-label', `${l} of 5`);
});

/* ---------- interactions that work without motion ---------- */
// integration tracks
const tracks = $$('.track');
const setTrack = i => tracks.forEach((t, j) => { t.classList.toggle('is-active', i === j); t.setAttribute('aria-selected', i === j); });
tracks.forEach((t, i) => { t.addEventListener('click', () => setTrack(i)); if (fine) t.addEventListener('mouseenter', () => setTrack(i)); });
$$('[data-track]').forEach(a => a.addEventListener('click', () => setTrack(+a.dataset.track)));

// settlement timeline tabs
const steps = [
  ['Description:', 'The receiving wallet is checked against the issuer allowlist before the swap can execute.', 'Contract Address:', '0x5c69bEe701ef814a2B6a3EDD4B1652CB9cc5aA6f (Multiliquid Router)'],
  ['Description:', 'The order is priced against the fund’s latest NAV from the pricing oracle, so both legs trade at fair value.', 'Reference price:', '1 WTGXX = 1 TSY · at NAV'],
  ['Description:', 'Fund units and stablecoins are bundled into one transaction. Liquidity is drawn from the best-priced source.', 'Route:', 'Unified liquidity routing · capital provider pool'],
  ['Description:', 'The transaction finalises on-chain at T+0. If either leg fails, nothing moves.', 'Finality:', 'Atomic · T+0 · Ethereum']
];
const tabs = $$('.tab'), d1 = $('[data-d1]'), d2 = $('[data-d2]'), k2 = $('[data-k2]'), det = $('.details');
const setStep = i => {
  tabs.forEach((t, j) => { t.classList.toggle('is-active', i === j); t.setAttribute('aria-selected', i === j); });
  const swap = () => { d1.textContent = steps[i][1]; k2.textContent = steps[i][2]; d2.textContent = steps[i][3]; };
  if (hasGsap && !reduced) gsap.timeline().to(det, {autoAlpha: 0, y: 6, duration: .18, ease: 'power2.in'}).add(swap).to(det, {autoAlpha: 1, y: 0, duration: .4, ease: 'power3.out'});
  else swap();
};
tabs.forEach((t, i) => t.addEventListener('click', () => { setStep(i); clearInterval(tabTimer); }));
let tabTimer = null, stepIdx = 0;

// copy hash
$('[data-copy]').addEventListener('click', async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText($('[data-hash]').textContent); b.classList.add('ok'); b.setAttribute('aria-label', 'Copied'); setTimeout(() => b.classList.remove('ok'), 1600); } catch (err) {}
});

// feature cards: hover moves the active state
const feats = $$('.feature');
feats.forEach(f => f.addEventListener('mouseenter', () => feats.forEach(g => g.classList.toggle('is-active', g === f))));

// form (no backend in this preview)
const form = $('.form');
form.addEventListener('submit', e => {
  e.preventDefault();
  let ok = true;
  $$('[required]', form).forEach(inp => {
    const bad = !inp.value.trim() || (inp.type === 'email' && !/^\S+@\S+\.\S+$/.test(inp.value));
    inp.classList.toggle('invalid', bad); if (bad) ok = false;
  });
  $('.form-note').textContent = ok ? 'Thanks. This preview does not send messages yet; the live site will route this to the institutional team.' : 'Please fill in your name, a valid work email and company.';
});

// menu
const menuBtn = $('.menu-btn'), menu = $('#menu');
const toggleMenu = open => {
  menu.classList.toggle('is-open', open); menu.setAttribute('aria-hidden', !open);
  menuBtn.setAttribute('aria-expanded', open); menuBtn.querySelector('span').textContent = open ? 'Close' : 'Menu';
  document.body.classList.toggle('menu-open', open);
  if (lenis) open ? lenis.stop() : lenis.start();
};
menuBtn.addEventListener('click', () => toggleMenu(!menu.classList.contains('is-open')));
$$('a', menu).forEach(a => a.addEventListener('click', () => toggleMenu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape') toggleMenu(false); });

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!reduced && hasGsap && typeof Lenis !== 'undefined') {
  lenis = new Lenis({duration: 1.15, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true});
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const id = a.getAttribute('href'); if (id.length < 2) { e.preventDefault(); return; }
  const el = $(id); if (!el) return;
  e.preventDefault();
  lenis ? lenis.scrollTo(el, {offset: -80, duration: 1.4}) : el.scrollIntoView({behavior: reduced ? 'auto' : 'smooth'});
}));

/* ---------- header behaviour ---------- */
const head = $('.site-head');
let lastY = 0;
const onScroll = y => {
  head.classList.toggle('is-compact', y > 60);
  if (!document.body.classList.contains('menu-open')) head.classList.toggle('is-hidden', y > lastY && y > 500);
  lastY = y;
};
lenis ? lenis.on('scroll', e => onScroll(e.scroll)) : addEventListener('scroll', () => onScroll(scrollY), {passive: true});

/* ---------- no motion: show everything and stop ---------- */
if (reduced || !hasGsap) {
  document.body.classList.remove('is-loading');
  $$('.scene').forEach(sv => sv.pauseAnimations && sv.pauseAnimations());
  $$('.meter i').forEach(i => i.classList.toggle('on', i.dataset.on === '1'));
} else {
  gsap.registerPlugin(ScrollTrigger);

  /* split helper: words inside masks */
  const split = el => {
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(w => {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.append(' '); return; }
            const o = document.createElement('span'); o.className = 'split-word';
            const i = document.createElement('span'); i.textContent = w; o.append(i); frag.append(o);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
    const words = $$('.split-word>span', el);
    if (el.classList.contains('grad')) {
      // keep one continuous gradient across all words
      const paint = () => {
        const r = el.getBoundingClientRect();
        words.forEach(w => {
          const o = w.parentNode.getBoundingClientRect();
          w.style.backgroundImage = 'linear-gradient(120deg,#fff 30%,#9a9a9a 110%)';
          w.style.backgroundSize = `${r.width}px ${r.height}px`;
          w.style.backgroundPosition = `${r.left - o.left}px ${r.top - o.top}px`;
          w.style.backgroundRepeat = 'no-repeat';
        });
      };
      paint(); gradPainters.push(paint);
    }
    return words;
  };
  const gradPainters = [];
  ScrollTrigger.addEventListener('refresh', () => gradPainters.forEach(f => f()));

  /* initial states */
  gsap.set('.hero-title .line>span', {yPercent: 110});
  gsap.set(['.hero-sub', '.hero-btns', '.feedback', '.scroll-cue'], {autoAlpha: 0, y: 20});
  gsap.set('.site-head', {autoAlpha: 0, y: -20});
  gsap.set('.hero-layer', {yPercent: 18, autoAlpha: 0, scale: .94});
  gsap.set('.hero-bg', {scale: 1.12, autoAlpha: 0});

  /* loader: real image progress, never shorter than ~1.2s */
  const imgs = $$('img').filter(i => i.loading !== 'lazy');
  let loaded = 0; const total = imgs.length || 1;
  const prog = {v: 0}, countEl = $('[data-count]'), bar = $('.loader-bar i');
  const render = () => { countEl.textContent = String(Math.round(prog.v)).padStart(3, '0'); bar.style.transform = `scaleX(${prog.v / 100})`; };
  const target = () => (loaded / total) * 100;
  const chase = gsap.to(prog, {v: 90, duration: 1.2, ease: 'power2.out', onUpdate: render});
  let done = false;
  const finish = () => {
    if (done) return; done = true; chase.kill();
    gsap.to(prog, {v: 100, duration: .45, ease: 'power2.out', onUpdate: render, onComplete: intro});
  };
  imgs.forEach(i => { if (i.complete) loaded++; else i.addEventListener('load', () => { loaded++; if (loaded >= total && chase.progress() > .6) finish(); }, {once: true}); });
  chase.eventCallback('onComplete', () => { if (loaded >= total) finish(); });
  setTimeout(finish, 4500);
  if (loaded >= total) gsap.delayedCall(1.2, finish);

  function intro() {
    document.body.classList.remove('is-loading');
    const tl = gsap.timeline({defaults: {ease: 'expo.out'}});
    tl.to('.loader-logo, .loader-count, .loader-bar', {autoAlpha: 0, y: -12, duration: .5, stagger: .05, ease: 'power2.in'})
      .to('.loader', {clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut'}, '-=.1')
      .set('.loader', {display: 'none'})
      .to('.hero-bg', {scale: 1, autoAlpha: 1, duration: 2.2}, '<.15')
      .to('.hero-layer', {yPercent: 0, autoAlpha: 1, scale: 1, duration: 2.2, stagger: .12, onComplete: heroLoop}, '<.2')
      .to('.hero-title .line>span', {yPercent: 0, duration: 1.4, stagger: .12}, '<.2')
      .to('.hero-sub', {autoAlpha: 1, y: 0, duration: 1.2}, '<.45')
      .to('.hero-btns', {autoAlpha: 1, y: 0, duration: 1.2}, '<.1')
      .to('.site-head', {autoAlpha: 1, y: 0, duration: 1.2}, '<')
      .to(['.feedback', '.scroll-cue'], {autoAlpha: 1, y: 0, duration: 1}, '<.2')
      .add(() => ScrollTrigger.refresh());
  }
  gsap.set('.loader', {clipPath: 'inset(0 0 0% 0)'});

  /* hero: constant float, each coin on its own rhythm */
  const heroLoops = [];
  function heroLoop() {
    if (heroLoops.length) return;
    heroLoops.push(
      gsap.to('.hero-coin-l', {y: -16, rotation: -1.4, duration: 5.5, ease: 'sine.inOut', yoyo: true, repeat: -1}),
      gsap.to('.hero-coin-r', {y: -12, rotation: 1.2, duration: 6.5, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: .8}),
      gsap.to('.hero-arc', {autoAlpha: .45, duration: 2.8, ease: 'sine.inOut', yoyo: true, repeat: -1}),
      gsap.to('.hero-bg', {autoAlpha: .82, duration: 4, ease: 'sine.inOut', yoyo: true, repeat: -1})
    );
    ScrollTrigger.create({trigger: '.hero', start: 'top top', end: 'bottom top', onToggle: s => heroLoops.forEach(t => s.isActive ? t.play() : t.pause())});
  }
  /* hero scroll parallax: coins at different depths */
  gsap.timeline({scrollTrigger: {trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true}})
    .to('.hl-l', {yPercent: -10, scale: 1.06, ease: 'none'}, 0)
    .to('.hl-r', {yPercent: -18, scale: 1.1, ease: 'none'}, 0)
    .to('.hl-arc', {yPercent: -6, ease: 'none'}, 0)
    .to('.hero-bg', {yPercent: 10, ease: 'none'}, 0)
    .to('.hero-copy', {yPercent: -30, autoAlpha: 0, ease: 'none'}, 0);

  /* hero pointer drift */
  if (fine) {
    const lx = gsap.quickTo('.hl-l', 'x', {duration: 1.2, ease: 'power3.out'});
    const rx = gsap.quickTo('.hl-r', 'x', {duration: 1.4, ease: 'power3.out'});
    const ax = gsap.quickTo('.hl-arc', 'x', {duration: 1.6, ease: 'power3.out'});
    const bx = gsap.quickTo('.hero-bg', 'x', {duration: 1.8, ease: 'power3.out'});
    $('.hero').addEventListener('pointermove', e => {
      const nx = e.clientX / innerWidth - .5;
      lx(nx * -46); rx(nx * -28); ax(nx * -14); bx(nx * 14);
    });
  }

  /* split headings */
  $$('[data-split]').forEach(el => {
    const words = split(el);
    gsap.from(words, {yPercent: 115, duration: 1.2, ease: 'expo.out', stagger: .035,
      scrollTrigger: {trigger: el, start: 'top 85%', once: true}});
  });
  $$('[data-fade]').forEach(el => gsap.from(el, {autoAlpha: 0, y: 24, duration: 1.1, ease: 'expo.out', scrollTrigger: {trigger: el, start: 'top 88%', once: true}}));
  $$('[data-reveal]').forEach(el => gsap.from(el, {autoAlpha: 0, y: 60, scale: .97, duration: 1.4, ease: 'expo.out', scrollTrigger: {trigger: el, start: 'top 85%', once: true}}));
  $$('[data-stagger]').forEach(el => gsap.from(el.children, {autoAlpha: 0, y: 40, duration: 1.1, ease: 'expo.out', stagger: .08, scrollTrigger: {trigger: el, start: 'top 88%', once: true}}));

  /* micro panels: each card scrolls in whole, its scene drifts inside */
  const panels = $$('.panel');
  panels.forEach(p => {
    gsap.from(p, {autoAlpha: 0, y: 70, duration: 1.3, ease: 'expo.out', scrollTrigger: {trigger: p, start: 'top 88%', once: true}});
    gsap.fromTo($('.stage', p), {yPercent: 4, scale: 1.08}, {yPercent: -4, scale: 1, ease: 'none', scrollTrigger: {trigger: p, start: 'top bottom', end: 'bottom top', scrub: true}});
    ScrollTrigger.create({trigger: p, start: 'top 60%', end: 'bottom 40%', onToggle: st => { if (st.isActive) panels.forEach(q => q.classList.toggle('is-active', q === p)); }});
  });

  /* scene loops only run while their scene is on screen */
  const whileVisible = (el, tl) => {
    tl.pause();
    ScrollTrigger.create({trigger: el, start: 'top bottom', end: 'bottom top', onToggle: st => {
      st.isActive ? tl.play() : tl.pause();
      const sv = el.closest('svg') || el; if (sv.pauseAnimations) st.isActive ? sv.unpauseAnimations() : sv.pauseAnimations();
    }});
  };

  /* 01 connect: pulses run the cables (SMIL), coin floats, pills pop in */
  const sc = $('.scene-connect');
  whileVisible(sc, gsap.timeline({repeat: -1, yoyo: true}).to('.c-coin', {y: -5, rotation: 1.5, svgOrigin: '414 210', duration: 2.6, ease: 'sine.inOut'}));
  gsap.from('.c-pills', {autoAlpha: 0, y: 10, duration: 1, ease: 'expo.out', scrollTrigger: {trigger: sc, start: 'top 75%', once: true}});

  /* 02 route: layers settle into a stack on scroll, then an order drops through them on loop */
  const sr = $('.scene-route');
  const panes = $$('.pane', sr);
  gsap.fromTo(panes, {y: i => [36, 12, -12, -36][i], autoAlpha: .35}, {y: 0, autoAlpha: 1, ease: 'none', scrollTrigger: {trigger: sr, start: 'top 95%', end: 'center 55%', scrub: true}});
  const pills = $$('.pill', sr);
  gsap.set(pills, {autoAlpha: .45});
  gsap.from(pills, {x: 24, autoAlpha: 0, duration: 1, stagger: .12, ease: 'expo.out', scrollTrigger: {trigger: sr, start: 'top 70%', once: true}});
  const drop = $('.drop', sr);
  const rtl = gsap.timeline({repeat: -1, repeatDelay: .9});
  rtl.set(drop, {attr: {cy: 20}, autoAlpha: 0}).set(pills, {autoAlpha: .45})
     .to(drop, {autoAlpha: 1, duration: .25})
     .to(drop, {attr: {cy: 286}, duration: 2.6, ease: 'power1.in'}, '<');
  [.15, .31, .48].forEach((f, i) => rtl.to(pills[i], {autoAlpha: 1, duration: .25, yoyo: true, repeat: 1, repeatDelay: .35}, .25 + 2.6 * f));
  rtl.to(pills[3], {autoAlpha: 1, duration: .3}, 2.75).to(drop, {autoAlpha: 0, attr: {r: 9}, duration: .5}, 2.8).set(drop, {attr: {r: 4}}).to({}, {duration: 1.2});
  whileVisible(sr, rtl);

  /* 03 settle: escalator treads move, centre coin rides, side coins breathe */
  const ss = $('.scene-settle');
  const tr = $('.treads', ss); const [stx, sty] = tr.dataset.step.split(',').map(Number);
  const stl = gsap.timeline();
  stl.to(tr, {x: stx, y: sty, duration: 1.1, ease: 'none', repeat: -1}, 0)
     .to('.coin-main', {y: -6, duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1}, 0)
     .to('.coin-side.l', {autoAlpha: .55, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1}, 0)
     .to('.coin-side.r', {autoAlpha: .55, duration: 3.1, ease: 'sine.inOut', yoyo: true, repeat: -1}, .8);
  whileVisible(ss, stl);

  /* panel copy lines rise */
  panels.forEach(p => gsap.from($$('.tag, .h3, .body, .row-cta', p), {autoAlpha: 0, y: 28, duration: 1.1, stagger: .08, ease: 'expo.out', scrollTrigger: {trigger: p, start: 'top 75%', once: true}}));

  /* tracks: list items in, then auto-cycle the timeline while in view */
  gsap.from('.track', {autoAlpha: 0, x: -40, duration: 1.2, stagger: .1, ease: 'expo.out', scrollTrigger: {trigger: '.track-list', start: 'top 85%', once: true}});
  ScrollTrigger.create({trigger: '.settle', start: 'top 70%', end: 'bottom top',
    onToggle: s => {
      clearInterval(tabTimer);
      if (s.isActive) tabTimer = setInterval(() => { stepIdx = (stepIdx + 1) % 4; setStep(stepIdx); }, 3600);
    }});
  tabs.forEach((t, i) => t.addEventListener('click', () => { stepIdx = i; }));
  gsap.from('.globe img', {scale: 1.25, autoAlpha: 0, duration: 1.8, ease: 'expo.out', scrollTrigger: {trigger: '.settle', start: 'top 75%', once: true}});

  /* number tick */
  $$('[data-num]').forEach(el => {
    const n = {v: 0}, to = +el.dataset.num;
    gsap.to(n, {v: to, duration: 1.6, ease: 'expo.out', onUpdate: () => el.textContent = Math.round(n.v).toLocaleString('en-US'), scrollTrigger: {trigger: el, start: 'top 90%', once: true}});
  });
  $$('[data-count-to]').forEach(el => {
    const n = {v: 0}, to = +el.dataset.countTo;
    gsap.to(n, {v: to, duration: 1.8, ease: 'expo.out', onUpdate: () => el.textContent = `${el.dataset.prefix}${Math.round(n.v)}${el.dataset.suffix}`, scrollTrigger: {trigger: el, start: 'top 92%', once: true}});
  });

  /* routing: connectors draw, core rises, meters fill */
  $$('.connector .line').forEach(l => gsap.from(l, {scaleY: 0, ease: 'none', scrollTrigger: {trigger: l, start: 'top 90%', end: 'bottom 60%', scrub: true}}));
  gsap.from('.core', {y: 80, scale: .96, autoAlpha: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: {trigger: '.core', start: 'top 85%', once: true}});
  gsap.fromTo('.routing-wave', {xPercent: -50, yPercent: -10, rotation: -3}, {xPercent: -50, yPercent: 12, rotation: 2, ease: 'none', scrollTrigger: {trigger: '.routing', start: 'top bottom', end: 'bottom top', scrub: true}});
  ScrollTrigger.create({trigger: '.features', start: 'top 75%', once: true, onEnter: () => {
    $$('.meter').forEach((m, k) => $$('i', m).forEach((i, j) => { if (i.dataset.on === '1') gsap.delayedCall(.25 + k * .05 + j * .08, () => i.classList.add('on')); }));
  }});

  /* marquee: constant drift, speeds up with scroll velocity */
  const mq = gsap.to(track, {xPercent: -50, duration: 38, ease: 'none', repeat: -1});
  $('.marquee').addEventListener('mouseenter', () => gsap.to(mq, {timeScale: .2, duration: .6}));
  $('.marquee').addEventListener('mouseleave', () => gsap.to(mq, {timeScale: 1, duration: .6}));
  if (lenis) lenis.on('scroll', e => { const v = Math.min(Math.abs(e.velocity) / 8, 4); gsap.to(mq, {timeScale: 1 + v, duration: .3, overwrite: true}); gsap.to(mq, {timeScale: 1, duration: 1.2, delay: .3}); });

  /* cta */
  gsap.from('.cta-card', {y: 80, autoAlpha: 0, scale: .96, duration: 1.6, ease: 'expo.out', scrollTrigger: {trigger: '.cta-card', start: 'top 85%', once: true}});
  gsap.set('.cta-lens', {xPercent: -50, yPercent: -55, x: 0, y: 0});
  gsap.from('.cta-lens', {scaleX: .4, autoAlpha: 0, duration: 2, ease: 'expo.out', scrollTrigger: {trigger: '.cta-card', start: 'top 80%', once: true}});
  whileVisible($('.cta-card'), gsap.timeline({repeat: -1, yoyo: true}).to('.cta-lens', {scaleX: 1.08, autoAlpha: .8, duration: 3.2, ease: 'sine.inOut'}));

  /* footer wordmark letters */
  const wm = $('.wordmark');
  wm.innerHTML = wm.textContent.split('').map(c => `<span>${c}</span>`).join('');
  gsap.from($$('span', wm), {yPercent: 100, ease: 'none', stagger: .05, scrollTrigger: {trigger: '.foot', start: 'top 85%', end: 'bottom bottom', scrub: true}});

  /* magnetic buttons + cursor */
  if (fine) {
    $$('.magnet').forEach(b => {
      const x = gsap.quickTo(b, 'x', {duration: .6, ease: 'power3.out'}), y = gsap.quickTo(b, 'y', {duration: .6, ease: 'power3.out'});
      b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * .25); y((e.clientY - r.top - r.height / 2) * .35); });
      b.addEventListener('pointerleave', () => { x(0); y(0); });
    });
    const cur = $('.cursor');
    const mx = gsap.quickTo(cur, 'x', {duration: .35, ease: 'power3.out'}), my = gsap.quickTo(cur, 'y', {duration: .35, ease: 'power3.out'});
    addEventListener('pointermove', e => { cur.classList.add('is-on'); mx(e.clientX); my(e.clientY); });
    document.addEventListener('pointerleave', () => cur.classList.remove('is-on'));
    document.addEventListener('pointerover', e => cur.classList.toggle('is-big', !!e.target.closest('a,button,input,textarea,.track,.feature')));
  }

  /* keep triggers right after fonts and lazy images settle */
  document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
  $$('img[loading="lazy"]').forEach(i => i.addEventListener('load', () => ScrollTrigger.refresh(), {once: true}));
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => ScrollTrigger.refresh(), 200); });
}
}
