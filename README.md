# LifeOS

El control de tu vida en un solo sitio: hábitos, tareas, diario, objetivos, fechas y papeles, suscripciones, cumpleaños, ocio y revisión semanal con IA.

- Diseño minimalista al estilo iOS / macOS, con modo claro y oscuro.
- Cuentas y sincronización entre dispositivos con [Puter](https://puter.com).
- Instalable como app (PWA) con notificaciones push.

## Notificaciones (Vercel)

- `api/push.js` guarda la suscripción y el calendario de avisos de cada dispositivo (Upstash Redis).
- `api/cron.js` envía los avisos que tocan. Lo llama un cron cada pocos minutos.
- Solo necesita la base de datos Upstash Redis conectada al proyecto (`KV_REST_API_URL`, `KV_REST_API_TOKEN`). Las claves VAPID se generan solas la primera vez y se guardan en Redis.

By Cuperttino
