/* MALTRACK pages */
(() => {
'use strict';
const { $, $$, esc, rp, short, today, fdate, icons, S, api, ApiError, toast, modal, closeModal, confirmBox, formModal, clearErr, showErr, logo, mark, head, empty, errorHtml, skeleton, reduced, tok, pages: P } = MT;
const money = n => S.hide ? 'Rp ••••••' : rp(n);
const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/* ================= AUTH ================= */
const pwField = (name, label, ac) => `<div class="field"><label for="${name}">${label}</label><div class="pw"><input class="input" id="${name}" name="${name}" type="password" autocomplete="${ac}"><button type="button" data-eye aria-label="Tampilkan password"><i data-lucide="eye"></i></button></div><p class="field-error" data-err="${name}"></p></div>`;
const textField = (name, label, type, ac, ph = '') => `<div class="field"><label for="${name}">${label}</label><input class="input" id="${name}" name="${name}" type="${type}" autocomplete="${ac}" placeholder="${ph}"><p class="field-error" data-err="${name}"></p></div>`;
function bindAuth(f, ep, check) {
  $$('[data-eye]', f).forEach(b => b.onclick = () => {
    const i = $('input', b.parentElement); const show = i.type === 'password'; i.type = show ? 'text' : 'password';
    b.setAttribute('aria-label', show ? 'Sembunyikan password' : 'Tampilkan password'); b.innerHTML = `<i data-lucide="${show ? 'eye-off' : 'eye'}"></i>`; icons();
  });
  f.addEventListener('submit', async e => {
    e.preventDefault(); clearErr(f);
    const d = Object.fromEntries(new FormData(f)); d.remember = !!$('[name=remember]', f)?.checked;
    const er = check(d); if (Object.keys(er).length) { showErr(f, { errors: er }); return; }
    const b = $('[type=submit]', f); b.disabled = true; b.classList.add('loading');
    try {
      const r = await api(ep, { method: 'POST', body: d });
      tok.set(r.token, d.remember); S.user = r.user; toast('Selamat datang, ' + r.user.name.split(' ')[0] + '!'); location.hash = '#/';
    } catch (x) { if (x instanceof ApiError) showErr(f, x); else toast('Terjadi kesalahan', 'err'); }
    finally { b.disabled = false; b.classList.remove('loading'); }
  });
}
const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const pwOk = v => v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v);

P['/login'] = root => {
  root.innerHTML = `<div class="auth"><div class="auth-card">${logo(40)}<h1>Selamat Datang Kembali</h1><p class="muted">Masuk untuk terus memantau keuangan Anda.</p>
  <form id="f" novalidate>${textField('email', 'Email', 'email', 'email', 'nama@contoh.com')}${pwField('password', 'Password', 'current-password')}
  <div class="row between wrap field"><label class="check"><input type="checkbox" name="remember"> Ingat saya</label><button type="button" id="forgot" class="muted" style="font-weight:600;text-decoration:underline;min-height:44px">Lupa password?</button></div>
  <p class="field-error" data-err="_"></p><button class="btn primary block" type="submit">Masuk</button></form>
  <p class="foot muted">Baru di MALTRACK? <a href="#/register">Buat akun</a></p></div></div>`;
  bindAuth($('#f'), 'auth/login.php', d => { const e = {}; if (!emailOk(d.email || '')) e.email = 'Masukkan email yang valid'; if (!d.password) e.password = 'Password wajib diisi'; return e; });
  $('#forgot').onclick = () => toast('Reset password via email belum tersedia di versi lokal.', 'info');
};
P['/register'] = root => {
  root.innerHTML = `<div class="auth"><div class="auth-card">${logo(40)}<h1>Buat Akun Anda</h1><p class="muted">Mulai kendalikan keuangan Anda hari ini.</p>
  <form id="f" novalidate>${textField('name', 'Nama lengkap', 'text', 'name', 'Budi Santoso')}${textField('email', 'Email', 'email', 'email', 'nama@contoh.com')}
  ${pwField('password', 'Password', 'new-password')}<p class="muted" style="margin:-8px 0 14px;font-size:12.5px">Minimal 8 karakter, kombinasi huruf dan angka.</p>${pwField('password_confirm', 'Konfirmasi password', 'new-password')}
  <p class="field-error" data-err="_"></p><button class="btn primary block" type="submit">Daftar</button></form>
  <p class="foot muted">Sudah punya akun? <a href="#/login">Masuk</a></p></div></div>`;
  bindAuth($('#f'), 'auth/register.php', d => { const e = {};
    if ((d.name || '').trim().length < 2) e.name = 'Nama lengkap minimal 2 karakter';
    if (!emailOk(d.email || '')) e.email = 'Masukkan email yang valid';
    if (!pwOk(d.password || '')) e.password = 'Minimal 8 karakter, kombinasi huruf dan angka';
    if (d.password !== d.password_confirm) e.password_confirm = 'Konfirmasi password tidak sesuai'; return e; });
};

/* ================= SHARED ================= */
const txItem = (t, act) => `<li class="tx"><span class="tx-ic ${t.type}"><i data-lucide="${t.type === 'income' ? 'arrow-down-left' : 'arrow-up-right'}"></i></span>
  <div class="tx-m"><b>${esc(t.title)}</b><small>${esc(t.category_name || 'Tanpa kategori')} · ${fdate(t.transaction_date)}${act ? ' · ' + esc(t.wallet_name) : ''}</small></div>
  <div class="tx-r"><b class="${t.type}"><span class="sr" style="position:absolute;left:-999px">${t.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</span>${t.type === 'income' ? '+' : '-'}${rp(t.amount)}</b>${act ? `<div class="acts"><a class="icon-btn sm" href="#/add/${t.id}" aria-label="Ubah ${esc(t.title)}"><i data-lucide="pencil"></i></a><button class="icon-btn sm" data-del="${t.id}" aria-label="Hapus ${esc(t.title)}"><i data-lucide="trash-2"></i></button></div>` : ''}</div></li>`;
const budgetRow = b => { const c = b.percent >= 100 ? 'over' : b.percent >= 80 ? 'warn' : '';
  return `<div class="item"><div class="row between gap"><b>${esc(b.category_name)}</b>${c ? `<span class="badge ${c}"><i data-lucide="${c === 'over' ? 'octagon-alert' : 'triangle-alert'}"></i>${c === 'over' ? 'Melebihi anggaran' : 'Hampir habis'}</span>` : `<small>${b.percent}%</small>`}</div>
  <div class="prog ${c}" role="progressbar" aria-valuenow="${Math.min(b.percent, 100)}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(b.category_name)} anggaran terpakai"><i style="width:${Math.min(b.percent, 100)}%"></i></div>
  <div class="row between"><small>${rp(b.spent)} dari ${rp(b.amount)}</small><small>${b.remaining >= 0 ? rp(b.remaining) + ' tersisa' : rp(-b.remaining) + ' melebihi'}</small></div></div>`; };
const ring = p => { const c = 2 * Math.PI * 26; return `<svg class="ring" viewBox="0 0 64 64" role="img" aria-label="${p}% tercapai"><circle cx="32" cy="32" r="26" class="ring-bg"/><circle cx="32" cy="32" r="26" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}" transform="rotate(-90 32 32)"/><text x="32" y="37" text-anchor="middle">${p}%</text></svg>`; };
function barChart(canvas, s) {
  const tc = cssv('--muted'), gc = cssv('--border');
  const c = new Chart(canvas, { type: 'bar', data: { labels: s.labels, datasets: [
    { label: 'Pemasukan', data: s.income, backgroundColor: '#16A34A', borderRadius: 6, maxBarThickness: 18 },
    { label: 'Pengeluaran', data: s.expense, backgroundColor: '#DC2626', borderRadius: 6, maxBarThickness: 18 }] },
    options: { responsive: true, maintainAspectRatio: false, animation: reduced ? false : { duration: 500 }, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { color: tc, usePointStyle: true, boxWidth: 8 } }, tooltip: { callbacks: { label: x => x.dataset.label + ': ' + rp(x.parsed.y) } } },
      scales: { x: { ticks: { color: tc, maxRotation: 0, autoSkip: true, maxTicksLimit: 8 }, grid: { display: false } }, y: { beginAtZero: true, ticks: { color: tc, callback: v => short(v) }, grid: { color: gc } } } } });
  S.charts.push(c); return c;
}

