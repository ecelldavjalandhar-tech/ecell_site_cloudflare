<?php
require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/jwt_helper.php';

initCors();

$db = Database::getInstance();
$pdo = $db->getConnection();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    if (!$pdo) sendJsonResponse(true, 'Achievements fetched (simulated)', []);
    try {
        $stmt = $pdo->query("SELECT * FROM achievements ORDER BY display_order ASC, id DESC");
        $rows = $stmt->fetchAll();
        foreach ($rows as &$r) {
            $decoded = json_decode($r['key_points'] ?? '[]', true);
            $r['key_points'] = is_array($decoded) ? $decoded : [];
        }
        sendJsonResponse(true, 'Achievements retrieved', $rows);
    } catch (PDOException $e) {
        sendJsonResponse(false, 'Database error: ' . $e->getMessage(), null, 500);
    }
}

if ($method === 'POST' || $method === 'PUT') {
    AuthToken::requireAdmin();
    $input = getJsonInput();
    $id = intval($_GET['id'] ?? $input['id'] ?? 0);

    $title = trim($input['title'] ?? '');
    $description = trim($input['description'] ?? '');
    $achievement_date = trim($input['achievement_date'] ?? date('F Y'));
    $category = trim($input['category'] ?? 'Competition');
    $image_url = trim($input['image_url'] ?? '');
    $proof_link = trim($input['proof_link'] ?? '');
    $is_featured = !empty($input['is_featured']) ? 1 : 0;
    $display_order = intval($input['display_order'] ?? 0);
    $key_points = null;
    if (isset($input['key_points']) && is_array($input['key_points'])) {
        $cleaned = [];
        foreach ($input['key_points'] as $kp) {
            $val = trim((string)($kp['value'] ?? ''));
            $lbl = trim((string)($kp['label'] ?? ''));
            if ($val !== '' || $lbl !== '') {
                $cleaned[] = ['value' => $val, 'label' => $lbl];
            }
        }
        $key_points = !empty($cleaned) ? json_encode($cleaned) : null;
    } elseif (isset($input['key_points']) && is_string($input['key_points']) && trim($input['key_points']) !== '') {
        $key_points = trim($input['key_points']);
    }

    if (empty($title) || empty($description)) {
        sendJsonResponse(false, 'Title and description are required', null, 400);
    }

    if (!$pdo) {
        sendJsonResponse(true, $id ? 'Achievement updated (simulated)' : 'Achievement added (simulated)', ['id' => $id ?: rand(10, 999)]);
    }

    try {
        if ($id > 0) {
            if ($is_featured) {
                $unpin = $pdo->prepare("UPDATE achievements SET is_featured = 0 WHERE id != :id");
                $unpin->execute([':id' => $id]);
            }
            $prevStmt = $pdo->prepare("SELECT image_url FROM achievements WHERE id = :id LIMIT 1");
            $prevStmt->execute([':id' => $id]);
            $prev = $prevStmt->fetch() ?: [];

            $stmt = $pdo->prepare("UPDATE achievements SET title = :title, description = :description, achievement_date = :achievement_date, category = :category, image_url = :image_url, proof_link = :proof_link, key_points = :key_points, is_featured = :is_featured, display_order = :display_order WHERE id = :id");
            $stmt->execute([
                ':id' => $id,
                ':title' => $title,
                ':description' => $description,
                ':achievement_date' => $achievement_date,
                ':category' => $category,
                ':image_url' => $image_url,
                ':proof_link' => $proof_link,
                ':key_points' => $key_points,
                ':is_featured' => $is_featured,
                ':display_order' => $display_order
            ]);

            $cleanup = null;
            if (!empty($prev['image_url']) && $image_url !== trim((string)$prev['image_url'])) {
                require_once __DIR__ . '/../config/cloudinary.php';
                $cleanup = Cloudinary::deleteByUrl($prev['image_url'], $pdo);
            }

            $respData = ['id' => $id];
            if ($cleanup) $respData['cloudinary_cleanup'] = $cleanup;
            sendJsonResponse(true, 'Achievement updated successfully', $respData);
        } else {
            if ($is_featured) {
                $pdo->exec("UPDATE achievements SET is_featured = 0");
            }
            $stmt = $pdo->prepare("INSERT INTO achievements (title, description, achievement_date, category, image_url, proof_link, key_points, is_featured, display_order) VALUES (:title, :description, :achievement_date, :category, :image_url, :proof_link, :key_points, :is_featured, :display_order)");
            $stmt->execute([
                ':title' => $title,
                ':description' => $description,
                ':achievement_date' => $achievement_date,
                ':category' => $category,
                ':image_url' => $image_url,
                ':proof_link' => $proof_link,
                ':key_points' => $key_points,
                ':is_featured' => $is_featured,
                ':display_order' => $display_order
            ]);
            sendJsonResponse(true, 'Achievement created successfully', ['id' => $pdo->lastInsertId()]);
        }
    } catch (PDOException $e) {
        sendJsonResponse(false, 'Database error: ' . $e->getMessage(), null, 500);
    }
}

if ($method === 'DELETE') {
    AuthToken::requireAdmin();
    $id = intval($_GET['id'] ?? 0);
    if (!$id) sendJsonResponse(false, 'ID required', null, 400);

    if (!$pdo) sendJsonResponse(true, 'Deleted (simulated)');

    try {
        $find = $pdo->prepare("SELECT image_url FROM achievements WHERE id = :id LIMIT 1");
        $find->execute([':id' => $id]);
        $row = $find->fetch();

        $stmt = $pdo->prepare("DELETE FROM achievements WHERE id = :id");
        $stmt->execute([':id' => $id]);

        $cleanup = null;
        if (!empty($row['image_url'])) {
            require_once __DIR__ . '/../config/cloudinary.php';
            $cleanup = Cloudinary::deleteByUrl($row['image_url'], $pdo);
        }

        sendJsonResponse(true, 'Achievement deleted successfully', $cleanup ? ['cloudinary_cleanup' => $cleanup] : null);
    } catch (PDOException $e) {
        sendJsonResponse(false, 'Database error: ' . $e->getMessage(), null, 500);
    }
}
