<?php
require_once __DIR__ . '/../../includes/helpers.php';
if ($_SERVER['REQUEST_METHOD'] !== 'PUT') fail('Metode tidak diizinkan', 405);
$u = auth_user(); $uid = (int)$u['id']; $d = input(); $err = []; $pdo = db();
if (isset($d['new_password'])) {
    $s = $pdo->prepare('SELECT password FROM users WHERE id=?'); $s->execute([$uid]);
    $cur = (string)($d['current_password'] ?? ''); $new = (string)$d['new_password'];
    if (!password_verify($cur, (string)$s->fetchColumn())) $err['current_password'] = 'Password saat ini salah';
    if (strlen($new) < 8 || !preg_match('/[A-Za-z]/', $new) || !preg_match('/\d/', $new)) $err['new_password'] = 'Minimal 8 karakter, kombinasi huruf dan angka';
    if ($new !== (string)($d['password_confirm'] ?? '')) $err['password_confirm'] = 'Konfirmasi password tidak sesuai';
    if ($err) fail('Periksa kembali isian Anda', 422, $err);
    $pdo->prepare('UPDATE users SET password=? WHERE id=?')->execute([password_hash($new, PASSWORD_DEFAULT), $uid]);
    json_out(['updated' => true]);
}
$name = trim((string)($d['name'] ?? '')); $email = strtolower(trim((string)($d['email'] ?? '')));
if (mb_strlen($name) < 2 || mb_strlen($name) > 100) $err['name'] = 'Nama lengkap 2–100 karakter';
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $err['email'] = 'Format email tidak valid';
if (!$err) {
    $s = $pdo->prepare('SELECT id FROM users WHERE email=? AND id<>?'); $s->execute([$email, $uid]);
    if ($s->fetch()) $err['email'] = 'Email sudah dipakai akun lain';
}
if ($err) fail('Periksa kembali isian Anda', 422, $err);
$pdo->prepare('UPDATE users SET name=?, email=? WHERE id=?')->execute([$name, $email, $uid]);
json_out(['id' => $uid, 'name' => $name, 'email' => $email]);
