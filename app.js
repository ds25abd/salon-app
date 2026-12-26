'use strict';
const KEY = 'salon-data-v1';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const seed = () => ({
  settings: { name: 'Sairaa Bridal and Salon' },
  services: [['Haircut', 200], ['Eyebrow threading', 50], ['Facial', 600], ['Hair colour', 800], ['Waxing', 300], ['Bridal makeup', 5000]]
    .map(([name, price]) => ({ id: uid(), name, price })),
  staff: [], attendance: [], customers: [], appts: [], bills: [], stock: [], moves: [], income: [], posters: [], expenses: []
});

let db = seed();
try {
  const saved = localStorage.getItem(KEY);
  if (saved) db = Object.assign(seed(), JSON.parse(saved));
} catch (e) {
  alert('Saved records could not be read. Do not add anything; restore a backup from More > Settings.');
}
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { alert('Could not save: phone storage is full or blocked.'); }
};

// ---------- helpers ----------
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const day = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clock = ms => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const money = n => '₹' + Math.round(n).toLocaleString('en-IN');
const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
const find = (list, id) => db[list].find(x => x.id === id);
const nameOf = (list, id, none = '') => find(list, id)?.name ?? none;
const hours = ms => `${Math.floor(ms / 3600000)}h ${pad(Math.floor(ms / 60000) % 60)}m`;
const options = (list, sel, none) => (none ? [['', none]] : []).concat(list.map(x => [x.id, x.name]));
const empty = text => `<p class="muted">${text}</p>`;

// Generic popup form. fields: {key,label,type,value,options,required}
function form(title, fields, onSave, onDelete) {
  const dlg = $('#dlg');
  dlg.innerHTML = `<form><h2>${esc(title)}</h2>` + fields.map(f => {
    const req = f.required ? 'required' : '';
    let input;
    if (f.type === 'select') input = `<select name="${f.key}" ${req}>${f.options.map(([v, t]) => `<option value="${esc(v)}" ${v === f.value ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    else if (f.type === 'textarea') input = `<textarea name="${f.key}" rows="3">${esc(f.value)}</textarea>`;
    else input = `<input name="${f.key}" type="${f.type || 'text'}" value="${esc(f.value)}" ${f.type === 'number' ? 'min="0" step="any"' : ''} ${req}>`;
    return `<label>${esc(f.label)}</label>${input}`;
  }).join('') + `<p><button>Save</button><button type="button" class="alt" id="cancel">Cancel</button>${onDelete ? '<button type="button" class="alt" id="del">Delete</button>' : ''}</p></form>`;
  dlg.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    fields.forEach(f => { if (f.type === 'number') data[f.key] = Number(data[f.key]) || 0; });
    if (onSave(data) === false) return;
    save(); dlg.close(); render();
  };
  dlg.querySelector('#cancel').onclick = () => dlg.close();
  if (onDelete) dlg.querySelector('#del').onclick = () => {
    if (confirm('Delete this? It cannot be undone.')) { onDelete(); save(); dlg.close(); render(); }
  };
  dlg.showModal();
}

// Add or edit one record of a list using the generic form
function edit(list, id, title, fields, extra = {}) {
  const old = id && find(list, id);
  form((old ? 'Edit ' : 'New ') + title,
    fields.map(f => ({ ...f, value: old ? old[f.key] : f.value })),
    data => { if (old) Object.assign(old, data); else db[list].push({ id: uid(), ...extra, ...data }); },
    old ? () => { db[list] = db[list].filter(x => x.id !== id); } : null);
}

