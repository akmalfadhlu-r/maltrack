-- OPSIONAL (otomatis dijalankan oleh aplikasi saat halaman Tabungan dibuka).
-- Jalankan manual di phpMyAdmin bila ingin menambah kolom foto celengan lebih dulu.
ALTER TABLE savings_goals ADD COLUMN image VARCHAR(255) NULL AFTER target_date;
