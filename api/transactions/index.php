<?php
require_once __DIR__ . '/../../includes/helpers.php';
$u = auth_user(); $uid = (int)$u['id']; $pdo = db(); $m = $_SERVER['REQUEST_METHOD'];
const TX_SELECT = 'SELECT t.*, c.name AS category_name, w.name AS wallet_name FROM transactions t LEFT JOIN categories c ON c.id=t.category_id JOIN wallets w ON w.id=t.wallet_id';

function tx_clean(int $uid, array $d, array &$err): array {
    $type = $d['type'] ?? '';
    if (!in_array($type, ['income', 'expense'], true)) $err['type'] = 'Pilih jenis transaksi';
    $title = trim((string)($d['title'] ?? ''));
    if ($title === '' || mb_strlen($title) > 150) $err['title'] = 'Nama transaksi wajib diisi (maks 150 karakter)';
    $amount = money($d['amount'] ?? null);
    if ($amount === null || $amount <= 0 || $amount > 9999999999999) $err['amount'] = 'Nominal harus lebih dari 0';
    $date = (string)($d['transaction_date'] ?? '');
    if (!valid_date($date)) $err['transaction_date'] = 'Tanggal tidak valid';
    $wid = (int)($d['wallet_id'] ?? 0);
    if (!$wid || !owned('wallets', $uid, $wid)) $err['wallet_id'] = 'Pilih dompet';
    $cid = (int)($d['category_id'] ?? 0);
    if (!$cid || !in_array($type, ['income', 'expense'], true) || !owned('categories', $uid, $cid, $type)) $err['category_id'] = 'Pilih kategori yang sesuai';
    $note = trim((string)($d['note'] ?? ''));
    if (mb_strlen($note) > 500) $err['note'] = 'Catatan maksimal 500 karakter';
    return compact('type', 'title', 'amount', 'date', 'wid', 'cid', 'note');
}

if ($m === 'GET') {
    if (isset($_GET['id'])) {
        $s = $pdo->prepare(TX_SELECT . ' WHERE t.id=? AND t.user_id=?'); $s->execute([(int)$_GET['id'], $uid]);
        $r = $s->fetch(); if (!$r) fail('Transaksi tidak ditemukan', 404);
        json_out($r);
    }
    $w = ['t.user_id=?']; $p = [$uid];
    if (!empty($_GET['q'])) { $w[] = '(t.title LIKE ? OR t.note LIKE ?)'; $l = '%' . addcslashes($_GET['q'], '%_') . '%'; array_push($p, $l, $l); }
    if (in_array($_GET['type'] ?? '', ['income', 'expense'], true)) { $w[] = 't.type=?'; $p[] = $_GET['type']; }
    if (!empty($_GET['category_id'])) { $w[] = 't.category_id=?'; $p[] = (int)$_GET['category_id']; }
    if (!empty($_GET['wallet_id'])) { $w[] = 't.wallet_id=?'; $p[] = (int)$_GET['wallet_id']; }
    if (!empty($_GET['from']) && valid_date($_GET['from'])) { $w[] = 't.transaction_date>=?'; $p[] = $_GET['from']; }
    if (!empty($_GET['to']) && valid_date($_GET['to'])) { $w[] = 't.transaction_date<=?'; $p[] = $_GET['to']; }
    $where = ' WHERE ' . implode(' AND ', $w);
    $page = max(1, (int)($_GET['page'] ?? 1)); $limit = min(50, max(1, (int)($_GET['limit'] ?? 10))); $off = ($page - 1) * $limit;
    $c = $pdo->prepare('SELECT COUNT(*) FROM transactions t' . $where); $c->execute($p); $total = (int)$c->fetchColumn();
    $s = $pdo->prepare(TX_SELECT . $where . " ORDER BY t.transaction_date DESC, t.id DESC LIMIT $limit OFFSET $off"); $s->execute($p);
    json_out(['items' => $s->fetchAll(), 'total' => $total, 'page' => $page, 'pages' => max(1, (int)ceil($total / $limit))]);
}

if ($m === 'POST') {
    $err = []; $c = tx_clean($uid, input(), $err);
    if ($err) fail('Periksa kembali isian Anda', 422, $err);
    $pdo->beginTransaction();
    try {
        $pdo->prepare('INSERT INTO transactions (user_id,wallet_id,category_id,type,title,amount,transaction_date,note) VALUES (?,?,?,?,?,?,?,?)')
            ->execute([$uid, $c['wid'], $c['cid'], $c['type'], $c['title'], $c['amount'], $c['date'], $c['note'] ?: null]);
        $id = (int)$pdo->lastInsertId();
        wallet_balance($pdo, $uid, $c['wid'], $c['type'], $c['amount']);
        $pdo->commit();
    } catch (Throwable $e) { $pdo->rollBack(); throw $e; }
    json_out(['id' => $id], 201);
}

$id = (int)($_GET['id'] ?? 0);
if ($m === 'PUT') {
    $pdo->beginTransaction();
    try {
        $s = $pdo->prepare('SELECT * FROM transactions WHERE id=? AND user_id=? FOR UPDATE'); $s->execute([$id, $uid]);
        $old = $s->fetch();
        if (!$old) { $pdo->rollBack(); fail('Transaksi tidak ditemukan', 404); }
        $err = []; $c = tx_clean($uid, input(), $err);
        if ($err) { $pdo->rollBack(); fail('Periksa kembali isian Anda', 422, $err); }
        wallet_balance($pdo, $uid, (int)$old['wallet_id'], $old['type'], (float)$old['amount'], true);
        $pdo->prepare('UPDATE transactions SET wallet_id=?,category_id=?,type=?,title=?,amount=?,transaction_date=?,note=? WHERE id=? AND user_id=?')
            ->execute([$c['wid'], $c['cid'], $c['type'], $c['title'], $c['amount'], $c['date'], $c['note'] ?: null, $id, $uid]);
        wallet_balance($pdo, $uid, $c['wid'], $c['type'], $c['amount']);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
    json_out(['id' => $id]);
}

if ($m === 'DELETE') {
    $pdo->beginTransaction();
    try {
        $s = $pdo->prepare('SELECT * FROM transactions WHERE id=? AND user_id=? FOR UPDATE'); $s->execute([$id, $uid]);
        $old = $s->fetch();
        if (!$old) { $pdo->rollBack(); fail('Transaksi tidak ditemukan', 404); }
        wallet_balance($pdo, $uid, (int)$old['wallet_id'], $old['type'], (float)$old['amount'], true);
        $pdo->prepare('DELETE FROM transactions WHERE id=? AND user_id=?')->execute([$id, $uid]);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
    json_out(['deleted' => true]);
}
fail('Metode tidak diizinkan', 405);
