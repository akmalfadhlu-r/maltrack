<?php
require_once __DIR__ . '/../../includes/helpers.php';
$u = auth_user(); $uid = (int)$u['id']; $pdo = db();
$range = in_array($_GET['range'] ?? '', ['week', 'month', 'year'], true) ? $_GET['range'] : 'week';
[$from, $to, $group] = range_bounds($range);
$chart = series($uid, $from, $to, $group);
if (($_GET['only'] ?? '') === 'chart') json_out($chart);

$s = $pdo->prepare('SELECT COALESCE(SUM(balance),0) FROM wallets WHERE user_id=?'); $s->execute([$uid]); $balance = (float)$s->fetchColumn();
$s = $pdo->prepare("SELECT type, COALESCE(SUM(amount),0) s FROM transactions WHERE user_id=? AND transaction_date BETWEEN ? AND ? GROUP BY type");
$s->execute([$uid, date('Y-m-01'), date('Y-m-t')]);
$tot = ['income' => 0, 'expense' => 0];
foreach ($s->fetchAll() as $r) $tot[$r['type']] = (float)$r['s'];
$s = $pdo->prepare('SELECT t.*, c.name AS category_name, w.name AS wallet_name FROM transactions t LEFT JOIN categories c ON c.id=t.category_id JOIN wallets w ON w.id=t.wallet_id WHERE t.user_id=? ORDER BY t.transaction_date DESC, t.id DESC LIMIT 5');
$s->execute([$uid]); $recent = $s->fetchAll();
$budgets = budgets_list($uid, true);
usort($budgets, fn($a, $b) => $b['percent'] <=> $a['percent']);
$alerts = array_values(array_filter($budgets, fn($b) => $b['percent'] >= 80));
$s = $pdo->prepare('SELECT id,name,target_amount,current_amount,target_date FROM savings_goals WHERE user_id=? ORDER BY id DESC LIMIT 3'); $s->execute([$uid]);
$goals = $s->fetchAll();
foreach ($goals as &$g) { $g['target_amount'] = (float)$g['target_amount']; $g['current_amount'] = (float)$g['current_amount']; $g['percent'] = $g['target_amount'] > 0 ? (int)max($g['current_amount'] > 0 ? 1 : 0, min(100, floor($g['current_amount'] / $g['target_amount'] * 100))) : 0; }
json_out(['balance' => $balance, 'income' => $tot['income'], 'expense' => $tot['expense'], 'chart' => $chart, 'recent' => $recent,
          'budgets' => array_slice($budgets, 0, 3), 'alerts' => $alerts, 'goals' => $goals]);
