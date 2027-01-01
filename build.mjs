// Builds the site's pages from content/. Run: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const at = p => new URL(p, import.meta.url);
const read = p => readFileSync(at(p), 'utf8');
const site = JSON.parse(read('content/site.json'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const egp = n => 'EGP ' + n.toLocaleString('en-US');
const ig = `https://www.instagram.com/${site.instagram}`;
const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapQuery)}`;
// White artwork is written as its own file: recolouring with a CSS filter is slow on phones
const whites = new Set();
const white = name => { if (!whites.has(name)) { whites.add(name); writeFileSync(at(`assets/${name}-white.svg`), read(`assets/${name}.svg`).replace(/#[0-9a-f]{6}/g, '#ffffff')); } return name + '-white'; };
const img = (name, alt = '', cls = '') => `<img src="assets/${/\bwhite\b/.test(cls) ? white(name) : name}.svg" alt="${esc(alt)}"${cls ? ` class="${cls}"` : ''}>`;
const wa = site.whatsapp.replace(/\D/g, '');
const waLink = wa && `https://wa.me/${wa}`;
const tel = `tel:${site.phone.replace(/[^+\d]/g, '').replace(/^0/, '+20')}`;

/* ---------- menu ---------- */
const chapters = [];
for (const raw of read('content/menu.txt').split('\n')) {
  const line = raw.trim();
  if (!line || line.startsWith('//')) continue;
  const f = line.replace(/^[@#]\s*/, '').split('|').map(s => s.trim());
  if (line[0] === '@') chapters.push({ title: f[0], art: f[1], bg: f[2], raw: f[3] === 'raw bar starts here', sections: [] });
  else if (line[0] === '#') chapters.at(-1).sections.push({ id: slug(f[0]), title: f[0], note: f[1] || '', items: [] });
  else {
    const sec = chapters.at(-1).sections.at(-1);
    const name = f[0].replace(/[*^]+$/, '');
    const price = Number((f[1] || '').replace(/,/g, ''));
    if (!price) throw new Error(`Missing price in content/menu.txt: ${line}`);
    sec.items.push({ name, price, desc: f[2] || '', starred: /\*/.test(f[0]), spicy: /\^/.test(f[0]) });
  }
}
const sections = chapters.flatMap(c => c.sections.map(s => ({ ...s, art: c.art })));
const dancer = (cls = '') => `<div class="dancer ${cls}" aria-hidden="true">${[1, 2, 3].map(n => img('figure' + n, '', cls.includes('white') ? 'white' : '')).join('')}</div>`;
const art = name => name === 'dancer' ? dancer() : img(name);
const dish = (s, i) => `<li${i.starred || i.spicy ? ` class="${[i.starred && 'starred', i.spicy && 'spicy'].filter(Boolean).join(' ')}"` : ''}>
<h4>${esc(i.name)}${i.starred ? img('star', 'Starred', 'st') : ''}${i.spicy ? img('chili', 'Spicy') : ''}</h4><data value="${i.price}">${egp(i.price)}</data>${i.desc ? `<p>${esc(i.desc)}</p>` : ''}</li>`;
const rawBand = `<div class="raw-band" id="raw-bar"><div class="wrap"><h2>${img('rawbar', 'Raw bar', 'white')}</h2><div class="rolls">${[1, 2, 3, 4].map(n => img('roll' + n)).join('')}</div></div></div>`;
const menuBody = () => {
  return `<div class="bar" id="list"><nav class="jump" aria-label="Menu sections">${sections.map(s => `<a href="#${s.id}">${esc(s.title[0].toUpperCase() + s.title.slice(1))}</a>`).join('')}</nav>
<div class="tools" role="search"><input id="q" type="search" placeholder="Search" aria-label="Search dishes" autocomplete="off"><button type="button" data-f="starred" aria-pressed="false">${img('star')}Starred</button><button type="button" data-f="spicy" aria-pressed="false">${img('chili')}Spicy</button></div></div>
<p class="none display" role="status" hidden>No dishes match that.</p>
${chapters.map(c => `${c.raw ? rawBand : ''}<section class="chapter ${c.bg}"><div class="wrap"><div class="side"><h2 class="display">${esc(c.title)}</h2>${art(c.art)}</div>
<div class="lists${c.sections.length === 1 ? ' one' : ''}">${c.sections.map(s => `<div class="sec" id="${s.id}"><h3>${esc(s.title)}${s.note ? ` <small>(${esc(s.note)})</small>` : ''}</h3><ul>${s.items.map(i => dish(s, i)).join('\n')}</ul></div>`).join('\n')}</div></div></section>`).join('\n')}
<div class="notes"><p>If you have any allergy, please inform our servers.</p><p>All prices are inclusive of 12% service charge &amp; 14% VAT.</p></div>`;
};

/* ---------- shared parts ---------- */
const nav = [['menu', 'Menu'], ['story', 'Story'], ['journal', 'Journal'], ['visit', 'Visit']];
const hours = site.hours.map(h => `<li>${esc(h)}</li>`).join('');
const contact = [site.phone && `<a href="${tel}">${esc(site.phone)}</a>`, wa && `<a href="${waLink}">WhatsApp</a>`, site.email && `<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>`, `<a href="${ig}">@${esc(site.instagram)}</a>`].filter(Boolean).join('');
const ld = { '@context': 'https://schema.org', '@type': 'Restaurant', name: 'buyō', servesCuisine: ['Japanese', 'Asian'], address: { '@type': 'PostalAddress', streetAddress: site.address, addressLocality: 'New Cairo', addressCountry: 'EG' }, url: site.url, image: `${site.url}assets/share.png`, hasMenu: `${site.url}menu.html`, acceptsReservations: true, currenciesAccepted: 'EGP', sameAs: [ig], ...(site.phone && { telephone: tel.slice(4) }) };
const posts = n => `<div class="posts">${site.posts.slice(0, n).map((p, i) => `<iframe data-src="https://www.instagram.com/${p.replace('reel/', 'p/')}/embed/" title="Instagram post ${i + 1} from @${esc(site.instagram)}" scrolling="no" allowfullscreen></iframe>`).join('')}</div>`;

// The logo's letters, cut apart for the noren curtain
const [b, u, y, o, bar] = [...read('assets/logo.svg').matchAll(/<path d="([^"]+)"/g)].map(m => m[1]);
const noren = `<div class="noren" role="img" aria-label="A curtain reading buyō">${[[b, 25.5, 21.5], [u, 46.5, 21], [y, 66, 20.5], [o + bar, 84.6, 21.5]].map(([d, x, w]) => `<div><svg viewBox="${x} 34 ${w} 46" aria-hidden="true"><path d="${d}"/></svg></div>`).join('')}</div>`;

// Loading screen: a figure tumbles from letter to letter and each letter fills like a bowl.
// Built only from moves and fades, which phones can run without redrawing.
const letters = [[b, 25.5, 21.5], [u, 46.5, 21], [y, 66, 20.5], [o + bar, 84.6, 21.5]];
const glyph = ([d, x, w]) => `<svg viewBox="${x} 34 ${w} 46"><path d="${d}"/></svg>`;
const pose = [1, 2, 3].map(n => {
  const svg = read(`assets/figure${n}.svg`), box = svg.match(/viewBox="([^"]+)"/)[1], [, , w, h] = box.split(' ');
  return `<svg class="pose p${n}" viewBox="${box}" style="--w:${w};--h:${h}"><path d="${svg.match(/ d="([^"]+)"/)[1]}"/></svg>`;
}).join('');
const loader = `<div class="loader" role="status" aria-label="Loading buyō"><i></i><i></i><i></i><i></i>
<div class="stage" aria-hidden="true">${letters.map((l, i) => `<div class="bowl b${i}" style="--x:${(l[1] - 22).toFixed(1)};--w:${l[2]}">${glyph(l)}<div class="cup">${glyph(l)}</div></div>`).join('')}
<div class="hop-x"><div class="hop-y"><div class="spin">${pose}</div></div></div></div></div>`;
// Between pages four panels in the next page's colour close over this one, and lift off the next
const tones = { index: '#ab3b24', menu: '#e4703a', story: '#ab3b24', journal: '#231f20', reserve: '#34482f', visit: '#ab3b24', 404: '#ab3b24' };
const veil = `<div class="veil" aria-hidden="true" data-tones="${esc(JSON.stringify(tones))}"><i style="--n:0"></i><i style="--n:1"></i><i style="--n:2"></i><i style="--n:3"></i>${pose.match(/<svg class="pose p2".*?<\/svg>/)[0].replace('class="pose p2"', 'class="flip"')}</div>`;
// Changes whenever the styles or script do, so phones never mix old and new files
const stamp = createHash('sha1').update(read('styles.css') + read('script.js')).digest('hex').slice(0, 8);

const page = (file, title, desc, body, scripts = '') => writeFileSync(at(file + '.html'), `<!DOCTYPE html>
<html lang="en" style="--veil:${tones[file]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${site.url}${file === 'index' ? '' : file + '.html'}">
<meta property="og:image" content="${site.url}assets/share.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${tones[file]}">
<link rel="icon" href="assets/figure2.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Forum&amp;family=Source+Sans+3:wght@400;500;600&amp;display=swap">
<link rel="stylesheet" href="styles.css?v=${stamp}">
<script>/* Arriving or reloading shows the loading screen; moving between pages lifts the panels instead */
(() => { const n = performance.getEntriesByType('navigation')[0], inside = document.referrer.startsWith(location.origin + '/');
if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
const c = document.documentElement.classList, move = n?.type === 'back_forward' || (inside && n?.type !== 'reload');
c.add(move ? 'arriving' : 'loading'); setTimeout(() => c.remove('loading', 'leaving', 'arriving', 'away'), move ? 4000 : 8000); })()</script>
${file === 'index' ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n` : ''}</head>
<body class="p-${file}">
${loader}
${veil}
<a class="skip" href="#main">Skip to content</a>
<header class="top"><a class="brand" href="index.html" aria-label="buyō, home">${img('logo', '', 'white')}</a>${file === 'index' ? img('logo', '', 'white flyer') : ''}
<button class="burger" type="button" aria-expanded="false" aria-controls="nav"><span>Menu and pages</span></button>
<nav id="nav" aria-label="Main">${nav.map(([h, t]) => `<a href="${h}.html"${h === file ? ' aria-current="page"' : ''}>${t}</a>`).join('')}<a class="btn" href="reserve.html"${file === 'reserve' ? ' aria-current="page"' : ''}>Reserve</a></nav></header>
<main id="main">
${body}
</main>
<footer><div class="wrap cols4">
<div><h2>Find us</h2><p>${esc(site.address)}<br>${esc(site.city)}</p><a href="${esc(maps)}">Get directions</a></div>
<div><h2>${hours ? 'Hours' : 'Plan'}</h2>${hours ? `<ul>${hours}</ul>` : ''}<a href="reserve.html">Request a table</a><a href="visit.html">How to find us</a></div>
<div><h2>Eat</h2><a href="menu.html">Menu</a><a href="menu.html#raw-bar">Raw bar</a><a href="menu.html#desserts">Desserts</a></div>
<div><h2>Talk to us</h2>${contact}</div>
</div>${img('logo', '', 'white big')}</footer>
<script src="script.js?v=${stamp}"></script>${scripts}
</body>
</html>
`);
const hero = (cls, title, text, extra = '') => `<div class="hero inner ${cls}">${img('face', '', /ink|green/.test(cls) ? 'face white' : 'face')}<div class="copy"><h1>${title}</h1><p>${text}</p></div>${extra}</div>`;
const H = t => `<span class="display xl">${t}</span>`;

/* ---------- home ---------- */
page('index', 'buyō | Asian dining at 5A by the Waterway', 'buyō is an Asian dining experience at 5A by the Waterway, New Cairo: ramen and udon, robata skewers, claypots and a full raw bar.', `<div class="hero home">
${img('face', '', 'face')}
${img('sushi-hero', 'Chopsticks lifting a salmon roll while two small figures tumble around them', 'sushi')}
<div class="copy"><h1>${img('logo', 'buyō', 'white')}</h1><p>An Asian dining experience with our own rhythm</p>
<div class="row"><a class="btn" href="reserve.html">Reserve a table</a><a class="btn line" href="menu.html">See the menu</a></div></div>
</div>

<section class="say"><div class="wrap"><p class="display">Noodles lifted from the wok, skewers off the robata, fish cut at the raw bar. Everything here is in motion.</p>${dancer()}</div></section>

<div class="ways">
<a class="noodles" href="menu.html#swirl">${img('wok')}<div class="words"><h2 class="display">Swirl</h2><p>Ramen, yakisoba, soba and udon.</p></div></a>
<a class="raw" href="menu.html#raw-bar">${img('roll2')}<div class="words"><h2 class="display">Raw bar</h2><p>Rolls, sashimi, nigiri and temaki.</p></div></a>
<a class="robata" href="menu.html#from-the-robata">${img('skewers')}<div class="words"><h2 class="display">Robata</h2><p>Beef, chicken and seafood satay.</p></div></a>
</div>

<section class="insta"><div class="wrap"><div class="split"><h2 class="display">Inside the room</h2><a class="btn ink" href="journal.html">Open the journal</a></div>${posts(3)}</div></section>

<section class="belt"><div class="wrap belt-top"><h2>${img('rawbar', 'Raw bar', 'white')}</h2><div><p>Twelve rolls, then sashimi, nigiri, temaki and The Grab.</p><a class="btn" href="menu.html#raw-bar">See the raw bar</a></div></div>
<div class="track" aria-hidden="true"><div>${Array(4).fill([1, 2, 3, 4].map(n => `<span>${img('roll' + n)}</span>`).join('')).join('')}</div></div></section>

<section class="name"><div class="wrap">${img('sumo', 'A figure balancing upside down between two pairs of chopsticks holding gyoza')}
<div><h2 class="display">The name is a Japanese word for dance</h2><p>Look for the figures moving through the menu: tumbling off chopsticks, hanging over the salmon roll, landing between the gyoza.</p><a class="btn ink" href="story.html">Read our story</a></div></div></section>

<section class="come">${noren}<div class="wrap"><h2 class="display xl">Come in</h2><p>${esc(site.address)}, ${esc(site.city)}</p><div class="row"><a class="btn rust" href="reserve.html">Reserve a table</a><a class="btn ink" href="visit.html">Plan your visit</a></div></div></section>`);

/* ---------- menus ---------- */
page('menu', 'Menu | buyō', 'The full buyō menu: small plates, robata skewers, ramen and udon, claypots, mains, rolls, sashimi, nigiri and desserts, with prices.',
  hero('orange', img('menu', 'Menu'), 'Small plates, noodles from the wok, claypots, the raw bar and dessert.', img('wok', '', 'art')) + menuBody());

/* ---------- story ---------- */
const words = [['Robata', 'Japanese grilling over an open hearth, usually on skewers.', 'menu.html#from-the-robata'], ['Gyoza', 'Thin-skinned dumplings, folded and crimped along one edge.', 'menu.html#kickstarters'], ['Tataki', 'Seared hard on the outside, left rare inside, then sliced.', 'menu.html#raw-starters'], ['Ponzu', 'A sharp dressing of citrus and soy.', 'menu.html#raw-starters'], ['Goma', 'Sesame. With miso it dresses our Napa salad.', 'menu.html#umami'], ['Kosho', 'Short for yuzu kosho, a paste of citrus peel, chilli and salt.', 'menu.html#kickstarters'], ['Yakisoba', 'Noodles stir-fried in a savoury sauce.', 'menu.html#swirl'], ['Udon', 'Thick, soft wheat noodles with a good chew.', 'menu.html#swirl'], ['Soba', 'Thin noodles made with buckwheat.', 'menu.html#swirl'], ['Sando', 'The Japanese sandwich, on soft bread.', 'menu.html#hand-held-sandwiches'], ['Nigiri', 'A slice of fish over a small hand-pressed block of rice.', 'menu.html#nigiri-deluxe'], ['Temaki', 'A cone of nori rolled by hand, best eaten at once.', 'menu.html#temaki-handroll'], ['Hamachi', 'Yellowtail, a rich and buttery fish.', 'menu.html#sashimi'], ['Ebi', 'Shrimp.', 'menu.html#buyo-rolls']];
page('story', 'Story | buyō', 'Why buyō is named after dance, who the figures are, and what the words on the menu mean.',
  hero('rust', H('A restaurant named after a dance'), 'Weight, balance, a held pose, a release. Dancers know it, and so do cooks.', dancer('white art')) + `
<section class="cast"><div class="wrap"><h2 class="display">Meet the figures</h2><p class="lead">Three of them live on our menu. Each is caught halfway through a move.</p></div>
<div class="trio">${[['rust', 1, 'The reach', 'One arm up, the rest of the body following.'], ['green', 2, 'The fall', 'Upside down and entirely calm about it.'], ['orange', 3, 'The landing', 'Low, wide and steady. Dinner is served.']].map(([c, n, t, d]) => `<div class="${c}">${img('figure' + n, '', 'white')}<h3 class="display">${t}</h3><p>${d}</p></div>`).join('')}</div></section>
<section class="room"><div class="wrap"><div><h2 class="display">The room</h2><p>Clay-coloured walls and dark timber. Shelves of teapots, lanterns and old wooden plates. Light kept low and warm, with tables outside on the terrace.</p><p>The face behind our pages is the one behind our menu. Step back and you will see the eyes first.</p><a class="btn" href="journal.html">See it on the journal</a></div><div class="mask" role="img" aria-label="A stylised theatre mask, the pattern behind the menu"></div></div></section>
<section class="words-sec"><div class="wrap"><h2 class="display">Words on our menu</h2><p class="lead">A short guide, so you can order without asking. You can still ask.</p><dl>${words.map(([w, d, h]) => `<div><dt><a href="${h}">${w}</a></dt><dd>${d}</dd></div>`).join('')}</dl></div></section>
${cta()}`);

/* ---------- journal ---------- */
page('journal', 'Journal | buyō', 'Photos and films from inside buyō, straight from our Instagram.',
  hero('ink', H('Journal'), 'The room, the kitchen and the figures, as we post them.', img('squid', '', 'art sq')) + `<section class="insta"><div class="wrap">${posts(99)}<p class="after"><a class="btn rust" href="${ig}">Follow @${esc(site.instagram)}</a></p></div></section>`);

/* ---------- reserve ---------- */
// Opening hours per weekday in minutes, read from the lines in site.json, so the form only offers open times
const week = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], open = {};
for (const line of site.hours) {
  const m = line.match(/^(\w+)(?: to (\w+))?, (\d+)(?::(\d+))? (AM|PM) to (\d+)(?::(\d+))? (AM|PM)$/);
  const mins = (h, min, half) => (h % 12 + (half === 'PM' ? 12 : 0)) * 60 + +(min || 0);
  const a = m ? week.indexOf(m[1]) : -1, z = m ? week.indexOf(m[2] || m[1]) : -1;
  if (a < 0 || z < 0) throw new Error(`Write hours like "Sunday to Wednesday, 12 PM to 12 AM", not "${line}"`);
  const from = mins(m[3], m[4], m[5]), until = mins(m[6], m[7], m[8]);
  for (let d = a; ; d = (d + 1) % 7) { open[d] = [from, until <= from ? until + 1440 : until]; if (d === z) break; }
}
page('reserve', 'Reserve | buyō', 'Request a table at buyō, 5A by the Waterway, New Cairo.',
  hero('green short', H('Reserve a table'), 'Pick a day and a time, then send it to us on WhatsApp.') + `
<section class="book"><div class="wrap"><form id="book" novalidate data-ig="${esc(site.instagram)}" data-wa="${wa}" data-hours="${esc(JSON.stringify(open))}">
<noscript><p>Please call us on <a href="${tel}">${esc(site.phone)}</a> to reserve.</p></noscript>
<div class="step" role="group" aria-labelledby="l-guests"><h2 id="l-guests">Guests</h2><div class="count"><button type="button" data-by="-1" aria-label="One guest fewer">−</button><output id="guests" aria-live="polite">2</output><button type="button" data-by="1" aria-label="One guest more">+</button></div></div>
<fieldset class="step" id="s-day"><legend>Day</legend><div class="days"></div><button class="later" type="button" aria-expanded="false" aria-controls="cal">Later date</button><div id="cal" hidden><div class="cal-top"><button type="button" data-turn="-1" aria-label="Previous month">‹</button><p aria-live="polite"></p><button type="button" data-turn="1" aria-label="Next month">›</button></div><div class="cal-days"></div></div></fieldset>
<fieldset class="step" id="s-time"><legend>Time</legend><div class="times"><p>Choose a day to see its times.</p></div></fieldset>
<div class="step" id="s-name"><label for="r-name">Name</label><input id="r-name" name="name" autocomplete="name" enterkeyhint="done" placeholder="Who is the table for?"></div>
<details class="step"><summary>Seating, allergies or a celebration</summary>
<fieldset><legend class="sr">Where would you like to sit?</legend><div class="pick">${['No preference', 'Inside', 'Outside'].map((n, i) => `<label><input type="radio" name="seat" value="${n}"${i ? '' : ' checked'}><span>${n}</span></label>`).join('')}</div></fieldset>
<label class="sr" for="r-note">Anything we should know</label><textarea id="r-note" name="note" rows="3" placeholder="Allergies, a birthday, a high chair"></textarea></details>
<p class="alt">Rather not use WhatsApp? <button type="button" id="by-ig">Send it on Instagram</button> or call <a href="${tel}">${esc(site.phone)}</a>.</p>
<p class="alt" id="ig-note" role="status"></p><pre id="msg" hidden></pre></form>
<aside class="slip" aria-label="Your table"><div class="sum"><p class="s-guests"></p><p class="s-day"></p><p class="s-time"></p></div><a class="btn rust" id="send" href="https://wa.me/${wa}" target="_blank" rel="noopener"></a><p class="small" id="sent" role="status">Your table is confirmed once we reply.</p></aside></div></section>`);

/* ---------- visit ---------- */
const faq = [['Do the menu prices include service and tax?', 'Yes. Every price already includes the 12% service charge and 14% VAT.'], ['I have an allergy. What should I do?', 'Tell our servers before you order, and add it to your reservation request so the kitchen knows early.'], ['What can vegetarians eat?', 'The edamame, crispy corn, truffle mushroom gyoza, mushroom claypot, truffle udon and veggie roll list no meat or fish. Please check sauces and broths with your server before ordering.'], ['We are a big group. Can you seat us?', 'Set the number of guests on the reservation form, and we will reply with what we can do.']];
page('visit', 'Visit | buyō', 'Find buyō at 5A by the Waterway, New Cairo. Directions, contact and answers before you come.',
  hero('rust', H('Find us at 5A'), `${esc(site.address)}, ${esc(site.city)}`, `<div class="art stack figs">${[1, 2, 3].map(n => img('figure' + n, '', 'white')).join('')}</div>`) + `
<section class="where"><iframe title="Map showing ${esc(site.address)}" data-src="https://www.google.com/maps?q=${encodeURIComponent(site.mapQuery)}&amp;output=embed" loading="lazy"></iframe>
<div><h2 class="display">Getting here</h2><p>We are inside 5A by the Waterway in New Cairo. Look for the grey stone front and the buyō sign over the door.</p>${hours ? `<ul class="hrs">${hours}</ul>${site.phone ? `<p>Call <a href="${tel}">${esc(site.phone)}</a></p>` : ''}` : `<p><a href="${ig}">Message us on Instagram</a> for opening hours.</p>`}<div class="row"><a class="btn" href="${esc(maps)}">Get directions</a><a class="btn line" href="reserve.html">Reserve a table</a>${wa ? `<a class="btn line" href="${waLink}">WhatsApp</a>` : ''}</div></div></section>
<section class="faq"><div class="wrap"><h2 class="display">Before you come</h2><div>${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></div></section>`);

page('404', 'Page not found | buyō', 'This page does not exist.', hero('rust', H('This page danced off'), 'It is not here any more. The menu still is. <br><br><a class="btn" href="menu.html">See the menu</a>', dancer('white art')));

function cta() { return `<section class="cta">${img('face', '', 'face white')}<div class="wrap"><h2 class="display xl">Save a seat</h2><div class="row"><a class="btn" href="reserve.html">Reserve a table</a><a class="btn line" href="menu.html">See the menu</a></div></div></section>`; }
console.log(`Built 7 pages, ${sections.reduce((n, s) => n + s.items.length, 0)} dishes`);
