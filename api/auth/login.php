<?php
require_once __DIR__ . '/../../includes/helpers.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Metode tidak diizinkan', 405);
$d = input(); $err = [];
$email = strtolower(trim((string)($d['email'] ?? ''))); $pw = (string)($d['password'] ?? '');
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $err['email'] = 'Format email tidak valid';
if ($pw === '') $err['password'] = 'Password wajib diisi';
if ($err) fail('Periksa kembali isian Anda', 422, $err);
$s = db()->prepare('SELECT id,name,email,password FROM users WHERE email=?'); $s->execute([$email]);
$u = $s->fetch();
if (!$u || !password_verify($pw, $u['password'])) fail('Email atau password salah', 401, ['password' => 'Email atau password salah']);
json_out(['token' => issue_token((int)$u['id'], !empty($d['remember'])), 'user' => ['id' => (int)$u['id'], 'name' => $u['name'], 'email' => $u['email']]]);