// ---------- owner lock ----------
// One PIN when the app opens. A screen lock only: the records are not encrypted.
let unlocked = false, hiddenAt = 0;
async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(db.settings.salt + text));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function ask(title, fields, onOk, extra = '') {
  const dlg = $('#dlg');
  dlg.innerHTML = `<form><h2>${title}</h2>${fields.map(([key, label]) => `<label>${label}</label><input name="${key}" type="password" inputmode="numeric" autocomplete="off" required>`).join('')}
    <p class="warn" id="msg"></p><p><button>OK</button><button type="button" class="alt" id="cancel">Cancel</button>${extra}</p></form>`;
  dlg.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const error = await onOk(Object.fromEntries(new FormData(e.target)));
    if (error) $('#msg').textContent = error;
  };
  dlg.querySelector('#cancel').onclick = () => dlg.close();
  dlg.showModal();
}
function opened() { unlocked = true; tab = 'home'; sub = null; $('#dlg').close(); render(); }
function setPin() {
  ask('Set the owner PIN', [['pin', 'New PIN (4 or more digits)'], ['again', 'Type it again']], async d => {
    if (!/^\d{4,}$/.test(d.pin)) return 'Use at least 4 digits.';
    if (d.pin !== d.again) return 'The two PINs do not match.';
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0]).padStart(10, '0');
    db.settings.salt = uid() + uid();
    db.settings.pin = await hash(d.pin);
    db.settings.recovery = await hash(code);
    save();
    alert(`Write this recovery code on paper and keep it safe:\n\n${code}\n\nIt is the only way in if you forget the PIN.`);
    opened();
  });
}
function lock() { unlocked = false; $('#dlg').close(); $('#dlg').innerHTML = ''; render(); }
// The first screen: PIN for the owner, clock in/out for staff. No other records are shown here.
function lockScreen() {
  const entry = db.settings.pin
    ? `<form id="pinForm"><label for="pin">Enter your PIN</label><input id="pin" type="password" inputmode="numeric" autocomplete="off" required><p class="warn" id="pinMsg"></p><button class="wide">Open</button></form><button class="alt wide" data-act="forgot">Forgot PIN</button>`
    : `<p>Choose a PIN to protect your salon records.</p><button class="wide" data-act="unlock">Set my PIN</button>`;
  return `<div class="card center">${entry}</div>${db.staff.length ? `<h2>Staff clock in / out</h2>${db.staff.map(staffCard).join('')}` : ''}`;
}
function forgot() {
  ask('Forgot PIN', [['code', 'Recovery code']], async d => {
    if (await hash(d.code.trim()) !== db.settings.recovery) return 'Wrong recovery code.';
    setPin();
  });
}
document.addEventListener('submit', async e => {
  if (e.target.id !== 'pinForm') return;
  e.preventDefault();
  if (await hash($('#pin').value) === db.settings.pin) opened();
  else { $('#pin').value = ''; $('#pinMsg').textContent = 'Wrong PIN.'; }
});

// ---------- editors ----------
const editCustomer = id => edit('customers', id, 'customer', [
  { key: 'name', label: 'Name', required: true },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'notes', label: 'Notes (hair colour, allergies, likes)', type: 'textarea' }]);
const editStaff = id => edit('staff', id, 'staff member', [
  { key: 'name', label: 'Name', required: true },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'pin', label: 'Clock-in PIN (optional)', type: 'tel' }]);
const editService = id => edit('services', id, 'service', [
  { key: 'name', label: 'Service', required: true }]);
const logMove = (name, change, qty) => { db.moves.push({ at: Date.now(), name, change, qty }); db.moves = db.moves.slice(-500); };
function editStock(id) {
  const old = id && find('stock', id);
  form(old ? 'Edit product' : 'New product', [
    { key: 'name', label: 'Product', value: old?.name, required: true },
    { key: 'qty', label: 'Quantity in stock', type: 'number', value: old?.qty },
    { key: 'min', label: 'Warn when at or below', type: 'number', value: old?.min ?? 1 },
    { key: 'cost', label: 'Cost of one (₹, optional)', type: 'number', value: old?.cost }
  ], d => {
    const change = d.qty - (old?.qty ?? 0);
    if (old) Object.assign(old, d); else db.stock.push({ id: uid(), ...d });
    if (change || !old) logMove(d.name, change, d.qty);
  }, old ? () => { logMove(`${old.name} (deleted)`, -old.qty, 0); db.stock = db.stock.filter(x => x.id !== id); } : null);
}
function adjust(id, by) {
  const p = find('stock', id);
  if (p.qty + by < 0) return;
  p.qty += by;
  logMove(p.name, by, p.qty);
  save(); render();
}
const stockList = () => db.stock.filter(p => p.name.toLowerCase().includes(query.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)).map(p =>
  `<div class="card"><div class="row"><b>${esc(p.name)}</b><span>${p.qty} in stock</span></div>${p.qty <= p.min ? '<div class="warn">Buy soon</div>' : ''}
  <button data-act="less" data-id="${p.id}">− Used 1</button><button data-act="more" data-id="${p.id}">+ Added 1</button><button class="alt" data-act="stock" data-id="${p.id}">Edit</button></div>`).join('') || empty('No products found.');
function stockScreen() {
  return `<div class="stats"><div class="card">Products<b>${db.stock.length}</b></div><div class="card">Stock value<b>${money(sum(db.stock, p => p.qty * (p.cost || 0)))}</b></div></div>
    <p><button class="wide" data-act="stock">+ New product</button></p><input id="query" placeholder="Search product" value="${esc(query)}"><p></p><div id="list">${stockList()}</div>
    <h2>Stock history</h2><div class="card">${db.moves.slice(-20).reverse().map(m => `<div class="pick"><span>${esc(m.name)}<div class="muted">${day(new Date(m.at))} ${clock(m.at)}</div></span><b>${m.change > 0 ? '+' : ''}${m.change} → ${m.qty}</b></div>`).join('') || empty('No changes yet.')}</div>`;
}

