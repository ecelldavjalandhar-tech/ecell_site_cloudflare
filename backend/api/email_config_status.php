<?php
require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/env_loader.php';

initCors();

$host = trim(getenv('SMTP_HOST') ?: '');
$username = trim(getenv('SMTP_USERNAME') ?: '');
$password = trim(getenv('SMTP_PASSWORD') ?: '');
$from = trim(getenv('NOTIFICATION_FROM_EMAIL') ?: '');

$configured = $host !== '' && $username !== '' && $password !== '' && $from !== '';

sendJsonResponse(true, $configured ? 'SMTP is configured' : 'SMTP credentials pending', [
    'configured' => $configured,
    'provider' => $host,
    'port' => intval(getenv('SMTP_PORT') ?: 587),
    'from_configured' => $from !== ''
]);
