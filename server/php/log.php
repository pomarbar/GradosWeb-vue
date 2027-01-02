<?php
declare(strict_types=1);

/**
 * GradosWeb - Endpoint de registro de logs para investigación (2 CSVs)
 * Recibe lotes JSON (fetch o navigator.sendBeacon) y escribe de forma segura
 * y concurrente (flock) en:
 *   - data/eventos.csv   (1 fila por evento cronológico)
 *   - data/sesiones.csv  (1 fila resumen por ejercicio)
 *
 * Compatible con PHP 7.4+ y PHP 8.x sin dependencias externas.
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

// Configuración opcional mediante variables de entorno del servidor
$ALLOWED_ORIGIN = getenv('GRADOSWEB_ALLOWED_ORIGIN') ?: '';
$MAX_BODY_BYTES = 512 * 1024; // 512 KB por petición
$MAX_ROWS_PER_BATCH = 500;
$DATA_DIR = __DIR__ . DIRECTORY_SEPARATOR . 'data';

// Manejo CORS opcional (solo si frontend y PHP están en orígenes distintos)
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($ALLOWED_ORIGIN !== '' && $origin !== '') {
    if ($ALLOWED_ORIGIN === '*' || $origin === $ALLOWED_ORIGIN) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type');
    }
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Verificación rápida de salud del endpoint: GET log.php?health=1
if ($method === 'GET' && isset($_GET['health'])) {
    if (!is_dir($DATA_DIR)) {
        @mkdir($DATA_DIR, 0750, true);
    }
    echo json_encode([
        'ok' => is_dir($DATA_DIR) && is_writable($DATA_DIR),
        'service' => 'gradosweb-logger',
        'data_writable' => is_dir($DATA_DIR) && is_writable($DATA_DIR),
        'server_time_utc' => gmdate('Y-m-d\TH:i:s\Z'),
        'php_version' => PHP_VERSION
    ]);
    exit;
}

if ($method !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Method not allowed']);
    exit;
}

// Columnas canónicas exactas (sincronizadas con src/constants/configJuego.js + server_received_iso)
$EVENTOS_HEADERS = [
    'seq',
    'hora_local',
    'usuario',
    'modulo',
    'num_ejercicio',
    'fase_actividad',
    'evento',
    'ts',
    'meta',
    'modo',
    'tonalidad',
    'num_pregunta',
    'intento',
    'estado_serie',
    'columna',
    'grado_real',
    'grado_resp',
    'tipo_error',
    'penalizacion',
    'latencia_respuesta_ms',
    'duracion_audio_ms',
    'detalle',
    'polaridad_real',
    'polaridad_resp',
    't_sesion_ms',
    't_fase_ms',
    'dt_evento_ms',
    'audio_bloqueo_ms',
    'timestamp_iso',
    'session_id',
    'exercise_id',
    'schema_version',
    'app_version',
    'server_received_iso'
];

$SESIONES_HEADERS = [
    'schema_version',
    'app_version',
    'session_id',
    'exercise_id',
    'id',
    'usuario',
    'modulo',
    'num_ejercicio',
    'fecha',
    'hora',
    'timestamp_inicio_iso',
    'timestamp_fin_iso',
    'estado_fin',
    'completado',
    'ts',
    'meta',
    'modo',
    'tonalidad',
    'aciertos_ejercicios',
    'errores_ejercicios',
    'eficiencia',
    'tiempo_total',
    'tiempo_config_ms',
    'tiempo_resolucion_ms',
    'k_hover_grados_config',
    'k_hover_grados_resolucion',
    'tiempo_hover_grados_ms',
    'N_notas',
    'aciertos_exactos',
    'errores_intra',
    'errores_inter',
    'suma_ei',
    'k_tonica_config',
    'k_tonica',
    'k_repetir',
    't_prom_seg',
    't_prom_neto_seg',
    'IPT',
    'IAET',
    'alpha',
    'gamma',
    'k_ref',
    'lambda1',
    'lambda2',
    'server_received_iso'
];

// Leer y limitar tamaño del cuerpo
$rawBody = file_get_contents('php://input', false, null, 0, $MAX_BODY_BYTES + 1);
if ($rawBody === false || $rawBody === '') {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Empty payload']);
    exit;
}

if (strlen($rawBody) > $MAX_BODY_BYTES) {
    http_response_code(413);
    echo json_encode(['ok' => false, 'error' => 'Payload too large']);
    exit;
}

$data = json_decode($rawBody, true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Invalid JSON']);
    exit;
}

$eventos = isset($data['eventos']) && is_array($data['eventos']) ? $data['eventos'] : [];
$sesiones = isset($data['sesiones']) && is_array($data['sesiones']) ? $data['sesiones'] : [];

if (count($eventos) + count($sesiones) === 0) {
    echo json_encode(['ok' => true, 'saved_eventos' => 0, 'saved_sesiones' => 0]);
    exit;
}

if (count($eventos) > $MAX_ROWS_PER_BATCH || count($sesiones) > $MAX_ROWS_PER_BATCH) {
    http_response_code(422);
    echo json_encode(['ok' => false, 'error' => 'Batch limit exceeded']);
    exit;
}

if (!is_dir($DATA_DIR) && !@mkdir($DATA_DIR, 0750, true)) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Cannot create data directory']);
    exit;
}

/**
 * Sanitiza cada celda para CSV:
 * - Convierte valores escalares a string limpio sin saltos de línea no deseados
 * - Previene CSV Formula Injection (=, +, -, @) conservando números negativos válidos
 */
