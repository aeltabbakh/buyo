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

/* Between pages: panels close over this page, the next one opens from under the same colour.
   Only solid shapes move, so it stays smooth on phones. */
{
  const root = document.documentElement, veil = $('.veil'), panels = $$('.veil i'), theme = $('meta[name=theme-color]');
  const tones = JSON.parse(veil.dataset.tones), own = theme.content, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const frame = () => new Promise(r => requestAnimationFrame(r)), wait = ms => new Promise(r => setTimeout(r, ms));
  const path = u => u.pathname.replace(/index\.html$/, '');
  let stuck;
  const lift = async () => {
    clearTimeout(stuck);
    root.classList.add('arriving'); root.classList.remove('covering', 'away');
    panels.forEach((p, i) => p.style.setProperty('--n', i));
    await Promise.race([document.fonts.ready, wait(600)]); await frame(); await frame();
    root.classList.add('away'); theme.content = own;
    await wait(680);
    root.classList.remove('arriving', 'away'); root.style.setProperty('--veil', own);
    dispatchEvent(new Event('opened'));
  };
  if (root.classList.contains('arriving')) lift();
  // Going back can bring this page back exactly as it was left: covered
  addEventListener('pageshow', e => { if (e.persisted && root.classList.contains('covering')) lift(); });

  // Our own pages only: not new tabs, other sites, or places on this page
  const inner = a => {
    if (!a || a.target || a.hasAttribute('download')) return null;
    const u = new URL(a.href, location);
    return u.origin === location.origin && !(path(u) === path(location) && u.hash) ? u : null;
  };
  // Start fetching the next page as soon as a finger or pointer is on its link
  const asked = new Set();
  const early = e => {
    const u = inner(e.target.closest?.('a[href]'));
    if (!u || path(u) === path(location) || asked.has(u.pathname)) return;
    asked.add(u.pathname); fetch(u.pathname).catch(() => asked.delete(u.pathname));
  };
  document.addEventListener('pointerover', early, { passive: true });
  document.addEventListener('pointerdown', early, { passive: true });

  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'), u = inner(a);
    if (!u || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (path(u) === path(location)) { e.preventDefault(); return scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); }
    if (calm) return;
    e.preventDefault();
    if (root.classList.contains('covering')) return;
    const box = a.getBoundingClientRect(), x = e.detail ? e.clientX : box.left + box.width / 2;
    const from = Math.min(3, Math.max(0, Math.floor(x / innerWidth * 4)));
    panels.forEach((p, i) => p.style.setProperty('--n', Math.abs(i - from)));
    const tone = tones[path(u).split('/').pop().replace('.html', '') || 'index'] || own;
    root.style.setProperty('--veil', tone);
    root.classList.remove('arriving', 'away'); veil.offsetWidth; root.classList.add('covering');
    setTimeout(() => { theme.content = tone; dispatchEvent(new Event('covered')); location.href = u.href; }, 520);
    stuck = setTimeout(lift, 7000);
  });
}

