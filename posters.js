'use strict';
// Offer posters: four designs per occasion, drawn on the phone. The owner approves the one to use.
const OCCASIONS = {
  'Pongal': 'Happy Pongal', 'Tamil New Year': 'Puthandu Vazthukal', 'Deepavali': 'Happy Deepavali', 'Navratri': 'Happy Navratri',
  'Onam': 'Happy Onam', 'Ramzan / Eid': 'Eid Mubarak', 'Christmas': 'Merry Christmas', 'New Year': 'Hello, New Year',
  "Valentine's Day": 'Be Your Own Valentine', "Women's Day": "Happy Women's Day", "Mother's Day": 'For Amma, With Love',
  'Wedding season': 'The Wedding Edit', 'Other': 'Something Special'
};
const STYLES = ['Magazine cover', 'Scrapbook', 'Soft arch', 'Big type'];
const nice = d => new Date(`${d}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const expired = p => p.to < day();

// Bundled free fonts, so posters look the same on every phone.
const fontsReady = Promise.all([
  ['Playfair', 'playfair.ttf', 'normal'], ['Playfair', 'playfair-italic.ttf', 'italic'],
  ['Caveat', 'caveat.ttf', 'normal'], ['Bebas', 'bebas.ttf', 'normal']
].map(([family, file, style]) => {
  const face = new FontFace(family, `url(fonts/${file})`, { style, weight: family === 'Bebas' ? '400' : '400 900' });
  document.fonts.add(face);
  return face.load();
})).catch(() => {});

const photos = new Map(); // data URL -> loaded image
async function loadPhoto(src) {
  if (!src || photos.has(src)) return;
  const img = new Image();
  img.src = src;
  await img.decode();
  photos.set(src, img);
}
// Shrinks a gallery photo so that it fits in the app's storage.
async function shrink(file) {
  const url = URL.createObjectURL(file), bmp = new Image();
  try {
    await new Promise((done, fail) => { bmp.onload = done; bmp.onerror = fail; bmp.src = url; });
  } finally { URL.revokeObjectURL(url); }
  const scale = Math.min(1, 1080 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}
// Fills a box with the photo, cropping the overflow (keeps more of the top, where faces usually are).
function cover(c, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height), sw = w / scale, sh = h / scale;
  c.drawImage(img, (img.width - sw) / 2, (img.height - sh) * 0.3, sw, sh, x, y, w, h);
}

// Text that wraps and shrinks to fit its box. y is the top. Returns the height used.
function write(c, text, x, y, { size, font = 'system-ui', colour, width = 920, height = size * 1.3, align = 'center', weight = 400, italic = false, spacing = 0, lead = 1.18, draw = true }) {
  let lines;
  for (; ; size -= 2) {
    c.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}, serif`;
    c.letterSpacing = `${spacing}px`;
    lines = [];
    let line = '';
    for (const word of String(text).split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && c.measureText(next).width > width) { lines.push(line); line = word; }
      else line = next;
    }
    lines.push(line);
    if ((lines.length * size * lead <= height && lines.every(l => c.measureText(l).width <= width)) || size <= 16) break;
  }
  if (draw) {
    c.fillStyle = colour; c.textAlign = align; c.textBaseline = 'top';
    lines.forEach((l, i) => c.fillText(l, x, y + i * size * lead));
  }
  c.letterSpacing = '0px';
  return lines.length * size * lead;
}

// The small print every design needs: dates, conditions, phone and address.
function details(c, p, y, colour, soft, x = 540, width = 920, align = 'center') {
  y += write(c, `VALID ${nice(p.from).toUpperCase()} – ${nice(p.to).toUpperCase()}`, x, y, { size: 30, colour, width, align, weight: 700, spacing: 2 }) + 6;
  if (p.terms) y += write(c, p.terms, x, y, { size: 26, colour: soft, width, align }) + 6;
  const contact = [db.settings.phone, db.settings.address].filter(Boolean).join('  •  ');
  if (contact) write(c, contact, x, y + 6, { size: 28, colour, width, align, height: 70 });
}

const brand = () => {
  const [first, ...rest] = db.settings.name.split(/\s+/);
  return [first.toUpperCase(), rest.join(' ').toUpperCase()];
};