function sanitize_csv_cell($value): string
{
    if ($value === null) {
        return '';
    }
    if (is_bool($value)) {
        return $value ? '1' : '0';
    }
    if (is_array($value) || is_object($value)) {
        $value = json_encode($value, JSON_UNESCAPED_UNICODE);
    }
    $str = (string)$value;
    $str = str_replace(["\r\n", "\r", "\n"], ' ', $str);
    if (strlen($str) > 500) {
        $str = substr($str, 0, 500);
    }
    if ($str !== '') {
        $first = $str[0];
        $isNegativeNumber = ($first === '-' && preg_match('/^-\d+(\.\d+)?$/', $str) === 1);
        if (!$isNegativeNumber && in_array($first, ['=', '+', '-', '@', "\t"], true)) {
            $str = "'" . $str;
        }
    }
    return $str;
}

/**
 * Anexa filas de manera atómica y segura bajo bloqueo exclusivo (LOCK_EX).
 * Crea el archivo con BOM UTF-8 y encabezados si aún no existe o está vacío.
 */
function append_csv_rows(string $filePath, array $headers, array $rows, string $receivedIso): int
{
    if (count($rows) === 0) {
        return 0;
    }

    $fp = @fopen($filePath, 'c+');
    if ($fp === false) {
        throw new RuntimeException('Unable to open CSV file for writing: ' . basename($filePath));
    }

    $written = 0;
    try {
        if (!flock($fp, LOCK_EX)) {
            throw new RuntimeException('Unable to acquire lock on: ' . basename($filePath));
        }

        $stat = fstat($fp);
        $fileSize = $stat ? (int)$stat['size'] : 0;

        fseek($fp, 0, SEEK_END);

        if ($fileSize === 0) {
            // BOM UTF-8 para compatibilidad directa con Excel, R, Python y SPSS
            fwrite($fp, "\xEF\xBB\xBF");
            fputcsv($fp, $headers, ',', '"', '\\');
        }

        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }
            $ordered = [];
            foreach ($headers as $col) {
                if ($col === 'server_received_iso') {
                    $ordered[] = $receivedIso;
                } else {
                    $ordered[] = sanitize_csv_cell($row[$col] ?? '');
                }
            }
            fputcsv($fp, $ordered, ',', '"', '\\');
            $written++;
        }

        fflush($fp);
    } finally {
        flock($fp, LOCK_UN);
        fclose($fp);
    }

    return $written;
}

$serverReceivedIso = gmdate('Y-m-d\TH:i:s\Z');

try {
    $savedEventos = append_csv_rows(
        $DATA_DIR . DIRECTORY_SEPARATOR . 'eventos.csv',
        $EVENTOS_HEADERS,
        $eventos,
        $serverReceivedIso
    );
    $savedSesiones = append_csv_rows(
        $DATA_DIR . DIRECTORY_SEPARATOR . 'sesiones.csv',
        $SESIONES_HEADERS,
        $sesiones,
        $serverReceivedIso
    );

    echo json_encode([
        'ok' => true,
        'saved_eventos' => $savedEventos,
        'saved_sesiones' => $savedSesiones,
        'server_time_utc' => $serverReceivedIso
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'ok' => false,
        'error' => 'Write failed'
    ]);
}