/* Every button gives under the finger, springs back, and lets colour spread from where it was touched */
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
  const any = '.btn, .soc, button, summary, .days label, .grid label, .pick label, .top nav a', inked = '.btn, .count button, .tools button, .later, #cal button, .soc, label';
  const find = e => { const b = e.target.closest?.(any); return b && !b.disabled ? b : null; };
  const deep = b => b.offsetWidth > 420 ? .985 : .93;
  let held, press;
  const free = spring => {
    if (!held) return;
    const d = deep(held);
    held.animate({ scale: spring ? [d, 1.045, .99, 1] : [d, 1] }, { duration: spring ? 380 : 160, easing: 'ease-out' });
    press.cancel(); held = null;
  };
  document.addEventListener('pointerdown', e => {
    free(false);
    if (e.button || !(held = find(e))) return;
    press = held.animate({ scale: [1, deep(held)] }, { duration: 110, easing: 'ease-out', fill: 'forwards' });
  }, { passive: true });
  document.addEventListener('pointerup', () => free(true), { passive: true });
  document.addEventListener('pointercancel', () => free(false), { passive: true });
  document.addEventListener('click', e => {
    const b = find(e);
    if (!b?.matches(inked)) return;
    const host = b.matches('label') ? $('span', b) : b, r = host.getBoundingClientRect();
    const x = e.detail ? e.clientX - r.left : r.width / 2, y = e.detail ? e.clientY - r.top : r.height / 2;
    const size = 2 * Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)), dot = make('b', null, 'drop');
    dot.style.cssText = `width:${size}px;height:${size}px;left:${x - size / 2}px;top:${y - size / 2}px`;
    host.append(dot);
    dot.animate([{ transform: 'scale(0)', opacity: .38 }, { transform: 'scale(1)', opacity: .22, offset: .6 }, { transform: 'scale(1)', opacity: 0 }], { duration: 560, easing: 'cubic-bezier(.2,.6,.3,1)' }).finished.finally(() => dot.remove());
  }, true);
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
  $$('.home, main .dancer, .track, .noren, .poster, .parade, .follow, .ways>div, .shade').forEach(el => rest.observe(el));
  const near = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    near.unobserve(e.target);
    e.target.src = e.target.dataset.src;
  }), { rootMargin: '300px' });
  const watch = () => $$('iframe[data-src]').forEach(f => near.observe(f));
  /\b(loading|arriving)\b/.test(document.documentElement.className) ? addEventListener('opened', watch, { once: true }) : watch();
}

/* Phone navigation */
{
  const burger = $('.burger'), nav = $('#nav');
  const set = open => { burger.setAttribute('aria-expanded', open); nav.classList.toggle('open', open); document.body.classList.toggle('menu-open', open); };
  burger.addEventListener('click', () => set(burger.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); burger.focus(); } });
  // Going to another page, the menu stays up until the panels have covered it
  nav.addEventListener('click', e => { if (e.target.closest('a')) setTimeout(() => { if (!document.documentElement.classList.contains('covering')) set(false); }); });
  addEventListener('covered', () => set(false));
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

/* Journal: a photo opens large, and a poster or film opens its Instagram post, over the page */
if ($('.viewer')) {
  const box = $('.viewer'), posters = $$('.poster'), slot = $('.v-post'), link = $('.viewer a');
  let at = 0;
  const show = i => {
    at = (i + posters.length) % posters.length;
    const p = posters[at], id = p.dataset.post;
    $('.v-kind').textContent = p.dataset.kind;
    $('#v-title').textContent = p.dataset.title;
    link.href = `https://www.instagram.com/${id}/`;
    $('iframe,.full', slot)?.remove();
    box.scrollTop = 0;
    const still = p.classList.contains('still');
    slot.classList.toggle('photo', still);
    if (still) { const pic = $('img', p).cloneNode(); pic.className = 'full'; pic.loading = 'eager'; slot.append(pic); return; }
    const f = make('iframe');
    f.title = $('#v-title').textContent; f.allowFullscreen = true; f.allow = 'autoplay; encrypted-media; fullscreen'; f.scrolling = 'no';
    f.addEventListener('load', () => f.classList.add('in'));
    f.src = `https://www.instagram.com/${id.replace('reel/', 'p/')}/embed/`;
    slot.append(f);
  };
  posters.forEach((p, i) => p.addEventListener('click', () => { show(i); document.documentElement.classList.add('viewing'); box.showModal(); }));
  $$('[data-step]', box).forEach(b => b.addEventListener('click', () => show(at + +b.dataset.step)));
  $('.v-close').addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
  box.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); });
  box.addEventListener('close', () => { $('iframe,.full', slot)?.remove(); document.documentElement.classList.remove('viewing'); posters[at].focus({ preventScroll: true }); });
}

