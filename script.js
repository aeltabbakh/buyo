const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const make = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

/* Loading screen: leaves once the page is ready and the animation has played. Click or press a key to skip. */
{
  const root = document.documentElement;
  if (root.classList.contains('loading')) {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const ready = document.readyState === 'complete' ? Promise.resolve() : new Promise(r => addEventListener('load', r, { once: true }));
    const skip = new Promise(r => { $('.loader').addEventListener('click', r, { once: true }); addEventListener('keydown', r, { once: true }); });
    // Start only once fonts are in and the page has been drawn, so nothing interrupts the animation
    const frame = () => new Promise(r => requestAnimationFrame(r));
    const settled = Promise.race([document.fonts.ready, wait(900)]).then(frame).then(frame).then(() => wait(60));
    const played = settled.then(() => { root.classList.add('go'); return wait(2500); });
    Promise.race([skip, Promise.all([played, Promise.race([ready, wait(5000)])])]).then(() => {
      root.classList.add('leaving');
      setTimeout(() => { root.classList.remove('loading', 'leaving', 'go'); dispatchEvent(new Event('opened')); }, 1050);
    });
  }
}

/* Top bar: turns solid on scroll. On the home page the hero logo shrinks into it.
   Browsers with scroll timelines run that move themselves; others get it from draw(). */
{
  const body = document.body, big = $('.home h1 img'), flyer = $('.flyer'), seat = $('.brand img');
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const native = CSS.supports('animation-timeline:scroll()');
  let from, to, end = 0, width = 0, queued = false, solid, landed;
  const measure = () => {
    if (!flyer) return;
    const a = big.getBoundingClientRect(), b = seat.getBoundingClientRect();
    from = { x: a.left, y: a.top + scrollY, w: a.width }; to = { x: b.left, y: b.top, w: b.width };
    end = from.y - to.y; width = innerWidth;
    flyer.style.width = from.w + 'px';
    for (const [k, v] of Object.entries({ x0: from.x, y0: from.y, x1: to.x, y1: to.y, end })) flyer.style.setProperty('--' + k, v + 'px');
    flyer.style.setProperty('--s', to.w / from.w);
  };
  const draw = () => {
    queued = false;
    const y = scrollY;
    if (solid !== (y > 24)) body.classList.toggle('scrolled', solid = y > 24);
    if (!flyer || !end) return;
    if (landed !== (y >= end)) body.classList.toggle('landed', landed = y >= end);
    if (native) return;
    const p = Math.min(1, Math.max(0, y / end)), mix = (a, b) => a + (b - a) * p;
    flyer.style.transform = `translate3d(${mix(from.x, to.x)}px,${mix(from.y, to.y)}px,0) scale(${mix(1, to.w / from.w)})`;
  };
  const redo = () => { measure(); draw(); };
  if (flyer) body.classList.add(still ? 'plain' : 'flying');
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(draw); } }, { passive: true });
  addEventListener('resize', () => { if (innerWidth !== width) redo(); });
  addEventListener('load', redo);
  document.fonts.ready.then(redo);
  redo();
}

/* Save work: moving artwork rests while off screen, and Instagram posts load only when close */
{
  const rest = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('rest', !e.isIntersecting)), { rootMargin: '80px' });
  $$('.home, main .dancer, .track, .noren').forEach(el => rest.observe(el));
  const near = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    near.unobserve(e.target);
    e.target.src = e.target.dataset.src;
  }), { rootMargin: '300px' });
  const watch = () => $$('iframe[data-src]').forEach(f => near.observe(f));
  document.documentElement.classList.contains('loading') ? addEventListener('opened', watch, { once: true }) : watch();
}

/* Phone navigation */
{
  const burger = $('.burger'), nav = $('#nav');
  const set = open => { burger.setAttribute('aria-expanded', open); nav.classList.toggle('open', open); document.body.classList.toggle('menu-open', open); };
  burger.addEventListener('click', () => set(burger.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); burger.focus(); } });
  nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  matchMedia('(min-width:821px)').addEventListener('change', e => { if (e.matches) set(false); });
}

