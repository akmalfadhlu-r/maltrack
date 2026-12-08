-- OPSIONAL: jalankan SEKALI di phpMyAdmin (database maltrack_db) bila sudah ada akun lama.
-- Mengubah nama dompet & kategori bawaan dari bahasa Inggris ke Indonesia.
-- Akun baru otomatis memakai nama Indonesia. Nama buatan sendiri tidak diubah.
UPDATE wallets SET name='Tunai' WHERE name='Cash';
UPDATE wallets SET name='Rekening Bank' WHERE name='Bank Account';

UPDATE categories SET name='Makanan & Minuman' WHERE type='expense' AND name='Food & Drink';
UPDATE categories SET name='Transportasi'      WHERE type='expense' AND name='Transport';
UPDATE categories SET name='Belanja'           WHERE type='expense' AND name='Shopping';
UPDATE categories SET name='Tagihan'           WHERE type='expense' AND name='Bills';
UPDATE categories SET name='Kesehatan'         WHERE type='expense' AND name='Health';
UPDATE categories SET name='Pendidikan'        WHERE type='expense' AND name='Education';
UPDATE categories SET name='Hiburan'           WHERE type='expense' AND name='Entertainment';
UPDATE categories SET name='Lainnya'           WHERE type='expense' AND name='Other';
UPDATE categories SET name='Gaji'              WHERE type='income'  AND name='Salary';
UPDATE categories SET name='Uang Saku'         WHERE type='income'  AND name='Allowance';
UPDATE categories SET name='Pemasukan Lain'    WHERE type='income'  AND name='Other Income';
