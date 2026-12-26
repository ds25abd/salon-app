'use strict';
const KEY = 'salon-data-v1';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const seed = () => ({
  settings: { name: 'Sairaa Bridal and Salon' },
  services: [['Haircut', 200], ['Eyebrow threading', 50], ['Facial', 600], ['Hair colour', 800], ['Waxing', 300], ['Bridal makeup', 5000]]
    .map(([name, price]) => ({ id: uid(), name, price })),
  staff: [], attendance: [], customers: [], appts: [], bills: [], stock: [], expenses: []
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
  { key: 'name', label: 'Service', required: true },
  { key: 'price', label: 'Price (₹)', type: 'number', required: true }]);
const editStock = id => edit('stock', id, 'product', [
  { key: 'name', label: 'Product', required: true },
  { key: 'qty', label: 'Quantity left', type: 'number' },
  { key: 'min', label: 'Warn when at or below', type: 'number', value: 1 }]);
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
const openShift = staffId => db.attendance.find(a => a.staffId === staffId && !a.out);
function punch(staffId) {
  const s = find('staff', staffId);
  if (s.pin && prompt(`PIN for ${s.name}`) !== s.pin) return alert('Wrong PIN');
  const open = openShift(staffId);
  if (open && open.date !== day()) {
    alert(`${s.name} did not clock out on ${open.date}. Please enter the correct time.`);
    return editShift(open.id);
  }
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
let cart = { qty: {}, customerId: '', staffId: '', discount: 0, pay: 'Cash' };

const apptCard = a => `<div class="card" data-act="appt" data-id="${a.id}"><div class="row"><b>${esc(a.time)} · ${esc(a.name)}</b><span class="muted">${esc(nameOf('staff', a.staffId, 'Me'))}</span></div><div class="muted">${esc(nameOf('services', a.service, 'Service not decided'))} ${esc(a.phone)}</div></div>`;
const apptsOn = d => db.appts.filter(a => a.date === d).sort((a, b) => a.time.localeCompare(b.time));
const low = () => db.stock.filter(p => p.qty <= p.min);

function home() {
  const bills = db.bills.filter(b => b.date === day());
  const inNow = db.staff.filter(s => openShift(s.id)?.date === day());
  return `<div class="stats">
    <div class="card">Earned today<b>${money(sum(bills, b => b.total))}</b></div>
    <div class="card">Bills today<b>${bills.length}</b></div>
    <div class="card">Bookings today<b>${apptsOn(day()).length}</b></div>
    <div class="card">Staff in now<b>${inNow.length} / ${db.staff.length}</b></div></div>
    ${low().length ? `<h2 class="warn">Buy soon</h2><div class="card">${low().map(p => `${esc(p.name)} (${p.qty} left)`).join('<br>')}</div>` : ''}
    <h2>Today's bookings</h2>${apptsOn(day()).map(apptCard).join('') || empty('No bookings today.')}`;
}

function book() {
  return `<input type="date" id="bookDate" value="${bookDate}"><p><button class="wide" data-act="appt">+ New booking</button></p>
    ${apptsOn(bookDate).map(apptCard).join('') || empty('No bookings on this day.')}`;
}

const cartTotal = () => Math.max(0, sum(db.services, s => s.price * (cart.qty[s.id] || 0)) - cart.discount);
function bill() {
  const sel = (id, list, val) => `<select id="${id}">${list.map(([v, t]) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const recent = db.bills.slice(-10).reverse();
  return `<label>Customer</label>${sel('customerId', options(db.customers, '', 'Walk-in'), cart.customerId)}
    <button class="alt" data-act="customer">+ New customer</button>
    <label>Done by</label>${sel('staffId', options(db.staff, '', 'Me'), cart.staffId)}
    <h2>Services (enter how many)</h2><div class="card">${db.services.map(s => `<div class="pick"><span>${esc(s.name)}<div class="muted">${money(s.price)}</div></span><input type="number" min="0" inputmode="numeric" data-qty="${s.id}" value="${cart.qty[s.id] || ''}" aria-label="${esc(s.name)} quantity"></div>`).join('')}</div>
    <label>Discount (₹)</label><input type="number" min="0" id="discount" value="${cart.discount || ''}">
    <label>Paid by</label>${sel('pay', ['Cash', 'UPI', 'Card'].map(x => [x, x]), cart.pay)}
    <h2>Total: <span id="total">${money(cartTotal())}</span></h2>
    <button class="wide" data-act="saveBill">Save bill</button>
    <h2>Recent bills</h2>${recent.map(b => `<div class="card" data-act="showBill" data-id="${b.id}"><div class="row"><b>${esc(b.customer)}</b><b>${money(b.total)}</b></div><div class="muted">${b.date} ${clock(b.at)} · ${esc(b.pay)} · ${esc(b.items.map(i => i.name).join(', '))}</div></div>`).join('') || empty('No bills yet.')}`;
}

function saveBill() {
  const items = db.services.filter(s => cart.qty[s.id] > 0).map(s => ({ name: s.name, price: s.price, qty: cart.qty[s.id] }));
  if (!items.length) return alert('Enter a quantity for at least one service.');
  const c = find('customers', cart.customerId);
  const b = { id: uid(), at: Date.now(), date: day(), customerId: cart.customerId, customer: c?.name ?? 'Walk-in', phone: c?.phone ?? '',
    staffId: cart.staffId, items, discount: cart.discount, total: cartTotal(), pay: cart.pay };
  db.bills.push(b);
  cart = { qty: {}, customerId: '', staffId: '', discount: 0, pay: 'Cash' };
  save(); render(); showBill(b.id);
}

function showBill(id) {
  const b = find('bills', id), dlg = $('#dlg');
  const text = [db.settings.name, `Date: ${b.date} ${clock(b.at)}`, ...b.items.map(i => `${i.name} x${i.qty}: ${money(i.price * i.qty)}`),
    b.discount ? `Discount: ${money(b.discount)}` : '', `Total: ${money(b.total)} (${b.pay})`, 'Thank you!'].filter(Boolean).join('\n');
  let phone = (b.phone || '').replace(/\D/g, '');
  if (phone.length === 10) phone = '91' + phone;
  dlg.innerHTML = `<h2>Bill: ${esc(b.customer)}</h2><p style="white-space:pre-line">${esc(text)}</p>
    <a href="https://wa.me/${phone}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener"><button>Send on WhatsApp</button></a>
    <button class="alt" id="cancel">Close</button><button class="alt" id="del">Delete bill</button>`;
  dlg.querySelector('#cancel').onclick = () => dlg.close();
  dlg.querySelector('#del').onclick = () => {
    if (confirm('Delete this bill?')) { db.bills = db.bills.filter(x => x.id !== id); save(); dlg.close(); render(); }
  };
  dlg.showModal();
}

function staffScreen() {
  const cards = db.staff.map(s => {
    const open = openShift(s.id);
    const done = db.attendance.filter(a => a.staffId === s.id && a.date === day());
    return `<div class="card"><div class="row"><b>${esc(s.name)}</b><button class="alt" data-act="staff" data-id="${s.id}">Edit</button></div>
      <div class="muted">${done.map(a => `${clock(a.in)} – ${a.out ? clock(a.out) : 'working'}`).join(', ') || 'Not clocked in today'}</div>
      ${open && open.date !== day() ? `<div class="warn">No clock-out on ${open.date}</div>` : ''}
      <button class="wide ${open ? 'alt' : ''}" data-act="punch" data-id="${s.id}">${open ? 'Clock OUT' : 'Clock IN'}</button></div>`;
  }).join('');
  const rows = db.staff.map(s => {
    const list = db.attendance.filter(a => a.staffId === s.id && a.date.startsWith(month));
    const work = db.bills.filter(b => b.staffId === s.id && b.date.startsWith(month));
    return `<tr><td>${esc(s.name)}</td><td>${new Set(list.map(a => a.date)).size}</td><td>${hours(sum(list, a => a.out ? a.out - a.in : 0))}</td><td>${money(sum(work, b => b.total))}</td></tr>`;
  }).join('');
  const log = db.attendance.filter(a => a.date.startsWith(month)).sort((a, b) => b.in - a.in);
  return `${cards || empty('Add your staff to start recording attendance.')}
    <button data-act="staff">+ Add staff</button>${db.staff.length ? '<button class="alt" data-act="shift">Add missed entry</button>' : ''}
    <h2>Monthly report</h2><input type="month" id="month" value="${month}">
    <table><tr><th>Name</th><th>Days</th><th>Hours</th><th>Work billed</th></tr>${rows}</table>
    <h2>Entries (tap to correct)</h2>${log.map(a => `<div class="card" data-act="shift" data-id="${a.id}"><div class="row"><b>${esc(nameOf('staff', a.staffId, 'Removed staff'))}</b><span>${a.date}</span></div><div class="muted">${clock(a.in)} – ${a.out ? `${clock(a.out)} · ${hours(a.out - a.in)}` : 'not clocked out'}</div></div>`).join('') || empty('No entries this month.')}`;
}

const listCard = (act, id, left, right, note = '') => `<div class="card" data-act="${act}" data-id="${id}"><div class="row"><b>${left}</b><span>${right}</span></div><div class="muted">${note}</div></div>`;
const custList = () => db.customers.filter(c => (c.name + c.phone).toLowerCase().includes(query.toLowerCase())).map(c => {
  const visits = db.bills.filter(b => b.customerId === c.id);
  const last = visits.at(-1);
  return listCard('customer', c.id, esc(c.name), esc(c.phone), `${visits.length} visits${last ? `, last ${last.date}: ${esc(last.items.map(i => i.name).join(', '))}` : ''}<br>${esc(c.notes)}`);
}).join('') || empty('No customers found.');

const pages = {
  Customers: () => `<input id="query" placeholder="Search name or phone" value="${esc(query)}"><p><button data-act="customer">+ New customer</button></p><div id="custs">${custList()}</div>`,
  Stock: () => `<button data-act="stock">+ New product</button>${db.stock.map(p => listCard('stock', p.id, esc(p.name), `${p.qty} left`, p.qty <= p.min ? '<span class="warn">Buy soon</span>' : '')).join('')}`,
  Expenses: () => `<button data-act="expense">+ New expense</button>${[...db.expenses].sort((a, b) => b.date.localeCompare(a.date)).map(x => listCard('expense', x.id, esc(x.what), money(x.amount), x.date)).join('')}`,
  Services: () => `<button data-act="service">+ New service</button>${db.services.map(s => listCard('service', s.id, esc(s.name), money(s.price))).join('')}`,
  Reports: () => {
    const bills = db.bills.filter(b => b.date.startsWith(month));
    const earned = sum(bills, b => b.total), spent = sum(db.expenses.filter(x => x.date.startsWith(month)), x => x.amount);
    const by = pay => money(sum(bills.filter(b => b.pay === pay), b => b.total));
    return `<input type="month" id="month" value="${month}"><p></p><div class="stats">
      <div class="card">Earned<b>${money(earned)}</b></div><div class="card">Spent<b>${money(spent)}</b></div>
      <div class="card">Left over<b>${money(earned - spent)}</b></div><div class="card">Bills<b>${bills.length}</b></div></div>
      <h2>Payments</h2><div class="card">Cash: ${by('Cash')}<br>UPI: ${by('UPI')}<br>Card: ${by('Card')}</div>`;
  },
  Settings: () => `<label>Salon name</label><input id="salonName" value="${esc(db.settings.name)}">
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
    if (!['services', 'bills', 'customers', 'staff'].every(k => Array.isArray(data[k]))) throw new Error('not a backup');
    if (!confirm('Replace everything on this phone with this backup?')) return;
    db = Object.assign(seed(), data); save(); render();
  } catch (e) { alert('That file is not a salon backup.'); }
}

