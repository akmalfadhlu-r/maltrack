<?php
require_once __DIR__ . '/../../includes/helpers.php';
$u = auth_user(); $uid = (int)$u['id']; $pdo = db(); $m = $_SERVER['REQUEST_METHOD']; $id = (int)($_GET['id'] ?? 0);
ensure_goal_image_column($pdo);
$pct = fn(float $c, float $t) => $t > 0 ? (int)max($c > 0 ? 1 : 0, min(100, floor($c / $t * 100))) : 0;
if ($m === 'GET') {
    if (isset($_GET['history'])) {
        $gid = (int)$_GET['history'];
        if (!owned('savings_goals', $uid, $gid)) fail('Target tidak ditemukan', 404);
        $s = $pdo->prepare('SELECT id,amount,note,savings_date,created_at FROM savings WHERE savings_goal_id=? AND user_id=? ORDER BY id DESC'); $s->execute([$gid, $uid]);
        json_out($s->fetchAll());
    }
    if ($id) {
        $s = $pdo->prepare('SELECT id,name,target_amount,current_amount,target_date,image,created_at FROM savings_goals WHERE id=? AND user_id=?'); $s->execute([$id, $uid]);
        $g = $s->fetch(); if (!$g) fail('Target tidak ditemukan', 404);
        $g['target_amount'] = (float)$g['target_amount']; $g['current_amount'] = (float)$g['current_amount']; $g['percent'] = $pct($g['current_amount'], $g['target_amount']);
        $s = $pdo->prepare('SELECT id,amount,note,savings_date,created_at FROM savings WHERE savings_goal_id=? AND user_id=? ORDER BY id DESC LIMIT 200'); $s->execute([$id, $uid]);
        $g['history'] = array_map(function ($r) { $r['amount'] = (float)$r['amount']; return $r; }, $s->fetchAll());
        json_out($g);
    }
    $s = $pdo->prepare('SELECT id,name,target_amount,current_amount,target_date,image FROM savings_goals WHERE user_id=? ORDER BY id DESC'); $s->execute([$uid]);
    $rows = $s->fetchAll();
    foreach ($rows as &$r) {
        $r['target_amount'] = (float)$r['target_amount']; $r['current_amount'] = (float)$r['current_amount'];
        $r['percent'] = $pct($r['current_amount'], $r['target_amount']);
    }
    json_out($rows);
}
if ($m === 'POST' || $m === 'PUT') {
    $d = input(); $err = []; $name = trim((string)($d['name'] ?? ''));
    if ($name === '' || mb_strlen($name) > 100) $err['name'] = 'Nama target wajib diisi (maks 100 karakter)';
    $target = money($d['target_amount'] ?? null);
    if ($target === null || $target <= 0 || $target > 9999999999999) $err['target_amount'] = 'Target nominal harus lebih dari 0';
    $cur = money($d['current_amount'] ?? 0);
    if ($cur === null || $cur < 0) $err['current_amount'] = 'Nominal terkumpul tidak valid';
    $date = (string)($d['target_date'] ?? '');
    if (!valid_date($date)) $err['target_date'] = 'Tanggal target tidak valid';
    if ($m === 'PUT' && !owned('savings_goals', $uid, $id)) fail('Target tidak ditemukan', 404);
    if ($err) fail('Periksa kembali isian Anda', 422, $err);
    $imgIn = (string)($d['image'] ?? ''); $newImg = $imgIn !== '' ? save_goal_image($imgIn, $uid) : null;
    if ($m === 'POST') {
        $pdo->beginTransaction();
        try {
            $pdo->prepare('INSERT INTO savings_goals (user_id,name,target_amount,current_amount,target_date,image) VALUES (?,?,?,?,?,?)')->execute([$uid, $name, $target, $cur, $date, $newImg]);
            $gid = (int)$pdo->lastInsertId();
            if ($cur > 0) $pdo->prepare('INSERT INTO savings (user_id,savings_goal_id,amount,note,savings_date) VALUES (?,?,?,?,?)')->execute([$uid, $gid, $cur, 'Saldo awal', date('Y-m-d')]);
            $pdo->commit();
        } catch (Throwable $e) { $pdo->rollBack(); delete_goal_image($newImg); throw $e; }
        json_out(['id' => $gid], 201);
    }
    $s = $pdo->prepare('SELECT image FROM savings_goals WHERE id=? AND user_id=?'); $s->execute([$id, $uid]); $old = $s->fetchColumn() ?: null;
    $img = $old; if ($newImg) $img = $newImg; elseif (!empty($d['remove_image'])) $img = null;
    try { $pdo->prepare('UPDATE savings_goals SET name=?,target_amount=?,target_date=?,image=? WHERE id=? AND user_id=?')->execute([$name, $target, $date, $img, $id, $uid]); }
    catch (Throwable $e) { delete_goal_image($newImg); throw $e; }
    if ($old && $old !== $img) delete_goal_image($old);
    json_out(['id' => $id]);
}
if ($m === 'DELETE') {
    if (!owned('savings_goals', $uid, $id)) fail('Target tidak ditemukan', 404);
    $s = $pdo->prepare('SELECT image FROM savings_goals WHERE id=? AND user_id=?'); $s->execute([$id, $uid]); $old = $s->fetchColumn() ?: null;
    $pdo->prepare('DELETE FROM savings_goals WHERE id=? AND user_id=?')->execute([$id, $uid]);
    delete_goal_image($old);
    json_out(['deleted' => true]);
}
fail('Metode tidak diizinkan', 405);