const DESIGNS = [
  function magazine(c, p, img, greeting) {
    const [big, small] = brand(), cream = '#f6efe4';
    c.fillStyle = '#06393d'; c.fillRect(0, 0, 1080, 1350);
    if (img) {
      cover(c, img, 0, 0, 1080, 1350);
      const shade = (y0, y1, from, to) => {
        const g = c.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, `rgba(0,0,0,${from})`); g.addColorStop(1, `rgba(0,0,0,${to})`);
        c.fillStyle = g; c.fillRect(0, y0, 1080, y1 - y0);
      };
      shade(0, 380, 0.6, 0); shade(600, 1350, 0, 0.88);
    }
    write(c, big, 540, 45, { size: 250, font: 'Playfair', colour: cream, width: 1000, height: 320 });
    if (small) write(c, small, 540, 335, { size: 32, colour: cream, spacing: 12 });
    if (!img) write(c, greeting, 540, 450, { size: 150, font: 'Playfair', italic: true, colour: '#d9b56d', width: 900, height: 360 });
    else write(c, greeting, 70, 800, { size: 70, font: 'Playfair', italic: true, colour: '#f0cd85', align: 'left', width: 940 });
    write(c, p.offer, 70, 900, { size: 76, font: 'Playfair', weight: 700, colour: '#ffffff', align: 'left', width: 940, height: 250 });
    c.fillStyle = cream; c.fillRect(70, 1165, 120, 4);
    details(c, p, 1190, cream, '#d8d0c4', 70, 940, 'left');
  },

  function scrapbook(c, p, img, greeting) {
    const ink = '#2a2320';
    c.fillStyle = '#efe6d8'; c.fillRect(0, 0, 1080, 1350);
    c.fillStyle = 'rgba(90,70,50,.09)';
    for (let i = 0; i < 2600; i++) c.fillRect((i * 397 + i * i) % 1080, (i * 733) % 1350, 3, 3);
    const tape = (x, y, turn) => { c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = 'rgba(214,190,140,.75)'; c.fillRect(-95, -26, 190, 52); c.restore(); };
    write(c, db.settings.name, 540, 45, { size: 40, font: 'Playfair', weight: 700, colour: ink });
    write(c, greeting, 540, 110, { size: 120, font: 'Caveat', weight: 700, colour: '#00767d', height: 150 });
    c.save(); c.translate(540, 605); c.rotate(-0.045);
    c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 30; c.shadowOffsetY = 14;
    c.fillStyle = '#fffdf9'; c.fillRect(-340, -340, 680, 700);
    c.shadowColor = 'transparent';
    if (img) cover(c, img, -310, -310, 620, 540);
    else {
      c.fillStyle = '#0c5458'; c.fillRect(-310, -310, 620, 540);
      write(c, p.offer, 0, -220, { size: 100, font: 'Playfair', weight: 700, colour: '#f6efe4', width: 540, height: 400 });
    }
    write(c, img ? 'your glow up is waiting' : 'book your slot', 0, 255, { size: 58, font: 'Caveat', colour: ink, width: 600 });
    c.restore();
    tape(225, 290, -0.6); tape(860, 270, 0.55);
    if (img) write(c, p.offer, 540, 992, { size: 72, font: 'Caveat', weight: 700, colour: ink, height: 165 });
    else write(c, 'see you soon ♡', 540, 1040, { size: 80, font: 'Caveat', colour: '#b3475f' });
    details(c, p, 1190, ink, '#6d625a');
  },

  function arch(c, p, img, greeting) {
    const ink = '#4a2a24';
    c.fillStyle = '#ecdcd0'; c.fillRect(0, 0, 1080, 1350);
    const shape = inset => { c.beginPath(); c.moveTo(220 - inset, 790 + inset); c.lineTo(220 - inset, 430); c.arc(540, 430, 320 + inset, Math.PI, 0); c.lineTo(860 + inset, 790 + inset); c.closePath(); };
    write(c, db.settings.name.toUpperCase(), 540, 42, { size: 30, colour: ink, spacing: 9 });
    c.strokeStyle = '#a8705c'; c.lineWidth = 2; shape(18); c.stroke();
    c.save(); shape(0); c.clip();
    if (img) cover(c, img, 220, 110, 640, 680);
    else {
      c.fillStyle = '#b76e5d'; c.fillRect(220, 110, 640, 680);
      write(c, greeting, 540, 340, { size: 130, font: 'Playfair', italic: true, colour: '#fbf1ea', width: 520, height: 380 });
    }
    c.restore();
    if (img) write(c, greeting, 540, 835, { size: 68, font: 'Playfair', italic: true, colour: '#a14f3f' });
    write(c, p.offer, 540, img ? 935 : 880, { size: 68, font: 'Playfair', colour: ink, width: 860, height: img ? 210 : 260 });
    details(c, p, 1185, ink, '#7d5d55');
  },

  function bigType(c, p, img) {
    const teal = '#19c3b8', white = '#f4f4f0';
    c.fillStyle = '#070707'; c.fillRect(0, 0, 1080, 1350);
    write(c, db.settings.name.toUpperCase(), 70, 55, { size: 54, font: 'Bebas', colour: white, align: 'left', spacing: 6, width: 940 });
    write(c, p.occasion === 'Other' && p.title ? p.title : p.occasion, 70, 125, { size: 62, font: 'Caveat', colour: teal, align: 'left', width: 940 });
    if (img) cover(c, img, 0, 220, 1080, 540);
    const percent = p.offer.match(/\d+\s*%/)?.[0].replace(/\s/g, '');
    const top = img ? 790 : 260, room = 1140 - top;
    if (percent) {
      const size = img ? 270 : 520;
      write(c, percent, 70, top, { size, font: 'Bebas', colour: teal, align: 'left', width: 940, lead: 0.9 });
      write(c, p.offer.toUpperCase(), 70, top + size * 0.9, { size: 80, font: 'Bebas', colour: white, align: 'left', width: 940, height: room - size * 0.9, lead: 1.05 });
    } else write(c, p.offer.toUpperCase(), 70, top, { size: img ? 140 : 210, font: 'Bebas', colour: white, align: 'left', width: 940, height: room, lead: 1 });
    c.fillStyle = teal; c.fillRect(70, 1160, 940, 4);
    details(c, p, 1185, white, '#a9a9a4', 70, 940, 'left');
  }
];