const tabs = { home: ['Home', home], book: ['Bookings', book], bill: ['Bill', bill], staff: ['Staff', staffScreen], more: ['More', () => sub
  ? `<button class="alt" data-act="back">‹ Back</button><h2>${sub}</h2>${pages[sub]()}`
  : Object.keys(pages).map(p => `<button class="wide alt" data-act="page" data-id="${p}">${p}</button>`).join('')] };

function render() {
  $('#title').textContent = db.settings.name;
  $('#view').innerHTML = tabs[tab][1]();
  $('#nav').innerHTML = Object.entries(tabs).map(([k, [t]]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('');
}

// ---------- events ----------
const actions = {
  appt: editAppt, customer: editCustomer, staff: editStaff, service: editService, stock: editStock, expense: editExpense,
  shift: editShift, punch, showBill, saveBill, backup,
  page: id => { sub = id; render(); }, back: () => { sub = null; render(); }
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]');
  if (t) { tab = t.dataset.tab; sub = null; render(); return scrollTo(0, 0); }
  const a = e.target.closest('[data-act]');
  if (a) actions[a.dataset.act](a.dataset.id);
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.qty) cart.qty[el.dataset.qty] = Math.max(0, Math.floor(Number(el.value)) || 0);
  else if (el.id === 'discount') cart.discount = Math.max(0, Number(el.value) || 0);
  else if (el.id === 'query') { query = el.value; $('#custs').innerHTML = custList(); return; }
  else return;
  $('#total').textContent = money(cartTotal());
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'bookDate' && el.value) { bookDate = el.value; render(); }
  else if (el.id === 'month' && el.value) { month = el.value; render(); }
  else if (['customerId', 'staffId', 'pay'].includes(el.id) && el.closest('#view')) cart[el.id] = el.value;
  else if (el.id === 'salonName') { db.settings.name = el.value.trim() || 'Sairaa Bridal and Salon'; save(); render(); }
  else if (el.id === 'restore' && el.files[0]) restore(el.files[0]);
});

render();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