/* ================= DASHBOARD ================= */
P['/'] = async v => {
  S.range = S.range || 'week';
  const d = await api('dashboard/', { params: { range: S.range } });
  const h = new Date().getHours(), greet = h < 11 ? 'Selamat Pagi' : h < 15 ? 'Selamat Siang' : h < 19 ? 'Selamat Sore' : 'Selamat Malam';
  const date = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  v.innerHTML = `<header class="dh"><div class="grow">${logo(30)}<h1 style="margin-top:12px">${greet}, ${esc(S.user.name.split(' ')[0])}</h1><small>${date}</small></div>
    <button class="icon-btn" id="bell" aria-label="Notifikasi${d.alerts.length ? ' (' + d.alerts.length + ' baru)' : ''}"><i data-lucide="bell"></i>${d.alerts.length ? '<span class="dot"></span>' : ''}</button>
    <a class="avatar" href="#/profile" aria-label="Profil">${esc(S.user.name[0].toUpperCase())}</a></header>
  <section class="card bal" aria-label="Total saldo"><div class="row between"><small>Total Saldo</small><button class="icon-btn sm" id="eye" aria-label="${S.hide ? 'Tampilkan' : 'Sembunyikan'} saldo"><i data-lucide="${S.hide ? 'eye-off' : 'eye'}"></i></button></div><div class="amt" id="amt">${money(d.balance)}</div></section>
  <div class="grid2 sec" style="margin-top:12px"><div class="card stat"><span class="ic income"><i data-lucide="arrow-down-left"></i></span><div><small>Pemasukan (bulan ini)</small><b>${rp(d.income)}</b></div></div>
  <div class="card stat"><span class="ic expense"><i data-lucide="arrow-up-right"></i></span><div><small>Pengeluaran (bulan ini)</small><b>${rp(d.expense)}</b></div></div></div>
  <div class="cols"><div>
  <section class="card sec"><div class="row between wrap gap"><h2>Ringkasan Keuangan</h2><div class="seg" role="group" aria-label="Rentang grafik" style="min-width:210px">${['week', 'month', 'year'].map(r => `<button data-range="${r}" aria-pressed="${S.range === r}">${r === 'week' ? 'Mingguan' : r === 'month' ? 'Bulanan' : 'Tahunan'}</button>`).join('')}</div></div>
    <div class="chart-box"><canvas id="ch" role="img" aria-label="Grafik pemasukan dan pengeluaran"></canvas></div></section>
  <section class="sec"><div class="sec-h"><h2>Transaksi Terbaru</h2><a href="#/history">Lihat semua</a></div><div class="card">${d.recent.length ? `<ul class="tx-list">${d.recent.map(t => txItem(t)).join('')}</ul>` : empty('receipt-text', 'Belum ada transaksi', 'Catat pemasukan atau pengeluaran pertama Anda.', '<a class="btn primary sm" href="#/add">Tambah transaksi</a>')}</div></section></div>
  <div><section class="sec"><div class="sec-h"><h2>Ringkasan Anggaran</h2><a href="#/budgets">Kelola</a></div><div class="card">${d.budgets.length ? d.budgets.map(budgetRow).join('') : empty('gauge', 'Belum ada anggaran aktif', 'Tetapkan batas untuk mengendalikan pengeluaran.', '<a class="btn ghost sm" href="#/budgets">Buat anggaran</a>')}</div></section>
  <section class="sec"><div class="sec-h"><h2>Target Tabungan</h2><a href="#/savings">Kelola</a></div><div class="card">${d.goals.length ? d.goals.map(g => `<a class="item row gap" href="#/savings/${g.id}">${ring(g.percent)}<div class="grow"><b>${esc(g.name)}</b><br><small>${rp(g.current_amount)} / ${rp(g.target_amount)}</small></div></a>`).join('') : empty('piggy-bank', 'Belum ada target tabungan', 'Mulai menabung untuk impian Anda.', '<a class="btn ghost sm" href="#/savings">Buat target</a>')}</div></section></div></div>`;
  const chart = barChart($('#ch'), d.chart);
  $$('[data-range]', v).forEach(b => b.onclick = async () => {
    S.range = b.dataset.range; $$('[data-range]', v).forEach(x => x.setAttribute('aria-pressed', x === b));
    try { const s = await api('dashboard/', { params: { range: S.range, only: 'chart' } }); chart.data.labels = s.labels; chart.data.datasets[0].data = s.income; chart.data.datasets[1].data = s.expense; chart.update(); }
    catch (e) { toast(e.message, 'err'); }
  });
  $('#eye').onclick = () => { S.hide = !S.hide; localStorage.setItem('mt_hide', S.hide ? '1' : '0'); $('#amt').textContent = money(d.balance); const b = $('#eye'); b.setAttribute('aria-label', (S.hide ? 'Tampilkan' : 'Sembunyikan') + ' saldo'); b.innerHTML = `<i data-lucide="${S.hide ? 'eye-off' : 'eye'}"></i>`; icons(); };
  $('#bell').onclick = () => modal(`<div class="sheet-h"><h3>Notifikasi</h3><button class="icon-btn sm" onclick="MT.closeModal()" aria-label="Tutup"><i data-lucide="x"></i></button></div>${d.alerts.length ? d.alerts.map(budgetRow).join('') : empty('bell', 'Tidak ada notifikasi baru', 'Peringatan anggaran akan muncul di sini.')}`);
};

