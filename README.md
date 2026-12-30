# API de galería

Desde backend, con Node 22.12 o superior y pnpm 11, ejecuta en PowerShell

```powershell
pnpm install --frozen-lockfile
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Configura ADMIN_USER, las tres variables de Cloudinary y DATABASE_URL con la URL externa de Render Postgres para desarrollo local (con TLS, añade ?sslmode=verify-full si la URL no tiene parámetros). FRONTEND_URL es el origen de React. No compartas .env.

```powershell
pnpm test
pnpm migrate
pnpm dev
```

La prueba usa PGlite en memoria y simula Cloudinary. La migración sí modifica la base configurada. Comprueba http://localhost:3000/api/health.

## Swagger UI

Con `pnpm dev` abre [Swagger UI](http://localhost:3000/api/docs/). Si cambias PORT, ajusta el puerto del enlace. Usa localhost para que coincida el origen. La documentación se desactiva en Render y con NODE_ENV=production.

1. En Sesión abre POST /login, pulsa **Try it out**, sustituye TU_CONTRASEÑA y pulsa **Execute**. La contraseña puede quedar visible en la solicitud y en el ejemplo curl.
2. Ejecuta GET /admin/me. La cookie se envía automáticamente, sin usar Authorize.
3. Prueba las operaciones de Administración. Los cambios y las eliminaciones afectan a la base y a Cloudinary configurados.
4. Ejecuta POST /admin/logout para terminar y cierra la pestaña.

## Administrador inicial

Antes de escuchar peticiones, src/seeder/admin.ts comprueba si ya hay un administrador en PostgreSQL. En el primer arranque local, deja ADMIN_HASH vacío y escribe dos veces la contraseña en la terminal (mínimo 12 caracteres, máximo 72 bytes). Solo se guarda el hash bcrypt. Si usas un entorno sin terminal y la base todavía está vacía, genera ADMIN_HASH con `pnpm admin:hash` y configúralo antes del primer inicio.

Una vez creada la cuenta puedes retirar ADMIN_HASH. Los reinicios y los cambios en ADMIN_USER o ADMIN_HASH no modifican la cuenta existente. El inicio de sesión consulta la tabla administradores. La migración crea la tabla y el seeder inserta la cuenta al iniciar el servidor.

## Render

Web Service con raíz backend. Configura las variables del ejemplo excepto PORT, usa la URL interna de Render Postgres en la misma región y el origen HTTPS del frontend. Define NODE_ENV=production. Compila con `pnpm install --frozen-lockfile --prod=false && pnpm build`. Inicia con `pnpm migrate && node dist/server.js` para una instancia. Si usas varias, ejecuta la migración una sola vez antes del despliegue.

## Respuestas HTTP

Las respuestas 200 y 201 usan `{"success":true,"message":"Galería cargada","data":[]}`. Lee las fotos desde `data`, la sesión desde `data.usuario` y `data.vence`, y la salud desde `data.ok`. DELETE y logout devuelven 204 sin cuerpo. Comprueba el estado antes de llamar a `response.json()`.

Los errores usan `{"success":false,"message":"Revisa los campos de la solicitud","code":"VALIDATION_ERROR","fields":["titulo"]}`. El campo fields solo aparece en errores de validación. Usa code para decidir la acción y message para mostrar el aviso.

| Estado | Códigos |
| --- | --- |
| 400 | VALIDATION_ERROR, INVALID_JSON, BAD_REQUEST, EMPTY_UPDATE, IMAGE_REQUIRED, INVALID_UPLOAD |
| 401 | INVALID_SESSION, INVALID_CREDENTIALS |
| 403 | INVALID_ORIGIN |
| 404 | ROUTE_NOT_FOUND, IMAGE_NOT_FOUND |
| 409 | CONFLICT, ORDER_CONFLICT |
| 413 | TOO_MANY_IMAGES, IMAGE_TOO_LARGE, FIELD_TOO_LARGE, PAYLOAD_TOO_LARGE |
| 415 | MULTIPART_REQUIRED, INVALID_IMAGE, UNSUPPORTED_ENCODING |
| 429 | LOGIN_RATE_LIMIT |
| 500 | DATABASE_ERROR, INTERNAL_ERROR |
| 502 | UPLOAD_FAILED, CLOUDINARY_UPLOAD_FORBIDDEN, DELETE_FAILED |
| 503 | DATABASE_UNAVAILABLE |

## Sesiones desde React

Usa `credentials: 'include'` en el login y todas las peticiones privadas. Al cargar el panel consulta la sesión antes de mostrar las fotos. El navegador administra la cookie. No guardes credenciales en localStorage.

```js
const response = await fetch(apiUrl + '/api/admin/me', { credentials: 'include' })
if (response.status === 401) return navigate('/login')
if (!response.ok) throw new Error('No se pudo comprobar la sesión')
const { data: { usuario, vence } } = await response.json()
```

Configura FRONTEND_URL con el origen exacto. En desarrollo usa localhost tanto en React como en la API. Con frontend HTTPS, sirve también la API por HTTPS (cookie Secure, SameSite=None). En producción es preferible servir la API bajo el mismo sitio que React, por ejemplo mediante un proxy en /api. Si se usan sitios distintos, el bloqueo de cookies de terceros puede impedir la sesión. En Postman o pruebas manuales conserva las cookies e incluye la cabecera Origin igual a FRONTEND_URL al escribir.

## Contrato

- GET /api/imagenes devuelve las fotos visibles por orden ascendente y luego id. Cada una incluye id, titulo, descripcion, orden, miniatura y ampliada (anchos máximos 400 y 1600 px).
- POST /api/login recibe JSON `{"usuario":"admin","password":"..."}` y establece una cookie HttpOnly con vencimiento fijo a las 8 horas. Devuelve usuario y vence. Se eliminó el uso de Bearer.
- GET /api/admin/me devuelve usuario y vence si la sesión sigue activa. Con 401 muestra el inicio de sesión. Consultar este endpoint no extiende el plazo.
- POST /api/admin/logout revoca la sesión en PostgreSQL y borra la cookie.
- GET /api/admin/imagenes y las respuestas de subida y edición incluyen visible, eliminando, created_at y updated_at. Las fechas son de solo lectura en formato ISO 8601 UTC. PostgreSQL actualiza updated_at únicamente si cambia algún dato. Las fotos anteriores a la migración reciben la fecha de migración en ambos campos. La galería pública omite estas fechas.
- POST /api/admin/imagenes recibe multipart/form-data con imagen y titulo (1 a 150 caracteres). Opcionales descripcion (hasta 2000), orden (entero desde 0, al final por defecto) y visible (true o false, por defecto false). JPEG, PNG o WebP estático hasta 10 MiB y 25 MP. Se reorienta y convierte a WebP antes de subir.
- PATCH /api/admin/imagenes/:id acepta uno o más campos JSON, por ejemplo `{"titulo":"Mar","descripcion":"Atardecer","orden":0,"visible":true}`. Para mover varias fotos usa la ruta de ordenamiento.
- DELETE /api/admin/imagenes/:id devuelve 204. Si falla y eliminando es true, repite DELETE para completar la eliminación.

### Subida múltiple

POST /api/admin/imagenes/lote recibe multipart/form-data con 1 a 5 archivos en el campo repetido imagenes. Máximo 10 MiB y 25 MP por archivo. Acepta JPEG, PNG y WebP estático. Conserva la ruta individual para subir una imagen con orden explícito.

```js
const body = new FormData()
for (const foto of fotos) body.append('imagenes', foto.archivo)
body.append('metadatos', JSON.stringify(fotos.map(foto => ({
  titulo: foto.titulo, descripcion: foto.descripcion, visible: foto.visible
}))))
const respuesta = await fetch(apiUrl + '/api/admin/imagenes/lote', {
  method: 'POST', credentials: 'include', body
})
```

El navegador agrega Content-Type. El campo metadatos es opcional. Si lo incluyes, envía un objeto por foto en el mismo orden, con titulo obligatorio, descripcion opcional y visible booleano opcional. Sin metadatos se asignan títulos Imagen 1, Imagen 2, etc. Las fotos quedan ocultas por defecto.

La respuesta 201 contiene en data las imágenes administrativas en orden de selección, añadidas al final de la galería. Para más de cinco, envía lotes sucesivos. Cada lote es independiente. Si una foto falla al procesarse o subirse, fields indica su índice desde cero, por ejemplo imagenes.1 para la segunda. PostgreSQL guarda todo el lote en una sentencia. Si falla el procesamiento, la subida o la inserción, la API intenta eliminar de Cloudinary los archivos ya subidos del lote y registra los identificadores que requieran revisión.

### Paginación, búsqueda y filtros

GET /api/imagenes y GET /api/admin/imagenes conservan el arreglo data y añaden `"paginacion":{"pagina":1,"limite":24,"total":58,"totalPaginas":3}`. El total cuenta solo las coincidencias. Al cambiar los filtros vuelve a la página 1. Para la siguiente página comprueba `pagina < totalPaginas`. Una página fuera del rango devuelve data vacío con los totales reales. Sin coincidencias hay cero páginas.

| Parámetro | Comportamiento |
| --- | --- |
| pagina | Entero desde 1. Predeterminado 1. |
| limite | De 1 a 100. Predeterminado 24. |
| buscar | Hasta 150 caracteres. Busca texto literal en título y descripción sin distinguir mayúsculas. |
| desde, hasta | Fechas de creación AAAA-MM-DD, inclusivas en UTC. Ambas son opcionales. |
| estado | Solo en administración. todas (predeterminado), publicadas, ocultas o eliminando. |

La galería pública siempre excluye las fotos ocultas y pendientes de eliminación. El panel las separa en estados distintos. Los parámetros inválidos o desconocidos devuelven 400. El orden siempre es el de la galería, con desempate por id.

- `GET /api/imagenes?buscar=mar&pagina=2&limite=12`
- `GET /api/admin/imagenes?estado=ocultas&desde=2026-01-01&hasta=2026-01-31`

Al reordenar una página filtrada conserva los valores globales de orden de las posiciones que intercambias.

### Ordenamiento múltiple

Envía PATCH /api/admin/imagenes/orden con sesión y Content-Type application/json.

```json
{"imagenes":[{"id":5,"orden":0},{"id":2,"orden":1},{"id":8,"orden":2}]}
```

Incluye todas las fotos desplazadas, también las ocultas si ocupan una posición de destino. Las posiciones son enteros desde cero y pueden tener huecos. El límite del cuerpo JSON es 20 KiB. La respuesta 200 incluye en data los pares id y orden enviados, ordenados por posición. La operación completa se guarda en una única sentencia SQL.

- 400 si la lista está vacía, hay identificadores o posiciones repetidas o los datos son inválidos.
- 404 si falta una foto o se está eliminando.
- 409 ORDER_CONFLICT si se intenta ocupar una posición de otra foto fuera del lote. Recarga el listado antes de reintentar. También se aplica a las subidas y ediciones individuales.

Ejecuta pnpm migrate antes de usar esta versión. Si existían posiciones repetidas, la migración renumera la galería desde cero conservando el orden anterior por orden e id. Revertirla quita la restricción de unicidad y conserva los nuevos números.

Ocultar conserva el archivo en Cloudinary. Quien ya conozca su URL pública podrá seguir accediendo a él.
