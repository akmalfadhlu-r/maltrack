/* MALTRACK core: API client, helpers, UI primitives, router */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = n => (Number(n) < 0 ? '-' : '') + 'Rp ' + Math.abs(Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 });
const short = v => v >= 1e6 ? +(v / 1e6).toFixed(1) + 'jt' : v >= 1e3 ? +(v / 1e3).toFixed(1) + 'rb' : v;
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fdate = s => s ? new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const icons = () => window.lucide && lucide.createIcons();
/* ---- input nominal: 10000 -> 10.000 (titik ribuan, koma desimal) ---- */
const fmtMoney = v => (v === '' || v == null || isNaN(Number(v))) ? '' : Number(v).toLocaleString('id-ID', { maximumFractionDigits: 2 });
const moneyMask = s => {
  s = String(s); const neg = s.trim().startsWith('-'); s = s.replace(/[^\d,]/g, '');
  const [a, ...r] = s.split(','); let i = a.replace(/^0+(?=\d)/, ''); const d = r.length ? ',' + r.join('').slice(0, 2) : '';
  if (!i && d) i = '0';
  return (neg ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + d;
};
const parseMoney = s => String(s ?? '').replace(/\./g, '').replace(',', '.');
const formData = form => { const d = Object.fromEntries(new FormData(form)); $$('[data-money]', form).forEach(i => d[i.name] = parseMoney(i.value)); return d; };
document.addEventListener('input', e => {
  const el = e.target; if (!el.matches || !el.matches('[data-money]')) return;
  const before = el.value.slice(0, el.selectionStart ?? el.value.length).replace(/[^\d,]/g, '').length, nv = moneyMask(el.value);
  el.value = nv; let c = 0, p = 0; while (p < nv.length && c < before) { if (/[\d,]/.test(nv[p])) c++; p++; }
  try { el.setSelectionRange(p, p); } catch (x) {}
});

const S = { user: null, charts: [], hide: localStorage.getItem('mt_hide') === '1' };
const tok = {
  get: () => localStorage.getItem('mt_token') || sessionStorage.getItem('mt_token'),
  set(t, remember) { tok.clear(); (remember ? localStorage : sessionStorage).setItem('mt_token', t); },
  clear() { localStorage.removeItem('mt_token'); sessionStorage.removeItem('mt_token'); }
};

class ApiError extends Error { constructor(m, status, errors) { super(m); this.status = status; this.errors = errors || {}; } }
async function api(path, { method = 'GET', body, params, blob } = {}) {
  let url = 'api/' + path;
  if (params) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== '' && v != null) q.append(k, v); });
    const s = q.toString(); if (s) url += (url.includes('?') ? '&' : '?') + s;
  }
  const h = { Accept: 'application/json' }, t = tok.get();
  if (t) { h.Authorization = 'Bearer ' + t; h['X-Auth-Token'] = t; }
  if (body) h['Content-Type'] = 'application/json';
  let r;
  try { r = await fetch(url, { method, headers: h, body: body ? JSON.stringify(body) : undefined }); }
  catch (e) { throw new ApiError('Tidak dapat terhubung ke server. Pastikan Apache & MySQL di XAMPP aktif.', 0); }
  if (blob && r.ok) return r.blob();
  let j = null; try { j = await r.json(); } catch (e) {}
  if (!r.ok || !j || j.success === false) {
    if (r.status === 401 && t && !path.startsWith('auth/login')) { tok.clear(); S.user = null; location.hash = '#/login'; }
    throw new ApiError(j?.message || 'Terjadi kesalahan (' + r.status + ')', r.status, j?.errors);
  }
  return j.data;
}

