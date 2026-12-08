<?php
require_once __DIR__ . '/../../includes/helpers.php';
$u = auth_user(); $uid = (int)$u['id']; $pdo = db();
$from = $_GET['from'] ?? date('Y-m-01'); $to = $_GET['to'] ?? date('Y-m-t');
if (!valid_date($from) || !valid_date($to) || $from > $to) fail('Rentang tanggal tidak valid', 422, ['from' => 'Rentang tanggal tidak valid']);

if (($_GET['format'] ?? '') === 'csv') {
    $s = $pdo->prepare('SELECT t.transaction_date,t.type,t.title,c.name cat,w.name wal,t.amount,t.note FROM transactions t LEFT JOIN categories c ON c.id=t.category_id JOIN wallets w ON w.id=t.wallet_id WHERE t.user_id=? AND t.transaction_date BETWEEN ? AND ? ORDER BY t.transaction_date, t.id');
    $s->execute([$uid, $from, $to]);
    header('Content-Type: text/csv; charset=utf-8');
    header("Content-Disposition: attachment; filename=\"maltrack-$from-$to.csv\"");
    $o = fopen('php://output', 'w'); fwrite($o, "\xEF\xBB\xBF");
    $safe = fn($v) => (is_string($v) && $v !== '' && strpbrk($v[0], "=+-@\t\r")) ? "'" . $v : $v;
    fputcsv($o, ['Tanggal', 'Jenis', 'Judul', 'Kategori', 'Dompet', 'Nominal', 'Catatan']);
    foreach ($s->fetchAll() as $r) fputcsv($o, [$r['transaction_date'], $r['type'] === 'income' ? 'Pemasukan' : 'Pengeluaran', $safe($r['title']), $safe($r['cat'] ?? ''), $safe($r['wal']), $r['amount'], $safe($r['note'] ?? '')]);
    fclose($o); exit;
}
$s = $pdo->prepare('SELECT type, COALESCE(SUM(amount),0) s FROM transactions WHERE user_id=? AND transaction_date BETWEEN ? AND ? GROUP BY type');
$s->execute([$uid, $from, $to]);
$tot = ['income' => 0, 'expense' => 0];
foreach ($s->fetchAll() as $r) $tot[$r['type']] = (float)$r['s'];
$days = (new DateTime($from))->diff(new DateTime($to))->days;
$chart = series($uid, $from, $to, $days > 92 ? 'month' : 'day');
$s = $pdo->prepare("SELECT COALESCE(c.name,'Tanpa kategori') name, SUM(t.amount) total FROM transactions t LEFT JOIN categories c ON c.id=t.category_id WHERE t.user_id=? AND t.type='expense' AND t.transaction_date BETWEEN ? AND ? GROUP BY c.id, c.name ORDER BY total DESC");
$s->execute([$uid, $from, $to]);
$cats = $s->fetchAll(); foreach ($cats as &$c) $c['total'] = (float)$c['total'];
json_out(['from' => $from, 'to' => $to, 'income' => $tot['income'], 'expense' => $tot['expense'], 'net' => $tot['income'] - $tot['expense'], 'chart' => $chart, 'categories' => $cats]);
