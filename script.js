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

/* Reserve: the guest taps a day and time, then sends us the request from their own WhatsApp */
if ($('#book')) {
  const form = $('#book'), send = $('#send'), sent = $('#sent'), later = form.later, times = $('.times'), igNote = $('#ig-note'), msg = $('#msg');
  const { wa, ig } = form.dataset, hours = JSON.parse(form.dataset.hours), promise = sent.textContent;
  const two = n => String(n).padStart(2, '0');
  // Dates are kept as YYYY-MM-DD and "today" is the date in Cairo, wherever the guest is
  const cairo = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(p => [p.type, p.value]));
  const today = `${cairo.year}-${cairo.month}-${cairo.day}`, minute = cairo.hour * 60 + +cairo.minute;
  const date = v => { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const plus = n => { const d = date(today); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const say = (v, o) => date(v).toLocaleDateString('en-GB', o);
  const clock = t => `${Math.floor(t / 60) % 12 || 12}:${two(t % 60)} ${t % 1440 < 720 ? 'AM' : 'PM'}`;
  // Every half hour from opening to an hour before closing, and never past midnight
  const slots = v => {
    const h = hours[date(v).getDay()], out = [];
    if (h) for (let t = h[0]; t <= Math.min(h[1] - 60, 1410); t += 30) if (v !== today || t >= minute + 30) out.push(t);
    return out;
  };
  const pick = { guests: 2, day: '', time: null };
  const radio = (name, value, ...kids) => {
    const l = make('label'), i = make('input'), s = make('span');
    i.type = 'radio'; i.name = name; i.value = value; s.append(...kids); l.append(i, s); return l;
  };

  for (let n = 0; n < 14; n++) {
    const v = plus(n);
    if (!slots(v).length) continue;
    const card = radio('day', v, make('small', n ? say(v, { weekday: 'short' }) : 'Today'), make('b', say(v, { day: 'numeric' })), make('small', say(v, { month: 'short' })));
    card.firstChild.setAttribute('aria-label', say(v, { weekday: 'long', day: 'numeric', month: 'long' }));
    $('.days').append(card);
  }
  later.min = plus(14);

  const showTimes = () => {
    const all = slots(pick.day);
    if (!all.includes(pick.time)) pick.time = null;
    times.replaceChildren();
    for (const [title, list] of [['Afternoon', all.filter(t => t < 1020)], ['Evening', all.filter(t => t >= 1020)]]) {
      if (!list.length) continue;
      const grid = make('div', null, 'grid');
      list.forEach(t => { const r = radio('time', t, clock(t)); r.firstChild.checked = t === pick.time; grid.append(r); });
      times.append(make('p', title), grid);
    }
    if (!all.length) times.append(make('p', 'We are closed that day. Please choose another.'));
  };
  const compose = () => [
    'Hello buyō, I would like to reserve a table.', '',
    `Name: ${form.name.value.trim()}`, `Date: ${say(pick.day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`,
    `Time: ${clock(pick.time)}`, `Guests: ${pick.guests}`,
    form.seat.value !== 'No preference' && `Seating: ${form.seat.value}`,
    form.note.value.trim() && `Note: ${form.note.value.trim()}`,
  ].filter((x, i) => x || i === 1).join('\n');
  // The first thing still missing: what the button says, and where it takes you
  const missing = () => !pick.day ? ['Choose a day', '#s-day'] : pick.time === null ? ['Choose a time', '#s-time'] : !form.name.value.trim() ? ['Add your name', '#s-name'] : null;
  const draw = () => {
    const gap = missing();
    $('#guests').textContent = pick.guests;
    $('[data-by="-1"]').disabled = pick.guests === 1; $('[data-by="1"]').disabled = pick.guests === 30;
    $('.s-guests').textContent = pick.guests === 1 ? '1 guest' : `${pick.guests} guests`;
    $('.s-day').textContent = pick.day ? say(pick.day, { weekday: 'short', day: 'numeric', month: 'long' }) : '';
    $('.s-time').textContent = pick.time === null ? '' : clock(pick.time);
    send.textContent = gap ? gap[0] : 'Send on WhatsApp';
    send.classList.toggle('todo', !!gap);
    send.href = gap ? gap[1] : `https://wa.me/${wa}?text=${encodeURIComponent(compose())}`;
    gap ? send.removeAttribute('target') : send.target = '_blank';
    sent.textContent = promise; igNote.textContent = ''; msg.hidden = true;
  };
  const guide = () => {
    const gap = missing();
    if (!gap) return false;
    const step = $(gap[1]);
    step.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    (step.querySelector('input:checked') || step.querySelector('input'))?.focus({ preventScroll: true });
    step.classList.remove('nudge'); void step.offsetWidth; step.classList.add('nudge');
    return true;
  };

  send.addEventListener('click', e => {
    if (guide()) return e.preventDefault();
    sent.textContent = 'Now press send in WhatsApp. Your table is confirmed once we reply.';
  });
  $('#by-ig').addEventListener('click', async () => {
    if (guide()) return;
    const url = `https://ig.me/m/${ig}`, text = compose();
    try {
      await navigator.clipboard.writeText(text);
      igNote.textContent = 'Copied. Paste it into our Instagram chat and press send.';
      open(url, '_blank', 'noopener');
    } catch {
      msg.textContent = text; msg.hidden = false; getSelection().selectAllChildren(msg);
      const a = make('a', 'our Instagram chat'); a.href = url; a.target = '_blank'; a.rel = 'noopener';
      igNote.replaceChildren('Copy the message below, then paste it into ', a, '.');
    }
  });
  $$('[data-by]').forEach(b => b.addEventListener('click', () => { pick.guests = Math.min(30, Math.max(1, pick.guests + +b.dataset.by)); draw(); }));
  later.addEventListener('click', () => { try { later.showPicker(); } catch { /* the browser opens it itself */ } });
  form.addEventListener('submit', e => { e.preventDefault(); document.activeElement.blur(); });
  form.addEventListener('input', e => {
    const { name, value } = e.target;
    if (name === 'day' || name === 'later') {
      if (name === 'later') $$('[name=day]').forEach(r => { r.checked = false; }); else later.value = '';
      // iPhones fill in today as soon as the calendar opens, which is not a choice (today has its own button)
      pick.day = name === 'later' && value <= today ? '' : value;
      $('.later').classList.toggle('on', !!(later.value && pick.day));
      $('.later span').textContent = later.value && pick.day ? say(pick.day, { weekday: 'short', day: 'numeric', month: 'long' }) : 'Later date';
      pick.day ? showTimes() : times.replaceChildren(make('p', 'Choose a day to see its times.'));
      if (!pick.day) pick.time = null;
    }
    if (name === 'time') pick.time = +value;
    draw();
  });
  draw();
}
