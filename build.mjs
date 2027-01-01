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
const photo = (name, alt = '', cls = '') => {
  const d = readFileSync(at(`assets/photos/${name}.jpg`)); let i = 2;
  while (!(d[i + 1] >= 0xc0 && d[i + 1] <= 0xc2)) i += 2 + d.readUInt16BE(i + 2);
  return `<img src="assets/photos/${name}.jpg" width="${d.readUInt16BE(i + 7)}" height="${d.readUInt16BE(i + 5)}" alt="${esc(alt)}"${cls ? ` class="${cls}"` : ''} loading="lazy" decoding="async">`;
};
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
const contact = [site.phone && `<a href="${tel}">${esc(site.phone)}</a>`, wa && `<a href="${waLink}">WhatsApp</a>`, site.email && `<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>`].filter(Boolean).join('');
const ld = { '@context': 'https://schema.org', '@type': 'Restaurant', name: 'buyō', servesCuisine: ['Japanese', 'Asian'], address: { '@type': 'PostalAddress', streetAddress: site.address, addressLocality: 'New Cairo', addressCountry: 'EG' }, url: site.url, image: `${site.url}assets/share.png`, hasMenu: `${site.url}menu.html`, acceptsReservations: true, currenciesAccepted: 'EGP', sameAs: [ig, `https://www.tiktok.com/@${site.tiktok}`], ...(site.phone && { telephone: tel.slice(4) }) };
const figure = (n, fill, cls = '') => { const svg = read(`assets/figure${n}.svg`); return `<svg class="${cls}" viewBox="${svg.match(/viewBox="([^"]+)"/)[1]}" fill="${fill}" aria-hidden="true"><path pathLength="1" d="${svg.match(/ d="([^"]+)"/)[1]}"/></svg>`; };
// Social pages
const socials = [['Instagram', `https://www.instagram.com/${site.instagram}/`, '<rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="4.4" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="17.3" cy="6.7" r="1.4"/>'],
  ['TikTok', `https://www.tiktok.com/@${site.tiktok}`, '<path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>']];
const reach = [wa && ['Message buyō on WhatsApp', waLink, '<path fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" d="M2.6 21.4l1.4-5A9.3 9.3 0 1 1 7.700 20z"/><path transform="translate(6.300 6.100) scale(.48)" d="M6.620 10.790c1.440 2.830 3.760 5.140 6.590 6.590l2.200-2.200c.27-.27.67-.36 1.020-.24 1.120.37 2.330.57 3.570.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.390 0-17-7.610-17-17 0-.55.45-1 1-1h3.500c.55 0 1 .45 1 1 0 1.250.2 2.450.57 3.570.11.35.03.74-.25 1.020l-2.200 2.200z"/>'],
  site.phone && ['Call buyō', tel, '<path d="M6.620 10.790c1.440 2.830 3.760 5.140 6.590 6.590l2.200-2.200c.27-.27.67-.36 1.020-.24 1.120.37 2.330.57 3.570.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.390 0-17-7.610-17-17 0-.55.45-1 1-1h3.500c.55 0 1 .45 1 1 0 1.250.2 2.450.57 3.570.11.35.03.74-.25 1.020l-2.200 2.200z"/>']].filter(Boolean);
const tiles = list => `<div class="follow">${list.map(([n, h, d]) => `<a class="soc" href="${esc(h)}"${h.startsWith('tel:') ? '' : ' target="_blank" rel="noopener"'} aria-label="${n}"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg></a>`).join('')}</div>`;
const pages = socials.map(([n, ...rest]) => [`buyō on ${n}`, ...rest]);
const follow = tiles(pages), menuIcons = tiles([...pages, ...reach]);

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
<nav id="nav" aria-label="Main">${nav.map(([h, t]) => `<a href="${h}.html"${h === file ? ' aria-current="page"' : ''}>${t}</a>`).join('')}<a class="btn" href="reserve.html"${file === 'reserve' ? ' aria-current="page"' : ''}>Reserve</a>${menuIcons}</nav></header>
<main id="main">
${body}
</main>
<footer><div class="wrap cols4">
<div><h2>Find us</h2><p>${esc(site.address)}<br>${esc(site.city)}</p><a href="${esc(maps)}">Get directions</a></div>
<div><h2>${hours ? 'Hours' : 'Plan'}</h2>${hours ? `<ul>${hours}</ul>` : ''}<a href="reserve.html">Request a table</a><a href="visit.html">How to find us</a></div>
<div><h2>Eat</h2><a href="menu.html">Menu</a><a href="menu.html#raw-bar">Raw bar</a><a href="menu.html#desserts">Desserts</a></div>
<div><h2>Talk to us</h2>${contact}</div>
<div class="follow-row"><h2 class="display">Follow</h2>${follow}</div>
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

