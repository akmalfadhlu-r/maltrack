<?php
// Konfigurasi koneksi XAMPP default. Ubah bila perlu.
const DB_HOST = '127.0.0.1';
const DB_NAME = 'maltrack_db';
const DB_USER = 'root';
const DB_PASS = '';
date_default_timezone_set('Asia/Pontianak');

function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        try {
            $pdo = new PDO('mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4', DB_USER, DB_PASS, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        } catch (PDOException $e) {
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['success' => false, 'message' => 'Koneksi database gagal. Pastikan MySQL aktif dan maltrack_db sudah di-import.', 'errors' => new stdClass]);
            exit;
        }
    }
    return $pdo;
}