function drawPoster(p, styleNo) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1350;
  const greeting = p.occasion === 'Other' && p.title ? p.title : OCCASIONS[p.occasion] || OCCASIONS.Other;
  DESIGNS[styleNo](canvas.getContext('2d'), p, photos.get(p.photo), greeting);
  return canvas;
}

async function sharePoster(id) {
  const p = find('posters', id);
  if (expired(p)) return alert('This offer has ended. Make a new poster with new dates.');
  await fontsReady; await loadPhoto(p.photo);
  const blob = await new Promise(done => drawPoster(p, p.style).toBlob(done, 'image/png'));
  const file = new File([blob], `offer-${p.from}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

let draft = null; // the offer whose four designs are on screen
function newOffer() {
  form('New offer', [
    { key: 'occasion', label: 'Occasion', type: 'select', options: Object.keys(OCCASIONS).map(o => [o, o]), value: draft?.occasion, required: true },
    { key: 'title', label: 'Heading (only for "Other")', value: draft?.title },
    { key: 'offer', label: 'Offer (example: 20% off on all facials)', value: draft?.offer, required: true },
    { key: 'from', label: 'Valid from', type: 'date', value: draft?.from ?? day(), required: true },
    { key: 'to', label: 'Valid until', type: 'date', value: draft?.to, required: true },
    { key: 'terms', label: 'Conditions (optional)', value: draft?.terms }
  ], d => {
    if (d.to < d.from) { alert('"Valid until" is before "Valid from".'); return false; }
    if (d.to < day()) { alert('This offer has already ended. Check the dates.'); return false; }
    draft = { ...d, photo: draft?.photo };
  });
}

pages['Offer posters'] = () => {
  const choices = draft ? `<h2>Choose one for ${esc(draft.occasion)}</h2>
    ${db.settings.phone ? '' : '<p class="warn">Add your phone number in More → Settings so it prints on the poster.</p>'}
    <div class="card"><label for="photo">Add a photo of your own work (a bride, hair or nails). Real photos look best.</label><input type="file" id="photo" accept="image/*">${draft.photo ? '<button class="alt" data-act="noPhoto">Remove photo</button>' : ''}</div>
    ${STYLES.map((name, i) => `<div class="card center"><img class="poster" alt="${name} design" src="${drawPoster(draft, i).toDataURL('image/jpeg', 0.8)}"><button class="wide" data-act="approve" data-id="${i}">OK, use this one</button></div>`).join('')}
    <button class="alt wide" data-act="offer">Change the offer</button><button class="alt wide" data-act="reject">None are OK, cancel</button>` : '';
  const saved = db.posters.slice().reverse().map(p => `<div class="card"><div class="row"><b>${esc(p.occasion === 'Other' && p.title ? p.title : p.occasion)}</b><span class="${expired(p) ? 'warn' : 'muted'}">${expired(p) ? 'Ended' : `Until ${nice(p.to)}`}</span></div>
    <div class="muted">${esc(p.offer)} · ${STYLES[p.style]}</div>${expired(p) ? '' : `<button data-act="share" data-id="${p.id}">Share poster</button>`}<button class="alt" data-act="removePoster" data-id="${p.id}">Delete</button></div>`).join('');
  return choices || `<button class="wide" data-act="offer">+ New offer poster</button><h2>Approved posters</h2>${saved || empty('No posters approved yet.')}`;
};

Object.assign(actions, {
  offer: newOffer,
  noPhoto: () => { delete draft.photo; render(); },
  approve: style => { db.posters.forEach(p => { if (expired(p)) delete p.photo; }); db.posters.push({ id: uid(), ...draft, style: Number(style) }); draft = null; save(); render(); scrollTo(0, 0); },
  reject: () => { draft = null; render(); },
  share: sharePoster,
  removePoster: id => { if (confirm('Delete this poster?')) { db.posters = db.posters.filter(p => p.id !== id); save(); render(); } }
});

document.addEventListener('change', async e => {
  if (e.target.id !== 'photo' || !e.target.files[0] || !draft) return;
  try {
    const src = await shrink(e.target.files[0]);
    await loadPhoto(src);
    draft.photo = src;
    render();
  } catch (error) { alert('That photo could not be opened. Try another one.'); }
});
fontsReady.then(() => { if (draft) render(); });
