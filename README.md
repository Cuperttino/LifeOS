# LifeOS

El control de tu vida en un solo sitio: hábitos, tareas, diario, objetivos, fechas y papeles, suscripciones, cumpleaños, ocio y revisión semanal con IA.

- Diseño minimalista al estilo iOS / macOS, con modo claro y oscuro.
- Cuentas y sincronización entre dispositivos con [Puter](https://puter.com).
- Instalable como app (PWA) con notificaciones push.

## Notificaciones (Vercel)

- `api/push.js` guarda la suscripción y el calendario de avisos de cada dispositivo (Neon Postgres, plan Free).
- `api/cron.js` envía los avisos que tocan. Lo llama GitHub Actions cada 15 minutos (y Vercel Cron una vez al día de respaldo).
- Solo necesita la base de datos Neon conectada al proyecto (`DATABASE_URL`). Las tablas y las claves VAPID se crean solas la primera vez.

By Cuperttino