/* ================= TRANSACTIONS ================= */
P['/history'] = async v => {
  const [cats, wal] = await Promise.all([api('categories/'), api('wallets/')]);
  const f = { q: '', type: '', category_id: '', wallet_id: '', from: '', to: '', page: 1 };
  const opt = (arr, all) => `<option value="">${all}</option>` + arr.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
  v.innerHTML = head('Riwayat', '<a class="btn primary sm" href="#/add"><i data-lucide="plus"></i>Tambah</a>') +
  `<section class="card filters" aria-label="Filter"><div class="search"><i data-lucide="search"></i><input class="input" id="q" type="search" placeholder="Cari transaksi" aria-label="Cari transaksi"></div>
  <div class="grid2"><select class="input" id="type" aria-label="Jenis"><option value="">Semua jenis</option><option value="income">Pemasukan</option><option value="expense">Pengeluaran</option></select>
  <select class="input" id="wallet_id" aria-label="Dompet">${opt(wal.items, 'Semua dompet')}</select></div>
  <select class="input" id="category_id" aria-label="Kategori">${opt(cats, 'Semua kategori')}</select>
  <div class="grid2"><div><label class="muted" for="from" style="font-size:12px">Dari</label><input class="input" id="from" type="date"></div><div><label class="muted" for="to" style="font-size:12px">Sampai</label><input class="input" id="to" type="date"></div></div></section><div id="txl"></div>`;
  async function load() {
    const box = $('#txl'); box.innerHTML = skeleton(5);
    try {
      const r = await api('transactions/', { params: { ...f, limit: 10 } });
      box.innerHTML = r.items.length ? `<div class="card"><ul class="tx-list">${r.items.map(t => txItem(t, true)).join('')}</ul></div>
        <div class="pager"><button class="btn ghost sm" id="prev" ${r.page <= 1 ? 'disabled' : ''}><i data-lucide="chevron-left"></i>Sebelumnya</button><small>Halaman ${r.page} dari ${r.pages} · ${r.total} data</small><button class="btn ghost sm" id="next" ${r.page >= r.pages ? 'disabled' : ''}>Berikutnya<i data-lucide="chevron-right"></i></button></div>`
        : empty('receipt-text', 'Transaksi tidak ditemukan', Object.values(f).some(x => x && x !== 1) ? 'Coba ubah filter Anda.' : 'Catat transaksi pertama Anda.', '<a class="btn primary sm" href="#/add">Tambah transaksi</a>');
      icons();
      $('#prev')?.addEventListener('click', () => { f.page--; load(); }); $('#next')?.addEventListener('click', () => { f.page++; load(); });
      $$('[data-del]', box).forEach(b => b.onclick = async () => {
        if (!await confirmBox('Transaksi ini akan dihapus dan saldo dompet akan disesuaikan.')) return;
        try { await api('transactions/', { method: 'DELETE', params: { id: b.dataset.del } }); toast('Transaksi dihapus'); load(); } catch (e) { toast(e.message, 'err'); }
      });
    } catch (e) { box.innerHTML = errorHtml(e); icons(); }
  }
  let t; $('#q').oninput = e => { clearTimeout(t); t = setTimeout(() => { f.q = e.target.value.trim(); f.page = 1; load(); }, 300); };
  ['type', 'wallet_id', 'category_id', 'from', 'to'].forEach(k => $('#' + k).onchange = e => { f[k] = e.target.value; f.page = 1; load(); });
  load();
};