/* ---------- UI primitives ---------- */
function toast(msg, type = 'ok') {
  const e = document.createElement('div'); e.className = 'toast ' + type; e.setAttribute('role', 'status');
  e.innerHTML = `<i data-lucide="${type === 'err' ? 'circle-alert' : type === 'info' ? 'info' : 'circle-check'}"></i><span>${esc(msg)}</span>`;
  $('#toasts').append(e); icons(); setTimeout(() => e.remove(), 3800);
}
function modal(html) {
  closeModal();
  const o = document.createElement('div'); o.className = 'overlay';
  o.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  o.addEventListener('mousedown', e => { if (e.target === o) closeModal(); });
  document.body.append(o); document.body.classList.add('noscroll'); icons();
  const f = $('input:not([type=hidden]),select,textarea', o); if (f && matchMedia('(min-width:600px)').matches) f.focus();
  return o;
}
function closeModal() { $$('.overlay').forEach(o => o.remove()); document.body.classList.remove('noscroll'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
const confirmBox = (msg, label = 'Hapus') => new Promise(res => {
  const o = modal(`<h3>Apakah Anda yakin?</h3><p class="muted">${esc(msg)}</p><div class="row gap end"><button class="btn ghost" data-r="0">Batal</button><button class="btn danger" data-r="1">${esc(label)}</button></div>`);
  o.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) { closeModal(); res(b.dataset.r === '1'); } });
});
const compressImage = (file, max = 1280) => new Promise((res, rej) => {
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82));
  };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); };
  img.src = url;
});
const imageFieldHtml = f => { const has = !!f.value; return `<div class="field" data-imgpick><label>${esc(f.label)}</label>
  <div class="imgpick-prev">${has ? `<img src="${esc(f.value)}" alt="">` : '<i data-lucide="image"></i>'}</div>
  <div class="row gap wrap"><button type="button" class="btn ghost sm" data-pick><i data-lucide="image-plus"></i><span>${has ? 'Ganti foto' : 'Pilih foto'}</span></button><button type="button" class="btn ghost sm" data-rmimg ${has ? '' : 'hidden'}><i data-lucide="trash-2"></i>Hapus foto</button></div>
  <input type="file" accept="image/*" data-file hidden><input type="hidden" name="${f.name}" value=""><input type="hidden" name="remove_image" value="">
  <p class="field-error" data-err="${f.name}"></p></div>`; };