const editIncome = id => edit('income', id, 'earning', [
  { key: 'date', label: 'Date', type: 'date', value: day(), required: true },
  { key: 'amount', label: 'Amount earned (₹)', type: 'number', required: true },
  { key: 'what', label: 'Note (optional)' }]);
const editExpense = id => edit('expenses', id, 'expense', [
  { key: 'date', label: 'Date', type: 'date', value: day(), required: true },
  { key: 'what', label: 'Spent on', required: true },
  { key: 'amount', label: 'Amount (₹)', type: 'number', required: true }]);
const editAppt = id => edit('appts', id, 'booking', [
  { key: 'date', label: 'Date', type: 'date', value: bookDate, required: true },
  { key: 'time', label: 'Time', type: 'time', required: true },
  { key: 'name', label: 'Customer name', required: true },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'service', label: 'Service', type: 'select', options: options(db.services, '', 'Not decided') },
  { key: 'staffId', label: 'Staff', type: 'select', options: options(db.staff, '', 'Me') }]);

// ---------- attendance ----------
const openShift = staffId => db.attendance.find(a => a.staffId === staffId && !a.out && a.date === day());
const missed = () => db.attendance.filter(a => !a.out && a.date < day());
function punch(staffId) {
  const s = find('staff', staffId);
  if (s.pin && prompt(`PIN for ${s.name}`) !== s.pin) return alert('Wrong PIN');
  const open = openShift(staffId);
  if (open) open.out = Date.now();
  else db.attendance.push({ id: uid(), staffId, date: day(), in: Date.now(), out: null });
  save(); render();
}
function editShift(id) {
  const a = id && find('attendance', id);
  form(a ? 'Correct attendance' : 'Add attendance', [
    { key: 'staffId', label: 'Staff', type: 'select', options: options(db.staff), value: a?.staffId, required: true },
    { key: 'date', label: 'Date', type: 'date', value: a?.date ?? day(), required: true },
    { key: 'in', label: 'Clock in', type: 'time', value: a ? clock(a.in) : '', required: true },
    { key: 'out', label: 'Clock out (empty if still working)', type: 'time', value: a?.out ? clock(a.out) : '' }
  ], d => {
    const at = t => new Date(`${d.date}T${t}`).getTime();
    const rec = { staffId: d.staffId, date: d.date, in: at(d.in), out: d.out ? at(d.out) : null };
    if (rec.out && rec.out <= rec.in) { alert('Clock out must be after clock in.'); return false; }
    if (a) Object.assign(a, rec); else db.attendance.push({ id: uid(), ...rec });
  }, a ? () => { db.attendance = db.attendance.filter(x => x.id !== id); } : null);
}

// ---------- screens ----------
let tab = 'home', sub = null, bookDate = day(), month = day().slice(0, 7), query = '';

const apptCard = a => `<div class="card" data-act="appt" data-id="${a.id}"><div class="row"><b>${esc(a.time)} · ${esc(a.name)}</b><span class="muted">${esc(nameOf('staff', a.staffId, 'Me'))}</span></div><div class="muted">${esc(nameOf('services', a.service, 'Service not decided'))} ${esc(a.phone)}</div></div>`;
const apptsOn = d => db.appts.filter(a => a.date === d).sort((a, b) => a.time.localeCompare(b.time));
const low = () => db.stock.filter(p => p.qty <= p.min);

function home() {
  const inNow = db.staff.filter(s => openShift(s.id));
  const tile = (act, id, label) => `<button class="tile" data-act="${act}" data-id="${id}">${label}</button>`;
  return `<div class="tiles">${tile('income', '', '+ Add earning')}${tile('appt', '', '+ New booking')}${tile('open', 'Earnings', 'Monthly earnings')}${tile('open', 'Offer posters', 'Offer posters')}</div>
    <div class="stats"><div class="card">Earned this month<b>${money(earnedIn(day().slice(0, 7)))}</b></div>
    <div class="card">Staff in now<b>${inNow.length} / ${db.staff.length}</b></div></div>
    ${low().length ? `<h2 class="warn">Buy soon</h2><div class="card">${low().map(p => `${esc(p.name)} (${p.qty} left)`).join('<br>')}</div>` : ''}
    ${missed().length ? `<h2 class="warn">Forgot to clock out (tap to fix)</h2>${missed().map(a => `<div class="card" data-act="shift" data-id="${a.id}">${esc(nameOf('staff', a.staffId, 'Removed staff'))} · ${a.date}</div>`).join('')}` : ''}
    <h2>Today's bookings</h2>${apptsOn(day()).map(apptCard).join('') || empty('No bookings today.')}`;
}

