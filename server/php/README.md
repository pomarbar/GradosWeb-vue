# Endpoint PHP de logs de GradosWeb (2 CSVs)

Este directorio contiene el receptor de telemetría para guardar en el servidor PHP los dos archivos CSV de la investigación:

- `data/eventos.csv`: 1 fila por cada evento cronológico (configuración, hover sobre grados del teclado, presentación de estímulos, consultas a Tónica, repeticiones, colocación de cada nota, evaluación y cierre/abandono).
- `data/sesiones.csv`: 1 fila resumen por ejercicio con tiempos separados (`tiempo_config_ms`, `tiempo_resolucion_ms`), conteos de exploración en teclado (`k_hover_grados_config`, `k_hover_grados_resolucion`, `tiempo_hover_grados_ms`), latencias bruta y neta (`t_prom_seg`, `t_prom_neto_seg`), `IPT` e `IAET`.

Ambos archivos se vinculan directamente mediante las llaves `session_id` y `exercise_id`.

## Instalación en el servidor `/gradosweb/`

1. Sube la carpeta `server/php/` al servidor dentro de `/gradosweb/api/` de modo que quede accesible en:
   - `/gradosweb/api/log.php`
   - `/gradosweb/api/data/.htaccess`
2. Asegura permisos de escritura para el usuario de PHP/Apache sobre `/gradosweb/api/data/` (p. ej. `chmod 750 data` o `775` según el hosting).
3. Comprueba que responde correctamente abriendo:
   `https://tu-dominio/gradosweb/api/log.php?health=1`
   Debe devolver `"ok": true` y `"data_writable": true`.
4. Verifica que los CSV NO sean descargables públicamente intentando abrir `https://tu-dominio/gradosweb/api/data/eventos.csv` (Apache debe responder `403 Forbidden` gracias a `data/.htaccess`). Si usas Nginx, agrega una regla `location ^~ /gradosweb/api/data/ { deny all; }`.
5. Para recolectar los datos de la investigación, descarga `data/eventos.csv` y `data/sesiones.csv` por SFTP / SSH / cPanel.

## Configuración opcional en desarrollo

Por defecto, el frontend envía a `${BASE_URL}api/log.php` (`/gradosweb/api/log.php`). Puedes sobreescribirlo en `.env.local`:

```env
VITE_LOG_ENDPOINT=http://localhost:8000/log.php
VITE_LOG_ENABLED=true
```

Y para probar el servidor PHP localmente junto con Vite:

```bash
GRADOSWEB_ALLOWED_ORIGIN="http://localhost:5173" php -S localhost:8000 -t server/php
```
