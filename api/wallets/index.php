<?php
require_once __DIR__ . '/../../includes/helpers.php';
$u = auth_user(); $uid = (int)$u['id']; $pdo = db(); $m = $_SERVER['REQUEST_METHOD']; $id = (int)($_GET['id'] ?? 0);
if ($m === 'GET') {
    $s = $pdo->prepare('SELECT id,name,balance,created_at FROM wallets WHERE user_id=? ORDER BY id'); $s->execute([$uid]);
    $items = $s->fetchAll(); $total = 0;
    foreach ($items as &$w) { $w['balance'] = (float)$w['balance']; $total += $w['balance']; }
    json_out(['items' => $items, 'total' => $total]);
}
if ($m === 'POST' || $m === 'PUT') {
    $d = input(); $err = []; $name = trim((string)($d['name'] ?? ''));
    if ($name === '' || mb_strlen($name) > 80) $err['name'] = 'Nama dompet wajib diisi (maks 80 karakter)';
    $bal = money($d['balance'] ?? 0);
    if ($bal === null || abs($bal) > 9999999999999) $err['balance'] = 'Saldo tidak valid';
    if ($m === 'PUT' && !owned('wallets', $uid, $id)) fail('Dompet tidak ditemukan', 404);
    if ($err) fail('Periksa kembali isian Anda', 422, $err);
    if ($m === 'POST') {
        $pdo->prepare('INSERT INTO wallets (user_id,name,balance) VALUES (?,?,?)')->execute([$uid, $name, $bal]);
        json_out(['id' => (int)$pdo->lastInsertId()], 201);
    }
    $pdo->prepare('UPDATE wallets SET name=?, balance=? WHERE id=? AND user_id=?')->execute([$name, $bal, $id, $uid]);
    json_out(['id' => $id]);
}
if ($m === 'DELETE') {
    if (!owned('wallets', $uid, $id)) fail('Dompet tidak ditemukan', 404);
    $s = $pdo->prepare('SELECT COUNT(*) FROM transactions WHERE wallet_id=? AND user_id=?'); $s->execute([$id, $uid]);
    if ((int)$s->fetchColumn() > 0) fail('Dompet masih memiliki transaksi. Hapus atau pindahkan transaksinya dulu.', 409);
    $pdo->prepare('DELETE FROM wallets WHERE id=? AND user_id=?')->execute([$id, $uid]);
    json_out(['deleted' => true]);
}
fail('Metode tidak diizinkan', 405);