function book() {
  return `<input type="date" id="bookDate" value="${bookDate}"><p><button class="wide" data-act="appt">+ New booking</button></p>
    ${apptsOn(bookDate).map(apptCard).join('') || empty('No bookings on this day.')}`;
}

function staffCard(s) {
  const open = openShift(s.id);
  const done = db.attendance.filter(a => a.staffId === s.id && a.date === day());
  return `<div class="card"><div class="row"><b>${esc(s.name)}</b>${unlocked ? `<button class="alt" data-act="staff" data-id="${s.id}">Edit</button>` : ''}</div>
    <div class="muted">${done.map(a => `${clock(a.in)} – ${a.out ? clock(a.out) : 'working'}`).join(', ') || 'Not clocked in today'}</div>
    <button class="wide ${open ? 'alt' : ''}" data-act="punch" data-id="${s.id}">${open ? 'Clock OUT' : 'Clock IN'}</button></div>`;
}
function staffScreen() {
  const cards = db.staff.map(staffCard).join('');
  const rows = db.staff.map(s => {
    const list = db.attendance.filter(a => a.staffId === s.id && a.date.startsWith(month));
    return `<tr><td>${esc(s.name)}</td><td>${new Set(list.map(a => a.date)).size}</td><td>${hours(sum(list, a => a.out ? a.out - a.in : 0))}</td></tr>`;
  }).join('');
  const log = db.attendance.filter(a => a.date.startsWith(month)).sort((a, b) => b.in - a.in);
  return `${cards || empty('No staff added yet.')}
    <button data-act="staff">+ Add staff</button>${db.staff.length ? '<button class="alt" data-act="shift">Add missed entry</button>' : ''}
    <h2>Monthly report</h2><input type="month" id="month" value="${month}">
    <table><tr><th>Name</th><th>Days</th><th>Hours</th></tr>${rows}</table>
    <h2>Entries (tap to correct)</h2>${log.map(a => `<div class="card" data-act="shift" data-id="${a.id}"><div class="row"><b>${esc(nameOf('staff', a.staffId, 'Removed staff'))}</b><span>${a.date}</span></div><div class="muted">${clock(a.in)} – ${a.out ? `${clock(a.out)} · ${hours(a.out - a.in)}` : 'not clocked out'}</div></div>`).join('') || empty('No entries this month.')}`;
}

const listCard = (act, id, left, right, note = '') => `<div class="card" data-act="${act}" data-id="${id}"><div class="row"><b>${left}</b><span>${right}</span></div><div class="muted">${note}</div></div>`;
const custList = () => db.customers.filter(c => (c.name + c.phone).toLowerCase().includes(query.toLowerCase())).map(c => {
  return listCard('customer', c.id, esc(c.name), esc(c.phone), esc(c.notes));
}).join('') || empty('No customers found.');

// Month-by-month comparison: one bar per month for the last 12, starting at the first month with an entry.
const earnedIn = m => sum(db.income.filter(x => x.date.startsWith(m)), x => x.amount);
const monthBack = (m, n) => day(new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 - n, 1)).slice(0, 7);
const monthName = m => new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
function compare() {
  const diff = earnedIn(month) - earnedIn(monthBack(month, 1));
  return diff ? `${money(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than ${monthName(monthBack(month, 1))}` : `Same as ${monthName(monthBack(month, 1))}`;
}
function chart() {
  let months = Array.from({ length: 12 }, (_, i) => monthBack(day().slice(0, 7), 11 - i));
  const first = months.findIndex(m => earnedIn(m) > 0);
  if (first < 0) return empty('The graph appears after you add an earning.');
  months = months.slice(first);
  const max = Math.max(...months.map(earnedIn));
  return `<div class="card">${months.map(m => `<div class="bar-row ${m === month ? 'on' : ''}" data-act="month" data-id="${m}"><span>${monthName(m)}</span><div><i style="width:${earnedIn(m) / max * 100}%"></i></div><b>${money(earnedIn(m))}</b></div>`).join('')}</div>`;
}