/* Reserve: the guest taps a day and time, then sends us the request from their own WhatsApp */
if ($('#book')) {
  const form = $('#book'), send = $('#send'), sent = $('#sent'), later = $('.later'), cal = $('#cal'), times = $('.times'), igNote = $('#ig-note'), msg = $('#msg');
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

  // Calendar for later dates: days that are over, or have no tables left, cannot be tapped
  const first = today.slice(0, 7), shift = (m, n) => { const [y, k] = m.split('-').map(Number), d = new Date(y, k - 1 + n, 1, 12); return `${d.getFullYear()}-${two(d.getMonth() + 1)}`; };
  const last = shift(first, 6);
  let month = first;
  const showMonth = turn => {
    const [y, m] = month.split('-').map(Number), grid = $('.cal-days');
    $('.cal-top p').textContent = say(month + '-01', { month: 'long', year: 'numeric' });
    $('[data-turn="-1"]').disabled = month === first; $('[data-turn="1"]').disabled = month === last;
    grid.replaceChildren(...['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => make('small', d)));
    for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) {
      const v = `${month}-${two(d)}`, b = make('button', d);
      b.type = 'button'; b.dataset.day = v; b.disabled = v < today || !slots(v).length;
      b.setAttribute('aria-label', say(v, { weekday: 'long', day: 'numeric', month: 'long' })); b.setAttribute('aria-pressed', v === pick.day);
      if (d === 1) b.style.gridColumnStart = date(v).getDay() + 1;
      grid.append(b);
    }
    if (turn && !matchMedia('(prefers-reduced-motion:reduce)').matches) grid.animate([{ transform: `translateX(${turn * 36}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
  };
  const openCal = on => { cal.hidden = !on; later.setAttribute('aria-expanded', on); };
  const setDay = v => {
    pick.day = v;
    const strip = $$('[name=day]').find(r => r.value === v);
    $$('[name=day]').forEach(r => { r.checked = r === strip; });
    $$('[data-day]').forEach(b => b.setAttribute('aria-pressed', b.dataset.day === v));
    later.classList.toggle('on', !strip);
    later.textContent = strip ? 'Later date' : say(v, { weekday: 'short', day: 'numeric', month: 'long' });
    showTimes(); draw();
  };
  later.addEventListener('click', () => { if (cal.hidden) { month = (pick.day || today).slice(0, 7); showMonth(); }
    openCal(cal.hidden);
    // Keep the whole month clear of the send bar on phones
    if (!cal.hidden && cal.getBoundingClientRect().bottom > innerHeight - 110) later.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  });
  cal.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.turn) { month = shift(month, +b.dataset.turn); return showMonth(+b.dataset.turn); }
    setDay(b.dataset.day);
    setTimeout(() => { if (cal.contains(document.activeElement)) later.focus({ preventScroll: true }); openCal(false); }, 320);
  });

  const showTimes = () => {
    const all = slots(pick.day);
    if (!all.includes(pick.time)) pick.time = null;
    times.replaceChildren();
    for (const [title, list] of [['Afternoon', all.filter(t => t < 1020)], ['Evening', all.filter(t => t >= 1020)]]) {
      if (!list.length) continue;
      const grid = make('div', null, 'grid');
      list.forEach((t, i) => { const r = radio('time', t, clock(t)); r.style.setProperty('--i', i); r.firstChild.checked = t === pick.time; grid.append(r); });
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
  // Links such as reserve.html#outdoor arrive with the seating already chosen
  const seat = [...form.seat].find(r => r.value.toLowerCase() === location.hash.slice(1));
  if (seat) { seat.checked = true; seat.closest('details').open = true; }
  form.addEventListener('submit', e => { e.preventDefault(); document.activeElement.blur(); });
  form.addEventListener('input', e => {
    const { name, value } = e.target;
    if (name === 'day') { openCal(false); return setDay(value); }
    if (name === 'time') pick.time = +value;
    draw();
  });
  draw();
}
