<?php
// Unggah / ganti / hapus foto celengan. multipart/form-data: goal_id, photo (file) atau remove=1
require_once __DIR__ . '/../../includes/helpers.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Metode tidak diizinkan', 405);
$u = auth_user(); $uid = (int)$u['id']; $pdo = db();
ensure_savings_schema();
$gid = (int)($_POST['goal_id'] ?? 0);
if (!$gid || !owned('savings_goals', $uid, $gid)) fail('Target tidak ditemukan', 404);
$s = $pdo->prepare('SELECT image_path FROM savings_goals WHERE id=? AND user_id=?'); $s->execute([$gid, $uid]);
$old = $s->fetchColumn() ?: null;

if (!empty($_POST['remove'])) {
    $pdo->prepare('UPDATE savings_goals SET image_path=NULL WHERE id=? AND user_id=?')->execute([$gid, $uid]);
    delete_goal_image($old);
    json_out(['image' => null]);
}

$f = $_FILES['photo'] ?? null;
if (!$f || $f['error'] === UPLOAD_ERR_NO_FILE) fail('Pilih foto terlebih dahulu', 422, ['photo' => 'Pilih foto terlebih dahulu']);
if ($f['error'] !== UPLOAD_ERR_OK) {
    $msg = in_array($f['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) ? 'Ukuran foto terlalu besar' : 'Foto gagal diunggah';
    fail($msg, 422, ['photo' => $msg]);
}
if ($f['size'] > 5 * 1024 * 1024) fail('Ukuran foto maksimal 5 MB', 422, ['photo' => 'Ukuran foto maksimal 5 MB']);
$info = @getimagesize($f['tmp_name']);
$ext = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'][$info[2] ?? 0] ?? null;
if (!$ext) fail('Format foto harus JPG, PNG, atau WebP', 422, ['photo' => 'Format foto harus JPG, PNG, atau WebP']);

$dir = __DIR__ . '/../../uploads/savings';
if (!is_dir($dir) && !mkdir($dir, 0755, true)) fail('Folder uploads tidak bisa dibuat', 500);
$name = bin2hex(random_bytes(16)) . '.' . $ext;
if (!move_uploaded_file($f['tmp_name'], $dir . '/' . $name)) fail('Foto gagal disimpan', 500);
$path = 'uploads/savings/' . $name;
$pdo->prepare('UPDATE savings_goals SET image_path=? WHERE id=? AND user_id=?')->execute([$path, $gid, $uid]);
delete_goal_image($old);
json_out(['image' => $path], 201);
