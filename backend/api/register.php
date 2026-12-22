<?php
require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/mailer.php';
require_once __DIR__ . '/../config/rate_limiter.php';

initCors();
rateLimit(RateLimiter::clientKey(), 5, 60); // 5 registrations per minute per IP

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendJsonResponse(false, 'Method not allowed', null, 405);
}

$input = getJsonInput();

$event_id = intval($input['event_id'] ?? 0);
$full_name = trim($input['full_name'] ?? '');
$email = trim($input['email'] ?? '');
$phone = trim($input['phone'] ?? '');
$college = trim($input['college'] ?? '');
$course = trim($input['course'] ?? '');
$semester_year = trim($input['semester_year'] ?? '');
$student_id = trim($input['student_id'] ?? '');
$linkedin_url = trim($input['linkedin_url'] ?? '');
$startup_idea = trim($input['startup_idea'] ?? '');
$team_name = trim($input['team_name'] ?? '');
$team_size = intval($input['team_size'] ?? 0);
$teamMembers = $input['team_members'] ?? [];
$teamMembersJson = is_array($teamMembers) ? json_encode($teamMembers) : (trim((string)$teamMembers) ?: null);

// Validation
if (empty($event_id) || empty($full_name) || empty($email) || empty($phone) || empty($college) || empty($course) || empty($semester_year)) {
    sendJsonResponse(false, 'Please fill in all required fields (Name, Email, Phone, College, Course, Year).', null, 400);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    sendJsonResponse(false, 'Please provide a valid email address.', null, 400);
}

// Generate unique registration ID: ECELL-2026-XXXXX
$randomNum = str_pad(rand(100, 99999), 5, '0', STR_PAD_LEFT);
$reg_code = 'ECELL-' . date('Y') . '-' . $randomNum;

$db = Database::getInstance();
$pdo = $db->getConnection();

if (!$pdo) {
    sendJsonResponse(false, 'Server error: Unable to connect to database. Please try again later.', null, 503);
}

