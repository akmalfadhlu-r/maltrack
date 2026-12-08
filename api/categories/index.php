<?php
require_once __DIR__ . '/../../includes/helpers.php';
$u = auth_user(); $uid = (int)$u['id']; $pdo = db(); $m = $_SERVER['REQUEST_METHOD']; $id = (int)($_GET['id'] ?? 0);
if ($m === 'GET') {
    $sql = 'SELECT id,name,type FROM categories WHERE user_id=?'; $p = [$uid];
    if (in_array($_GET['type'] ?? '', ['income', 'expense'], true)) { $sql .= ' AND type=?'; $p[] = $_GET['type']; }
    $s = $pdo->prepare($sql . ' ORDER BY type, name'); $s->execute($p);
    json_out($s->fetchAll());
}
if ($m === 'POST' || $m === 'PUT') {
    $d = input(); $err = []; $name = trim((string)($d['name'] ?? ''));
    if ($name === '' || mb_strlen($name) > 60) $err['name'] = 'Nama kategori wajib diisi (maks 60 karakter)';
    if ($m === 'POST') {
        $type = $d['type'] ?? '';
        if (!in_array($type, ['income', 'expense'], true)) $err['type'] = 'Pilih jenis kategori';
    } else {
        $s = $pdo->prepare('SELECT type FROM categories WHERE id=? AND user_id=?'); $s->execute([$id, $uid]);
        $type = $s->fetchColumn(); if (!$type) fail('Kategori tidak ditemukan', 404);
    }
    if (!$err) {
        $s = $pdo->prepare('SELECT id FROM categories WHERE user_id=? AND name=? AND type=? AND id<>?'); $s->execute([$uid, $name, $type, $id]);
        if ($s->fetch()) $err['name'] = 'Kategori sudah ada';
    }
    if ($err) fail('Periksa kembali isian Anda', 422, $err);
    if ($m === 'POST') {
        $pdo->prepare('INSERT INTO categories (user_id,name,type) VALUES (?,?,?)')->execute([$uid, $name, $type]);
        json_out(['id' => (int)$pdo->lastInsertId()], 201);
    }
    $pdo->prepare('UPDATE categories SET name=? WHERE id=? AND user_id=?')->execute([$name, $id, $uid]);
    json_out(['id' => $id]);
}
if ($m === 'DELETE') {
    if (!owned('categories', $uid, $id)) fail('Kategori tidak ditemukan', 404);
    $pdo->prepare('DELETE FROM categories WHERE id=? AND user_id=?')->execute([$id, $uid]);
    json_out(['deleted' => true]);
}
fail('Metode tidak diizinkan', 405);