const pages = {
  Earnings: () => {
    const inMonth = list => db[list].filter(x => x.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
    const got = inMonth('income'), earned = sum(got, x => x.amount), spent = sum(inMonth('expenses'), x => x.amount);
    return `<input type="month" id="month" value="${month}"><p><button class="wide" data-act="income">+ Add earning</button></p>
      <div class="card center">Earned this month<div class="big">${money(earned)}</div><div class="muted">${compare()}</div></div>
      <div class="stats"><div class="card">Spent<b>${money(spent)}</b></div><div class="card">Left over<b>${money(earned - spent)}</b></div></div>
      <h2>Month by month</h2>${chart()}
      <h2>Entries (tap to correct)</h2>${got.map(x => listCard('income', x.id, x.date, money(x.amount), esc(x.what))).join('') || empty('No earnings entered this month.')}`;
  },
  Customers: () => `<input id="query" placeholder="Search name or phone" value="${esc(query)}"><p><button data-act="customer">+ New customer</button></p><div id="list">${custList()}</div>`,
  Expenses: () => `<button data-act="expense">+ New expense</button>${[...db.expenses].sort((a, b) => b.date.localeCompare(a.date)).map(x => listCard('expense', x.id, esc(x.what), money(x.amount), x.date)).join('')}`,
  Services: () => `<button data-act="service">+ New service</button>${db.services.map(s => listCard('service', s.id, esc(s.name), '')).join('')}`,
  Settings: () => `<label>Salon name</label><input id="salonName" value="${esc(db.settings.name)}">
    <label>Phone number (printed on posters)</label><input id="phone" type="tel" value="${esc(db.settings.phone)}">
    <label>Address (printed on posters)</label><input id="address" value="${esc(db.settings.address)}">
    <h2>Security</h2><button data-act="changePin">Change owner PIN</button>
    <h2>Backup</h2><p class="muted">Records are kept only on this phone. Save a backup every week and send it to yourself on WhatsApp or Google Drive.</p>
    <button data-act="backup">Save backup</button><label>Restore from a backup file</label><input type="file" id="restore" accept=".json">`
};

function backup() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' }));
  a.download = `salon-backup-${day()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function restore(file) {
  try {
    const data = JSON.parse(await file.text());
    if (!['services', 'customers', 'staff', 'stock'].every(k => Array.isArray(data[k]))) throw new Error('not a backup');
    if (!confirm('Replace everything on this phone with this backup?')) return;
    db = Object.assign(seed(), data); save(); render();
  } catch (e) { alert('That file is not a salon backup.'); }
}

const tabs = { home: ['Home', home], book: ['Bookings', book], stock: ['Stock', stockScreen], staff: ['Staff', staffScreen], more: ['More', () => sub
  ? `<button class="alt" data-act="back">‹ Back</button><h2>${sub}</h2>${pages[sub]()}`
  : Object.keys(pages).map(p => `<button class="wide alt" data-act="page" data-id="${p}">${p}</button>`).join('')] };

function render() {
  $('#title').textContent = db.settings.name;
  $('#lockBtn').hidden = $('#nav').hidden = !unlocked;
  if (!unlocked) { $('#view').innerHTML = lockScreen(); return; }
  $('#view').innerHTML = tabs[tab][1]();
  $('#nav').innerHTML = Object.entries(tabs).map(([k, [t]]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('');
}

// ---------- events ----------
const actions = {
  appt: editAppt, customer: editCustomer, staff: editStaff, service: editService, stock: editStock, expense: editExpense, income: editIncome,
  shift: editShift, punch, backup, unlock: () => setPin(), forgot, lock,
  open: id => { tab = 'more'; sub = id; render(); scrollTo(0, 0); }, changePin: () => setPin(),
  month: id => { month = id; render(); }, less: id => adjust(id, -1), more: id => adjust(id, 1),
  page: id => { sub = id; render(); }, back: () => { sub = null; render(); }
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]');
  if (t) { tab = t.dataset.tab; sub = null; query = ''; render(); return scrollTo(0, 0); }
  const a = e.target.closest('[data-act]');
  if (a) actions[a.dataset.act](a.dataset.id);
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id !== 'query') return;
  query = el.value;
  $('#list').innerHTML = tab === 'stock' ? stockList() : custList();
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'bookDate' && el.value) { bookDate = el.value; render(); }
  else if (el.id === 'month' && el.value) { month = el.value; render(); }
  else if (el.id === 'salonName') { db.settings.name = el.value.trim() || 'Sairaa Bridal and Salon'; save(); render(); }
  else if (el.id === 'phone' || el.id === 'address') { db.settings[el.id] = el.value.trim(); save(); }
  else if (el.id === 'restore' && el.files[0]) restore(el.files[0]);
});

// Coming back after five minutes away counts as opening the app again.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (unlocked && Date.now() - hiddenAt > 300000) lock();
});

render();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