function fieldHtml(f) {
  if (f.type === 'image') return imageFieldHtml(f);
  const id = 'f_' + f.name, v = f.value ?? ''; let c;
  if (f.type === 'select') c = `<select class="input" id="${id}" name="${f.name}">${f.options.map(o => `<option value="${esc(o.v)}" ${String(o.v) === String(v) ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>`;
  else if (f.type === 'textarea') c = `<textarea class="input" id="${id}" name="${f.name}" rows="3" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea>`;
  else c = `<input class="input" id="${id}" name="${f.name}" type="${f.type === 'number' ? 'text' : (f.type || 'text')}" value="${esc(f.type === 'number' ? fmtMoney(v) : v)}" placeholder="${esc(f.ph || '')}" ${f.type === 'number' ? 'inputmode="decimal" data-money autocomplete="off"' : ''} ${f.ac ? `autocomplete="${f.ac}"` : ''} ${f.type === 'password' ? 'data-pw' : ''}>`;
  return `<div class="field"><label for="${id}">${esc(f.label)}</label>${c}<p class="field-error" data-err="${f.name}"></p></div>`;
}
function clearErr(f) { $$('.field-error', f).forEach(p => p.textContent = ''); $$('.input.invalid', f).forEach(i => i.classList.remove('invalid')); }
function showErr(f, x) {
  let any = false;
  Object.entries(x.errors || {}).forEach(([k, m]) => {
    const p = $(`[data-err="${k}"]`, f);
    if (p) { p.textContent = m; any = true; const i = $(`[name="${k}"]`, f); i && i.classList.add('invalid'); }
  });
  if (!any) { const p = $('[data-err="_"]', f); if (p) p.textContent = x.message; else toast(x.message, 'err'); }
}
function formModal(title, fields, submit, label = 'Simpan') {
  const o = modal(`<div class="sheet-h"><h3>${esc(title)}</h3><div class="row gap">${fields.some(f => f.type === 'password') ? '<button type="button" class="icon-btn sm" data-eyeall aria-pressed="false" aria-label="Tampilkan password" title="Tampilkan password"><i data-lucide="eye"></i></button>' : ''}<button class="icon-btn sm" data-close aria-label="Tutup"><i data-lucide="x"></i></button></div></div>
    <form novalidate>${fields.map(fieldHtml).join('')}<p class="field-error" data-err="_"></p>
    <div class="row gap end"><button type="button" class="btn ghost" data-close>Batal</button><button class="btn primary" type="submit">${esc(label)}</button></div></form>`);
  const form = $('form', o);
  o.addEventListener('change', async e => {
    const fi = e.target.closest('[data-file]'); if (!fi || !fi.files[0]) return;
    const box = fi.closest('[data-imgpick]');
    try {
      const url = await compressImage(fi.files[0]);
      $('[name=image]', box).value = url; $('[name=remove_image]', box).value = '';
      $('.imgpick-prev', box).innerHTML = `<img src="${url}" alt="">`; $('[data-pick] span', box).textContent = 'Ganti foto'; $('[data-rmimg]', box).hidden = false; icons();
    } catch (x) { toast('Foto tidak dapat dibaca. Coba foto lain.', 'err'); }
    fi.value = '';
  });
  o.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { closeModal(); return; }
    const pk = e.target.closest('[data-pick]'); if (pk) { $('[data-file]', pk.closest('[data-imgpick]')).click(); return; }
    const rm = e.target.closest('[data-rmimg]');
    if (rm) {
      const box = rm.closest('[data-imgpick]'); $('[name=image]', box).value = ''; $('[name=remove_image]', box).value = '1';
      $('.imgpick-prev', box).innerHTML = '<i data-lucide="image"></i>'; $('[data-pick] span', box).textContent = 'Pilih foto'; rm.hidden = true; icons(); return;
    }
    const eye = e.target.closest('[data-eyeall]'); if (!eye) return;
    /* satu tombol mata untuk semua kolom password di form ini */
    const show = eye.getAttribute('aria-pressed') !== 'true', lbl = show ? 'Sembunyikan password' : 'Tampilkan password';
    $$('input[data-pw]', form).forEach(i => i.type = show ? 'text' : 'password');
    eye.setAttribute('aria-pressed', show); eye.setAttribute('aria-label', lbl); eye.title = lbl;
    eye.innerHTML = `<i data-lucide="${show ? 'eye-off' : 'eye'}"></i>`; icons();
  });
  form.addEventListener('submit', async e => {
    e.preventDefault(); clearErr(form);
    const b = $('[type=submit]', form); b.disabled = true; b.classList.add('loading');
    try { await submit(formData(form)); closeModal(); }
    catch (x) { if (x instanceof ApiError) showErr(form, x); else { console.error(x); toast('Terjadi kesalahan', 'err'); } }
    finally { b.disabled = false; b.classList.remove('loading'); }
  });
  return o;
}
const mark = (s = 36) => `<svg width="${s}" height="${s}" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#F97316"/><path d="M9 27l7-8 5 5 10-12" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M25 12h6v6" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const logo = s => `<span class="logo">${mark(s)}<span>MALTRACK</span></span>`;
const head = (title, right = '', back = '') => `<header class="ph">${back ? `<a class="icon-btn" href="${back}" aria-label="Kembali"><i data-lucide="chevron-left"></i></a>` : ''}<h1>${esc(title)}</h1><div class="ph-r">${right}</div></header>`;
const empty = (ic, t, p, act = '') => `<div class="state"><i data-lucide="${ic}"></i><h3>${esc(t)}</h3><p>${esc(p)}</p>${act}</div>`;
const errorHtml = e => `<div class="state"><i data-lucide="cloud-off"></i><h3>Terjadi kesalahan</h3><p>${esc(e.message)}</p><button class="btn primary" data-retry>Coba lagi</button></div>`;
const skeleton = n => Array.from({ length: n }, () => '<div class="skel"></div>').join('');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.addEventListener('click', e => { if (e.target.closest('[data-retry]')) route(); });

/* ---------- router ---------- */
const NAV = [['/', 'house', 'Beranda'], ['/history', 'receipt-text', 'Riwayat'], ['/add', 'plus', 'Tambah'], ['/wallets', 'wallet', 'Dompet'], ['/budgets', 'gauge', 'Anggaran', 1], ['/savings', 'piggy-bank', 'Tabungan', 1], ['/profile', 'user-round', 'Profil']];
const PUBLIC = ['/login', '/register'], SUB = ['/budgets', '/savings'];
const MT = { fmtMoney, formData, $, $$, esc, rp, short, today, fdate, icons, S, api, ApiError, toast, modal, closeModal, confirmBox, formModal, clearErr, showErr, logo, mark, head, empty, errorHtml, skeleton, reduced, tok, pages: {} };

function shell() {
  if ($('#view')) return;
  $('#app').innerHTML = `<nav class="nav" aria-label="Utama"><a class="nav-logo" href="#/" aria-label="Beranda MALTRACK">${logo(36)}</a>${NAV.map(([h, i, t, x]) =>
    `<a href="#${h}" data-nav="${h}" draggable="false" class="nav-i ${h === '/add' ? 'nav-add' : ''} ${x ? 'nav-extra' : ''}"><span class="ni"><i data-lucide="${i}"></i></span><span>${t}</span></a>`).join('')}<span class="nav-ind" aria-hidden="true"></span></nav><main id="view" class="main" tabindex="-1"></main>`;
}
function setActive(path) {
  $$('.nav-i').forEach(a => { a.removeAttribute('aria-current'); a.classList.remove('sub'); });
  const a = $(`.nav-i[data-nav="${path}"]`); if (a) a.setAttribute('aria-current', 'page');
  if (SUB.includes(path)) $('.nav-i[data-nav="/profile"]').classList.add('sub');
  moveInd(navTarget());
}
/* ---- navbar HP: penanda kapsul yang bergeser + geser jari ala liquid glass ---- */
const navTarget = () => $('.nav-i.sub') || $('.nav-i[aria-current="page"]');
function moveInd(t, instant) {
  const ind = $('.nav-ind'); if (!ind) return;
  if (!t || !t.offsetWidth) { ind.style.opacity = 0; return; }
  const first = !ind.dataset.ready; ind.style.opacity = 1;
  if (first || instant) { ind.style.transition = 'none'; }
  ind.style.setProperty('--x', (t.offsetLeft + 2) + 'px'); ind.style.width = (t.offsetWidth - 4) + 'px';
  if (first || instant) { void ind.offsetWidth; ind.style.transition = ''; ind.dataset.ready = 1; }
}
function bindNav() {
  const nav = $('.nav'); if (!nav || nav.dataset.bound) return; nav.dataset.bound = 1;
  let drag = null, block = false;
  const items = () => $$('.nav-i', nav).filter(a => a.offsetWidth);
  const at = x => { const l = items(); return l.find(a => { const r = a.getBoundingClientRect(); return x >= r.left && x < r.right; }) || (x < l[0].getBoundingClientRect().left ? l[0] : l[l.length - 1]); };
  nav.addEventListener('pointerdown', e => { if (innerWidth >= 1024 || !e.target.closest('.nav-i')) return; drag = { x: e.clientX, moved: false, over: null }; nav.classList.add('press'); });
  nav.addEventListener('pointermove', e => {
    if (!drag) return; if (Math.abs(e.clientX - drag.x) > 6) drag.moved = true; if (!drag.moved) return;
    drag.over = at(e.clientX); moveInd(drag.over);
  });
  const end = e => {
    if (!drag) return; nav.classList.remove('press');
    if (drag.moved) {
      block = true; setTimeout(() => block = false, 60);
      const t = drag.over;
      if (t && e.type === 'pointerup' && t.getAttribute('href') !== '#' + (location.hash.slice(1) || '/')) location.hash = t.getAttribute('href');
      else moveInd(navTarget());
    }
    drag = null;
  };
  nav.addEventListener('pointerup', end); nav.addEventListener('pointercancel', end);
  nav.addEventListener('click', e => { if (block) { e.preventDefault(); e.stopPropagation(); } }, true);
  addEventListener('resize', () => moveInd(navTarget(), true));
}
async function route() {
  closeModal(); S.charts.forEach(c => c.destroy()); S.charts = [];
  const parts = (location.hash.slice(1) || '/').split('/').filter(Boolean), path = '/' + (parts[0] || ''), arg = parts[1];
  const fn = MT.pages[path];
  if (!fn) { location.hash = '#/'; return; }
  const pub = PUBLIC.includes(path);
  if (!tok.get() && !pub) { location.hash = '#/login'; return; }
  if (tok.get() && pub) { location.hash = '#/'; return; }
  if (pub) { $('#app').innerHTML = ''; fn($('#app')); icons(); return; }
  shell(); setActive(path); bindNav();
  const v = $('#view');
  if (!S.user) {
    try { S.user = await api('auth/me.php'); }
    catch (e) { if (e.status !== 401) v.innerHTML = errorHtml(e), icons(); return; }
  }
  v.innerHTML = `<div class="state"><span class="spinner" role="status" aria-label="Memuat"></span></div>`;
  try { await fn(v, arg); } catch (e) { if (e.status === 401) return; console.error(e); v.innerHTML = errorHtml(e); }
  icons(); window.scrollTo(0, 0);
}
MT.route = route;
MT.logout = async () => {
  if (!await confirmBox('Anda akan keluar dari MALTRACK.', 'Keluar')) return;
  try { await api('auth/logout.php', { method: 'POST' }); } catch (e) {}
  tok.clear(); S.user = null; location.hash = '#/login'; toast('Anda telah keluar', 'info');
};
MT.start = () => { addEventListener('hashchange', route); route(); };
window.MT = MT;
})();
