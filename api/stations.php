<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/bootstrap.php';
app_start_session();

function station_status(?float $level): string
{
    if ($level === null) {
        return 'NO DATA';
    }
    if ($level <= 0.50) {
        return 'SAFE';
    }
    if ($level <= 1.00) {
        return 'WARNING';
    }
    return 'DANGER';
}

function station_payload(): array
{
    $data = json_input();
    $stationId = trim((string) ($data['station_id'] ?? ''));
    $barangay = trim((string) ($data['barangay'] ?? ''));
    $latitude = $data['latitude'] ?? null;
    $longitude = $data['longitude'] ?? null;
    $waterInput = $data['water_level_m'] ?? null;

    if (!preg_match('/^[A-Za-z0-9._-]{3,64}$/D', $stationId)) {
        json_response(422, ['error' => 'Enter a station ID using 3-64 letters, numbers, dots, underscores, or hyphens.']);
    }
    if ($barangay === '' || strlen($barangay) > 120) {
        json_response(422, ['error' => 'Enter a barangay name up to 120 characters.']);
    }
    if (strcasecmp($barangay, 'Fatima') === 0) {
        $barangay = 'Fatima (Tii)';
    }
    if (!is_numeric($latitude) || !is_finite((float) $latitude)
        || (float) $latitude < -90 || (float) $latitude > 90) {
        json_response(422, ['error' => 'Enter a valid latitude from -90 to 90.']);
    }
    if (!is_numeric($longitude) || !is_finite((float) $longitude)
        || (float) $longitude < -180 || (float) $longitude > 180) {
        json_response(422, ['error' => 'Enter a valid longitude from -180 to 180.']);
    }

    $level = null;
    if ($waterInput !== null && $waterInput !== '') {
        if (!is_numeric($waterInput) || !is_finite((float) $waterInput)
            || (float) $waterInput < 0 || (float) $waterInput > 4) {
            json_response(422, ['error' => 'Enter a water level from 0 to 4 meters, or leave it empty for no reading.']);
        }
        $level = round((float) $waterInput, 2);
    }

    return [
        'station_id' => $stationId,
        'barangay' => $barangay,
        'latitude' => (float) $latitude,
        'longitude' => (float) $longitude,
        'water_level_m' => $level,
        'status' => station_status($level),
    ];
}

function station_error(PDOException $error): void
{
    if ($error->getCode() === '23000') {
        json_response(409, ['error' => 'A station with this sensor ID or barangay already exists.']);
    }
    error_log('Hydro-Alert station database error: ' . $error->getMessage());
    json_response(500, ['error' => 'The station database request failed. Check the server configuration and logs.']);
}

$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET', 'POST', 'PUT', 'DELETE'], true)) {
    header('Allow: GET, POST, PUT, DELETE');
    json_response(405, ['error' => 'Method not allowed.']);
}
if ($method !== 'GET') {
    require_admin();
    require_csrf();
}

try {
    $db = app_db();

    if ($method === 'GET') {
        $stations = $db->query(
            'SELECT id, station_id, barangay, latitude, longitude, water_level_m, status, updated_at
             FROM barangay_stations ORDER BY barangay, id'
        )->fetchAll();
        json_response(200, ['stations' => $stations]);
    }

    if ($method === 'POST') {
        $station = station_payload();
        $statement = $db->prepare(
            'INSERT INTO barangay_stations (station_id, barangay, latitude, longitude, water_level_m, status, updated_at)
             VALUES (:station_id, :barangay, :latitude, :longitude, :water_level_m, :status,
                     IF(:water_level_m_for_time IS NULL, NULL, CURRENT_TIMESTAMP))'
        );
        $statement->execute($station + ['water_level_m_for_time' => $station['water_level_m']]);
        $id = (int) $db->lastInsertId();
        $statement = $db->prepare(
            'SELECT id, station_id, barangay, latitude, longitude, water_level_m, status, updated_at
             FROM barangay_stations WHERE id = :id'
        );
        $statement->execute(['id' => $id]);
        json_response(201, ['station' => $statement->fetch()]);
    }

    if ($method === 'PUT') {
        $id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);
        if (!$id || $id < 1) {
            json_response(400, ['error' => 'A valid station ID is required.']);
        }
        $station = station_payload();
        $station['id'] = $id;
        $statement = $db->prepare(
            'UPDATE barangay_stations
             SET station_id = :station_id, barangay = :barangay, latitude = :latitude, longitude = :longitude,
                 water_level_m = :water_level_m, status = :status,
                 updated_at = IF(:water_level_m_for_time IS NULL, NULL, CURRENT_TIMESTAMP)
             WHERE id = :id'
        );
        $statement->execute($station + ['water_level_m_for_time' => $station['water_level_m']]);
        if ($statement->rowCount() === 0) {
            $exists = $db->prepare('SELECT id FROM barangay_stations WHERE id = :id');
            $exists->execute(['id' => $id]);
            if (!$exists->fetch()) {
                json_response(404, ['error' => 'That station no longer exists.']);
            }
        }
        $statement = $db->prepare(
            'SELECT id, station_id, barangay, latitude, longitude, water_level_m, status, updated_at
             FROM barangay_stations WHERE id = :id'
        );
        $statement->execute(['id' => $id]);
        json_response(200, ['station' => $statement->fetch()]);
    }

    if ($method === 'DELETE') {
        $id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);
        if (!$id || $id < 1) {
            json_response(400, ['error' => 'A valid station ID is required.']);
        }
        $statement = $db->prepare('DELETE FROM barangay_stations WHERE id = :id');
        $statement->execute(['id' => $id]);
        if ($statement->rowCount() !== 1) {
            json_response(404, ['error' => 'That station no longer exists.']);
        }
        json_response(200, ['deleted' => true]);
    }
} catch (PDOException $error) {
    station_error($error);
} catch (RuntimeException $error) {
    error_log('Hydro-Alert station configuration error: ' . $error->getMessage());
    json_response(503, ['error' => 'The station database is not configured. Ask the administrator to configure PHP/MySQL.']);
}
