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
