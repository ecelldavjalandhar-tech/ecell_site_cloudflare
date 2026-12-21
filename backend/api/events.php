<?php
require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/jwt_helper.php';

initCors();

$db = Database::getInstance();
$pdo = $db->getConnection();
$method = $_SERVER['REQUEST_METHOD'];

// Helper to sanitize slug
function generateSlug($text) {
    $text = preg_replace('~[^\pL\d]+~u', '-', $text);
    $text = iconv('utf-8', 'us-ascii//TRANSLIT', $text);
    $text = preg_replace('~[^-\w]+~', '', $text);
    $text = trim($text, '-');
    $text = preg_replace('~-+~', '-', $text);
    return strtolower($text);
}

// 1. GET Request: List all events or single event
if ($method === 'GET') {
    $id = $_GET['id'] ?? null;
    $slug = $_GET['slug'] ?? null;
    $category = $_GET['category'] ?? null;
    $status = $_GET['status'] ?? null;
    $search = $_GET['search'] ?? null;

    if (!$pdo) {
        // Return demo response if DB is offline
        sendJsonResponse(true, 'Events fetched', [
            'events' => getFallbackEvents($slug, $id),
            'source' => 'static_fallback'
        ]);
    }

    try {
        if ($id || $slug) {
            $sql = "SELECT e.*, 
                    (SELECT COALESCE(SUM(CASE WHEN e.participation_type = 'team' AND r.team_size IS NOT NULL THEN r.team_size ELSE 1 END), 0)
                     FROM event_registrations r WHERE r.event_id = e.id) as registrations_count
                    FROM events e WHERE ";
            $params = [];
            if ($id) {
                $sql .= "e.id = :id";
                $params[':id'] = $id;
            } else {
                $sql .= "e.slug = :slug";
                $params[':slug'] = $slug;
            }
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $event = $stmt->fetch();

            if (!$event) {
                sendJsonResponse(false, 'Event not found', null, 404);
            }

            // Decode JSON fields
            $event['learn_points'] = json_decode($event['learn_points'] ?? '[]', true) ?: [];
            $event['schedule'] = json_decode($event['schedule'] ?? '[]', true) ?: [];
            $event['speakers'] = json_decode($event['speakers'] ?? '[]', true) ?: [];
            $event['available_seats'] = intval($event['max_seats']) > 0
                ? max(0, intval($event['max_seats']) - intval($event['registrations_count']))
                : null;

            sendJsonResponse(true, 'Event details retrieved', $event);
        }

        // List query
        $sql = "SELECT e.*, 
                (SELECT COALESCE(SUM(CASE WHEN e.participation_type = 'team' AND r.team_size IS NOT NULL THEN r.team_size ELSE 1 END), 0)
                 FROM event_registrations r WHERE r.event_id = e.id) as registrations_count
                FROM events e WHERE 1=1 ";
        $params = [];

        if (!empty($category) && $category !== 'All') {
            $sql .= " AND e.category = :category";
            $params[':category'] = $category;
        }

        if (!empty($status) && $status !== 'All') {
            $sql .= " AND e.status = :status";
            $params[':status'] = $status;
        }

        if (!empty($search)) {
            $sql .= " AND (e.title LIKE :search OR e.short_description LIKE :search OR e.venue LIKE :search)";
            $params[':search'] = "%$search%";
        }

        $sql .= " ORDER BY e.event_date ASC, e.id DESC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $events = $stmt->fetchAll();

        foreach ($events as &$ev) {
            $ev['learn_points'] = json_decode($ev['learn_points'] ?? '[]', true) ?: [];
            $ev['schedule'] = json_decode($ev['schedule'] ?? '[]', true) ?: [];
            $ev['speakers'] = json_decode($ev['speakers'] ?? '[]', true) ?: [];
            $ev['available_seats'] = intval($ev['max_seats']) > 0
                ? max(0, intval($ev['max_seats']) - intval($ev['registrations_count']))
                : null;
        }

        sendJsonResponse(true, 'Events retrieved successfully', $events);
    } catch (PDOException $e) {
        sendJsonResponse(false, 'Database error: ' . $e->getMessage(), null, 500);
    }
}

