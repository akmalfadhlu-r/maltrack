<?php
require_once __DIR__ . '/../config/database.php';
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function json_out($data, int $code = 200): void {
    http_response_code($code);
    echo json_encode(['success' => true, 'data' => $data], JSON_UNESCAPED_UNICODE);
    exit;
}
function fail(string $msg, int $code = 400, $errors = null): void {
    http_response_code($code);
    echo json_encode(['success' => false, 'message' => $msg, 'errors' => $errors ?: new stdClass], JSON_UNESCAPED_UNICODE);
    exit;
}
set_exception_handler(function ($e) {
    error_log('[MALTRACK] ' . $e->getMessage());
    fail('Terjadi kesalahan pada server', 500);
});

function input(): array {
    static $d = null;
    if ($d === null) {
        $d = json_decode(file_get_contents('php://input'), true);
        if (!is_array($d)) $d = $_POST;
    }
    return $d;
}
function bearer(): string {
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? $_SERVER['HTTP_X_AUTH_TOKEN'] ?? '';
    if (stripos($h, 'Bearer ') === 0) $h = substr($h, 7);
    return trim($h);
}
function auth_user(): array {
    $t = bearer();
    if ($t === '') fail('Silakan login terlebih dahulu', 401);
    $s = db()->prepare('SELECT u.id,u.name,u.email,u.created_at FROM api_tokens t JOIN users u ON u.id=t.user_id WHERE t.token_hash=? AND t.expires_at>?');
    $s->execute([hash('sha256', $t), date('Y-m-d H:i:s')]);
    $u = $s->fetch();
    if (!$u) fail('Sesi berakhir, silakan login kembali', 401);
    return $u;
}
function issue_token(int $uid, bool $remember): string {
    $token = bin2hex(random_bytes(32));
    $exp = date('Y-m-d H:i:s', time() + ($remember ? 30 * 86400 : 86400));
    $pdo = db();
    $pdo->prepare('DELETE FROM api_tokens WHERE expires_at<?')->execute([date('Y-m-d H:i:s')]);
    $pdo->prepare('INSERT INTO api_tokens (user_id,token_hash,expires_at) VALUES (?,?,?)')->execute([$uid, hash('sha256', $token), $exp]);
    return $token;
}
function valid_date($s): bool {
    $d = DateTime::createFromFormat('Y-m-d', (string)$s);
    return $d && $d->format('Y-m-d') === $s;
}
function money($v): ?float {
    if (is_string($v)) $v = str_replace(',', '.', trim($v));
    return is_numeric($v) ? round((float)$v, 2) : null;
}
function owned(string $table, int $uid, int $id, ?string $type = null): bool {
    if (!in_array($table, ['wallets', 'categories', 'savings_goals', 'budgets', 'transactions'], true)) return false;
    $sql = "SELECT 1 FROM $table WHERE id=? AND user_id=?";
    $p = [$id, $uid];
    if ($type !== null) { $sql .= ' AND type=?'; $p[] = $type; }
    $s = db()->prepare($sql);
    $s->execute($p);
    return (bool)$s->fetchColumn();
}
function seed_defaults(int $uid): void {
    $pdo = db();
    foreach (['Tunai', 'Rekening Bank', 'E-Wallet'] as $w)
        $pdo->prepare('INSERT INTO wallets (user_id,name,balance) VALUES (?,?,0)')->execute([$uid, $w]);
    $cats = ['expense' => ['Makanan & Minuman', 'Transportasi', 'Belanja', 'Tagihan', 'Kesehatan', 'Pendidikan', 'Hiburan', 'Lainnya'],
             'income' => ['Gaji', 'Uang Saku', 'Bonus', 'Pemasukan Lain']];
    foreach ($cats as $type => $names) foreach ($names as $n)
        $pdo->prepare('INSERT INTO categories (user_id,name,type) VALUES (?,?,?)')->execute([$uid, $n, $type]);
}
function wallet_balance(PDO $pdo, int $uid, int $wid, string $type, float $amt, bool $revert = false): void {
    $sign = (($type === 'income') !== $revert) ? '+' : '-';
    $pdo->prepare("UPDATE wallets SET balance = balance $sign ? WHERE id=? AND user_id=?")->execute([$amt, $wid, $uid]);
}
function range_bounds(string $range): array {
    $t = new DateTime('today');
    if ($range === 'week') return [(clone $t)->modify('-6 days')->format('Y-m-d'), $t->format('Y-m-d'), 'day'];
    if ($range === 'year') return [$t->format('Y-01-01'), $t->format('Y-12-31'), 'month'];
    return [$t->format('Y-m-01'), $t->format('Y-m-t'), 'day'];
}
function id_month(int $n): string {
    return ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][$n - 1];
}
function series(int $uid, string $from, string $to, string $group): array {
    $fmt = $group === 'month' ? '%Y-%m' : '%Y-%m-%d';
    $s = db()->prepare("SELECT DATE_FORMAT(transaction_date,'$fmt') k, type, SUM(amount) s FROM transactions WHERE user_id=? AND transaction_date BETWEEN ? AND ? GROUP BY k,type");
    $s->execute([$uid, $from, $to]);
    $map = [];
    foreach ($s->fetchAll() as $r) $map[$r['k']][$r['type']] = (float)$r['s'];
    $labels = []; $inc = []; $exp = []; $keys = [];
    if ($group === 'month') {
        $d = new DateTime(substr($from, 0, 7) . '-01'); $end = substr($to, 0, 7);
        while ($d->format('Y-m') <= $end) { $keys[] = $d->format('Y-m'); $labels[] = id_month((int)$d->format('n')) . ' ' . $d->format('Y'); $d->modify('+1 month'); }
    } else {
        $d = new DateTime($from); $end = new DateTime($to);
        while ($d <= $end) { $keys[] = $d->format('Y-m-d'); $labels[] = $d->format('j') . ' ' . id_month((int)$d->format('n')); $d->modify('+1 day'); }
    }
    foreach ($keys as $k) { $inc[] = $map[$k]['income'] ?? 0; $exp[] = $map[$k]['expense'] ?? 0; }
    return ['labels' => $labels, 'income' => $inc, 'expense' => $exp];
}
function budgets_list(int $uid, bool $onlyActive = false): array {
    $today = date('Y-m-d');
    $sql = "SELECT b.id,b.category_id,b.amount,b.period,b.start_date,b.end_date,c.name AS category_name,
      (SELECT COALESCE(SUM(t.amount),0) FROM transactions t WHERE t.user_id=b.user_id AND t.category_id=b.category_id
        AND t.type='expense' AND t.transaction_date BETWEEN b.start_date AND b.end_date) AS spent
      FROM budgets b JOIN categories c ON c.id=b.category_id WHERE b.user_id=?";
    $p = [$uid];
    if ($onlyActive) { $sql .= ' AND b.start_date<=? AND b.end_date>=?'; array_push($p, $today, $today); }
    $s = db()->prepare($sql . ' ORDER BY b.end_date DESC, b.id DESC');
    $s->execute($p);
    $rows = $s->fetchAll();
    foreach ($rows as &$r) {
        $r['amount'] = (float)$r['amount']; $r['spent'] = (float)$r['spent'];
        $r['remaining'] = $r['amount'] - $r['spent'];
        $r['percent'] = $r['amount'] > 0 ? (int)round($r['spent'] / $r['amount'] * 100) : 0;
        $r['active'] = $r['start_date'] <= $today && $r['end_date'] >= $today;
    }
    return $rows;
}

