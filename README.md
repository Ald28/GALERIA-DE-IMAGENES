# Lúmina

Ejecuta en dos terminales, desde la raíz del proyecto.

1. En backend/ ejecuta `pnpm dev`. La API utiliza el puerto 3000.
2. En frontend/ ejecuta `pnpm install`. Si no tienes `.env`, copia `.env.example` con `Copy-Item .env.example .env`. Ejecuta `pnpm dev`. Abre http://localhost:5173 y usa Administración para entrar.

La galería pública muestra solo las fotos publicadas. La portada está en public/portada.png. En el panel, arrastra desde el icono de puntos o usa espacio, flechas y espacio para ordenar las fotos de la página actual. Una subida admite hasta cinco archivos. La publicación es opcional.

## Conexión a Express

En desarrollo, `frontend/.env` contiene `VITE_API_URL=http://localhost:3000/api`. El navegador consulta Express directamente. Usa localhost en ambas direcciones y configura `FRONTEND_URL=http://localhost:5173` en el backend. Reinicia Vite después de cambiar el entorno.

## Estructura
- src/config/env.ts valida la dirección con Zod al arrancar Vite y al compilar.
- src/main.tsx contiene las rutas y gestiona la sesión con la cookie del backend.
- src/pages reúne la galería, el panel y el acceso.
- src/components contiene el visor y los formularios.
- src/services contiene el cliente HTTP y sus pruebas.

## Despliegue
Compila con `pnpm build` y publica dist/ como sitio estático con reescritura de /login y /admin hacia /index.html. En Render, define VITE_API_URL en el sitio estático con la URL HTTPS de la API terminada en /api antes de compilar. Si el alojamiento reenvía /api a Express, puedes usar VITE_API_URL=/api. Vuelve a compilar tras cada cambio. Usa el origen del sitio en FRONTEND_URL del backend. Es preferible usar el mismo sitio para evitar el bloqueo de cookies de terceros. No pongas claves de Cloudinary ni de PostgreSQL en el frontend.

Ejecuta `pnpm test` para probar el orden y la preparación de formularios.
