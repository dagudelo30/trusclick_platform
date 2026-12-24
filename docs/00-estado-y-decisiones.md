# Trusclick · Estado y decisiones

Actualizado: 24 de diciembre de 2026.

Este archivo es lo primero que lee quien retome el trabajo, sea una persona o una sesión de Claude, y lo último que se actualiza al terminar cada sesión. Si contradice a otro documento, prevalece este.

## Qué es

Trusclick Master Control Platform es una plataforma web privada para dos socios, Diego (datos y tecnología) y Andrés (comercial), que hacen dropshipping contraentrega en Colombia con Dropi. Cada semana debe proponer de tres a cinco productos para probar con pauta, con la evidencia y el riesgo a la vista, y aprender de los resultados. Colombia es el mercado; Estados Unidos es el radar de tendencias.

El plan completo, versión 0.2, está en `docs/01` a `docs/08`. La versión en página, con diagramas y wireframes, está en `docs/plan-maestro/index.html`. En el proyecto Trusclick de Claude queda además una copia del plan en su versión 0.1 (`claude/plan-maestro-fase-0.md`), anterior a las decisiones de abajo: donde difieran, vale este archivo.

## Decisiones tomadas

| Fecha | Decisión | Detalle |
|---|---|---|
| 24 dic 2026 | Nombre y logo | Trusclick. El logo del kit se usa en la plataforma sin modificar: sin recortes, filtros ni fondo transparente. |
| 24 dic 2026 | Repositorio público | Para trabajar en conjunto con sesiones de Claude. Nunca entran secretos, correos de acceso, datos capturados, selecciones semanales ni resultados de pruebas. Se puede pasar a privado en cualquier momento. |
| 24 dic 2026 | El repositorio empieza en la cuenta personal de Diego | Después se transfiere a la cuenta oficial de Trusclick. Para que el traspaso no rompa nada, ni el código ni la documentación escriben el nombre del dueño del repositorio. Tras transferir: comprobar que los secretos siguen cargados y no reutilizar el nombre en la cuenta anterior. |
| 24 dic 2026 | Claude no se conecta al repositorio | Las sesiones de Claude leen el repositorio público, preparan los cambios y entregan un paquete numerado con los archivos nuevos o cambiados. Diego los sube a GitHub. Al empezar cada sesión se comprueba que lo subido coincide con lo entregado. El detalle está en `CLAUDE.md`. |
| 24 dic 2026 | Todas las categorías | No se cierra el nicho. La captura de Dropi va por niveles: barrido completo, seguimiento diario de productos con movimiento y detalle bajo demanda (`docs/03`). |
| 24 dic 2026 | Calculadora propia | Se empieza con la fórmula unificada de `docs/02`, sección 3.10, y se mejora por pasos. La de Andrés no tiene nada que conservar. |
| 24 dic 2026 | Las diez reglas son empíricas | No hay herramienta ni cálculo detrás. Sus umbrales entran como hipótesis de partida en `config/strategies.yaml` y se recalibran con resultados. |
| 24 dic 2026 | Tres cuentas con acceso | Diego, Andrés y la cuenta de la empresa. Los correos se configuran en Cloudflare Access; no se escriben en el repositorio. |
| 24 dic 2026 | La metodología se calcula igual en Python y en pantalla | Python la usa en los procesos de datos; TypeScript, para que la calculadora y las pruebas respondan al instante. Las dos versiones pasan los mismos casos dorados. Si cambia una fórmula, cambian las dos y sus pruebas en el mismo paquete. |
| 24 dic 2026 | Redondeo convencional al peso | El medio peso sube, como en pantalla. Por eso dos valores de la tabla de referencia de `docs/02` pasaron de 25.882 a 25.883 y de 35.062 a 35.063. |
| 24 dic 2026 | Nombres de los secretos | Fijados en `docs/09-cuentas-y-secretos.md`. El código los busca por ese nombre. |
| 24 dic 2026 | Gráficas propias, sin librería, por ahora | Las series se dibujan en SVG dentro de `apps/web`. Recharts y TanStack, previstos en `docs/04`, se agregan cuando los datos reales lo pidan. Decisión de implementación de Claude, reversible. |
| 23 dic 2026 | Un Worker con archivos estáticos | En lugar de Pages más Workers. Recomendación vigente, sin objeción de los socios. |
| 23 dic 2026 | Lago en Hugging Face privado | R2 exige registrar un medio de pago; no se activa sin autorización. Recomendación vigente. |
| 23 dic 2026 | Salud, belleza y bienestar permitidas | Con compuerta regulatoria (INVIMA) y marca de riesgo. Recomendación vigente. |
| 23 dic 2026 | Anuncios de Colombia y México a mano | La API de Meta solo entrega anuncios comerciales de la Unión Europea. Captura asistida dentro de la plataforma. Recomendación vigente. |

**Pendiente de decidir:** el presupuesto semanal de pauta para pruebas (D10) y el CPA esperado por categoría. Los fija Andrés.

## Estado

**Hecho**