try {
    // 1. Verify Event Status
    $stmt = $pdo->prepare("SELECT id, title, event_date, event_time, venue, status, registration_mode, reg_deadline, max_seats, participation_type, team_min_size, team_max_size,
                           (SELECT COALESCE(SUM(CASE WHEN events.participation_type = 'team' AND r.team_size IS NOT NULL THEN r.team_size ELSE 1 END), 0)
                            FROM event_registrations r WHERE r.event_id = events.id) as current_reg_count
                           FROM events WHERE id = :id LIMIT 1");
    $stmt->execute([':id' => $event_id]);
    $event = $stmt->fetch();

    if (!$event) {
        sendJsonResponse(false, 'The selected event does not exist.', null, 404);
    }

    $ist = new DateTimeZone('Asia/Kolkata');
    $nowTs = (new DateTimeImmutable('now', $ist))->getTimestamp();
    $eventEndTs = null;
    if (!empty($event['event_date'])) {
        $endTimeStr = '23:59:59';
        if (!empty($event['event_time'])) {
            $parts = preg_split('/\s*(?:-|–|—|\bto\b)\s*/iu', $event['event_time']);
            $cand = trim($parts[count($parts) - 1] ?? '');
            if (preg_match('/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i', $cand, $m)) {
                $h = intval($m[1]);
                $min = isset($m[2]) && $m[2] !== '' ? intval($m[2]) : 0;
                $mer = strtoupper($m[3] ?? '');
                if ($mer === 'PM' && $h < 12) $h += 12;
                if ($mer === 'AM' && $h === 12) $h = 0;
                $endTimeStr = sprintf('%02d:%02d:00', $h, $min);
            }
        }
        $endDt = DateTimeImmutable::createFromFormat('Y-m-d H:i:s', substr($event['event_date'], 0, 10) . ' ' . $endTimeStr, $ist);
        if ($endDt) $eventEndTs = $endDt->getTimestamp();
    }

    if ($event['status'] === 'past' || $event['status'] === 'cancelled' || ($eventEndTs !== null && $nowTs > $eventEndTs)) {
        sendJsonResponse(false, 'This event has already ended.', null, 400);
    }

    if ($event['registration_mode'] === 'closed') {
        sendJsonResponse(false, 'Registrations for this event are currently closed.', null, 400);
    }

    if (!empty($event['reg_deadline'])) {
        $dlRaw = str_replace('T', ' ', trim($event['reg_deadline']));
        $dlDt = DateTimeImmutable::createFromFormat('Y-m-d H:i:s', strlen($dlRaw) === 16 ? $dlRaw . ':00' : (strlen($dlRaw) === 10 ? $dlRaw . ' 23:59:59' : substr($dlRaw, 0, 19)), $ist);
        if ($dlDt && $dlDt->getTimestamp() < $nowTs) {
            sendJsonResponse(false, 'The registration deadline for this event has passed.', null, 400);
        }
    }

    if ($event['max_seats'] > 0 && $event['current_reg_count'] >= $event['max_seats']) {
        sendJsonResponse(false, 'All available seats for this event have been filled.', null, 400);
    }

    if (($event['participation_type'] ?? 'individual') === 'team') {
        if ($team_name === '' || $team_size < intval($event['team_min_size']) || $team_size > intval($event['team_max_size'])) {
            sendJsonResponse(false, 'Team name and team size within the allowed range are required.', null, 400);
        }
    }

    // 2. Check for duplicate registration by email
    $chkStmt = $pdo->prepare("SELECT id, reg_code FROM event_registrations WHERE event_id = :event_id AND email = :email LIMIT 1");
    $chkStmt->execute([':event_id' => $event_id, ':email' => $email]);
    $existing = $chkStmt->fetch();

    if ($existing) {
        sendJsonResponse(false, "You have already registered for this event with Registration ID: " . $existing['reg_code'], [
            'reg_code' => $existing['reg_code']
        ], 409);
    }

    // 3. Ensure Reg Code is unique
    $codeStmt = $pdo->prepare("SELECT id FROM event_registrations WHERE reg_code = :reg_code");
    $codeStmt->execute([':reg_code' => $reg_code]);
    while ($codeStmt->fetch()) {
        $randomNum = str_pad(rand(100, 99999), 5, '0', STR_PAD_LEFT);
        $reg_code = 'ECELL-' . date('Y') . '-' . $randomNum;
        $codeStmt->execute([':reg_code' => $reg_code]);
    }

    // 4. Insert registration
    $insStmt = $pdo->prepare("INSERT INTO event_registrations 
        (reg_code, event_id, full_name, email, phone, college, course, semester_year, student_id, linkedin_url, startup_idea, team_name, team_size, team_members_json, status)
        VALUES (:reg_code, :event_id, :full_name, :email, :phone, :college, :course, :semester_year, :student_id, :linkedin_url, :startup_idea, :team_name, :team_size, :team_members_json, 'confirmed')");

    $insStmt->execute([
        ':reg_code' => $reg_code,
        ':event_id' => $event_id,
        ':full_name' => $full_name,
        ':email' => $email,
        ':phone' => $phone,
        ':college' => $college,
        ':course' => $course,
        ':semester_year' => $semester_year,
        ':student_id' => $student_id,
        ':linkedin_url' => $linkedin_url,
        ':startup_idea' => $startup_idea,
        ':team_name' => $team_name ?: null,
        ':team_size' => $team_size ?: null,
        ':team_members_json' => $teamMembersJson
    ]);

    // Send confirmation email to registrant
    try {
        $subject = "Registration Confirmed: " . $event['title'];
        $body = "Dear " . $full_name . ",\n\n"
            . "Your registration for \"" . $event['title'] . "\" has been confirmed.\n"
            . "Registration ID: " . $reg_code . "\n"
            . "Event Date: " . date('Y-m-d', strtotime($event['event_date'])) . "\n"
            . "Venue: " . $event['venue'] . "\n\n"
            . "Please bring this registration ID for entry.\n\n"
            . "Regards,\nE-Cell DAV College Jalandhar";
        sendMailNotification($email, $subject, $body);
    } catch (\Throwable $e) { /* non-fatal */ }

    sendJsonResponse(true, 'Registration confirmed successfully!', [
        'reg_code' => $reg_code,
        'event_id' => $event_id,
        'event_title' => $event['title'],
        'full_name' => $full_name,
        'email' => $email,
        'phone' => $phone,
        'college' => $college,
        'course' => $course,
        'semester_year' => $semester_year,
        'registered_at' => date('Y-m-d H:i:s')
    ]);

} catch (PDOException $e) {
    sendJsonResponse(false, 'Database error: ' . $e->getMessage(), null, 500);
}
