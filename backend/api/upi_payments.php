<?php
require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/jwt_helper.php';
require_once __DIR__ . '/../config/mailer.php';

initCors();

$db = Database::getInstance();
$pdo = $db->getConnection();
$method = $_SERVER['REQUEST_METHOD'];

if (!$pdo) {
    sendJsonResponse(false, 'Database unavailable', null, 503);
}

if ($method === 'POST' && isset($_GET['submit'])) {
    $input = getJsonInput();
    $eventId = intval($input['event_id'] ?? 0);
    $fullName = trim($input['full_name'] ?? '');
    $email = trim($input['email'] ?? '');
    $phone = trim($input['phone'] ?? '');
    $utr = trim($input['utr'] ?? '');
    $screenshotUrl = trim($input['screenshot_url'] ?? '');
    $teamMembers = $input['team_members'] ?? [];
    $teamMembersJson = is_array($teamMembers) ? json_encode($teamMembers) : (trim((string)$teamMembers) ?: null);

    if (!$eventId || !$fullName || !filter_var($email, FILTER_VALIDATE_EMAIL) || !$phone || !$utr || !$screenshotUrl) {
        sendJsonResponse(false, 'Event, participant details, UTR and payment screenshot are required.', null, 400);
    }

    $eventStmt = $pdo->prepare("SELECT id, title, is_paid, fee_amount FROM events WHERE id = :id AND is_paid = 1 LIMIT 1");
    $eventStmt->execute([':id' => $eventId]);
    $event = $eventStmt->fetch();
    if (!$event) {
        sendJsonResponse(false, 'Paid event not found.', null, 404);
    }

    $dup = $pdo->prepare("SELECT id, status FROM upi_payment_submissions WHERE event_id = :event_id AND (utr = :utr OR email = :email) LIMIT 1");
    $dup->execute([':event_id' => $eventId, ':utr' => $utr, ':email' => $email]);
    if ($dup->fetch()) {
        sendJsonResponse(false, 'A payment submission already exists for this email or UTR.', null, 409);
    }

    $ins = $pdo->prepare("INSERT INTO upi_payment_submissions
        (event_id, full_name, email, phone, college, course, semester_year, team_name, team_size, team_members_json, utr, screenshot_url, amount, status)
        VALUES (:event_id, :full_name, :email, :phone, :college, :course, :semester_year, :team_name, :team_size, :team_members_json, :utr, :screenshot_url, :amount, 'pending')");
    $ins->execute([
        ':event_id' => $eventId,
        ':full_name' => $fullName,
        ':email' => $email,
        ':phone' => $phone,
        ':college' => trim($input['college'] ?? ''),
        ':course' => trim($input['course'] ?? ''),
        ':semester_year' => trim($input['semester_year'] ?? ''),
        ':team_name' => trim($input['team_name'] ?? '') ?: null,
        ':team_size' => intval($input['team_size'] ?? 0) ?: null,
        ':team_members_json' => $teamMembersJson,
        ':utr' => $utr,
        ':screenshot_url' => $screenshotUrl,
        ':amount' => floatval($event['fee_amount'])
    ]);

    sendJsonResponse(true, 'Payment submitted for admin verification', [
        'id' => $pdo->lastInsertId(),
        'status' => 'pending',
        'event_title' => $event['title']
    ], 201);
}

if ($method === 'GET' && isset($_GET['status'])) {
    $eventId = intval($_GET['event_id'] ?? 0);
    $email = trim($_GET['email'] ?? '');
    if (!$eventId || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        sendJsonResponse(false, 'Event ID and participant email are required.', null, 400);
    }
    $stmt = $pdo->prepare("SELECT id, event_id, status, utr, amount, admin_note, submitted_at, reviewed_at FROM upi_payment_submissions WHERE event_id = :event_id AND email = :email ORDER BY id DESC");
    $stmt->execute([':event_id' => $eventId, ':email' => $email]);
    sendJsonResponse(true, 'Payment status retrieved', $stmt->fetchAll());
}

if ($method === 'GET') {
    AuthToken::requireAdmin();
    $rows = $pdo->query("SELECT p.*, e.title AS event_title FROM upi_payment_submissions p LEFT JOIN events e ON e.id = p.event_id ORDER BY p.submitted_at DESC")->fetchAll();
    sendJsonResponse(true, 'Payment submissions retrieved', $rows);
}

if ($method === 'PATCH' || $method === 'POST') {
    AuthToken::requireAdmin();
    $input = getJsonInput();
    $id = intval($input['id'] ?? 0);
    $status = strtolower(trim($input['status'] ?? ''));
    if (!$id || !in_array($status, ['pending', 'approved', 'rejected'], true)) {
        sendJsonResponse(false, 'Valid submission ID and status are required.', null, 400);
    }

    $stmt = $pdo->prepare("SELECT * FROM upi_payment_submissions WHERE id = :id LIMIT 1");
    $stmt->execute([':id' => $id]);
    $payment = $stmt->fetch();
    if (!$payment) {
        sendJsonResponse(false, 'Payment submission not found.', null, 404);
    }

    if ($status === 'approved') {
        $seatStmt = $pdo->prepare("SELECT max_seats,
                                   (SELECT COALESCE(SUM(CASE WHEN events.participation_type = 'team' AND r.team_size IS NOT NULL THEN r.team_size ELSE 1 END), 0)
                                    FROM event_registrations r WHERE r.event_id = events.id) AS used_seats
                                   FROM events WHERE id = :id LIMIT 1");
        $seatStmt->execute([':id' => $payment['event_id']]);
        $seat = $seatStmt->fetch();
        $requiredSeats = intval($payment['team_size'] ?? 0) > 0 ? intval($payment['team_size']) : 1;
        if ($seat && intval($seat['max_seats']) > 0 &&
            intval($seat['used_seats']) + $requiredSeats > intval($seat['max_seats'])) {
            sendJsonResponse(false, 'There are not enough seats remaining for this submission.', null, 409);
        }
    }

    $eventStmt = $pdo->prepare("SELECT id, title, event_date, event_time, venue, fee_amount FROM events WHERE id = :id LIMIT 1");
    $eventStmt->execute([':id' => $payment['event_id']]);
    $event = $eventStmt->fetch() ?: [];

    $pdo->beginTransaction();
    $update = $pdo->prepare("UPDATE upi_payment_submissions SET status = :status, admin_note = :note, reviewed_at = NOW() WHERE id = :id");
    $update->execute([':status' => $status, ':note' => trim($input['admin_note'] ?? ''), ':id' => $id]);

    if ($status === 'approved') {
        $chk = $pdo->prepare("SELECT id FROM event_registrations WHERE event_id = :event_id AND email = :email LIMIT 1");
        $chk->execute([':event_id' => $payment['event_id'], ':email' => $payment['email']]);
        if (!$chk->fetch()) {
            $code = 'ECELL-' . date('Y') . '-' . str_pad((string) rand(100, 99999), 5, '0', STR_PAD_LEFT);
            $insert = $pdo->prepare("INSERT INTO event_registrations
                (reg_code,event_id,full_name,email,phone,college,course,semester_year,team_name,team_size,team_members_json,status,payment_order_id,payment_id,payment_status)
                VALUES (:code,:event_id,:full_name,:email,:phone,:college,:course,:semester_year,:team_name,:team_size,:team_members_json,'confirmed',:utr,:utr,'approved')");
            $insert->execute([
                ':code' => $code,
                ':event_id' => $payment['event_id'],
                ':full_name' => $payment['full_name'],
                ':email' => $payment['email'],
                ':phone' => $payment['phone'],
                ':college' => $payment['college'],
                ':course' => $payment['course'],
                ':semester_year' => $payment['semester_year'],
                ':team_name' => $payment['team_name'],
                ':team_size' => $payment['team_size'],
                ':team_members_json' => $payment['team_members_json'],
                ':utr' => $payment['utr']
            ]);
        }
    }
    $pdo->commit();

    $emailSent = false;
    try {
        if ($status === 'approved') {
            $subject = 'Payment Approved - ' . ($event['title'] ?? 'E-Cell Event');
            $body = "Dear " . $payment['full_name'] . ",\n\n"
                . "Good news! Your payment has been approved and your registration is confirmed.\n\n"
                . "Event: " . ($event['title'] ?? '-') . "\n"
                . "Date: " . (!empty($event['event_date']) ? date('d M Y', strtotime($event['event_date'])) : '-') . "\n"
                . "Time: " . ($event['event_time'] ?? '-') . "\n"
                . "Venue: " . ($event['venue'] ?? '-') . "\n"
                . "Amount: Rs. " . number_format(floatval($payment['amount']), 2) . "\n"
                . "UTR/Transaction ID: " . $payment['utr'] . "\n\n"
                . "Please keep this email and UTR/Transaction ID for your records.\n\n"
                . "Regards,\nE-Cell DAV College Jalandhar";
        } else if ($status === 'rejected') {
            $subject = 'Payment Needs Review - ' . ($event['title'] ?? 'E-Cell Event');
            $body = "Dear " . $payment['full_name'] . ",\n\n"
                . "Your payment submission for \"" . ($event['title'] ?? 'the event') . "\" was rejected after review.\n"
                . "UTR/Transaction ID: " . $payment['utr'] . "\n"
                . (!empty(trim($input['admin_note'] ?? '')) ? "Admin note: " . trim($input['admin_note']) . "\n" : '')
                . "\nPlease contact the E-Cell team or submit a corrected payment proof.\n\n"
                . "Regards,\nE-Cell DAV College Jalandhar";
        } else {
            $subject = '';
            $body = '';
        }
        if ($subject !== '') {
            $emailSent = sendMailNotification($payment['email'], $subject, $body);
        }
    } catch (\Throwable $e) {
        // Payment status remains authoritative even if mail delivery fails.
    }

    sendJsonResponse(true, 'Payment status updated', [
        'id' => $id,
        'status' => $status,
        'email_sent' => $emailSent,
        'email' => $payment['email']
    ]);
}

if ($method === 'DELETE') {
    AuthToken::requireAdmin();
    $input = getJsonInput();
    $id = intval($_GET['id'] ?? ($input['id'] ?? 0));
    if (!$id) {
        sendJsonResponse(false, 'Payment submission ID is required.', null, 400);
    }

    try {
        $find = $pdo->prepare("SELECT screenshot_url FROM upi_payment_submissions WHERE id = :id LIMIT 1");
        $find->execute([':id' => $id]);
        $row = $find->fetch();

        $del = $pdo->prepare("DELETE FROM upi_payment_submissions WHERE id = :id");
        $del->execute([':id' => $id]);

        $cleanup = null;
        if (!empty($row['screenshot_url'])) {
            require_once __DIR__ . '/../config/cloudinary.php';
            $cleanup = Cloudinary::deleteByUrl($row['screenshot_url'], $pdo);
        }

        sendJsonResponse(true, 'Payment submission deleted', $cleanup ? ['cloudinary_cleanup' => $cleanup] : null);
    } catch (PDOException $e) {
        sendJsonResponse(false, 'Database error: ' . $e->getMessage(), null, 500);
    }
}

sendJsonResponse(false, 'Method not allowed', null, 405);