/* ---------- foto celengan ---------- */
function ensure_goal_image_column(PDO $pdo): void {
    $s = $pdo->query("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'savings_goals' AND COLUMN_NAME = 'image'");
    if ((int)$s->fetchColumn() === 0) $pdo->exec('ALTER TABLE savings_goals ADD COLUMN image VARCHAR(255) NULL AFTER target_date');
}
function save_goal_image(string $dataUrl, int $uid): string {
    $bad = fn(string $m) => fail($m, 422, ['image' => $m]);
    if (!preg_match('#^data:image/(jpeg|png|webp);base64,#', $dataUrl)) $bad('Format foto tidak didukung (gunakan JPG, PNG, atau WebP)');
    $bin = base64_decode(substr($dataUrl, strpos($dataUrl, ',') + 1), true);
    if ($bin === false || $bin === '') $bad('Foto tidak valid');
    if (strlen($bin) > 4 * 1024 * 1024) $bad('Ukuran foto maksimal 4 MB');
    $info = @getimagesizefromstring($bin);
    $types = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'];
    if (!$info || !isset($types[$info[2]])) $bad('File bukan gambar yang valid');
    $dir = __DIR__ . '/../uploads/savings/';
    if (!is_dir($dir) && !@mkdir($dir, 0755, true)) throw new RuntimeException('Folder uploads tidak bisa dibuat');
    $name = $uid . '_' . bin2hex(random_bytes(12)) . '.' . $types[$info[2]];
    if (file_put_contents($dir . $name, $bin) === false) throw new RuntimeException('Gagal menyimpan foto');
    return 'uploads/savings/' . $name;
}
function delete_goal_image(?string $path): void {
    if ($path && preg_match('#^uploads/savings/[A-Za-z0-9_]+\.(jpg|png|webp)$#', $path)) @unlink(__DIR__ . '/../' . $path);
}