<!-- Not links for now. They will open photos of each once we have them. -->
<div class="ways">
<div class="noodles">${img('wok')}<div class="words"><h2 class="display">Swirl</h2><p>Ramen, yakisoba, soba and udon.</p></div></div>
<div class="raw">${img('roll2')}<div class="words"><h2 class="display">Raw bar</h2><p>Rolls, sashimi, nigiri and temaki.</p></div></div>
<div class="robata">${img('skewers')}<div class="words"><h2 class="display">Robata</h2><p>Beef, chicken and seafood satay.</p></div></div>
</div>

<section class="photos"><div class="wrap"><div class="split"><h2 class="display">A look inside</h2><a class="btn ink" href="journal.html">See more photos</a></div>
<div class="shots">${[['grill', 1005, 'Skewers with a wedge of lemon smoking on a small charcoal grill'], ['booth', 575, 'A long table set for dinner in front of a green banquette'], ['painting', 941, 'A painting of waves and a hand with chopsticks, lit by two curved lamps'], ['table', 1012, 'A round table set with plates and chopsticks'], ['statues', 636, 'Two glazed statues on a tiled ledge'], ['carved', 636, 'Lettering carved into a clay red wall']].map(([n, h, alt]) => `<figure class="${n}"><img src="assets/photos/${n}.jpg" width="1080" height="${h}" alt="${alt}" loading="lazy" decoding="async"></figure>`).join('')}</div></div></section>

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
  hero('rust', H('A restaurant named after a dance'), 'A legend about a cook, a curtain and three shadows that would not sit down.', dancer('white art')) + `
<section class="tale knife">${photo('salmon', 'A long knife slicing into a block of salmon')}<div><h2 class="display">The cook who kept time</h2><p>Long ago, in a harbour town that no map bothered to name, there was a cook who worked to the beat of her own knife. One, two, turn. One, two, lift.</p><p>Sailors came in for the noodles. By the second bowl their feet were tapping. By the third, the whole room was moving and nobody could say who had started it.</p></div></section>

<section class="tale shadows"><div class="shade" aria-hidden="true">${[1, 2, 3].map(n => `<span>${figure(n, '#231f20')}</span>`).join('')}</div><div class="wrap"><h2 class="display">The night the shadows stayed</h2><p>One winter evening she hung a red curtain across the kitchen door and lit a single lamp behind it. Her shadow fell on the cloth in three pieces: one reaching, one falling, one landing.</p><p>She finished the last order, blew out the lamp and went up to bed. The shadows did not.</p></div></section>

<section class="cast"><div class="wrap"><h2 class="display">By morning there were three of them</h2><p class="lead">They had eaten the gyoza, rearranged the bowls and learned her dance. She gave each of them a name and a job.</p></div>
<div class="trio">${[['rust', 1, 'The reach', 'Always after the thing on the highest shelf. Climbs lamps, swings from chopsticks and has never once asked for help.'], ['green', 2, 'The fall', 'Upside down and entirely calm about it. Has dropped into every bowl in the house and calls it tasting.'], ['orange', 3, 'The landing', 'Low, wide and steady. Catches the other two, then catches dinner. Nothing has ever hit the floor.']].map(([c, n, t, d]) => `<div class="${c}">${img('figure' + n, '', 'white')}<div><h3 class="display">${t}</h3><p>${d}</p></div></div>`).join('')}</div></section>

<section class="tale keeper"><div><h2 class="display">The one who stands still</h2><p>Three dancers in one kitchen need somebody to watch the door. So the cook shaped a keeper out of clay, with horns that curl like steam and hands folded in its sleeves, and glazed it the colour of strong tea.</p><p>Every night at closing the keeper counts the dancers back in. One. Two. It has never got to three.</p><p>Our chefs wear the keeper on their backs, so that somebody is always watching the pass.</p></div><div class="pair">${photo('shelf', 'The glazed keeper statue on a dark shelf against carved wood')}${photo('emblem', 'The keeper embroidered in white on the back of a black chef jacket')}</div></section>

<section class="tale road"><div class="wrap"><h2 class="display">They followed the water</h2><p class="lead">When the cook hung up her knife, the dancers rolled the curtain, stacked the bowls and set off with the keeper at the front. They were looking for a floor with a good echo.</p></div>
<ol>${[['fountain', 'The keeper beside a fountain', 'They kept to rivers and harbours, and stopped wherever there was something to splash in.'], ['street', 'The keeper on a pavement beside a glass building', 'In New Cairo the keeper stood in the sun for a whole morning, listening.'], ['escalator', 'The keeper riding up an escalator', 'It took the escalator. Clay knees do not do stairs.'], ['front', 'The keeper outside the red doors, under the restaurant sign', 'Then a red door by the Waterway. The dancers knocked in time, and it opened.']].map(([n, alt, t]) => `<li>${photo(n, alt)}<p>${t}</p></li>`).join('')}</ol></section>

<section class="tale now">${photo('room', 'The dining room, with koi and dragon paintings between two tall curved lamps')}<div><h2 class="display">They are still here</h2><p>Clay-coloured walls, dark timber, lamps bent like bamboo. Somewhere between the first plate and the last, you may feel the room lean slightly to the left. That is them.</p>
<dl>${[['On the menu', 'Hanging over the salmon roll and landing between the gyoza.'], ['On the ledge', 'The keeper, in green and in black, above the round table.'], ['On the wall', 'Carved into the red clay. Look up.'], ['On these pages', 'The pattern behind every title is a face. Step back and you will see the eyes.']].map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl><a class="btn" href="journal.html">See them in the journal</a></div></section>

<section class="moves"><div class="wrap"><h2 class="display">Dinner in five moves</h2><p class="lead">The cook left one instruction: a meal should go somewhere. This is the order we would dance it in.</p>
<ol>${[['edamame', 'The opening pose', 'Small plates in the middle, everybody reaching at once.', 'kickstarters'], ['roll3', 'The cut', 'Cold, clean and quick, from the raw bar.', 'raw-bar'], ['skewers', 'The flare', 'Robata skewers, straight off the heat.', 'from-the-robata'], ['wok', 'The swirl', 'Noodles. Lift high, lean in, mind your shirt.', 'swirl'], ['figure3', 'The bow', 'Dessert, and then a slow walk by the water.', 'desserts']].map(([a, t, d, h]) => `<li><a href="menu.html#${h}">${img(a)}<h3 class="display">${t}</h3><p>${d}</p></a></li>`).join('')}</ol></div></section>
<section class="words-sec"><div class="wrap"><h2 class="display">Words on our menu</h2><p class="lead">A short guide, so you can order without asking. You can still ask.</p><dl>${words.map(([w, d, h]) => `<div><dt><a href="${h}">${w}</a></dt><dd>${d}</dd></div>`).join('')}</dl></div></section>
${cta()}`);