/* ================= ADD / EDIT TRANSACTION ================= */
P['/add'] = async (v, id) => {
  const [cats, wal, tx] = await Promise.all([api('categories/'), api('wallets/'), id ? api('transactions/', { params: { id } }) : null]);
  if (!wal.items.length) { v.innerHTML = head('Tambah Transaksi', '', '#/') + empty('wallet', 'Buat dompet terlebih dahulu', 'Anda memerlukan minimal satu dompet untuk mencatat transaksi.', '<a class="btn primary" href="#/wallets">Ke Dompet</a>'); return; }
  let type = tx?.type || 'expense';
  v.innerHTML = head(id ? 'Ubah Transaksi' : 'Tambah Transaksi', '', id ? '#/history' : '#/') + `<form class="card" id="f" novalidate>
    <div class="seg field" role="group" aria-label="Jenis transaksi"><button type="button" class="expense" data-type="expense"><i data-lucide="circle-minus"></i>Pengeluaran</button><button type="button" class="income" data-type="income"><i data-lucide="circle-plus"></i>Pemasukan</button></div>
    ${[['title', 'Nama transaksi', 'text', tx?.title || '', 'mis. Makan siang'], ['amount', 'Nominal (Rp)', 'number', tx?.amount ? +tx.amount : '', '0']].map(([n, l, t, val, ph]) => `<div class="field"><label for="${n}">${l}</label><input class="input" id="${n}" name="${n}" type="${t === 'number' ? 'text' : t}" value="${esc(t === 'number' ? MT.fmtMoney(val) : val)}" placeholder="${ph}" ${t === 'number' ? 'inputmode="decimal" data-money autocomplete="off"' : ''}><p class="field-error" data-err="${n}"></p></div>`).join('')}
    <div class="field"><label for="category_id">Kategori</label><select class="input" id="category_id" name="category_id"></select><p class="field-error" data-err="category_id"></p></div>
    <div class="field"><label for="wallet_id">Dompet</label><select class="input" id="wallet_id" name="wallet_id">${wal.items.map(w => `<option value="${w.id}" ${tx && tx.wallet_id == w.id ? 'selected' : ''}>${esc(w.name)} — ${rp(w.balance)}</option>`).join('')}</select><p class="field-error" data-err="wallet_id"></p></div>
    <div class="field"><label for="transaction_date">Tanggal</label><input class="input" id="transaction_date" name="transaction_date" type="date" value="${tx?.transaction_date || today()}"><p class="field-error" data-err="transaction_date"></p></div>
    <div class="field"><label for="note">Catatan (opsional)</label><textarea class="input" id="note" name="note" maxlength="500">${esc(tx?.note || '')}</textarea><p class="field-error" data-err="note"></p></div>
    <p class="field-error" data-err="_"></p><div class="row gap"><a class="btn ghost grow" href="${id ? '#/history' : '#/'}">Batal</a><button class="btn primary grow" type="submit">Simpan</button></div></form>`;
  const f = $('#f');
  const fillCats = sel => { $('#category_id').innerHTML = `<option value="">Pilih kategori</option>` + cats.filter(c => c.type === type).map(c => `<option value="${c.id}" ${String(c.id) === String(sel) ? 'selected' : ''}>${esc(c.name)}</option>`).join(''); };
  const setType = (t, sel) => { type = t; $$('[data-type]', f).forEach(b => b.setAttribute('aria-pressed', b.dataset.type === t)); fillCats(sel); };
  setType(type, tx?.category_id);
  $$('[data-type]', f).forEach(b => b.onclick = () => setType(b.dataset.type));
  f.addEventListener('submit', async e => {
    e.preventDefault(); clearErr(f);
    const d = MT.formData(f); d.type = type;
    const er = {};
    if (!d.title.trim()) er.title = 'Nama transaksi wajib diisi';
    if (!(parseFloat(d.amount) > 0)) er.amount = 'Nominal harus lebih dari 0';
    if (!d.category_id) er.category_id = 'Pilih kategori';
    if (!d.transaction_date) er.transaction_date = 'Pilih tanggal';
    if (Object.keys(er).length) { showErr(f, { errors: er }); return; }
    const b = $('[type=submit]', f); b.disabled = true; b.classList.add('loading');
    try { await api('transactions/', { method: id ? 'PUT' : 'POST', params: id ? { id } : null, body: d }); toast(id ? 'Transaksi diperbarui' : 'Transaksi disimpan'); location.hash = id ? '#/history' : '#/'; }
    catch (x) { if (x instanceof ApiError) showErr(f, x); else toast('Terjadi kesalahan', 'err'); b.disabled = false; b.classList.remove('loading'); }
  });
};

