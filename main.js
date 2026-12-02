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
const logos = {USDC: 'assets/tokens/USDC.svg?v=5', ...Object.fromEntries('USDS,sUSDS,TSY,VBILL,ULTRA,WTGXX,BENJI,USTB,USCC,AA_FalconX,JTRSY,JAAA,ACRED'.split(',').map(a => [a, `assets/tokens/${a}.webp?v=5`]))};
const mark = a => logos[a] ? `<img src="${logos[a]}" alt="" width="22" height="22">` : `<span class="mono-coin" aria-hidden="true">${(w => (w[0] + w[w.length - 1]).toUpperCase())(a.replace(/[^A-Za-z]/g, ''))}</span>`;
const pills = assets.map(a => `<span class="asset">${mark(a)}${a}</span>`).join('');
track.innerHTML = pills + pills.replace(/class="asset"/g, 'class="asset" aria-hidden="true"');

$$('.meter').forEach(m => {
  const l = +m.dataset.l;
  m.innerHTML = Array.from({length: 5}, (_, i) => `<i data-on="${i < l ? 1 : 0}"></i>`).join('');
  m.setAttribute('aria-label', `${l} of 5`);
});


/* ---------- 03 escalator: coins ride the belt, the one at centre lights up ---------- */
const escalator = (() => {
  const sv = $('.scene-settle'); if (!sv) return null;
  const V = [195.51, -108.3], S = [20.58, -11.40], STEP = 9.5;
  const syms = ['#sym-usd', '#sym-eur', '#sym-gbp', '#sym-jpy'];
  const holder = $('.s-coins', sv), treads = $('.treads', sv);
  const coins = $$('.s-coin', sv).map((g, k) => ({g, k, lit: $('.s-lit', g), pool: $('.s-pool', g), sym: $('.s-sym', g), prevO: null}));
  let symIdx = 0;
  // start: the $ coin sits one slot down the belt, so the first move brings it to the centre
  coins.forEach(c => { const o = c.k - 2; if (o === -1) c.sym.setAttribute('href', syms[0]); else c.sym.setAttribute('href', syms[(o + 4 + 1) % 4]); });
  symIdx = 1;
  const wrap = o => ((o + 2.5) % 5 + 5) % 5 - 2.5;
  let litScale = 1;
  const render = pos => {
    const order = [];
    coins.forEach(c => {
      const o = wrap(c.k - 2 + pos);
      if (c.prevO !== null && o < c.prevO - 2) { c.sym.setAttribute('href', syms[symIdx % syms.length]); symIdx++; }
      c.prevO = o;
      c.g.setAttribute('transform', `translate(${(o * V[0]).toFixed(2)} ${(o * V[1]).toFixed(2)})`);
      const l = Math.max(0, 1 - Math.abs(o) * 1.7) * litScale, e = l * l * (3 - 2 * l);
      c.lit.setAttribute('opacity', e.toFixed(3));
      c.pool.setAttribute('opacity', (e * .85).toFixed(3));
      c.sym.setAttribute('opacity', (.22 + e * .78).toFixed(3));
      order.push([o, c.g]);
    });
    // lower on the belt draws in front
    order.sort((a, b) => b[0] - a[0]).forEach(([, g]) => holder.appendChild(g));
    const f = ((pos * STEP) % 1 + 1) % 1;
    treads.setAttribute('transform', `translate(${(f * S[0]).toFixed(2)} ${(f * S[1]).toFixed(2)})`);
  };
  render(0);
  return {render, set litScale(v) { litScale = v; }, get litScale() { return litScale; }};
})();

