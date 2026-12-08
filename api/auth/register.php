<?php
require_once __DIR__ . '/../../includes/helpers.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Metode tidak diizinkan', 405);
$d = input(); $err = [];
$name = trim((string)($d['name'] ?? '')); $email = strtolower(trim((string)($d['email'] ?? '')));
$pw = (string)($d['password'] ?? ''); $pc = (string)($d['password_confirm'] ?? '');
if (mb_strlen($name) < 2 || mb_strlen($name) > 100) $err['name'] = 'Nama lengkap 2–100 karakter';
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 150) $err['email'] = 'Format email tidak valid';
if (strlen($pw) < 8 || !preg_match('/[A-Za-z]/', $pw) || !preg_match('/\d/', $pw)) $err['password'] = 'Minimal 8 karakter, kombinasi huruf dan angka';
if ($pw !== $pc) $err['password_confirm'] = 'Konfirmasi password tidak sesuai';
if (!$err) {
    $s = db()->prepare('SELECT id FROM users WHERE email=?'); $s->execute([$email]);
    if ($s->fetch()) $err['email'] = 'Email sudah terdaftar';
}
if ($err) fail('Periksa kembali isian Anda', 422, $err);
$pdo = db(); $pdo->beginTransaction();
try {
    $pdo->prepare('INSERT INTO users (name,email,password) VALUES (?,?,?)')->execute([$name, $email, password_hash($pw, PASSWORD_DEFAULT)]);
    $uid = (int)$pdo->lastInsertId();
    seed_defaults($uid);
    $pdo->commit();
} catch (Throwable $e) { $pdo->rollBack(); throw $e; }
json_out(['token' => issue_token($uid, !empty($d['remember'])), 'user' => ['id' => $uid, 'name' => $name, 'email' => $email]], 201);
