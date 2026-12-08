<?php
require_once __DIR__ . '/../../includes/helpers.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Metode tidak diizinkan', 405);
auth_user();
db()->prepare('DELETE FROM api_tokens WHERE token_hash=?')->execute([hash('sha256', bearer())]);
json_out(['logged_out' => true]);
