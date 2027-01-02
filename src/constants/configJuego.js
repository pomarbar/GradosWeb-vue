export const SERIES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

export const IDS_SERIE = [
  'uno',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
  'nueve',
  'diez'
]

// Metas de aciertos disponibles (3..20)
export const METAS = Array.from({ length: 18 }, (_, i) => i + 3)

export const MODOS = [
  { id: 0, nombre: 'Mayor natural' },
  { id: 1, nombre: 'Menor armónica' },
  { id: 2, nombre: 'Menor natural' },
  { id: 3, nombre: 'Menor melódica' }
]

export const TONALIDADES = [
  { id: 'MI', nombreMayor: 'MI', nombreMenor: 'mi', semitono: 11 },
  { id: 'MIb', nombreMayor: 'MIb', nombreMenor: 're#/mib', semitono: 10 },
  { id: 'RE', nombreMayor: 'RE', nombreMenor: 're', semitono: 9 },
  { id: 'DOs', nombreMayor: 'DO#/REb', nombreMenor: 'do#', semitono: 8 },
  { id: 'DO', nombreMayor: 'DO', nombreMenor: 'do', semitono: 7 },
  { id: 'SI', nombreMayor: 'SI/DOb', nombreMenor: 'si', semitono: 6 },
  { id: 'SIb', nombreMayor: 'SIb', nombreMenor: 'la#/sib', semitono: 5 },
  { id: 'LA', nombreMayor: 'LA', nombreMenor: 'la', semitono: 4 },
  { id: 'LAb', nombreMayor: 'LAb', nombreMenor: 'sol#/lab', semitono: 3 },
  { id: 'SOL', nombreMayor: 'SOL', nombreMenor: 'sol', semitono: 2 },
  { id: 'FAs', nombreMayor: 'FA#/SOLb', nombreMenor: 'fa#', semitono: 1 },
  { id: 'FA', nombreMayor: 'FA', nombreMenor: 'fa', semitono: 0 }
]

// Coordenadas verticales (top en px) para cada grado: índice 0 = grado I hasta índice 7 = grado VIII
export const TOPS_GRADOS = [414, 382, 350, 318, 286, 254, 222, 190]

export const NOMBRES_ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'I agudo']

// Nombres romanos de octava completa para el Ejercicio Introductorio
export const NOMBRES_ROMANOS_OCTAVA = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']

// En el Ejercicio Introductorio, los grados del acorde de Tónica (I, III, V, VIII) están resueltos
export const GRADOS_ACORDE_TONICA = [0, 2, 4, 7]

// Secuencias de resolución melódica (índices 0..7) hacia el extremo de octava más cercano
// Solo aplican a los grados Fuera de Tónica (II, IV, VI, VII)
export const RESOLUCIONES_GRADOS_INTRO = {
  1: [1, 0],          // II -> I
  3: [3, 2, 1, 0],    // IV -> III -> II -> I
  5: [5, 6, 7],       // VI -> VII -> VIII
  6: [6, 7]           // VII -> VIII
}

// Parámetros del Algoritmo 1: Evaluación Tonal Categórica y Simétrica
// Nota: kRef, lambda1 y lambda2 pueden ajustarse aquí sin alterar la recolección de datos brutos.
export const PARAMS_EVALUACION_TONAL = {
  alpha: 0.30,   // Penalización error intra-categoría (misma polaridad armónica)
  gamma: 1.00,   // Penalización error inter-categoría (polaridad armónica opuesta)
  kRef: 1,       // Consultas de referencia al botón Tónica sin penalización
  lambda1: 0.05, // Peso del exceso de consultas al botón Tónica
  lambda2: 0.01  // Peso del tiempo promedio de respuesta (en segundos)
}

// Posiciones del encabezado de instrucciones según el paso de configuración
export const POSICIONES_ENCABEZADO = {
  serie: { top: '42px', left: '10px' },
  meta: { top: '70px', left: '5px' },
  modo: { top: '223px', left: '0px' },
  tonalidad: { top: '338px', left: '20px' },
  reconfigurar: { top: '478px', left: '296px' },
  listo: { top: '460px', left: '500px' }
}

// Geometría de columnas del tablero (10 columnas)
export const TOTAL_COLUMNAS = 10
export const COLUMNA_LEFT_INICIAL = 490
export const COLUMNA_PASO_X = 39
export const GRADOP_TOP_INICIAL = 145

export const CLAVE_STORAGE_REGISTROS = 'gradosweb_registros'

// Configuración del sistema de logging para investigación (2 CSVs: eventos + sesiones)
export const APP_VERSION = '2.0.0'
export const LOG_SCHEMA_VERSION = '1.1'
export const CLAVE_STORAGE_LOG_EVENTOS = 'gradosweb_log_eventos'
export const CLAVE_STORAGE_LOG_COLA = 'gradosweb_log_cola_pendiente'

// Descripciones en español para la columna 'evento' de eventos.csv
export const EVENTOS_LOG = {
  INGRESA_APP: 'Ingresa a la app',
  PULSA_REGISTRARSE: 'Pulsa el botón Registrarse',
  PULSA_ENTRAR: 'Pulsa el botón Entrar',
  SELECCIONA_MODULO: 'Selecciona Módulo',
  CAMBIA_MODULO: 'Cambia de Módulo',
  AJUSTA_SERIE: 'Ajusta Tamaño de serie',
  AJUSTA_META: 'Ajusta Meta',
  AJUSTA_MODO: 'Ajusta Tipo de Escala',
  AJUSTA_TONALIDAD: 'Ajusta Tonalidad',
  ESCUCHA_ESCALA_ACORDE: 'Escucha Escala y Acorde',
  HOVER_GRADO: 'Hover Grado',
  ESCUCHA_TONICA: 'Escucha Tónica',
  INICIA_EJERCICIO: 'Inicia Ejercicio',
  ESCUCHA_NUEVO_SONIDO: 'Escucha Nuevo Sonido',
  ESCUCHA_NUEVA_SERIE: 'Escucha Nueva Serie',
  REPITE_SONIDO: 'Repite Sonido',
  REPITE_SERIE: 'Repite Serie',
  UBICA_SONIDO: 'Ubica Sonido',
  RESPONDE_PREGUNTA: 'Responde a Pregunta',
  FEEDBACK_RESPUESTA: 'Feedback a respuesta',
  REINICIA_JUEGO: 'Reinicia Juego',
  COMPLETA_META: 'Completa Meta',
  ABANDONA_EJERCICIO: 'Abandona Ejercicio',
  OCULTA_PESTANA: 'Oculta Pestaña',
  VUELVE_PESTANA: 'Vuelve a la Pestaña',
  FINALIZA_SESION: 'Finaliza Sesión'
}

// Columnas canónicas de eventos.csv (1 fila por evento cronológico)
// Ordenadas de mayor legibilidad humana (izquierda) a metadatos técnicos (derecha)
export const ENCABEZADOS_CSV_EVENTOS = [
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
  'app_version'
]

// Columnas canónicas de sesiones.csv (1 fila resumen por ejercicio)
export const ENCABEZADOS_CSV_SESIONES = [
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
  'lambda2'
]
