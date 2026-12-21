<?php
require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/cloudinary.php';
require_once __DIR__ . '/../config/rate_limiter.php';

initCors();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendJsonResponse(false, 'Method not allowed', null, 405);
}

rateLimit(RateLimiter::clientKey(), 10, 60); // 10 screenshot uploads per minute per IP

if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    $errCode = $_FILES['file']['error'] ?? UPLOAD_ERR_NO_FILE;
    if ($errCode === UPLOAD_ERR_INI_SIZE || $errCode === UPLOAD_ERR_FORM_SIZE) {
        $limit = ini_get('upload_max_filesize') ?: 'server limit';
        sendJsonResponse(false, "Screenshot exceeds server upload limit ($limit). Please upload a smaller image.", null, 413);
    }
    sendJsonResponse(false, 'Payment screenshot is required.', null, 400);
}

$file = $_FILES['file'];
if ($file['size'] > 10 * 1024 * 1024) {
    sendJsonResponse(false, 'Screenshot exceeds 10MB limit.', null, 413);
}

$finfo = finfo_open(FILEINFO_MIME_TYPE);
$mime = finfo_file($finfo, $file['tmp_name']);
finfo_close($finfo);
if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
    sendJsonResponse(false, 'Only JPG, PNG or WEBP screenshots are allowed.', null, 400);
}

try {
    $result = Cloudinary::upload($file['tmp_name'], 'ecell/payment-screenshots');
} catch (RuntimeException $e) {
    sendJsonResponse(false, $e->getMessage(), null, 502);
}

sendJsonResponse(true, 'Screenshot uploaded', [
    'url' => $result['url']
]);
