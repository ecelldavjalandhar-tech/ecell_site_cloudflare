<?php
require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/jwt_helper.php';
require_once __DIR__ . '/../config/cloudinary.php';

initCors();

$method = $_SERVER['REQUEST_METHOD'];

// DELETE: Remove an uploaded asset from Cloudinary (Admin only)
if ($method === 'DELETE') {
    AuthToken::requireAdmin();
    $input = getJsonInput();
    $url = trim($input['url'] ?? ($_GET['url'] ?? ''));
    $publicId = trim($input['public_id'] ?? ($_GET['public_id'] ?? ''));
    $resourceType = trim($input['resource_type'] ?? ($_GET['resource_type'] ?? 'image'));

    if (!$url && !$publicId) {
        sendJsonResponse(false, 'Either url or public_id is required', null, 400);
    }

    try {
        if ($publicId) {
            $res = Cloudinary::delete($publicId, $resourceType);
        } else {
            require_once __DIR__ . '/../config/database.php';
            $pdo = Database::getInstance()->getConnection();
            $res = Cloudinary::deleteByUrl($url, $pdo);
        }
        if (!$res['ok']) {
            sendJsonResponse(false, 'Cloudinary delete failed: ' . $res['result'], $res, 502);
        }
        sendJsonResponse(true, 'Asset deleted successfully', $res);
    } catch (RuntimeException $e) {
        sendJsonResponse(false, $e->getMessage(), null, 502);
    }
}

if ($method !== 'POST') {
    sendJsonResponse(false, 'Method not allowed', null, 405);
}

// Require admin for uploads
AuthToken::requireAdmin();

if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    $errCode = $_FILES['file']['error'] ?? UPLOAD_ERR_NO_FILE;
    if ($errCode === UPLOAD_ERR_INI_SIZE || $errCode === UPLOAD_ERR_FORM_SIZE) {
        $limit = ini_get('upload_max_filesize') ?: 'server limit';
        sendJsonResponse(false, "File exceeds PHP upload_max_filesize ($limit). Increase upload_max_filesize/post_max_size in php.ini.", null, 413);
    }
    sendJsonResponse(false, 'No file uploaded or upload error occurred', null, 400);
}

$file = $_FILES['file'];
$maxSize = 10 * 1024 * 1024; // 10 MB (Cloudinary free-plan image limit)

if ($file['size'] > $maxSize) {
    sendJsonResponse(false, 'File size exceeds maximum limit of 10MB', null, 400);
}

// Allowed MIME types and extensions
$allowedMimes = [
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/webp' => 'webp',
    'image/gif' => 'gif',
    'application/pdf' => 'pdf'
];

$finfo = finfo_open(FILEINFO_MIME_TYPE);
$mimeType = finfo_file($finfo, $file['tmp_name']);
finfo_close($finfo);

if (!array_key_exists($mimeType, $allowedMimes)) {
    sendJsonResponse(false, 'Invalid file format. Only JPG, PNG, WEBP, GIF, and PDF files are allowed.', null, 400);
}

try {
    $result = Cloudinary::upload($file['tmp_name']);
} catch (RuntimeException $e) {
    sendJsonResponse(false, $e->getMessage(), null, 502);
}

sendJsonResponse(true, 'File uploaded successfully', [
    'filename' => $result['public_id'],
    'resource_type' => $result['resource_type'],
    'url' => $result['url'],
    'size' => $file['size'],
    'mime' => $mimeType
]);
