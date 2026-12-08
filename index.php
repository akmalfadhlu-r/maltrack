<?php /* MALTRACK app shell. Semua halaman dirender oleh assets/js (hash router) dan mengambil data dari /api. */ ?>
<!DOCTYPE html>
<html lang="id" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>MALTRACK — Kendalikan Keuangan Anda</title>
<meta name="theme-color" content="#F97316">
<link rel="icon" type="image/svg+xml" href="assets/images/logo.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/css/style.css?v=9">
<script>document.documentElement.dataset.theme=localStorage.getItem('mt_theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');</script>
</head>
<body>
<a class="skip" href="#view">Lewati ke konten</a>
<div id="app"><div class="state"><span class="spinner"></span></div></div>
<div id="toasts" aria-live="polite"></div>
<script src="https://cdn.jsdelivr.net/npm/lucide@0.462.0/dist/umd/lucide.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js"></script>
<script src="assets/js/app.js?v=9"></script>
<script src="assets/js/pages.js?v=9"></script>
<script>MT.start();</script>
</body>
</html>