/* ---------- interactions that work without motion ---------- */
// integration tracks
const tracks = $$('.track');
const setTrack = i => tracks.forEach((t, j) => { t.classList.toggle('is-active', i === j); t.setAttribute('aria-selected', i === j); });
tracks.forEach((t, i) => { t.addEventListener('click', () => setTrack(i)); if (fine) t.addEventListener('mouseenter', () => setTrack(i)); });
$$('[data-track]').forEach(a => a.addEventListener('click', () => setTrack(+a.dataset.track)));
$$('.t-link[data-href]').forEach(l => l.addEventListener('click', e => { if (l.closest('.track').classList.contains('is-active')) { e.stopPropagation(); window.open(l.dataset.href, '_blank', 'noopener'); } }));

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
  menuBtn.setAttribute('aria-expanded', open); menuBtn.querySelector('.menu-label-txt').textContent = open ? 'Close' : 'Menu';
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
  $$('.c-light, .beam').forEach(el => el.style.display = 'none');
  if (escalator) { escalator.litScale = 1; escalator.render(1); }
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
    el.classList.add('is-split');
    const words = $$('.split-word>span', el);
    if (el.classList.contains('grad')) {
      // keep one continuous gradient across all words
      const paint = () => {
        const r = el.getBoundingClientRect();
        words.forEach(w => {
          const o = w.parentNode.getBoundingClientRect();
          w.style.backgroundImage = 'linear-gradient(90deg,#fff 41%,#999 100%)';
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
  gsap.set(['.hero-sub', '.feedback', '.scroll-cue'], {autoAlpha: 0, y: 20});
  gsap.set('.hero-btns .btn', {autoAlpha: 0, y: 18});
  gsap.set('.site-head', {autoAlpha: 0, y: -20});
  gsap.set('.hero-layer', {yPercent: 18, autoAlpha: 0, scale: .94});
  gsap.set('.hero-bg', {scale: 1.12, autoAlpha: 0});

  /* loader: real image progress, never shorter than ~1.4s; exits like a title card */
  const imgs = $$('img').filter(i => i.loading !== 'lazy');
  let loaded = 0; const total = imgs.length || 1;
  const prog = {v: 0}, countEl = $('[data-count]'), bar = $('.loader-bar i');
  const render = () => { countEl.textContent = String(Math.round(prog.v)).padStart(3, '0'); bar.style.transform = `scaleX(${prog.v / 100})`; };
  gsap.from('.loader-inner > *', {autoAlpha: 0, y: 10, filter: 'blur(8px)', duration: 1.4, ease: 'power3.out', stagger: .12});
  gsap.from('.loader-bloom', {autoAlpha: 0, scale: .6, duration: 2, ease: 'power2.out'});
  const breathe = gsap.to('.loader-bloom', {autoAlpha: .85, scale: 1.08, duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1});
  gsap.to('.loader-sheen', {x: '420%', duration: 1.6, ease: 'power2.inOut', delay: .5, repeat: -1, repeatDelay: 1.4});
  const chase = gsap.to(prog, {v: 90, duration: 1.4, ease: 'power2.out', onUpdate: render});
  let done = false;
  const finish = () => {
    if (done) return; done = true; chase.kill();
    gsap.to(prog, {v: 100, duration: .5, ease: 'power2.out', onUpdate: render, onComplete: intro});
  };
  imgs.forEach(i => { if (i.complete) loaded++; else i.addEventListener('load', () => { loaded++; if (loaded >= total && chase.progress() > .6) finish(); }, {once: true}); });
  chase.eventCallback('onComplete', () => { if (loaded >= total) finish(); });
  setTimeout(finish, 4500);
  if (loaded >= total) gsap.delayedCall(1.4, finish);

  function intro() {
    document.body.classList.remove('is-loading');
    breathe.kill();
    const tl = gsap.timeline({defaults: {ease: 'expo.out'}});
    // the bar's light stretches into a flare across the screen, then the frame opens on it
    tl.to('.loader-logo, .loader-count', {autoAlpha: 0, y: -8, filter: 'blur(6px)', duration: .5, stagger: .05, ease: 'power2.in'})
      .to('.loader-bar', {autoAlpha: 0, duration: .25}, '-=.15')
      .to('.loader-flare', {scaleX: 1, autoAlpha: 1, duration: .8, ease: 'expo.inOut'}, '<')
      .to('.loader-bloom', {scaleX: 1.8, scaleY: .5, autoAlpha: 1, duration: .8, ease: 'expo.inOut'}, '<')
      .to('.loader-half.top', {yPercent: -100, duration: 1.3, ease: 'expo.inOut'}, '-=.15')
      .to('.loader-half.bot', {yPercent: 100, duration: 1.3, ease: 'expo.inOut'}, '<')
      .to('.loader-flare', {scaleY: 14, autoAlpha: 0, duration: 1, ease: 'power2.out'}, '<.15')
      .to('.loader-bloom, .loader-grain', {autoAlpha: 0, duration: .9, ease: 'power2.out'}, '<')
      .set('.loader', {display: 'none'})
      .to('.hero-bg', {scale: 1, autoAlpha: 1, duration: 2.2}, '<-.95')
      .to('.hero-layer', {yPercent: 0, autoAlpha: 1, scale: 1, duration: 2.2, stagger: .12, onComplete: heroLoop}, '<.2')
      .to('.hero-title .line>span', {yPercent: 0, duration: 1.4, stagger: .12}, '<.2')
      .to('.hero-sub', {autoAlpha: 1, y: 0, duration: 1.2}, '<.45')
      .to('.hero-btns .btn', {autoAlpha: 1, y: 0, duration: 1.1, ease: 'power3.out', stagger: .09, clearProps: 'transform'}, '<.12')
      .to('.site-head', {autoAlpha: 1, y: 0, duration: 1.2}, '<')
      .to(['.feedback', '.scroll-cue'], {autoAlpha: 1, y: 0, duration: 1}, '<.2')
      .add(() => ScrollTrigger.refresh());
  }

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
  });

  /* scene loops only run while their scene is on screen */
  const whileVisible = (el, tl) => {
    tl.pause();
    ScrollTrigger.create({trigger: el, start: 'top bottom', end: 'bottom top', onToggle: st => {
      st.isActive ? tl.play() : tl.pause();
      const sv = el.closest('svg') || el; if (sv.pauseAnimations) st.isActive ? sv.unpauseAnimations() : sv.pauseAnimations();
    }});
  };

  /* 01 connect: the coin rises in, each cable powers on toward it with light riding the front, then light runs the cables now and then */
  const sc = $('.scene-connect'), scL = $('.labels-connect');
  const cab = c => ({mask: $(`#mk-${c} .cm`), streak: $(`.streak[data-c="${c}"]`, sc), sock: $(`.sock[data-c="${c}"]`, sc), pill: $(`.c-pill[data-c="${c}"]`, scL)});
  const cables = ['api', 'rest', 'hooks'].map(cab);
  const layers = st => $$('.s-l', st).map(u => ({u, seg: +u.getAttribute('stroke-dasharray').split(' ')[0]}));
  cables.forEach(c => { c.layers = layers(c.streak); });
  const placeStreak = (c, p) => c.layers.forEach(({u, seg}) => u.style.strokeDashoffset = seg - p);
  const flash = () => gsap.fromTo('.c-flash', {autoAlpha: .7, scale: .96, svgOrigin: '414 212'}, {autoAlpha: 0, scale: 1.12, duration: 1.4, ease: 'power2.out', overwrite: true});
  const run = (c, dur, onArrive, ease = 'sine.inOut', from = -60, to = 1120) => {
    const o = {p: from};
    return gsap.timeline()
      .set(c.streak, {autoAlpha: 0})
      .add(() => placeStreak(c, from))
      .to(c.streak, {autoAlpha: 1, duration: .35, ease: 'power1.out'})
      .to(o, {p: to, duration: dur, ease, onUpdate: () => placeStreak(c, o.p)}, 0)
      .add(onArrive || (() => {}), dur * .9)
      .to(c.streak, {autoAlpha: 0, duration: .45, ease: 'power1.in'}, dur * .86);
  };
  gsap.set('.c-base', {autoAlpha: .35});
  gsap.set('.c-cables-dim', {autoAlpha: 0});
  gsap.set('.c-coin-wrap', {autoAlpha: 0, y: 26});
  gsap.set('.c-glow', {autoAlpha: 0, scale: .85, svgOrigin: '414 212'});
  gsap.set('.cm', {strokeDasharray: '1000 1000', strokeDashoffset: 1100});
  gsap.set($$('.streak', sc), {autoAlpha: 0});
  cables.forEach(c => { const k = c.sock.querySelector('circle'); gsap.set(c.sock, {autoAlpha: 0, scale: .7, svgOrigin: k.getAttribute('cx') + ' ' + k.getAttribute('cy')}); gsap.set(c.pill, {autoAlpha: 0, y: 8}); });

  // after the intro: one calm pulse of light at a time, never all three at once
  const ambient = gsap.timeline({paused: true, repeat: -1});
  cables.forEach((c, i) => ambient.add(run(c, 1.9, flash), i * 2.4));
  ambient.to({}, {duration: .6});
  const glowLoop = gsap.timeline({paused: true, repeat: -1, yoyo: true}).to('.c-glow', {autoAlpha: .6, scale: .97, duration: 3.2, ease: 'sine.inOut'});
  const floatLoop = gsap.timeline({paused: true, repeat: -1, yoyo: true}).to('.c-coin', {y: -4, svgOrigin: '414 212', duration: 3.4, ease: 'sine.inOut'});

  const cIntro = gsap.timeline({paused: true});
  cIntro.to('.c-base', {autoAlpha: 1, duration: 2.4, ease: 'power2.out'}, 0)
        .to('.c-coin-wrap', {autoAlpha: 1, y: 0, duration: 1.6, ease: 'power3.out'}, 0)
        .to('.c-glow', {autoAlpha: .9, scale: 1, duration: 2, ease: 'power2.out'}, .2)
        .to('.c-cables-dim', {autoAlpha: 1, duration: 1.6, ease: 'power1.out'}, .4);
  cables.forEach((c, i) => {
    const at = 1.1 + i * .75, d = 1.5;
    cIntro.to(c.mask, {strokeDashoffset: 0, duration: d, ease: 'sine.inOut'}, at)
          .add(run(c, d, null, 'sine.inOut', -40, 1060), at)
          .to(c.sock, {autoAlpha: 1, scale: 1, duration: .8, ease: 'power2.out'}, at + d * .85)
          .add(flash, at + d * .85)
          .to(c.pill, {autoAlpha: 1, y: 0, duration: 1, ease: 'power2.out'}, at + d * .9);
  });
  cIntro.add(() => { glowLoop.play(); floatLoop.play(); ambient.play(); }, '+=.6');
  let cIn = false;
  ScrollTrigger.create({trigger: sc, start: 'top 72%', end: 'bottom top', onToggle: st => {
    if (st.isActive) { if (!cIn) { cIn = true; cIntro.play(); } else if (cIntro.progress() === 1) { glowLoop.play(); floatLoop.play(); ambient.play(); } }
    else { glowLoop.pause(); floatLoop.pause(); ambient.pause(); }
  }});

  /* 02 route: panes settle on scroll; a beam of light runs down through them and each layer reports out */
  const sr = $('.scene-route');
  const panes = $$('.pane', sr);
  gsap.fromTo(panes, {y: i => [36, 12, -12, -36][i], autoAlpha: .35}, {y: 0, autoAlpha: 1, ease: 'none', scrollTrigger: {trigger: sr, start: 'top 95%', end: 'center 55%', scrub: true}});
  const srL = $('.labels-route');
  const pills = $$('.pill', srL), clips = $$('.rl-clip', srL), hits = $$('.r-hit', sr), ripples = $$('.r-ripple', sr);
  const levels = [118, 162, 209, 271], TOP = 62, END = 291, TRAVEL = 2.1;
  const halo = $('.b-halo', sr), shaft = $('.b-shaft', sr), bglow = $('.b-glow', sr), bhead = $('.b-head', sr);
  const beam = {y: TOP, tail: TOP};
  const drawBeam = () => {
    const h = Math.max(0, beam.y - beam.tail);
    [halo, shaft].forEach(r => { r.setAttribute('y', beam.tail); r.setAttribute('height', h); });
    bglow.setAttribute('cy', beam.y); bhead.setAttribute('cy', beam.y - 6);
  };
  gsap.set(pills, {autoAlpha: 0, x: -16});
  gsap.set(clips, {attr: {width: 0}});
  const timeAt = y => TRAVEL * (y - TOP) / (END - TOP);
  const rtl = gsap.timeline({repeat: -1, repeatDelay: .5, onRepeat: () => { beam.y = beam.tail = TOP; drawBeam(); }});
  rtl.set(beam, {y: TOP, tail: TOP, onComplete: drawBeam})
     .to([shaft, bhead], {attr: {opacity: 1}, duration: .3}, 0)
     .to([halo, bglow], {attr: {opacity: .95}, duration: .3}, 0)
     .to(beam, {y: END, duration: TRAVEL, ease: 'power1.in', onUpdate: drawBeam}, 0)
     .to(beam, {tail: TOP + 70, duration: TRAVEL, ease: 'power2.in', onUpdate: drawBeam}, .2);
  levels.forEach((y, i) => {
    const t = timeAt(y + (i === 3 ? 18 : 0));
    rtl.fromTo(hits[i], {attr: {opacity: .95}}, {attr: {opacity: 0}, duration: 1.2, ease: 'power2.out', immediateRender: false}, t)
       .to(clips[i], {attr: {width: 200}, duration: .55, ease: 'power2.out'}, t + .05)
       .to(pills[i], {autoAlpha: 1, x: 0, duration: .8, ease: 'expo.out'}, t + .32);
  });
  rtl.to(beam, {tail: END, duration: .55, ease: 'power2.in', onUpdate: drawBeam}, TRAVEL)
     .to([shaft, halo], {attr: {opacity: 0}, duration: .5}, TRAVEL + .1)
     .to(bglow, {attr: {rx: 46, ry: 26, opacity: 0}, duration: .9, ease: 'power2.out'}, TRAVEL)
     .to(bhead, {attr: {opacity: 0}, duration: .25}, TRAVEL)
     .set(bglow, {attr: {rx: 20, ry: 42}}, TRAVEL + 1);
  ripples.forEach((r, i) => rtl.fromTo(r, {attr: {rx: 26, ry: 8.5, opacity: .9}}, {attr: {rx: 120, ry: 39, opacity: 0}, duration: 1.6, ease: 'power2.out', immediateRender: false}, TRAVEL + i * .28));
  rtl.to({}, {duration: 1.6})
     .to(pills, {autoAlpha: 0, x: 10, duration: .5, stagger: .05, ease: 'power2.in'})
     .to(clips, {attr: {width: 0}, duration: .4, stagger: .05, ease: 'power2.in'}, '<.1')
     .set(pills, {x: -16});
  whileVisible(sr, rtl);

  /* 03 settle: starts dark, the escalator starts, coins ride up and each one lights at the centre */
  const ss = $('.scene-settle');
  const esc = {phase: 0, speed: 0, dark: .82};
  gsap.set('.s-dim', {attr: {opacity: esc.dark}});
  escalator.litScale = 0; escalator.render(0);
  const LINGER = .78, PERIOD = 3.4;
  const posOf = ph => ph - LINGER * Math.sin(2 * Math.PI * ph) / (2 * Math.PI);
  let escOn = false, escStarted = false;
  const tick = (t, dt) => {
    if (!escOn) return;
    esc.phase += (dt / 1000) / PERIOD * esc.speed;
    escalator.render(posOf(esc.phase));
  };
  gsap.ticker.add(tick);
  ScrollTrigger.create({trigger: ss, start: 'top 72%', end: 'bottom top', onToggle: st => {
    escOn = st.isActive;
    if (st.isActive && !escStarted) {
      escStarted = true;
      gsap.timeline()
        .to(esc, {speed: 1, duration: 1.6, ease: 'power2.in'}, .25)
        .to('.s-dim', {attr: {opacity: .12}, duration: 2.4, ease: 'power2.inOut'}, .6)
        .to(escalator, {litScale: 1, duration: 1.3, ease: 'power2.out'}, 1.9);
    }
  }});
  const pulse = gsap.to($$('.s-pool', ss), {scale: 1.08, svgOrigin: '369 268', duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1});
  whileVisible(ss, pulse);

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
  /* settlement globe: a dotted sphere that slowly turns, lit by soft atmosphere, no drawn lines */
  const gcv = $('.globe-cv');
  if (gcv) {
    const g = gcv.getContext('2d'), VW = 1018, VH = 352, CX = 509, CY = 730, R = 538;
    // fibonacci sphere, with a soft procedural "land" so the turning reads
    const N = 26000, pts = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - (i + .5) / N * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      const x = Math.cos(th) * r, z = Math.sin(th) * r;
      const lat = Math.asin(y), lon = Math.atan2(z, x);
      const land = Math.sin(lon * 3 + Math.sin(lat * 4) * 1.4) * .55 + Math.cos(lat * 5 - lon * 2) * .35 + Math.sin(lon * 7 + lat * 3) * .18;
      pts.push([x, y, z, land > .25 ? 1 : land > .05 ? .45 : .14]);
    }
    const tilt = .42, ct = Math.cos(tilt), st = Math.sin(tilt);
    let W = 0, H = 0, k = 1, ang = 0, raf = 0, last = 0, on = false, intro = {v: 0};
    const size = () => { const r = gcv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = gcv.width = Math.round(r.width * d); H = gcv.height = Math.round(r.height * d); k = W / VW; };
    const draw = () => {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(k, 0, 0, k, 0, 0);
      const s = intro.v, rr = R * (1.08 - .08 * s);
      // atmosphere: soft light hugging the limb, brightest at the crown
      let gr = g.createRadialGradient(CX, CY, rr * .92, CX, CY, rr * 1.12);
      gr.addColorStop(0, 'rgba(40,110,255,0)'); gr.addColorStop(.42, `rgba(70,150,255,${.32 * s})`); gr.addColorStop(1, 'rgba(20,70,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
      gr = g.createRadialGradient(CX, CY - rr + 6, 0, CX, CY - rr + 6, 150);
      gr.addColorStop(0, `rgba(200,232,255,${.5 * s})`); gr.addColorStop(.3, `rgba(90,160,255,${.16 * s})`); gr.addColorStop(1, 'rgba(30,90,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
      // sphere body, faintly lit so dots sit on a surface
      gr = g.createRadialGradient(CX, CY - rr * .8, rr * .05, CX, CY, rr);
      gr.addColorStop(0, `rgba(30,70,170,${.45 * s})`); gr.addColorStop(.6, `rgba(8,22,70,${.55 * s})`); gr.addColorStop(1, `rgba(4,10,30,${.6 * s})`);
      g.fillStyle = gr; g.beginPath(); g.arc(CX, CY, rr, 0, Math.PI * 2); g.fill();
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (const [x, y, z, w] of pts) {
        // spin about the pole, then tip the pole toward the viewer
        const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;
        const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;
        if (z2 <= 0) continue;
        const px = CX + x1 * rr, py = CY - y2 * rr;
        if (py > VH + 4 || px < -4 || px > VW + 4) continue;
        const crown = Math.max(0, 1 - Math.hypot(px - CX, py - (CY - rr)) / 420);
        const a = (z2 * .55 + crown * .6) * w * s;
        if (a < .03) continue;
        g.fillStyle = `rgba(${150 + crown * 105 | 0},${200 + crown * 55 | 0},255,${Math.min(1, a)})`;
        const d = (.7 + z2 * .9) * (w > .9 ? 1.1 : .85);
        g.fillRect(px - d / 2, py - d / 2, d, d);
      }
    };
    const loop = t => { if (!on) { raf = 0; return; } if (!reduced) ang += Math.min(.05, (t - last) / 1000) * .06; last = t; draw(); raf = requestAnimationFrame(loop); };
    size(); draw(); addEventListener('resize', () => { size(); draw(); });
    gsap.to(intro, {v: 1, duration: 1.8, ease: 'expo.out', onUpdate: draw, scrollTrigger: {trigger: '.settle', start: 'top 75%', once: true}});
    new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }).observe(gcv);
  }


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
  wm.classList.add('is-split');
  gsap.from($$('span', wm), {yPercent: 100, ease: 'none', stagger: .05, scrollTrigger: {trigger: '.foot', start: 'top 85%', end: 'bottom bottom', scrub: true}});

  /* footer wordmark: a glass lens follows the cursor, bulging and splitting the letters like real optics, lit blue at its centre */
  const foot = $('.foot'), wmEl = $('.wordmark');
  const lensGL = (() => {
    if (!foot || !wmEl || !fine) return null;
    const cv = document.createElement('canvas'); cv.className = 'wm-lens'; cv.setAttribute('aria-hidden', 'true');
    const gl = cv.getContext('webgl', {premultipliedAlpha: true, alpha: true, antialias: false});
    if (!gl) return null;
    const src = document.createElement('canvas'), ctx = src.getContext('2d');
    const sh = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision highp float;
      uniform sampler2D t;uniform vec2 res;uniform vec2 m;uniform float s;uniform float rad;uniform float tm;varying vec2 v;
      void main(){
        vec2 p=v*res; vec2 d=p-m; float r=length(d);
        float f=smoothstep(rad,0.,r);
        // strong spherical bulge: magnifies the centre hard, compresses toward the rim
        float k=s*.62*f*f*(3.-2.*f);
        vec2 dir=d*(1.-k);
        // underwater: two slow crossing swells bend the image inside the lens
        vec2 q=p/rad;
        vec2 wave=vec2(sin(q.y*7.+tm*1.7)+.6*sin(q.x*4.3-q.y*3.1+tm*1.1),
                       cos(q.x*6.2-tm*1.4)+.6*cos(q.x*3.7+q.y*5.3+tm*.9));
        dir+=wave*rad*.028*s*f;
        // heavy colour split, strongest at the rim like thick glass
        float ca=.09*s*smoothstep(0.,1.,f)*(1.2-f);
        vec4 cR=texture2D(t,(m+dir*(1.-ca))/res), cG=texture2D(t,(m+dir)/res), cB=texture2D(t,(m+dir*(1.+ca*1.6))/res);
        float a=max(cG.a,max(cR.a,cB.a));
        vec3 col=vec3(cR.r,cG.g,cB.b)*(1.+1.6*f*s);
        // caustic light: bright ribbons where the swells meet, only on the letters
        float c=pow(abs(sin(q.x*9.+wave.x*1.4+tm)*sin(q.y*8.-wave.y*1.4-tm*.8)),6.);
        col+=vec3(.45,.75,1.)*c*f*s*1.4*a;
        float g=smoothstep(rad*1.3,0.,r)*s;
        col+=vec3(.25,.55,1.)*g*.9*a;
        // faint water haze inside the lens so the edge reads even between letters
        float haze=f*s*.10;
        float rim=smoothstep(4.,0.,abs(r-rad*.97))*s;
        vec3 outc=col+vec3(.7,.86,1.)*rim*.28*a;
        float outa=max(a,haze*.6+rim*.10);
        outc+=vec3(.08,.2,.45)*haze+vec3(.6,.8,1.)*rim*.10;
        gl_FragColor=vec4(outc,outa);
      }`));
    gl.linkProgram(prog); gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(w => gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const U = n => gl.getUniformLocation(prog, n), uRes = U('res'), uM = U('m'), uS = U('s'), uRad = U('rad'), uT = U('tm'); const t0 = performance.now();
    wmEl.appendChild(cv); wmEl.classList.add('has-lens');
    const PAD = 160; let W = 0, H = 0, dpr = 1, box = null;
    const st = {x: -9999, y: -9999, tx: -9999, ty: -9999, s: 0};
    const size = () => {
      box = wmEl.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2);
      W = Math.round((box.width + PAD * 2) * dpr); H = Math.round((box.height + PAD * 2) * dpr);
      cv.width = src.width = W; cv.height = src.height = H;
      cv.style.cssText = `left:${-PAD}px;top:${-PAD}px;width:${box.width + PAD * 2}px;height:${box.height + PAD * 2}px`;
      gl.viewport(0, 0, W, H);
    };
    // paint the letters exactly where the DOM spans are (their scroll reveal included)
    const paintText = () => {
      const r0 = wmEl.getBoundingClientRect(), cs = getComputedStyle(wmEl);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; ctx.textBaseline = 'alphabetic';
      const mt = ctx.measureText('m'), asc = mt.fontBoundingBoxAscent || parseFloat(cs.fontSize) * .78, desc = mt.fontBoundingBoxDescent || parseFloat(cs.fontSize) * .22;
      $$('span', wmEl).forEach(s => {
        const r = s.getBoundingClientRect(), x = r.left - r0.left + PAD, y = r.top - r0.top + PAD;
        const g = ctx.createLinearGradient(0, y, 0, y + r.height * .85); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillText(s.textContent, x, y + (r.height - (asc + desc)) / 2 + asc);
      });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    };
    const draw = () => {
      st.x += (st.tx - st.x) * .14; st.y += (st.ty - st.y) * .14;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, W, H); gl.uniform2f(uM, (st.x + PAD) * dpr, (st.y + PAD) * dpr); gl.uniform1f(uS, st.s); gl.uniform1f(uRad, Math.min(280, box.height * 1.3) * dpr); gl.uniform1f(uT, (performance.now() - t0) / 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    let dirty = true, running = false;
    const loop = () => { if (dirty) { paintText(); dirty = false; } draw(); if (running || st.s > .002 || Math.abs(st.tx - st.x) > .5) requestAnimationFrame(loop); else rafOn = false; };
    let rafOn = false; const kick = () => { if (!rafOn) { rafOn = true; requestAnimationFrame(loop); } };
    const refresh = () => { size(); dirty = true; kick(); };
    document.fonts && document.fonts.ready.then(refresh); refresh();
    addEventListener('resize', refresh);
    ScrollTrigger.create({trigger: foot, start: 'top bottom', end: 'bottom top', onUpdate: () => { dirty = true; kick(); }});
    foot.addEventListener('pointerenter', e => { running = true; const r = wmEl.getBoundingClientRect(); st.x = st.tx = e.clientX - r.left; st.y = st.ty = e.clientY - r.top; gsap.to(st, {s: 1, duration: .9, ease: 'power3.out', overwrite: 'auto'}); kick(); });
    foot.addEventListener('pointermove', e => { const r = wmEl.getBoundingClientRect(); st.tx = e.clientX - r.left; st.ty = e.clientY - r.top; kick(); });
    foot.addEventListener('pointerleave', () => { gsap.to(st, {s: 0, duration: .8, ease: 'power2.out', overwrite: 'auto', onComplete: () => { running = false; }}); kick(); });
    return cv;
  })();


  /* keep triggers right after fonts and lazy images settle */
  document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
  $$('img[loading="lazy"]').forEach(i => i.addEventListener('load', () => ScrollTrigger.refresh(), {once: true}));
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => ScrollTrigger.refresh(), 200); });
}
}
