# Trusclick Master Control Platform

Plataforma privada de inteligencia comercial para e-commerce y dropshipping contraentrega en Colombia, con Estados Unidos como radar de tendencias. Cada semana propone de tres a cinco productos para probar, con su evidencia, su rentabilidad esperada y su riesgo, y aprende de los resultados.

**Estado:** Fase 1 en preparación. Hay plan, configuración, motor de la metodología con pruebas y esquema de la base. Todavía no hay aplicación web ni conectores. El detalle está en [`docs/00-estado-y-decisiones.md`](docs/00-estado-y-decisiones.md).

## Qué hay

```text
├─ apps/web/public/      logo, favicons e íconos del kit de marca, sin modificar
├─ config/
│  ├─ strategies.yaml    las diez estrategias de selección, con sus umbrales
│  ├─ parameters.yaml    pesos del POS y del DCS, supuestos de la calculadora, regla de pruebas
│  └─ categories.yaml    grupos de categoría y reglas regulatorias
├─ db/
│  ├─ migrations/        esquema de Cloudflare D1, en SQL numerado
│  └─ check_migrations.py
├─ pipelines/
│  ├─ trusclick/         calculadora, decisión de pruebas, ventas estimadas, puntajes, estrategias
│  └─ tests/             casos dorados: lo que dice la metodología, comprobado
├─ docs/                 plan maestro, metodología, fuentes, arquitectura, diseño, backlog, presupuesto
├─ .github/workflows/    integración continua
└─ CLAUDE.md             contexto para continuar el trabajo con cualquier sesión de Claude
```

Lo que falta y en qué orden se construye está en [`docs/06-roadmap-y-backlog.md`](docs/06-roadmap-y-backlog.md). La estructura completa prevista está en [`docs/04-arquitectura-y-modelo-de-datos.md`](docs/04-arquitectura-y-modelo-de-datos.md), sección 9.

## Probar que todo funciona

```bash
pip install -e "pipelines[dev]"
pytest pipelines                  # 24 casos de la metodología
ruff check pipelines
python db/check_migrations.py     # 16 tablas en una base vacía
```

## Documentación

| Archivo | Contenido |
|---|---|
| [`docs/00-estado-y-decisiones.md`](docs/00-estado-y-decisiones.md) | Qué está hecho, qué está bloqueado, qué sigue. Se lee primero. |
| [`docs/01-plan-maestro.md`](docs/01-plan-maestro.md) | Resumen, consolidación de los documentos de partida, riesgos |
| [`docs/02-metodologia-de-seleccion.md`](docs/02-metodologia-de-seleccion.md) | Compuertas, estrategias, POS, DCS, calculadora, pruebas, validación |
| [`docs/03-fuentes-variables-e-indicadores.md`](docs/03-fuentes-variables-e-indicadores.md) | Estado verificado de cada fuente y contrato de los conectores |
| [`docs/04-arquitectura-y-modelo-de-datos.md`](docs/04-arquitectura-y-modelo-de-datos.md) | Stack, flujo de datos, tablas, API, seguridad, estructura del repositorio |
| [`docs/05-diseno-visual-y-wireframes.md`](docs/05-diseno-visual-y-wireframes.md) | Paleta, tipografía, mapa de módulos |
| [`docs/06-roadmap-y-backlog.md`](docs/06-roadmap-y-backlog.md) | Fases, tareas, responsables y criterios de aceptación |
| [`docs/07-presupuesto-y-escalamiento.md`](docs/07-presupuesto-y-escalamiento.md) | Costos y cuándo tendría sentido pagar por algo |
| [`docs/08-referencias.md`](docs/08-referencias.md) | Fuentes consultadas |
| [`docs/plan-maestro/index.html`](docs/plan-maestro/index.html) | El plan en una sola página, con diagramas y wireframes |

## Este repositorio es público

El código y la metodología están a la vista. Lo que nunca debe entrar aquí:

- Secretos, tokens y contraseñas. Van en GitHub Secrets y en los secretos del Worker.
- Correos de quienes tienen acceso. Se configuran en Cloudflare Access.
- Datos capturados, selecciones semanales y resultados de pruebas. Viven en el lago de datos y en la base.

Todos los derechos reservados. Publicar el código no concede licencia para usarlo.
