<?php
// E-Cell DAV Jalandhar - Email notification helper
// Uses PHP's built-in mail() (available on most cPanel hosts).
// Configure SMTP in cPanel > Email > MX/Email Routing for delivery.
require_once __DIR__ . '/env_loader.php';

function sendMailNotification(string $to, string $subject, string $body, ?string $from = null): bool {
    if (empty($to) || empty($subject) || empty($body)) return false;
    $from = $from ?: (getenv('NOTIFICATION_FROM_EMAIL') ?: getenv('SMTP_FROM') ?: 'noreply@davjalandhar.ac.in');
    $fromName = getenv('NOTIFICATION_FROM_NAME') ?: 'E-Cell DAV Jalandhar';
    $smtpHost = trim(getenv('SMTP_HOST') ?: '');
    if ($smtpHost !== '') {
        return sendSmtpNotification($smtpHost, $to, $subject, $body, $from, $fromName);
    }
    $headers = sprintf(
        "From: %s <%s>\r\nReply-To: %s\r\nContent-Type: text/plain; charset=UTF-8\r\nX-Mailer: E-Cell DAV\r\n",
        $fromName, $from, $from
    );
    return @mail($to, $subject, $body, $headers);
}

function sendSmtpNotification(string $host, string $to, string $subject, string $body, string $from, string $fromName): bool {
    $port = intval(getenv('SMTP_PORT') ?: 587);
    $timeout = 15;
    $crypto = $port === 465 ? 'ssl://' : '';
    $socket = @stream_socket_client($crypto . $host . ':' . $port, $errno, $error, $timeout);
    if (!$socket) return false;

    stream_set_timeout($socket, $timeout);
    $read = function () use ($socket) {
        $response = '';
        while ($line = fgets($socket, 515)) {
            $response .= $line;
            if (strlen($line) < 4 || $line[3] !== '-') break;
        }
        return $response;
    };
    $command = function (string $data) use ($socket, $read) {
        fwrite($socket, $data . "\r\n");
        return $read();
    };

    if ((int)substr($read(), 0, 3) < 200) {
        fclose($socket);
        return false;
    }
    $command('EHLO localhost');
    if ($port !== 465 && getenv('SMTP_ENCRYPTION') !== 'off') {
        $command('STARTTLS');
        if (!stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
            fclose($socket);
            return false;
        }
        $command('EHLO localhost');
    }

    $username = trim(getenv('SMTP_USERNAME') ?: '');
    $password = trim(getenv('SMTP_PASSWORD') ?: '');
    if ($username !== '' && $password !== '') {
        $command('AUTH LOGIN');
        $command(base64_encode($username));
        $command(base64_encode($password));
    }

    $command('MAIL FROM:<' . $from . '>');
    $command('RCPT TO:<' . $to . '>');
    $command('DATA');
    $dotLines = preg_replace('/^\./m', '..', str_replace(["\r\n", "\r"], "\n", $body));
    $headers = "From: {$fromName} <{$from}>\r\n";
    $headers .= "To: <{$to}>\r\n";
    $headers .= "Subject: =?UTF-8?B?" . base64_encode($subject) . "?=\r\n";
    $headers .= "MIME-Version: 1.0\r\n";
    $headers .= "Content-Type: text/plain; charset=UTF-8\r\n";
    $headers .= "Content-Transfer-Encoding: 8bit\r\n\r\n";
    fwrite($socket, $headers . str_replace("\n", "\r\n", $dotLines) . "\r\n.\r\n");
    $response = $read();
    $command('QUIT');
    fclose($socket);
    return (int)substr($response, 0, 3) >= 200 && (int)substr($response, 0, 3) < 400;
}