/* ================= WALLETS ================= */
P['/wallets'] = async v => {
  const r = await api('wallets/');
  const form = w => formModal(w ? 'Ubah Dompet' : 'Dompet Baru', [{ name: 'name', label: 'Nama dompet', value: w?.name, ph: 'mis. Tunai, Bank, E-Wallet' }, { name: 'balance', label: w ? 'Saldo saat ini' : 'Saldo awal', type: 'number', value: w ? +w.balance : 0 }],
    async d => { await api('wallets/', { method: w ? 'PUT' : 'POST', params: w ? { id: w.id } : null, body: d }); toast(w ? 'Dompet diperbarui' : 'Dompet dibuat'); MT.route(); });
  v.innerHTML = head('Dompet', '<button class="btn primary sm" id="add"><i data-lucide="plus"></i>Tambah</button>', '#/profile') +
    `<section class="card" style="margin-bottom:12px"><small>Total dari ${r.items.length} dompet</small><div style="font-size:24px;font-weight:800">${rp(r.total)}</div></section>` +
    (r.items.length ? `<div class="wgrid">${r.items.map((w, i) => `<article class="wc wc${i % 4}"><div class="row between"><span class="row gap"><i data-lucide="wallet"></i><b>${esc(w.name)}</b></span></div>
      <small>Saldo</small><div class="amt">${rp(w.balance)}</div><div class="row gap end"><button class="icon-btn sm" data-h="${w.id}" aria-label="Riwayat ${esc(w.name)}"><i data-lucide="history"></i></button><button class="icon-btn sm" data-e="${w.id}" aria-label="Ubah ${esc(w.name)}"><i data-lucide="pencil"></i></button><button class="icon-btn sm" data-d="${w.id}" aria-label="Hapus ${esc(w.name)}"><i data-lucide="trash-2"></i></button></div></article>`).join('')}</div>`
      : empty('wallet', 'Belum ada dompet', 'Tambahkan dompet seperti Tunai atau Rekening Bank.'));
  $('#add').onclick = () => form();
  v.onclick = async e => {
    const b = e.target.closest('[data-h],[data-e],[data-d]'); if (!b) return;
    const w = r.items.find(x => x.id == (b.dataset.h || b.dataset.e || b.dataset.d));
    if (b.dataset.e) form(w);
    else if (b.dataset.d) { if (await confirmBox(`Hapus dompet "${w.name}"? Dompet yang memiliki transaksi tidak dapat dihapus.`)) { try { await api('wallets/', { method: 'DELETE', params: { id: w.id } }); toast('Dompet dihapus'); MT.route(); } catch (x) { toast(x.message, 'err'); } } }
    else { try { const h = await api('transactions/', { params: { wallet_id: w.id, limit: 20 } });
      modal(`<div class="sheet-h"><h3>Riwayat ${esc(w.name)}</h3><button class="icon-btn sm" onclick="MT.closeModal()" aria-label="Tutup"><i data-lucide="x"></i></button></div>${h.items.length ? `<ul class="tx-list">${h.items.map(t => txItem(t)).join('')}</ul>${h.total > 20 ? `<small>Menampilkan 20 terbaru dari ${h.total}</small>` : ''}` : empty('receipt-text', 'Belum ada transaksi', 'Dompet ini belum memiliki aktivitas.')}`); } catch (x) { toast(x.message, 'err'); } }
  };
};

/* ================= BUDGETS ================= */
P['/budgets'] = async v => {
  const [bs, cats] = await Promise.all([api('budgets/'), api('categories/', { params: { type: 'expense' } })]);
  const form = b => {
    if (!cats.length) { toast('Buat kategori pengeluaran terlebih dahulu (Profil → Kategori).', 'info'); return; }
    formModal(b ? 'Ubah Anggaran' : 'Anggaran Baru', [
      { name: 'category_id', label: 'Kategori', type: 'select', value: b?.category_id, options: cats.map(c => ({ v: c.id, t: c.name })) },
      { name: 'amount', label: 'Batas anggaran (Rp)', type: 'number', value: b ? b.amount : '', ph: '0' },
      { name: 'period', label: 'Periode', type: 'select', value: b?.period || 'monthly', options: [{ v: 'weekly', t: 'Mingguan' }, { v: 'monthly', t: 'Bulanan' }, { v: 'yearly', t: 'Tahunan' }] },
      { name: 'start_date', label: 'Tanggal mulai', type: 'date', value: b?.start_date || today().slice(0, 8) + '01' }],
      async d => { await api('budgets/', { method: b ? 'PUT' : 'POST', params: b ? { id: b.id } : null, body: d }); toast(b ? 'Anggaran diperbarui' : 'Anggaran dibuat'); MT.route(); });
  };
  v.innerHTML = head('Anggaran', '<button class="btn primary sm" id="add"><i data-lucide="plus"></i>Tambah</button>', '#/profile') +
    (bs.length ? `<div class="card">${bs.map(b => `<div class="bi">${budgetRow(b)}<div class="row gap" style="margin-top:8px"><small class="grow">${{ weekly: 'Mingguan', monthly: 'Bulanan', yearly: 'Tahunan' }[b.period] || b.period} · ${fdate(b.start_date)} – ${fdate(b.end_date)}${b.active ? '' : ' · berakhir'}</small>
      <button class="icon-btn sm" data-e="${b.id}" aria-label="Ubah anggaran ${esc(b.category_name)}"><i data-lucide="pencil"></i></button><button class="icon-btn sm" data-d="${b.id}" aria-label="Hapus anggaran ${esc(b.category_name)}"><i data-lucide="trash-2"></i></button></div></div>`).join('')}</div>`
      : empty('gauge', 'Belum ada anggaran', 'Tetapkan batas pengeluaran per kategori agar keuangan tetap terkendali.', '<button class="btn primary sm" id="add2">Buat anggaran</button>'));
  $('#add').onclick = () => form(); $('#add2')?.addEventListener('click', () => form());
  v.onclick = async e => {
    const b = e.target.closest('[data-e],[data-d]'); if (!b) return;
    const bu = bs.find(x => x.id == (b.dataset.e || b.dataset.d));
    if (b.dataset.e) form(bu);
    else if (await confirmBox(`Hapus anggaran ${bu.category_name}?`)) { try { await api('budgets/', { method: 'DELETE', params: { id: bu.id } }); toast('Anggaran dihapus'); MT.route(); } catch (x) { toast(x.message, 'err'); } }
  };
};

