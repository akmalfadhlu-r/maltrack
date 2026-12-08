<?php
require_once __DIR__ . '/../../includes/helpers.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Metode tidak diizinkan', 405);
$u = auth_user(); $uid = (int)$u['id']; $pdo = db(); $d = input(); $err = [];
$gid = (int)($d['goal_id'] ?? 0);
if (!$gid || !owned('savings_goals', $uid, $gid)) fail('Target tidak ditemukan', 404);
$sub = ($d['type'] ?? 'add') === 'sub';   // add = tambah, sub = kurangi
$amount = money($d['amount'] ?? null);
if ($amount === null || $amount <= 0 || $amount > 9999999999999) $err['amount'] = 'Nominal harus lebih dari 0';
$date = (string)($d['savings_date'] ?? date('Y-m-d'));
if (!valid_date($date)) $err['savings_date'] = 'Tanggal tidak valid';
$note = trim((string)($d['note'] ?? '')); if (mb_strlen($note) > 255) $err['note'] = 'Keterangan maksimal 255 karakter';
if ($sub && $amount !== null && !isset($err['amount'])) {
    $s = $pdo->prepare('SELECT current_amount FROM savings_goals WHERE id=? AND user_id=?'); $s->execute([$gid, $uid]);
    if ((float)$s->fetchColumn() < $amount) $err['amount'] = 'Nominal melebihi saldo celengan';
}
$wid = (int)($d['wallet_id'] ?? 0);
if ($wid) {
    if (!owned('wallets', $uid, $wid)) $err['wallet_id'] = 'Dompet tidak valid';
    elseif (!$sub) {   // menambah celengan dari dompet: saldo dompet harus cukup
        $s = $pdo->prepare('SELECT balance FROM wallets WHERE id=? AND user_id=?'); $s->execute([$wid, $uid]);
        if ($amount !== null && (float)$s->fetchColumn() < $amount) $err['wallet_id'] = 'Saldo dompet tidak cukup';
    }
}
if ($err) fail('Periksa kembali isian Anda', 422, $err);
$signed = $sub ? -$amount : $amount;
$pdo->beginTransaction();
try {
    $pdo->prepare('INSERT INTO savings (user_id,savings_goal_id,amount,note,savings_date) VALUES (?,?,?,?,?)')->execute([$uid, $gid, $signed, $note ?: null, $date]);
    $pdo->prepare('UPDATE savings_goals SET current_amount=current_amount+? WHERE id=? AND user_id=?')->execute([$signed, $gid, $uid]);
    if ($wid) $pdo->prepare('UPDATE wallets SET balance=balance-? WHERE id=? AND user_id=?')->execute([$signed, $wid, $uid]);
    $pdo->commit();
} catch (Throwable $e) { $pdo->rollBack(); throw $e; }
json_out(['saved' => true], 201);