/* Menu pages: search, filters, and the current section */
if ($('.tools')) {
  const box = $('#q'), toggles = $$('.tools button'), items = $$('.sec li'), links = $$('.jump a[href^="#"]');
  const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const text = new Map(items.map(li => [li, plain(li.textContent + ' ' + $('h3', li.closest('.sec')).textContent)]));
  const apply = jump => {
    const words = plain(box.value).split(/\s+/).filter(Boolean);
    const on = toggles.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.f);
    items.forEach(li => { li.hidden = !(words.every(w => text.get(li).includes(w)) && on.every(f => li.classList.contains(f))); });
    $$('.sec, .chapter').forEach(s => { s.hidden = !$('li:not([hidden])', s); });
    $('.raw-band').hidden = ['buyo-rolls', 'sashimi', 'nigiri-deluxe', 'temaki-handroll', 'the-grab'].every(id => $('#' + id).hidden);
    $('.none').hidden = items.some(li => !li.hidden);
    const bar = $('.bar'), top = bar.previousElementSibling.getBoundingClientRect().bottom + scrollY - $('.top').offsetHeight;
    if (jump && scrollY > top) scrollTo({ top, behavior: 'instant' });
  };
  const reset = () => { box.value = ''; toggles.forEach(b => b.setAttribute('aria-pressed', 'false')); apply(); };
  box.addEventListener('input', () => apply(true));
  toggles.forEach(b => b.addEventListener('click', () => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); apply(true); }));
  links.forEach(a => a.addEventListener('click', () => { if ($(a.getAttribute('href')).hidden) reset(); }));
  const seen = new Set();
  const spy = new IntersectionObserver(es => {
    es.forEach(e => seen[e.isIntersecting ? 'add' : 'delete'](e.target));
    const secs = $$('.sec'), now = [...seen].sort((a, b) => secs.indexOf(a) - secs.indexOf(b))[0];
    if (!now) return;
    links.forEach(a => {
      if (a.getAttribute('href') !== '#' + now.id) return a.removeAttribute('aria-current');
      a.setAttribute('aria-current', 'true');
      a.parentElement.scrollTo({ left: a.offsetLeft - a.parentElement.offsetLeft - 20, behavior: 'smooth' });
    });
  }, { rootMargin: '-25% 0px -65%' });
  $$('.sec').forEach(s => spy.observe(s));
}

/* Reserve: writes a message the guest sends themselves */
if ($('#book')) {
  const form = $('#book'), msg = $('#msg'), err = $('.err'), act = $('.slip-act'), note = $('#slip-note');
  const now = new Date(), two = n => String(n).padStart(2, '0');
  form.date.min = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  const day = v => { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
  const compose = () => {
    const v = k => form.elements[k].value.trim();
    return [
      'Hello buyō, I would like to reserve a table.', '',
      `Name: ${v('name') || '…'}`, `Phone: ${v('phone') || '…'}`,
      `Date: ${v('date') ? day(v('date')) : '…'}`, `Time: ${v('time') || '…'}`, `Guests: ${v('guests')}`,
      v('seat') !== 'No preference' && `Seating: ${v('seat')}`,
      v('note') && `Note: ${v('note')}`,
    ].filter(x => x || x === '').join('\n');
  };
  const draw = () => { msg.textContent = compose(); };
  const valid = () => {
    const bad = ['name', 'phone', 'date', 'time'].filter(k => {
      const el = form.elements[k], no = !el.value.trim() || !el.validity.valid;
      el.setAttribute('aria-invalid', no); return no;
    });
    err.textContent = !bad.length ? '' : form.date.value && form.date.validity.rangeUnderflow ? 'That date has passed. Choose today or later.' : `Please fill in your ${bad.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`;
    if (bad.length) form.elements[bad[0]].focus();
    return !bad.length;
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(compose()); return true; }
    catch { getSelection().selectAllChildren(msg); return false; }
  };
  const button = (t, cls, fn) => { const b = make('button', t, 'btn ' + cls); b.type = 'button'; b.addEventListener('click', () => { if (valid()) fn(); }); act.append(b); };
  const { ig, wa, mail } = form.dataset;
  if (wa) button('Send on WhatsApp', 'rust', () => open(`https://wa.me/${wa}?text=${encodeURIComponent(compose())}`, '_blank', 'noopener'));
  if (mail) button('Send by email', wa ? 'ink' : 'rust', () => { location.href = `mailto:${mail}?subject=${encodeURIComponent('Table request')}&body=${encodeURIComponent(compose())}`; });
  button('Copy and open Instagram', wa || mail ? 'ink' : 'rust', async () => {
    const ok = await copy();
    note.textContent = ok ? 'Copied. Paste it into the Instagram chat and press send. Your table is confirmed once we reply.' : 'Your browser blocked copying. The message is selected: copy it, then open ';
    if (!ok) { const a = make('a', 'our Instagram chat'); a.href = `https://ig.me/m/${ig}`; a.target = '_blank'; a.rel = 'noopener'; note.append(a, ' and paste it.'); }
    if (ok) open(`https://ig.me/m/${ig}`, '_blank', 'noopener');
  });
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); err.textContent = ''; draw(); });
  draw();
}