/* ================= SAVINGS GOALS ================= */
const goalForm = g => formModal(g ? 'Ubah Target' : 'Target Tabungan Baru', [
  { name: 'name', label: 'Nama target', value: g?.name, ph: 'mis. Laptop Baru' },
  { name: 'image', type: 'image', label: 'Foto (opsional)', value: g?.image || '' },
  { name: 'target_amount', label: 'Nominal target (Rp)', type: 'number', value: g ? g.target_amount : '', ph: '0' },
  ...(g ? [] : [{ name: 'current_amount', label: 'Sudah terkumpul (Rp)', type: 'number', value: 0 }]),
  { name: 'target_date', label: 'Tanggal target', type: 'date', value: g?.target_date || '' }],
  async d => { await api('savings/', { method: g ? 'PUT' : 'POST', params: g ? { id: g.id } : null, body: d }); toast(g ? 'Target diperbarui' : 'Target dibuat'); MT.route(); });

const fdt = s => {
  const d = new Date(String(s).replace(' ', 'T')); if (isNaN(d)) return fdate(String(s).slice(0, 10));
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) + ' • ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':');
};

async function recordModal(g) {
  const w = await api('wallets/'); let type = 'add';
  const remain = Math.max(0, g.target_amount - g.current_amount);
  const o = modal(`<h3 class="gm-title">Catat Tabungan</h3><form novalidate>
    <div class="seg field" role="group" aria-label="Jenis catatan"><button type="button" class="income" data-type="add" aria-pressed="true"><i data-lucide="plus"></i>Tambah</button><button type="button" class="expense" data-type="sub" aria-pressed="false"><i data-lucide="minus"></i>Kurangi</button></div>
    <div class="field"><label for="rec_amount">Nominal (Rp)</label><input class="input" id="rec_amount" name="amount" type="text" inputmode="decimal" data-money autocomplete="off" placeholder="0"><p class="field-error" data-err="amount"></p></div>
    <div class="chips" id="chips"></div>
    <div class="field"><label for="rec_note">Keterangan</label><input class="input" id="rec_note" name="note" maxlength="255" placeholder="mis. Sisa uang jajan"><p class="field-error" data-err="note"></p></div>
    <div class="field"><label for="rec_wallet" id="wl"></label><select class="input" id="rec_wallet" name="wallet_id"><option value="">Tanpa dompet</option>${w.items.map(x => `<option value="${x.id}">${esc(x.name)} — ${rp(x.balance)}</option>`).join('')}</select><p class="field-error" data-err="wallet_id"></p></div>
    <p class="field-error" data-err="_"></p>
    <div class="row gap end"><button type="button" class="btn ghost" data-close>Batal</button><button class="btn primary" type="submit">Simpan</button></div></form>`);
  const form = $('form', o), amt = $('#rec_amount', o);
  const setType = t => {
    type = t; $$('[data-type]', o).forEach(b => b.setAttribute('aria-pressed', b.dataset.type === t));
    $('#wl', o).textContent = t === 'add' ? 'Ambil dari dompet (opsional)' : 'Kembalikan ke dompet (opsional)';
    const full = t === 'add' ? remain : g.current_amount;
    const vals = [...new Set([10000, 20000, 30000, full].filter(n => n > 0 && (t === 'add' || n <= g.current_amount)))];
    $('#chips', o).innerHTML = vals.map(n => `<button type="button" data-v="${n}">${MT.fmtMoney(n)}</button>`).join('');
  };
  setType('add'); icons();
  o.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { closeModal(); return; }
    const t = e.target.closest('[data-type]'); if (t) { setType(t.dataset.type); return; }
    const c = e.target.closest('[data-v]'); if (c) { amt.value = MT.fmtMoney(c.dataset.v); clearErr(form); amt.focus(); }
  });
  form.addEventListener('submit', async e => {
    e.preventDefault(); clearErr(form);
    const b = $('[type=submit]', form); b.disabled = true; b.classList.add('loading');
    try {
      const d = MT.formData(form); d.goal_id = g.id; d.type = type;
      await api('savings/deposit.php', { method: 'POST', body: d }); closeModal(); toast(type === 'add' ? 'Tabungan ditambahkan' : 'Tabungan dikurangi'); MT.route();
    } catch (x) { if (x instanceof ApiError) showErr(form, x); else { console.error(x); toast('Terjadi kesalahan', 'err'); } }
    finally { b.disabled = false; b.classList.remove('loading'); }
  });
}

