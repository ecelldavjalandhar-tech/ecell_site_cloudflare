<?php
// E-Cell DAV Jalandhar - Cloudinary uploader/deleter (signed REST API, no SDK needed).
// Config via backend/.env:
//   CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
//   (or CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET)
//   CLOUDINARY_FOLDER=ecell/uploads   (optional)
//   CLOUDINARY_CA_BUNDLE=/path/to/cacert.pem   (optional; for Windows/WAMP PHP without php.ini curl.cainfo)
require_once __DIR__ . '/env_loader.php';

class Cloudinary {
    public static function config() {
        $cloud = trim(getenv('CLOUDINARY_CLOUD_NAME') ?: '', " \t\n\r\0\x0B\"'");
        $key = trim(getenv('CLOUDINARY_API_KEY') ?: '', " \t\n\r\0\x0B\"'");
        $secret = trim(getenv('CLOUDINARY_API_SECRET') ?: '', " \t\n\r\0\x0B\"'");
        $url = trim(getenv('CLOUDINARY_URL') ?: '', " \t\n\r\0\x0B\"'");
        if ($url && preg_match('#^cloudinary://([^:]+):([^@]+)@(.+)$#', $url, $m)) {
            [, $key, $secret, $cloud] = $m;
        }
        $cloud = trim($cloud, "<>");
        $key = trim($key, "<>");
        $secret = trim($secret, "<>");
        if (!$cloud || !$key || !$secret) return null;
        return [
            'cloud' => $cloud,
            'key' => $key,
            'secret' => $secret,
            'folder' => getenv('CLOUDINARY_FOLDER') ?: 'ecell/uploads',
        ];
    }

    private static function applyCaBundle($ch) {
        $ca = getenv('CLOUDINARY_CA_BUNDLE');
        if ($ca && is_readable($ca)) {
            curl_setopt($ch, CURLOPT_CAINFO, $ca);
            return;
        }
        if (ini_get('curl.cainfo') || ini_get('openssl.cafile')) {
            return;
        }
        // Fallback for Windows/WAMP environments without curl.cainfo configured
        $candidates = [
            'C:/wamp64/apps/phpmyadmin5.2.1/vendor/composer/ca-bundle/res/cacert.pem',
            'C:/Program Files/Git/mingw64/etc/ssl/certs/ca-bundle.crt',
        ];
        foreach ($candidates as $path) {
            if (is_readable($path)) {
                curl_setopt($ch, CURLOPT_CAINFO, $path);
                return;
            }
        }
    }

    private static function signParams(array $params, string $secret): string {
        ksort($params);
        $parts = [];
        foreach ($params as $k => $v) {
            $parts[] = $k . '=' . $v;
        }
        return sha1(implode('&', $parts) . $secret);
    }