// 2. POST Request: Create new event (Admin only)
if ($method === 'POST') {
    AuthToken::requireAdmin();
    $input = getJsonInput();

    $title = trim($input['title'] ?? '');
    if (empty($title)) {
        sendJsonResponse(false, 'Event title is required', null, 400);
    }

    $slug = trim($input['slug'] ?? '') ?: generateSlug($title);
    $category = $input['category'] ?? 'Workshop';
    $poster_url = $input['poster_url'] ?? '';
    $event_date = $input['event_date'] ?? date('Y-m-d');
    $event_time = $input['event_time'] ?? '10:00 AM';
    $venue = $input['venue'] ?? 'DAV College Jalandhar';
    $short_description = $input['short_description'] ?? '';
    $about_details = $input['about_details'] ?? '';
    $learn_points = is_array($input['learn_points'] ?? null) ? json_encode($input['learn_points']) : ($input['learn_points'] ?? '[]');
    $eligibility = $input['eligibility'] ?? 'Open to all students';
    $rules = $input['rules'] ?? '';
    $schedule = is_array($input['schedule'] ?? null) ? json_encode($input['schedule']) : ($input['schedule'] ?? '[]');
    $speakers = is_array($input['speakers'] ?? null) ? json_encode($input['speakers']) : ($input['speakers'] ?? '[]');
    $organizers = $input['organizers'] ?? 'E-Cell Team';
    $reg_deadline = !empty($input['reg_deadline']) ? $input['reg_deadline'] : null;
    $max_seats = intval($input['max_seats'] ?? 100);
    $status = $input['status'] ?? 'upcoming';
    $registration_mode = $input['registration_mode'] ?? 'internal';
    $external_reg_url = $input['external_reg_url'] ?? null;
    $participation_type = ($input['participation_type'] ?? 'individual') === 'team' ? 'team' : 'individual';
    $team_min_size = max(1, intval($input['team_min_size'] ?? 1));
    $team_max_size = max($team_min_size, intval($input['team_max_size'] ?? $team_min_size));
    $is_paid = !empty($input['is_paid']) ? 1 : 0;
    $fee_amount = max(0, floatval($input['fee_amount'] ?? 0));
    $payment_qr_url = trim($input['payment_qr_url'] ?? '');
    $is_featured = !empty($input['is_featured']) ? 1 : 0;

    if (!$pdo) {
        sendJsonResponse(true, 'Event created (simulated mode)', ['id' => rand(10, 999), 'slug' => $slug]);
    }

    try {
        $stmt = $pdo->prepare("INSERT INTO events 
            (slug, title, category, poster_url, event_date, event_time, venue, short_description, about_details, learn_points, eligibility, rules, schedule, speakers, organizers, reg_deadline, max_seats, status, registration_mode, external_reg_url, participation_type, team_min_size, team_max_size, is_paid, fee_amount, payment_qr_url, is_featured)
            VALUES (:slug, :title, :category, :poster_url, :event_date, :event_time, :venue, :short_description, :about_details, :learn_points, :eligibility, :rules, :schedule, :speakers, :organizers, :reg_deadline, :max_seats, :status, :registration_mode, :external_reg_url, :participation_type, :team_min_size, :team_max_size, :is_paid, :fee_amount, :payment_qr_url, :is_featured)");

        $stmt->execute([
            ':slug' => $slug,
            ':title' => $title,
            ':category' => $category,
            ':poster_url' => $poster_url,
            ':event_date' => $event_date,
            ':event_time' => $event_time,
            ':venue' => $venue,
            ':short_description' => $short_description,
            ':about_details' => $about_details,
            ':learn_points' => $learn_points,
            ':eligibility' => $eligibility,
            ':rules' => $rules,
            ':schedule' => $schedule,
            ':speakers' => $speakers,
            ':organizers' => $organizers,
            ':reg_deadline' => $reg_deadline,
            ':max_seats' => $max_seats,
            ':status' => $status,
            ':registration_mode' => $registration_mode,
            ':external_reg_url' => $external_reg_url,
            ':participation_type' => $participation_type,
            ':team_min_size' => $participation_type === 'team' ? $team_min_size : 1,
            ':team_max_size' => $participation_type === 'team' ? $team_max_size : 1,
            ':is_paid' => $is_paid,
            ':fee_amount' => $fee_amount,
            ':payment_qr_url' => $payment_qr_url ?: null,
            ':is_featured' => $is_featured,
        ]);

        sendJsonResponse(true, 'Event created successfully', ['id' => $pdo->lastInsertId(), 'slug' => $slug]);
    } catch (PDOException $e) {
        sendJsonResponse(false, 'Database error: ' . $e->getMessage(), null, 500);
    }
}

// 3. PUT Request: Update event (Admin only)
if ($method === 'PUT' || $method === 'PATCH') {
    AuthToken::requireAdmin();
    $input = getJsonInput();
    $id = intval($_GET['id'] ?? ($input['id'] ?? 0));

    if (!$id) {
        sendJsonResponse(false, 'Event ID is required', null, 400);
    }

    if (!$pdo) {
        sendJsonResponse(true, 'Event updated (simulated mode)', ['id' => $id]);
    }

    try {
        $prevStmt = $pdo->prepare("SELECT poster_url, payment_qr_url, speakers FROM events WHERE id = :id LIMIT 1");
        $prevStmt->execute([':id' => $id]);
        $prev = $prevStmt->fetch() ?: [];

        $fields = [];
        $params = [':id' => $id];

        $allowed = ['slug', 'title', 'category', 'poster_url', 'event_date', 'event_time', 'venue', 'short_description', 'about_details', 'eligibility', 'rules', 'organizers', 'reg_deadline', 'max_seats', 'status', 'registration_mode', 'external_reg_url', 'participation_type', 'team_min_size', 'team_max_size', 'is_paid', 'fee_amount', 'payment_qr_url', 'is_featured'];
        
        foreach ($allowed as $f) {
            if (array_key_exists($f, $input)) {
                $fields[] = "`$f` = :$f";
                if ($f === 'payment_qr_url') {
                    $params[":$f"] = trim((string)$input[$f]) ?: null;
                } elseif ($f === 'reg_deadline' || $f === 'external_reg_url') {
                    $params[":$f"] = trim((string)$input[$f]) ?: null;
                } else {
                    $params[":$f"] = $input[$f];
                }
            }
        }

        // Special handling for json fields
        $newSpeakersJson = null;
        if (array_key_exists('learn_points', $input)) {
            $fields[] = "`learn_points` = :learn_points";
            $params[':learn_points'] = is_array($input['learn_points']) ? json_encode($input['learn_points']) : $input['learn_points'];
        }
        if (array_key_exists('schedule', $input)) {
            $fields[] = "`schedule` = :schedule";
            $params[':schedule'] = is_array($input['schedule']) ? json_encode($input['schedule']) : $input['schedule'];
        }
        if (array_key_exists('speakers', $input)) {
            $newSpeakersJson = is_array($input['speakers']) ? json_encode($input['speakers']) : $input['speakers'];
            $fields[] = "`speakers` = :speakers";
            $params[':speakers'] = $newSpeakersJson;
        }

        if (empty($fields)) {
            sendJsonResponse(false, 'No fields provided for update', null, 400);
        }

        $sql = "UPDATE events SET " . implode(', ', $fields) . " WHERE id = :id";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        // Clean up replaced/cleared Cloudinary assets after DB update succeeds
        $urlsToClean = [];
        if (array_key_exists('poster_url', $input) && !empty($prev['poster_url']) && trim((string)$input['poster_url']) !== trim((string)$prev['poster_url'])) {
            $urlsToClean[] = $prev['poster_url'];
        }
        if (array_key_exists('payment_qr_url', $input) && !empty($prev['payment_qr_url']) && trim((string)$input['payment_qr_url']) !== trim((string)$prev['payment_qr_url'])) {
            $urlsToClean[] = $prev['payment_qr_url'];
        }
        if ($newSpeakersJson !== null && !empty($prev['speakers'])) {
            $oldSpeakers = json_decode($prev['speakers'], true) ?: [];
            $newSpeakers = json_decode($newSpeakersJson, true) ?: [];
            $newPhotos = array_filter(array_map(fn($s) => trim((string)($s['photo'] ?? '')), is_array($newSpeakers) ? $newSpeakers : []));
            foreach (is_array($oldSpeakers) ? $oldSpeakers : [] as $sp) {
                $oldPhoto = trim((string)($sp['photo'] ?? ''));
                if ($oldPhoto !== '' && !in_array($oldPhoto, $newPhotos, true)) {
                    $urlsToClean[] = $oldPhoto;
                }
            }
        }
        $cleanup = [];
        if (!empty($urlsToClean)) {
            require_once __DIR__ . '/../config/cloudinary.php';
            foreach (array_unique($urlsToClean) as $u) {
                $cleanup[$u] = Cloudinary::deleteByUrl($u, $pdo);
            }
        }

        sendJsonResponse(true, 'Event updated successfully', !empty($cleanup) ? ['cloudinary_cleanup' => $cleanup] : null);
    } catch (PDOException $e) {
        sendJsonResponse(false, 'Database error: ' . $e->getMessage(), null, 500);
    }
}

// 4. DELETE Request: Remove event (Admin only)
if ($method === 'DELETE') {
    AuthToken::requireAdmin();
    $id = intval($_GET['id'] ?? 0);

    if (!$id) {
        sendJsonResponse(false, 'Event ID is required', null, 400);
    }

    if (!$pdo) {
        sendJsonResponse(true, 'Event deleted (simulated mode)');
    }

    try {
        $find = $pdo->prepare("SELECT poster_url, payment_qr_url, speakers FROM events WHERE id = :id LIMIT 1");
        $find->execute([':id' => $id]);
        $row = $find->fetch();

        $stmt = $pdo->prepare("DELETE FROM events WHERE id = :id");
        $stmt->execute([':id' => $id]);

        $urlsToClean = [];
        if (!empty($row['poster_url'])) $urlsToClean[] = $row['poster_url'];
        if (!empty($row['payment_qr_url'])) $urlsToClean[] = $row['payment_qr_url'];
        if (!empty($row['speakers'])) {
            $speakers = json_decode($row['speakers'], true) ?: [];
            if (is_array($speakers)) {
                foreach ($speakers as $sp) {
                    if (!empty($sp['photo'])) $urlsToClean[] = $sp['photo'];
                }
            }
        }

        $cleanup = [];
        if (!empty($urlsToClean)) {
            require_once __DIR__ . '/../config/cloudinary.php';
            foreach (array_unique($urlsToClean) as $u) {
                $cleanup[$u] = Cloudinary::deleteByUrl($u, $pdo);
            }
        }

        sendJsonResponse(true, 'Event deleted successfully', !empty($cleanup) ? ['cloudinary_cleanup' => $cleanup] : null);
    } catch (PDOException $e) {
        sendJsonResponse(false, 'Database error: ' . $e->getMessage(), null, 500);
    }
}

function getFallbackEvents($slug = null, $id = null) {
    // Structured sample for development preview
    return [];
}