async function goalDetail(v, id) {
  const g = await api('savings/', { params: { id } });
  const remain = Math.max(0, g.target_amount - g.current_amount), done = g.current_amount >= g.target_amount;
  const dd = Math.round((new Date(g.target_date + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 864e5);
  const sub = done ? 'Target tercapai' : dd >= 1 ? `${rp(Math.ceil(remain / dd))} per hari` : dd === 0 ? `${rp(remain)} hari ini` : 'Target terlewati';
  const est = done ? 'Tercapai' : dd >= 1 ? `${dd} hari lagi` : dd === 0 ? 'Hari ini' : `Terlewat ${-dd} hari`;
  const hist = g.history.length ? `<ul class="gh">${g.history.map(h => `<li><div><div>${fdt(h.created_at)}</div>${h.note ? `<small>${esc(h.note)}</small>` : ''}</div><b class="${h.amount >= 0 ? 'income' : 'expense'}">${h.amount >= 0 ? '+' : '−'} ${Math.abs(h.amount).toLocaleString('id-ID', { maximumFractionDigits: 2 })}</b></li>`).join('')}</ul>`
    : empty('history', 'Belum ada catatan', 'Tekan tombol di kanan bawah untuk mencatat tabungan.');
  v.innerHTML = `<div class="gd-top"><a class="icon-btn" href="#/savings" aria-label="Kembali"><i data-lucide="chevron-left"></i></a><div class="row gap"><button class="icon-btn" id="ge" aria-label="Ubah target"><i data-lucide="pencil"></i></button><button class="icon-btn" id="gd" aria-label="Hapus target"><i data-lucide="trash-2"></i></button></div></div>
  <h1 class="gd-title">${esc(g.name)}</h1>
  <div class="gd-photo">${g.image ? `<img src="${esc(g.image)}" alt="Foto ${esc(g.name)}">` : '<i data-lucide="image"></i>'}</div>
  <section class="card"><div class="row between gap"><div class="grow"><div class="gd-big">${rp(g.target_amount)}</div><b class="gd-sub">${sub}</b></div>${ring(g.percent)}</div><hr class="gd-hr">
    <div class="gd-row"><span>Tanggal Dibuat</span><b>${fdate(String(g.created_at).slice(0, 10))}</b></div><div class="gd-row"><span>Tanggal Target</span><b>${fdate(g.target_date)}</b></div><div class="gd-row"><span>Estimasi</span><b>${est}</b></div></section>
  <section class="card sec"><div class="gd-two"><div><small>Terkumpul</small><b class="income">${rp(g.current_amount)}</b></div><div><small>Kekurangan</small><b class="expense">${rp(remain)}</b></div></div>${hist}</section>
  <button class="fab" id="fab" aria-label="Catat tabungan"><i data-lucide="notebook-pen"></i></button>`;
  $('#ge').onclick = () => goalForm(g);
  $('#fab').onclick = () => recordModal(g);
  $('#gd').onclick = async () => {
    if (!await confirmBox(`Hapus "${g.name}" beserta riwayat tabungannya?`)) return;
    try { await api('savings/', { method: 'DELETE', params: { id: g.id } }); toast('Target dihapus'); location.hash = '#/savings'; } catch (x) { toast(x.message, 'err'); }
  };
}

P['/savings'] = async (v, id) => {
  if (id) return goalDetail(v, id);
  const goals = await api('savings/');
  v.innerHTML = head('Target Tabungan', '<button class="btn primary sm" id="add"><i data-lucide="plus"></i>Tambah Target</button>', '#/profile') +
    (goals.length ? goals.map(g => `<a class="card goal" href="#/savings/${g.id}" aria-label="Buka ${esc(g.name)}"><div class="row gap">${ring(g.percent)}<div class="grow"><h2>${esc(g.name)}</h2><small>${rp(g.current_amount)} dari ${rp(g.target_amount)}</small><br><small>Tanggal target: ${fdate(g.target_date)}</small></div>${g.percent >= 100 ? '<span class="badge"><i data-lucide="check"></i>Tercapai</span>' : ''}<i class="chev" data-lucide="chevron-right"></i></div>
      <div class="prog" role="progressbar" aria-valuenow="${g.percent}" aria-valuemin="0" aria-valuemax="100" aria-label="Progres ${esc(g.name)}"><i style="width:${g.percent}%"></i></div></a>`).join('')
      : empty('piggy-bank', 'Belum ada target tabungan', 'Buat target seperti Laptop, Dana Pendidikan, atau Dana Darurat.', '<button class="btn primary sm" id="add2">Buat target</button>'));
  $('#add').onclick = () => goalForm(); $('#add2')?.addEventListener('click', () => goalForm());
};

/* ================= PROFILE ================= */
async function catModal() {
  const cats = await api('categories/');
  const o = modal(`<div class="sheet-h"><h3>Kategori</h3><button class="icon-btn sm" data-x aria-label="Tutup"><i data-lucide="x"></i></button></div><button class="btn primary sm" data-add><i data-lucide="plus"></i>Kategori baru</button>
    ${['expense', 'income'].map(t => `<h2 style="margin:14px 0 2px;">${t === 'expense' ? 'Pengeluaran' : 'Pemasukan'}</h2><ul class="menu">${cats.filter(c => c.type === t).map(c => `<li class="row" style="padding:6px 0"><span class="grow">${esc(c.name)}</span><button class="icon-btn sm" data-e="${c.id}" aria-label="Ubah nama ${esc(c.name)}"><i data-lucide="pencil"></i></button><button class="icon-btn sm" data-d="${c.id}" style="margin-left:6px" aria-label="Hapus ${esc(c.name)}"><i data-lucide="trash-2"></i></button></li>`).join('') || '<li><small>Belum ada kategori</small></li>'}</ul>`).join('')}`);
  o.onclick = async e => {
    const b = e.target.closest('[data-x],[data-add],[data-e],[data-d]'); if (!b) return;
    const c = cats.find(x => x.id == (b.dataset.e || b.dataset.d));
    if (b.hasAttribute('data-x')) closeModal();
    else if (b.hasAttribute('data-add')) formModal('Kategori Baru', [{ name: 'name', label: 'Nama' }, { name: 'type', label: 'Jenis', type: 'select', options: [{ v: 'expense', t: 'Pengeluaran' }, { v: 'income', t: 'Pemasukan' }] }], async d => { await api('categories/', { method: 'POST', body: d }); toast('Kategori ditambahkan'); setTimeout(catModal, 0); });
    else if (b.dataset.e) formModal('Ubah Nama Kategori', [{ name: 'name', label: 'Nama', value: c.name }], async d => { await api('categories/', { method: 'PUT', params: { id: c.id }, body: d }); toast('Kategori diperbarui'); setTimeout(catModal, 0); });
    else if (await confirmBox(`Hapus "${c.name}"? Transaksinya akan menjadi tanpa kategori dan anggaran yang memakainya akan dihapus.`)) { try { await api('categories/', { method: 'DELETE', params: { id: c.id } }); toast('Kategori dihapus'); } catch (x) { toast(x.message, 'err'); } catModal(); } else catModal();
  };
}
P['/profile'] = async v => {
  const u = S.user, theme = document.documentElement.dataset.theme;
  const li = (href, ic, t) => `<li><a href="${href}"><i data-lucide="${ic}"></i>${t}<i class="chev" data-lucide="chevron-right"></i></a></li>`;
  const bt = (id, ic, t) => `<li><button id="${id}"><i data-lucide="${ic}"></i>${t}<i class="chev" data-lucide="chevron-right"></i></button></li>`;
  v.innerHTML = head('Profil') + `<section class="card row gap"><span class="avatar lg">${esc(u.name[0].toUpperCase())}</span><div class="grow"><h2>${esc(u.name)}</h2><small style="word-break:break-all">${esc(u.email)}</small></div><button class="btn ghost sm" id="edit"><i data-lucide="pencil"></i>Ubah</button></section>
  <section class="sec"><h2 style="margin-bottom:8px">Akun</h2><div class="card"><ul class="menu">${li('#/wallets', 'wallet', 'Dompet')}${li('#/budgets', 'gauge', 'Anggaran')}${li('#/savings', 'piggy-bank', 'Target Tabungan')}${bt('cats', 'tags', 'Kategori')}</ul></div></section>
  <section class="sec"><h2 style="margin-bottom:8px">Keamanan</h2><div class="card"><ul class="menu">${bt('pw', 'lock-keyhole', 'Ubah password')}</ul></div></section>
  <section class="sec"><h2 style="margin-bottom:8px">Tampilan</h2><div class="card"><div class="seg" role="group" aria-label="Tema"><button data-t="light" aria-pressed="${theme === 'light'}"><i data-lucide="sun"></i>Terang</button><button data-t="dark" aria-pressed="${theme === 'dark'}"><i data-lucide="moon"></i>Gelap</button></div></div></section>
  <button class="btn ghost block" id="logout" style="margin-top:24px;color:var(--expense)"><i data-lucide="log-out"></i>Keluar</button>`;
  $('#edit').onclick = () => formModal('Ubah Profil', [{ name: 'name', label: 'Nama lengkap', value: u.name, ac: 'name' }, { name: 'email', label: 'Email', type: 'email', value: u.email, ac: 'email' }],
    async d => { const r = await api('auth/profile.php', { method: 'PUT', body: d }); S.user = { ...S.user, ...r }; toast('Profil diperbarui'); MT.route(); });
  $('#pw').onclick = () => formModal('Ubah Password', [{ name: 'current_password', label: 'Password saat ini', type: 'password', ac: 'current-password' }, { name: 'new_password', label: 'Password baru', type: 'password', ac: 'new-password' }, { name: 'password_confirm', label: 'Konfirmasi password baru', type: 'password', ac: 'new-password' }],
    async d => { await api('auth/profile.php', { method: 'PUT', body: d }); toast('Password berhasil diperbarui'); });
  $('#cats').onclick = catModal;
  $$('[data-t]', v).forEach(b => b.onclick = () => { document.documentElement.dataset.theme = b.dataset.t; localStorage.setItem('mt_theme', b.dataset.t); $$('[data-t]', v).forEach(x => x.setAttribute('aria-pressed', x === b)); });
  $('#logout').onclick = MT.logout;
};

})();
