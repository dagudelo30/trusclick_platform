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
| 24 dic 2026 | Todas las categorías | No se cierra el nicho. La captura de Dropi va por niveles: barrido completo, seguimiento diario de productos con movimiento y detalle bajo demanda (`docs/03`). |
| 24 dic 2026 | Calculadora propia | Se empieza con la fórmula unificada de `docs/02`, sección 3.10, y se mejora por pasos. La de Andrés no tiene nada que conservar. |
| 24 dic 2026 | Las diez reglas son empíricas | No hay herramienta ni cálculo detrás. Sus umbrales entran como hipótesis de partida en `config/strategies.yaml` y se recalibran con resultados. |
| 24 dic 2026 | Tres cuentas con acceso | Diego, Andrés y la cuenta de la empresa. Los correos se configuran en Cloudflare Access; no se escriben en el repositorio. |
| 23 dic 2026 | Un Worker con archivos estáticos | En lugar de Pages más Workers. Recomendación vigente, sin objeción de los socios. |
| 23 dic 2026 | Lago en Hugging Face privado | R2 exige registrar un medio de pago; no se activa sin autorización. Recomendación vigente. |
| 23 dic 2026 | Salud, belleza y bienestar permitidas | Con compuerta regulatoria (INVIMA) y marca de riesgo. Recomendación vigente. |
| 23 dic 2026 | Anuncios de Colombia y México a mano | La API de Meta solo entrega anuncios comerciales de la Unión Europea. Captura asistida dentro de la plataforma. Recomendación vigente. |

**Pendiente de decidir:** el presupuesto semanal de pauta para pruebas (D10) y el CPA esperado por categoría. Los fija Andrés.

## Estado

**Hecho**

- Plan maestro, versión 0.2, con las fuentes verificadas el 23 de diciembre de 2026.
- Motor de la metodología en Python, con 24 casos de prueba que pasan: calculadora (CPA máximo, precio sugerido, ROAS de equilibrio), regla de matar, seguir o escalar, ventas estimadas por caída de stock, POS, DCS y evaluador de estrategias.
- Las diez estrategias y los parámetros como configuración (`config/`).
- Esquema inicial de la base, 16 tablas, validado en SQLite (`db/migrations/0001_init.sql`).
- Logo, favicons e íconos del kit copiados a `apps/web/public/`, sin modificar.
- Integración continua: pruebas, estilo y migraciones en cada cambio.

**No empezado**

- Aplicación web (React, TypeScript, Tailwind) con los doce módulos y datos sintéticos.
- API en el Worker, Cloudflare Access y despliegue.
- Conectores de datos. Ninguno está escrito todavía.

## Bloqueos

| Bloqueo | Quién lo destraba | Cómo |
|---|---|---|
| El repositorio no existe en GitHub y Claude no tiene una cuenta de GitHub enlazada | Diego | Conectar GitHub en la configuración de Claude y crear el repositorio público `trusclick-platform`, idealmente en una organización a nombre de la cuenta de la empresa. |
| No hay token de Dropi | Diego | En Dropi, Mis integraciones → Agregar: nombre de la tienda, tipo propio o API, guardar; el token aparece en pantalla. El primer intento pidió una tienda y no terminó. Si ese tipo no existe o falla, pedir a soporte de Dropi un token para integración privada. Sin token no empieza la captura diaria, y esa historia no se recupera. |
| No hay aplicación de Mercado Libre | Diego | Crearla en el portal de desarrolladores de Mercado Libre Colombia y guardar sus credenciales en GitHub Secrets. |
| No hay cuenta de Cloudflare | Diego | Crearla a nombre de la cuenta de la empresa. Si Cloudflare pide un medio de pago para activar Access, decidir entre registrarlo o usar el plan B (inicio de sesión con GitHub). |

## Próximos pasos, en orden

1. Subir este repositorio a GitHub en cuanto exista y esté conectado.
2. Construir el sistema visual y el cascarón de la aplicación con los doce módulos y datos sintéticos rotulados (tareas F1-2 a F1-4 de `docs/06`).
3. Escribir la API del Worker con validación de la sesión de Access y desplegar (F1-5 a F1-8).
4. Escribir el conector de Dropi contra un simulador y encenderlo cuando haya token (F1-9, F1-11).
5. Conector de tendencias de Mercado Libre (F1-10).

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
- **24 dic 2026.** Decisiones de los socios incorporadas (plan 0.2). Repositorio inicial armado en local: documentación, configuración, motor de la metodología con pruebas y esquema de la base. Falta subirlo a GitHub.
