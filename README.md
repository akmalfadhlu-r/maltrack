# MALTRACK — Take Control of Your Money

PHP Native + MySQL + vanilla JS (Chart.js, Lucide). Mobile-first, sidebar di desktop, dark mode.

## Cara menjalankan (XAMPP)
1. Salin folder `maltrack/` ke `C:\xampp\htdocs\maltrack\`.
2. Start **Apache** dan **MySQL** di XAMPP Control Panel.
3. Buka http://localhost/phpmyadmin → tab **Import** → pilih `database/maltrack_db.sql` → Go.
   (file ini membuat database `maltrack_db` + semua tabel)
4. Jika user/password MySQL berbeda, ubah `config/database.php`.
5. Buka **http://localhost/maltrack/** (butuh internet untuk font, Lucide & Chart.js via CDN).

## Cara menguji
1. Register akun → otomatis dibuat 3 dompet (Cash, Bank Account, E-Wallet) + kategori default.
2. Wallets → edit saldo awal. Add → catat Income/Expense → saldo dompet & dashboard berubah.
3. Budgets → buat anggaran → catat pengeluaran di kategori itu → progress bar berubah (≥80% kuning, ≥100% merah).
4. Savings → buat target → Add money (opsional potong saldo dompet).
5. Profile → dark mode, edit profil, ganti password, kelola kategori, logout.

## Struktur
- `index.php` — app shell (hash router: `#/`, `#/history`, `#/add`, `#/profile`, `#/wallets`, `#/budgets`, `#/savings`)
- `assets/js/app.js` — API client, router, modal/form helper · `assets/js/pages.js` — semua halaman
- `api/*` — REST API JSON (auth, dashboard, transactions, categories, wallets, budgets, savings)
- `includes/helpers.php` — auth token, validasi, query bersama · `config/database.php` — koneksi PDO
- `database/maltrack_db.sql` — skema (tabel tambahan `api_tokens` untuk token auth)

## API (siap untuk Android)
Auth: `Authorization: Bearer <token>` (dari `POST api/auth/login.php` / `register.php`). Tidak memakai session browser.
Resource: `GET/POST/PUT/DELETE api/<resource>/` (`?id=` untuk PUT/DELETE). Response: `{success, data}` atau `{success:false, message, errors}`.
Semua query memakai PDO prepared statement dan selalu difilter `user_id` pemilik token.
Operasi saldo (transaksi tambah/ubah/hapus, setoran tabungan) berjalan dalam DB transaction.

## Catatan
- Jika header Authorization tidak terbaca di Apache, `.htaccess` sudah menanganinya (juga ada fallback `X-Auth-Token`).
- "Lupa password" belum bisa mengirim email di XAMPP lokal (menampilkan info).