- Plan maestro, versión 0.2, con las fuentes verificadas el 23 de diciembre de 2026.
- Motor de la metodología en Python, con 25 casos de prueba que pasan: calculadora (CPA máximo, precio sugerido, ROAS de equilibrio), regla de matar, seguir o escalar, ventas estimadas por caída de stock, POS, DCS y evaluador de estrategias.
- Las diez estrategias y los parámetros como configuración (`config/`).
- Esquema inicial de la base, 16 tablas, validado en SQLite (`db/migrations/0001_init.sql`).
- Logo, favicons e íconos del kit copiados a `apps/web/public/`, sin modificar.
- El repositorio está en GitHub, público, con el nombre `trusclick_platform`. Lo subió Diego el 24 de diciembre; su contenido se comparó archivo por archivo con el original.
- Aplicación web en `apps/web` (React, TypeScript, Tailwind, Vite): los doce módulos navegables en computador y en celular, el logo, los cuatro filtros globales y datos sintéticos rotulados. Corre en el computador de quien la abra; todavía no está publicada.
  - Funcionan de verdad, con las fórmulas de `docs/02`: Profit Calculator, la regla de matar, seguir o escalar de Product Testing, y el POS, el DCS y las estrategias de cada ficha de producto.
  - Settings muestra las diez estrategias y los parámetros tal como están en `config/`, solo para leer.
  - La aplicación tiene 17 casos de prueba. Doce son la metodología, con los mismos valores esperados que en Python.
- Integración continua: metodología en Python, aplicación web (tipos, pruebas y compilación), configuración de la web al día y migraciones, en cada cambio.

**Construido distinto de lo planeado, a propósito**

- Los datos de la aplicación son sintéticos y viven en `apps/web/src/data/sinteticos.ts`. Nada se guarda: el formulario de captura de Competitor Intelligence dura lo que dura la pestaña.
- En celular las tablas se desplazan de lado; todavía no se convierten en listas, como dice `docs/05`.
- Solo hay tema claro.
- Colores ajustados para que el texto se lea: los tonos exactos están en `docs/05`, sección 6.4, y en `apps/web/src/index.css`.

**No empezado**

- API en el Worker, Cloudflare Access y despliegue. Hasta entonces nadie entra a la plataforma por internet.
- Conectores de datos. Ninguno está escrito todavía.

## Bloqueos

| Bloqueo | Quién lo destraba | Cómo |
|---|---|---|
| No hay token de Dropi | Diego | En Dropi, Mis integraciones → Agregar: nombre de la tienda, tipo propio o API, guardar; el token aparece en pantalla. El primer intento pidió una tienda y no terminó. Si ese tipo no existe o falla, pedir a soporte de Dropi un token para integración privada. Sin token no empieza la captura diaria, y esa historia no se recupera. |
| No hay aplicación de Mercado Libre | Diego | Crearla en el portal de desarrolladores de Mercado Libre Colombia y guardar sus credenciales en GitHub Secrets. |
| No hay cuenta de Cloudflare | Diego | Crearla a nombre de la cuenta de la empresa. Si Cloudflare pide un medio de pago para activar Access, decidir entre registrarlo o usar el plan B (inicio de sesión con GitHub). |

## Próximos pasos, en orden

1. En la configuración de GitHub de Diego, activar la privacidad del correo: el primer cambio dejó su correo personal visible en el historial público, y cada subida manual lo repite.
2. Los socios recorren la aplicación en su computador y anotan ajustes (F1-13). Cómo abrirla está en el `README.md`.
3. Diego abre las cuentas y guarda los secretos de `docs/09-cuentas-y-secretos.md`. Primero el token de Dropi.
4. Escribir el conector de Dropi contra un simulador y encenderlo cuando haya token (F1-9, F1-11). Va antes que el despliegue porque la historia de stock no se recupera.
5. Escribir la API del Worker con validación de la sesión de Access y desplegar (F1-6 a F1-8). Necesita la cuenta de Cloudflare.
6. Conector de tendencias de Mercado Libre (F1-10).

## Reglas que no se negocian

- Ningún secreto, correo de acceso ni dato del negocio entra al repositorio.
- «Ventas» sin apellido son pedidos propios. Lo que sale de la caída de stock es «ventas estimadas», siempre con su etiqueta.
- Un dato faltante nunca se trata como cero. Un producto sin evidencia suficiente no se recomienda.
- Sin scraping autenticado ni rotación de sesiones. Solo API con token propio, descargas oficiales, captura manual o proveedores de pago autorizados.
- No se contrata ningún servicio de pago sin autorización de los socios.
- Toda cifra sintética se rotula como sintética.
- Cada cambio de umbral o de peso queda en el historial, con su motivo.

## Bitácora

- **23 dic 2026.** Lectura de los ocho documentos de partida, verificación de fuentes e infraestructura, plan maestro 0.1.
- **24 dic 2026.** Decisiones de los socios incorporadas (plan 0.2). Repositorio inicial armado: documentación, configuración, motor de la metodología con pruebas y esquema de la base. Diego lo subió a GitHub en su cuenta personal; se transferirá después a la cuenta oficial de Trusclick. Revisado contra el original: completo y sin archivos sobrantes.
- **24 dic 2026, paquete de cambios 01.** Este documento y `CLAUDE.md` con el modo de trabajo acordado; nombre del repositorio corregido en `docs/04` y en la página del plan.
- **24 dic 2026, paquete de cambios 02.** Aplicación web con los doce módulos, el logo y datos sintéticos rotulados; metodología en TypeScript con sus pruebas; exportador de `config/` a la web; integración continua para la web; `docs/09` con cuentas y nombres de secretos; redondeo convencional en dos valores de referencia; el plan ya no pide conectar GitHub a Claude; `.gitignore` corregido para que no oculte `apps/web/src/data/`. Probado sobre una copia limpia de lo publicado: 25 casos en Python, 17 en la aplicación, tipos, compilación y migraciones.
