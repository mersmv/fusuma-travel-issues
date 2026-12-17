# Nomadia Travel · Mesa de soporte

**[Abrir la demo en Vercel](https://fusuma-travel-issues.vercel.app)** · [Cuentas](#cuentas-de-demostración) · [Decisiones](#cómo-llegué-a-esta-solución) · [Instalación](#arranque-local) · [Pruebas](#verificación)

Para construir la mesa de soporte de Nomadia, empecé por separar dos decisiones. La primera era entender qué necesitaba cada cliente. La segunda era decidir a quién le tocaba atenderlo. Usé Gemini para proponer una categoría y guardé en Supabase la relación entre cada categoría y su responsable. Así, si cambia el equipo, puedo actualizar el reparto sin volver a procesar los correos.

## Cómo llegué a esta solución

### Empecé con un correo

Antes de conectar Supabase, probé la lectura del JSON y la salida del modelo por separado. Elegí un modelo generativo porque necesitaba justificar cada decisión con detalles del correo. Pasé de Gemini 3.1 Flash-Lite a **Gemini 2.5 Flash-Lite** porque entraba en el crédito disponible de Vercel AI Gateway.

El [prompt](lib/server/clasificar.mts) define los cuatro equipos y plantea una pregunta. **¿Quién puede resolver el primer obstáculo del cliente?** Envío el asunto y el cuerpo como datos separados de las instrucciones. Vercel AI SDK solicita una respuesta estructurada y Zod la valida al recibirla.

| Campo validado con Zod | Criterio |
| --- | --- |
| `categoria` | Uno de los cuatro nombres del [catálogo](lib/catalogo.ts) |
| `confianza` | Número entre 0 y 1 que expresa la claridad del reparto |
| `motivo` | Justificación en español de hasta 300 caracteres |
| `resumen` | Una línea de hasta 140 caracteres con el problema y la acción solicitada |

Generar el resumen junto con la categoría ahorra una segunda llamada. El resumen permite leer la tarjeta de un vistazo y el motivo explica el reparto. Si Gemini falla, el correo ya está guardado y se puede reintentar desde **Sin clasificar**.

### Seis correos, seis veces 0,90

Las categorías parecían razonables, pero la misma puntuación en los seis primeros casos me ayudaba poco a priorizar. Ajusté el prompt para comparar la categoría elegida con la alternativa más plausible y señalar qué información faltaba. Después probé cinco correos ambiguos. Tres recibieron **0,75**.

Por eso incluí el límite exacto. Con una confianza **igual o inferior al 75 %**, el ticket llega al responsable y también aparece en **Por revisar**. Así la revisión puede hacerse mientras el equipo atiende al cliente. Es un umbral provisional. Un 0,90 no garantiza un 90 % de aciertos.

### Por qué guardo la primera propuesta de la IA

En el correo **`MAIL-037`**, un hotel pedía cobrar otra vez una habitación ya pagada. Gemini propuso **Facturación y pagos**. Al leer que los viajeros estaban esperando en recepción, cambié el ticket de Marc a Irene, de **Incidencias en destino**. Lo primero era llamar al hotel.

Volver a clasificar podía deshacer mi corrección y borrar la propuesta que quería evaluar. Ahora **Pedir segunda opinión** muestra una recomendación temporal. Confirmar o corregir cierra la revisión y conserva la primera propuesta.

La [evaluación](lib/evaluacion.ts) compara esa propuesta con la categoría vigente y separa altas manuales y correos importados. Solo cuenta aciertos y correcciones en tickets revisados con propuesta. Esa muestra concentra casos difíciles, así que no permite estimar la precisión global.

### Uso de asistentes de IA

Organicé el proyecto por fases y decidí qué probar y qué cambiar en cada una. Usé **Cursor** como asistente de código en el editor. Con **Codex** abordé tareas que requerían trabajar entre el código, la terminal y los servicios del proyecto, como revisar las migraciones de Supabase, medir los tiempos de carga y desplegar en Vercel. También me apoyé en Codex para preparar pruebas y redactar este README.

Combiné pruebas manuales y automáticas. Yo creé un ticket desde administración, revisé correos ambiguos y probé qué ocurría al confirmar o corregir una categoría. A Codex le pedí que comprobara el acceso con las cinco cuentas y que verificara en Supabase que un responsable podía mover sus propios tickets, pero no los de otro equipo.

### Cómo diseñé la mesa de soporte

Dirigí el diseño desde el primer prompt. Al probar la primera versión, me costaba distinguir las zonas de trabajo porque casi todo era blanco. Pedí más contraste y una forma clara de reconocer qué se podía pulsar. Usé la skill [unslop-ui](https://github.com/felipebasurto/unslop-ui) para revisar la interfaz y fui ajustando el resultado al probarlo con los correos de la demo.

Dejé el **Kanban como vista inicial** porque lo primero que quería ver era qué seguía en curso y qué dependía del cliente. Para buscar un correo o clasificar pendientes en lotes de cinco, conservé la lista. Con [Tailwind CSS y estilos compartidos](app/globals.css) unifiqué la tipografía DM Sans, el menú azul oscuro y el violeta de las acciones principales. También simplifiqué el selector de estado y quité los subrayados que aparecían al pasar el cursor sobre toda la tarjeta.

### Cómo repartí el trabajo entre React y Next.js

Con **Next.js 16 y App Router** cargo los datos de cada vista en el servidor. Las acciones de servidor comprueban los permisos antes de guardar cambios y mantienen la clave de Gemini fuera del navegador. Usé **TypeScript en modo estricto** para compartir los tipos de tickets, estados y roles entre las vistas.

Con **React 19** reutilicé el [mismo tablero](componentes/tablero-interactivo.tsx) en administración y en las cuentas de los responsables. Usé `dnd-kit` para arrastrar tarjetas y dejé el selector como alternativa en móvil y con teclado. Con `useOptimistic`, la tarjeta cambia de columna mientras Supabase confirma el movimiento. Si alguien editó antes el ticket, la aplicación avisa del conflicto.

### Qué cambié al medir la navegación

Al probar la navegación detecté que Vercel ejecutaba las consultas en Virginia y Supabase estaba en Irlanda. Moví las funciones a [Dublín](vercel.json), paralelicé lecturas y mantuve la conexión de avisos entre páginas. En dos recorridos de prueba, la respuesta HTTP media de la segunda página pasó de **955 a 227 ms**.

## Cómo se protege y actualiza la mesa

- **Identidad.** Supabase Auth mantiene la sesión en cookies HttpOnly. Las acciones de servidor verifican al usuario. Las políticas de acceso por fila (RLS) y los triggers de Postgres limitan las operaciones incluso al consultar la base directamente.
- **Reparto.** `profiles` guarda la identidad y el rol. El responsable se obtiene de `categories.responsable_id`. Así, cambiar una categoría de manos transfiere todos sus tickets, incluidos los resueltos, sin duplicar la asignación en cada fila. Un responsable puede tener varias categorías o ninguna.
- **Trazabilidad.** `tickets` conserva la propuesta inicial y la decisión vigente. Los triggers guardan autor, fecha y cambio en `ticket_events`. Los responsables solo pueden mover tickets de sus categorías. Administración también importa, crea, revisa y reasigna. Ningún rol de la aplicación puede borrar tickets.
- **Consumo.** Una tabla privada auxiliar registra identificadores y fechas para admitir hasta 20 solicitudes de clasificación por minuto y cuenta, con 75 segundos entre solicitudes del mismo ticket. La aplicación reintenta una vez tras dos segundos ante errores HTTP 429, 502, 503 o 504. Al alcanzar la cuota se pausa el lote.
- **Consultas.** `consultar_mesa` aplica los permisos de la sesión, filtros y contadores. Las listas muestran ocho filas por página y el tablero incluye todas las tarjetas clasificadas que cumplen los filtros. La búsqueda abarca el cuerpo del correo sin descargarlo en las listas.
- **Edición simultánea.** Al guardar un estado o una categoría se compara `updated_at` con la versión que se mostró al usuario. Si cambió, se descarta la escritura y se pide revisar la versión vigente.
- **Tiempo real.** Supabase Realtime Broadcast envía avisos privados a administración y a los responsables afectados. La [ruta de avisos](app/avisos/route.ts) transmite señales al navegador mediante Server-Sent Events. React agrupa avisos durante 300 ms, conserva los filtros y aplaza las actualizaciones de pestañas ocultas. Si se pierde la conexión, la pestaña visible consulta cada 30 segundos mientras intenta reconectar.

## Cuentas de demostración

Estas cuentas son exclusivas de la demostración. Comparten los mismos datos de prueba. Los cambios se guardan en Supabase y las consultas a Gemini consumen cuota.

| Persona | Correo | Contraseña | Acceso inicial |
| --- | --- | --- | --- |
| Mercedes Sierra | mercedes@nomadia.example.com | `7ae078c8-fc39-49f6-abb2-8a5353850ee7` | Administración |
| Lucía Ferrer | lucia@nomadia.example.com | `38e947d1-7e05-46e6-a3cf-2e6e782700ce` | Reservas y modificaciones |
| Marc Oliver | marc@nomadia.example.com | `5ecbe0f3-e1ba-44b8-93c4-e0e72b2a9bf9` | Facturación y pagos |
| Irene Salas | irene@nomadia.example.com | `271fb666-34ca-4067-97b8-b229a8fd2ee4` | Incidencias en destino |
| Dani Pons | dani@nomadia.example.com | `2a31d99b-b938-4410-84ee-5598aaa648ca` | Acceso y soporte técnico |

Para comprobar la actualización en tiempo real, abre una sesión con Mercedes y otra con Irene en una ventana privada. Mueve una tarjeta en el tablero de Irene y comprueba el cambio en la sesión de Mercedes.

## Arranque local

**Next.js 16 · React 19 · TypeScript estricto · Tailwind CSS · Supabase · Vercel AI SDK**

Probado con Node.js 24 y npm 11. Desde la raíz del repositorio ejecuta `npm ci`, copia [.env.example](.env.example) en `.env.local` y completa estas variables.

| Variable | Uso |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave publicable del mismo proyecto |
| `AI_GATEWAY_API_KEY` | Clave privada de Vercel AI Gateway para clasificar y resumir desde el servidor |

Con Supabase configurado, ejecuta `npm run dev` y abre [localhost:3000](http://localhost:3000). Para probar la compilación de producción, usa `npm run build` y después `npm start`. Sin la clave de IA puedes consultar y mover tickets existentes. La aplicación usa la sesión de cada usuario y prescinde de la clave de servicio.

Si partes de una base de datos vacía, consulta [cómo configurar Supabase](#configurar-supabase-desde-cero).

## Verificación

| Comando | Cobertura |
| --- | --- |
| `npm test` | Esquema, asignación, umbral, evaluación, validaciones y reintentos sin llamadas al modelo |
| `npm run typecheck` | Comprobación estricta de TypeScript |
| `npm run build` | Compilación de producción |
| `npm run test:auth` | Acceso de las cinco cuentas, visibilidad, contadores y permisos de IA |
| `npm run test:rutas` | Inicio de sesión, rutas protegidas, detalle y conexión al canal privado |

Las dos últimas pruebas requieren Supabase y un archivo local `.env.cuentas.local` con un array JSON de cinco objetos, cada uno con `codigo`, `email` y `password`. El código es la parte del correo anterior a la arroba. Para probar las rutas, compila primero, importa al menos un ticket y deja libre el puerto 3347. Las pruebas de integración inician sesiones reales.

## Qué probaría con más tiempo

Para correos con varias peticiones o dos equipos igualmente plausibles, usaría [Claude Haiku 5.5](https://platform.claude.com/docs/en/models/overview) como segunda opinión. Mantendría Gemini para el flujo habitual. Antes de automatizar esa segunda consulta, compararía ambos modelos con los mismos correos etiquetados por personas y mediría cuántos errores evita, cuánto tarda y cuánto cuesta. Si discrepan, dejaría la decisión en manos de administración.

La demo trabaja con el lote proporcionado y altas manuales. Quedan fuera la conexión a un buzón real y el envío de respuestas.

## Configurar Supabase desde cero

Sigue estos pasos solo si quieres montar tu propia copia de la demo en un proyecto vacío.

1. Ejecuta los nueve archivos de [supabase/migrations](supabase/migrations) en orden de nombre, una sola vez. Incluyen el esquema, permisos, historial, avisos privados, control de solicitudes de IA y consultas del tablero.
2. Crea y confirma en Supabase Auth las cinco cuentas de la tabla anterior con contraseñas propias. Completa estas altas después de todas las migraciones, que incluyen un cambio histórico de identificador de administración.
3. Ejecuta el siguiente bloque en el editor SQL del proyecto vacío. Vincula cada perfil con su usuario de Auth. Si falta alguna cuenta, se cancela la inicialización.

```sql
begin;
do $$
begin
  insert into public.profiles (id, codigo, nombre, rol)
  select u.id, p.codigo, p.nombre, p.rol
  from (values
    ('mercedes', 'Mercedes Sierra', 'administrador'),
    ('lucia', 'Lucía Ferrer', 'responsable'),
    ('marc', 'Marc Oliver', 'responsable'),
    ('irene', 'Irene Salas', 'responsable'),
    ('dani', 'Dani Pons', 'responsable')
  ) as p(codigo, nombre, rol)
  join auth.users u on u.email = p.codigo || '@nomadia.example.com';
  if (select count(*) from public.profiles) <> 5 then
    raise exception 'Comprueba las cinco cuentas en Auth';
  end if;
end $$;

insert into public.categories (id, nombre, responsable_id)
select c.id, c.nombre, p.id
from (values
  ('reservas', 'Reservas y modificaciones', 'lucia'),
  ('facturacion', 'Facturación y pagos', 'marc'),
  ('destino', 'Incidencias en destino', 'irene'),
  ('acceso', 'Acceso y soporte técnico', 'dani')
) as c(id, nombre, codigo)
join public.profiles p on p.codigo = c.codigo;
commit;
```

4. Inicia sesión con Mercedes y pulsa **Importar**. Los 50 correos ficticios de [emails.json](emails.json) se identifican por `external_id`. Repetir la importación omite los existentes.
5. En **Sin clasificar**, procesa los pendientes en lotes de hasta cinco. Comprueba las categorías y revisa los casos dudosos. Una ejecución nueva puede producir propuestas distintas de las de la demo.

Para completar resúmenes de instalaciones anteriores, ejecuta `node --env-file=.env.local --experimental-strip-types scripts/resumir.mts` con las cuentas locales. El [script](scripts/resumir.mts) procesa hasta seis tickets por lote y solo rellena resúmenes ausentes.
