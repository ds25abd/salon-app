'use strict';
// Offer posters: four designs per occasion, drawn on the phone. The owner approves the one to use.
const OCCASIONS = {
  'Pongal': ['🌾', '☀️', 'Happy Pongal'],
  'Tamil New Year': ['🌸', '🥭', 'Puthandu Vazthukal'],
  'Deepavali': ['🪔', '🎆', 'Happy Deepavali'],
  'Navratri': ['🌺', '🪔', 'Happy Navratri'],
  'Onam': ['🌼', '🛶', 'Happy Onam'],
  'Ramzan / Eid': ['🌙', '⭐', 'Eid Mubarak'],
  'Christmas': ['🎄', '⭐', 'Merry Christmas'],
  'New Year': ['🎉', '🎆', 'Happy New Year'],
  "Valentine's Day": ['💖', '🌹', "Happy Valentine's Day"],
  "Women's Day": ['💐', '👑', "Happy Women's Day"],
  "Mother's Day": ['💐', '💖', "Happy Mother's Day"],
  'Wedding season': ['👰', '💍', 'Wedding Season Special'],
  'Other': ['✨', '🎀', 'Special Offer']
};
const STYLES = [
  { name: 'Peacock', bg: ['#000000', '#00565b', '#000000'], main: '#ffffff', accent: '#2fe0d3', panel: 'rgba(0,0,0,.55)', art: 'feathers' },
  { name: 'Festive', bg: ['#4a0418', '#a3123a', '#4a0418'], main: '#fff7e6', accent: '#ffc94d', panel: 'rgba(0,0,0,.3)', art: 'rangoli' },
  { name: 'Elegant', bg: ['#fffdf7', '#f4ecdc', '#fffdf7'], main: '#10282a', accent: '#00767d', panel: 'rgba(255,255,255,.8)', art: 'frame' },
  { name: 'Bright', bg: ['#3b1466', '#006d8f', '#00a896'], main: '#ffffff', accent: '#ffe66d', panel: 'rgba(0,0,0,.25)', art: 'confetti' }
];
const nice = d => new Date(`${d}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const expired = p => p.to < day();

function decorate(c, style) {
  const dot = (x, y, r, colour) => { c.fillStyle = colour; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const oval = (x, y, rx, ry, turn, colour) => { c.fillStyle = colour; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, 7); c.fill(); };
  if (style.art === 'feathers') {
    [[90, 1.0], [990, -1.0]].forEach(([x, lean]) => [0, 1].forEach(i => {
      const y = 1260 - i * 150, px = x + lean * i * 14;
      oval(px, y, 62, 105, lean * 0.5, 'rgba(18,181,172,.45)');
      oval(px, y - 14, 38, 55, lean * 0.5, '#c9a227');
      oval(px, y - 8, 25, 36, lean * 0.5, '#0b3d91');
      dot(px, y - 2, 12, '#000');
    }));
  } else if (style.art === 'rangoli') {
    [[0, 0], [1080, 0], [0, 1350], [1080, 1350]].forEach(([x, y]) => [90, 150, 210].forEach((r, ring) => {
      for (let i = 0; i < 32; i++) dot(x + r * Math.cos(i * Math.PI / 16), y + r * Math.sin(i * Math.PI / 16), 10 - ring * 2, ring % 2 ? '#fff7e6' : '#ffc94d');
    }));
  } else if (style.art === 'frame') {
    c.strokeStyle = style.accent;
    c.lineWidth = 8; c.strokeRect(36, 36, 1008, 1278);
    c.lineWidth = 2; c.strokeRect(58, 58, 964, 1234);
    [[58, 58], [1022, 58], [58, 1292], [1022, 1292]].forEach(([x, y]) => dot(x, y, 22, style.accent));
  } else {
    const colours = ['#ffe66d', '#ff6b9d', '#4ef0d8', '#ffffff'];
    for (let i = 0; i < 130; i++) {
      // fixed pattern so the approved poster looks the same every time
      const x = (i * 397) % 1080, y = (i * 733) % 1350;
      if (x > 120 && x < 960 && y > 100 && y < 1260) continue;
      oval(x, y, 16, 7, i, colours[i % 4]);
    }
  }
}

// Writes centred text, wrapping and shrinking until it fits. Returns the height used.
function fit(c, text, y, size, maxHeight, colour, weight = 700, font = 'system-ui, sans-serif') {
  let lines;
  for (; ; size -= 3) {
    c.font = `${weight} ${size}px ${font}`;
    lines = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && c.measureText(next).width > 860) { lines.push(line); line = word; }
      else line = next;
    }
    lines.push(line);
    const fits = lines.length * size * 1.2 <= maxHeight && lines.every(l => c.measureText(l).width <= 860);
    if (fits || size <= 20) break;
  }
  c.fillStyle = colour;
  lines.forEach((l, i) => c.fillText(l, 540, y + i * size * 1.2 + size / 2));
  return lines.length * size * 1.2;
}

function drawPoster(p, styleNo) {
  const style = STYLES[styleNo], [icon, icon2, greeting] = OCCASIONS[p.occasion] || OCCASIONS.Other;
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1350;
  const c = canvas.getContext('2d');
  const g = c.createLinearGradient(0, 0, 400, 1350);
  style.bg.forEach((colour, i) => g.addColorStop(i / 2, colour));
  c.fillStyle = g; c.fillRect(0, 0, 1080, 1350);
  decorate(c, style);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const serif = 'Georgia, serif';
  fit(c, db.settings.name, 90, 56, 140, style.accent, 700, serif);
  c.font = '130px sans-serif'; c.fillStyle = style.main;
  c.fillText(`${icon} ${icon2}`, 540, 315);
  fit(c, p.occasion === 'Other' && p.title ? p.title : greeting, 420, 88, 210, style.main, 700, serif);
  c.fillStyle = style.panel; c.fillRect(80, 650, 920, 330);
  c.strokeStyle = style.accent; c.lineWidth = 4; c.strokeRect(80, 650, 920, 330);
  const height = fit(document.createElement('canvas').getContext('2d'), p.offer, 0, 100, 290, style.accent, 800);
  fit(c, p.offer, 815 - height / 2, 100, 290, style.accent, 800);
  fit(c, `Offer valid ${nice(p.from)} to ${nice(p.to)}`, 1015, 40, 60, style.main);
  if (p.terms) fit(c, p.terms, 1080, 30, 80, style.main, 400);
  const contact = [db.settings.phone && `📞 ${db.settings.phone}`, db.settings.address].filter(Boolean);
  if (contact[0]) fit(c, contact[0], 1180, 40, 55, style.main);
  if (contact[1]) fit(c, contact[1], 1240, 30, 75, style.main, 400);
  return canvas;
}

async function sharePoster(id) {
  const p = find('posters', id);
  if (expired(p)) return alert('This offer has ended. Make a new poster with new dates.');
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
    draft = d;
  });
}

pages['Offer posters'] = () => {
  const choices = draft ? `<h2>Choose one for ${esc(draft.occasion)}</h2>
    ${db.settings.phone ? '' : '<p class="warn">Add your phone number in More → Settings so it prints on the poster.</p>'}
    ${STYLES.map((s, i) => `<div class="card center"><img class="poster" alt="${s.name} design" src="${drawPoster(draft, i).toDataURL('image/jpeg', 0.8)}"><button class="wide" data-act="approve" data-id="${i}">OK, use this one</button></div>`).join('')}
    <button class="alt wide" data-act="offer">Change the offer</button><button class="alt wide" data-act="reject">None are OK, cancel</button>` : '';
  const saved = db.posters.slice().reverse().map(p => `<div class="card"><div class="row"><b>${esc(p.occasion === 'Other' && p.title ? p.title : p.occasion)}</b><span class="${expired(p) ? 'warn' : 'muted'}">${expired(p) ? 'Ended' : `Until ${nice(p.to)}`}</span></div>
    <div class="muted">${esc(p.offer)} · ${STYLES[p.style].name}</div>${expired(p) ? '' : `<button data-act="share" data-id="${p.id}">Share poster</button>`}<button class="alt" data-act="removePoster" data-id="${p.id}">Delete</button></div>`).join('');
  return choices || `<button class="wide" data-act="offer">+ New offer poster</button><h2>Approved posters</h2>${saved || empty('No posters approved yet.')}`;
};

Object.assign(actions, {
  offer: newOffer,
  approve: style => { db.posters.push({ id: uid(), ...draft, style: Number(style) }); draft = null; save(); render(); scrollTo(0, 0); },
  reject: () => { draft = null; render(); },
  share: sharePoster,
  removePoster: id => { if (confirm('Delete this poster?')) { db.posters = db.posters.filter(p => p.id !== id); save(); render(); } }
});