    /** Upload a local file. Returns ['url','public_id','resource_type','bytes','format'] or throws RuntimeException. */
    public static function upload($path, $folder = null) {
        $cfg = self::config();
        if (!$cfg) throw new RuntimeException('Cloudinary is not configured on the server (set CLOUDINARY_URL in backend/.env).');
        if (!function_exists('curl_init')) throw new RuntimeException('PHP cURL extension is required for Cloudinary uploads.');

        $params = ['folder' => $folder ?: $cfg['folder'], 'timestamp' => time()];
        $params['signature'] = self::signParams($params, $cfg['secret']);
        $params['api_key'] = $cfg['key'];
        $params['file'] = new CURLFile($path);

        $ch = curl_init("https://api.cloudinary.com/v1_1/{$cfg['cloud']}/auto/upload");
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $params,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 120,
        ]);
        self::applyCaBundle($ch);
        $body = curl_exec($ch);
        $err = curl_error($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($body === false) throw new RuntimeException("Cloudinary request failed: $err");
        $res = json_decode($body, true);
        if ($code !== 200 || empty($res['secure_url'])) {
            throw new RuntimeException('Cloudinary error: ' . ($res['error']['message'] ?? "HTTP $code"));
        }
        return [
            'url' => $res['secure_url'],
            'public_id' => $res['public_id'],
            'resource_type' => $res['resource_type'] ?? 'image',
            'bytes' => $res['bytes'] ?? 0,
            'format' => $res['format'] ?? '',
        ];
    }

    /**
     * Extract ['public_id', 'resource_type'] from a Cloudinary delivery URL belonging to the configured cloud.
     * Returns null for external/non-Cloudinary URLs or URLs from a different cloud.
     */
    public static function extractAsset($url) {
        if (!$url || !is_string($url)) return null;
        $cfg = self::config();
        if (!$cfg) return null;

        $parts = parse_url(trim($url));
        if (!$parts || ($parts['host'] ?? '') !== 'res.cloudinary.com') return null;

        $path = $parts['path'] ?? '';
        $pattern = '#^/' . preg_quote($cfg['cloud'], '#') . '/(image|video|raw)/upload/(.+)$#';
        if (!preg_match($pattern, $path, $m)) return null;

        $resourceType = $m[1];
        $rest = $m[2];
        $segments = explode('/', $rest);

        // Find the version segment (e.g. v1700000000) or skip leading transformation segments (e.g. f_auto,q_auto)
        $startIndex = 0;
        foreach ($segments as $i => $seg) {
            if (preg_match('/^v\d+$/', $seg)) {
                $startIndex = $i + 1;
                break;
            }
            if ($i === $startIndex && preg_match('/^[a-z]{1,3}_[^\/,]+(,[a-z]{1,3}_[^\/,]+)*$/', $seg)) {
                $startIndex = $i + 1;
            }
        }
        $idParts = array_slice($segments, $startIndex);
        if (empty($idParts)) return null;

        $publicId = rawurldecode(implode('/', $idParts));
        // For image and video resources, strip file extension (raw resources keep extension in public_id)
        if ($resourceType !== 'raw') {
            $publicId = preg_replace('/\.[^.\/]+$/', '', $publicId);
        }
        if ($publicId === '') return null;

        return ['public_id' => $publicId, 'resource_type' => $resourceType];
    }

    /** Shared seed/preset and static brand assets must never be deleted from Cloudinary. */
    public static function isProtectedPublicId($publicId) {
        if (!$publicId || !is_string($publicId)) return false;
        $normalized = ltrim(trim($publicId), '/');
        if (str_starts_with($normalized, 'ecell/seed/')) return true;
        $brandAssets = [
            'ecell/logo',
            'ecell/backdrop_night_image',
            'ecell/backdrop_day_image',
            'ecell/backdrop_night_video',
            'ecell/backdrop_day_video',
        ];
        return in_array($normalized, $brandAssets, true);
    }

    /** Check whether a Cloudinary asset URL is still referenced by any database record. */
    public static function isUrlReferenced($pdo, $url) {
        if (!$pdo || !$url || !is_string($url)) return false;
        $trimmed = trim($url);
        if ($trimmed === '') return false;

        $asset = self::extractAsset($trimmed);
        $checks = [
            ['SELECT COUNT(*) FROM events WHERE poster_url = :v OR payment_qr_url = :v', $trimmed],
            ['SELECT COUNT(*) FROM team_members WHERE photo_url = :v', $trimmed],
            ['SELECT COUNT(*) FROM gallery WHERE image_url = :v', $trimmed],
            ['SELECT COUNT(*) FROM achievements WHERE image_url = :v', $trimmed],
            ['SELECT COUNT(*) FROM resources WHERE file_url = :v', $trimmed],
            ['SELECT COUNT(*) FROM upi_payment_submissions WHERE screenshot_url = :v', $trimmed],
            ["SELECT COUNT(*) FROM site_settings WHERE setting_key = 'upi_qr_url' AND setting_value = :v", $trimmed],
        ];

        foreach ($checks as [$sql, $val]) {
            try {
                $stmt = $pdo->prepare($sql);
                $stmt->execute([':v' => $val]);
                if ((int)$stmt->fetchColumn() > 0) return true;
            } catch (Throwable $e) {
                // Ignore missing optional tables/columns during reference check
            }
        }

        // Also check speaker photos stored inside events.speakers JSON
        try {
            $pattern = '%' . ($asset ? $asset['public_id'] : $trimmed) . '%';
            $stmt = $pdo->prepare("SELECT speakers FROM events WHERE speakers IS NOT NULL AND speakers LIKE :p");
            $stmt->execute([':p' => $pattern]);
            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $speakers = json_decode($row['speakers'] ?? '[]', true);
                if (!is_array($speakers)) continue;
                foreach ($speakers as $sp) {
                    $photo = trim($sp['photo'] ?? '');
                    if ($photo === '') continue;
                    if ($photo === $trimmed) return true;
                    if ($asset) {
                        $spAsset = self::extractAsset($photo);
                        if ($spAsset && $spAsset['public_id'] === $asset['public_id'] && $spAsset['resource_type'] === $asset['resource_type']) {
                            return true;
                        }
                    }
                }
            }
        } catch (Throwable $e) {
            // Non-fatal
        }

        return false;
    }

    /** Delete a Cloudinary asset by public_id. Returns ['ok' => bool, 'result' => string]. */
    public static function delete($publicId, $resourceType = 'image') {
        $cfg = self::config();
        if (!$cfg) throw new RuntimeException('Cloudinary is not configured on the server.');
        if (!function_exists('curl_init')) throw new RuntimeException('PHP cURL extension is required for Cloudinary deletes.');
        if (!$publicId) return ['ok' => true, 'result' => 'skipped'];
        if (self::isProtectedPublicId($publicId)) {
            return ['ok' => true, 'result' => 'skipped_protected'];
        }

        $allowed = ['image', 'video', 'raw'];
        if (!in_array($resourceType, $allowed, true)) $resourceType = 'image';

        $params = [
            'invalidate' => 'true',
            'public_id' => $publicId,
            'timestamp' => time(),
        ];
        $params['signature'] = self::signParams($params, $cfg['secret']);
        $params['api_key'] = $cfg['key'];

        $ch = curl_init("https://api.cloudinary.com/v1_1/{$cfg['cloud']}/{$resourceType}/destroy");
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $params,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 30,
        ]);
        self::applyCaBundle($ch);
        $body = curl_exec($ch);
        $err = curl_error($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($body === false) throw new RuntimeException("Cloudinary delete failed: $err");
        $res = json_decode($body, true);
        if ($code !== 200) {
            throw new RuntimeException('Cloudinary delete error: ' . ($res['error']['message'] ?? "HTTP $code"));
        }
        $result = $res['result'] ?? '';
        return ['ok' => ($result === 'ok' || $result === 'not found'), 'result' => $result];
    }

    /** Best-effort delete by Cloudinary URL. Skips external URLs, protected seed/brand assets, and still-referenced URLs. */
    public static function deleteByUrl($url, $pdo = null) {
        $asset = self::extractAsset($url);
        if (!$asset) return ['ok' => true, 'result' => 'skipped'];
        if (self::isProtectedPublicId($asset['public_id'])) {
            return ['ok' => true, 'result' => 'skipped_protected'];
        }
        if ($pdo && self::isUrlReferenced($pdo, $url)) {
            return ['ok' => true, 'result' => 'skipped_referenced'];
        }
        try {
            return self::delete($asset['public_id'], $asset['resource_type']);
        } catch (Throwable $e) {
            error_log('Cloudinary deleteByUrl failed: ' . $e->getMessage());
            return ['ok' => false, 'result' => $e->getMessage()];
        }
    }
}
