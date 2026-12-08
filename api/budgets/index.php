<?php
require_once __DIR__ . '/../../includes/helpers.php';
$u = auth_user(); $uid = (int)$u['id']; $pdo = db(); $m = $_SERVER['REQUEST_METHOD']; $id = (int)($_GET['id'] ?? 0);
if ($m === 'GET') json_out(budgets_list($uid));
if ($m === 'POST' || $m === 'PUT') {
    $d = input(); $err = [];
    $cid = (int)($d['category_id'] ?? 0);
    if (!$cid || !owned('categories', $uid, $cid, 'expense')) $err['category_id'] = 'Pilih kategori pengeluaran';
    $amount = money($d['amount'] ?? null);
    if ($amount === null || $amount <= 0 || $amount > 9999999999999) $err['amount'] = 'Batas anggaran harus lebih dari 0';
    $period = $d['period'] ?? '';
    if (!in_array($period, ['weekly', 'monthly', 'yearly'], true)) $err['period'] = 'Pilih periode';
    $start = (string)($d['start_date'] ?? '');
    if (!valid_date($start)) $err['start_date'] = 'Tanggal mulai tidak valid';
    if ($m === 'PUT' && !owned('budgets', $uid, $id)) fail('Anggaran tidak ditemukan', 404);
    if ($err) fail('Periksa kembali isian Anda', 422, $err);
    $e = new DateTime($start);
    $e->modify(['weekly' => '+1 week', 'monthly' => '+1 month', 'yearly' => '+1 year'][$period])->modify('-1 day');
    $end = $e->format('Y-m-d');
    if ($m === 'POST') {
        $pdo->prepare('INSERT INTO budgets (user_id,category_id,amount,period,start_date,end_date) VALUES (?,?,?,?,?,?)')->execute([$uid, $cid, $amount, $period, $start, $end]);
        json_out(['id' => (int)$pdo->lastInsertId()], 201);
    }
    $pdo->prepare('UPDATE budgets SET category_id=?,amount=?,period=?,start_date=?,end_date=? WHERE id=? AND user_id=?')->execute([$cid, $amount, $period, $start, $end, $id, $uid]);
    json_out(['id' => $id]);
}
if ($m === 'DELETE') {
    if (!owned('budgets', $uid, $id)) fail('Anggaran tidak ditemukan', 404);
    $pdo->prepare('DELETE FROM budgets WHERE id=? AND user_id=?')->execute([$id, $uid]);
    json_out(['deleted' => true]);
}
fail('Metode tidak diizinkan', 405);