/* ---------- journal ---------- */
// Photos and drawn posters, mixed. A photo opens large; a poster or a film opens the real Instagram post.
const looks = {
  list: ['tall', `<span class="bucket">${['roll1', 'skewers', 'wok'].map((n, i) => `<span style="--i:${i}"><i></i>${img(n, '')}<b></b></span>`).join('')}</span>`],
  curtain: ['tall', `${photo('booth', '', 'behind')}<span class="drape"></span><span class="drape right"></span>`],
  keyhole: ['', `<span class="peek">${photo('room')}</span><svg class="door" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice"><path fill="#231f20" fill-rule="evenodd" d="M-400 -400H800V800H-400zM200 60a62 62 0 0 0 -30 116l-26 104h112l-26 -104a62 62 0 0 0 -30 -116z"/></svg>`],
  closer: ['tall', img('face', '', 'white pattern') + img('sumo', '', 'swing')],
  hands: ['', img('roll2', '', 'bob') + figure(2, '#231f20', 'under')],
  lines: ['', `<span class="trio3 drawn">${[1, 2, 3].map(n => figure(n, 'none')).join('')}</span>`],
};
const poster = ({ post, title, look, photo: shot, size = '', film, alt }) => {
  const [span, art] = shot ? [size, photo(shot, alt)] : looks[look], kind = film ? 'Film' : shot ? 'Photo' : 'Post', still = shot && !film;
  return `<button type="button" class="poster ${span} ${still ? 'still' : shot ? 'cover' : 'look-' + look}" data-post="${esc(post)}" data-kind="${kind}" data-title="${esc(title)}" aria-haspopup="dialog">${art}${still ? '' : `<span class="cap"><small>${kind}</small><span>${esc(title)}</span></span>`}</button>`;
};
const parade = [1, 2, 3, 2, 1, 3, 2, 3].map((n, i) => `<span style="--d:${-(i * .37).toFixed(2)}s">${figure(n, ['#ecf1ed', '#e4703a', '#ecf1ed', '#ab3b24'][i % 4])}</span>`).join('');
page('journal', 'Journal | buyō', 'Photos and films from buyō: the room, the kitchen and the figures.',
  hero('ink dancing', H('Journal'), 'The room, the kitchen and the figures. Tap anything to open it.', `<div class="parade" aria-hidden="true"><div>${parade}${parade}</div></div>`) + `<section class="wall"><div class="wrap">${site.posts.map(poster).join('')}</div></section>
<dialog class="viewer" aria-labelledby="v-title"><div class="v-box"><div class="v-side"><p class="v-kind"></p><h2 class="display" id="v-title"></h2><div class="row"><button type="button" class="btn" data-step="-1" aria-label="Previous">‹</button><button type="button" class="btn" data-step="1" aria-label="Next">›</button><a class="btn line" target="_blank" rel="noopener">Open on Instagram</a></div></div><div class="v-post">${dancer('white')}</div><button type="button" class="btn v-close" aria-label="Close">×</button></div></dialog>`);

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
<fieldset><legend class="sr">Where would you like to sit?</legend><div class="pick">${['No preference', 'Indoor', 'Outdoor'].map((n, i) => `<label><input type="radio" name="seat" value="${n}"${i ? '' : ' checked'}><span>${n}</span></label>`).join('')}</div></fieldset>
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
