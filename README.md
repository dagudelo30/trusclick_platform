# Trusclick Master Control Platform

Plataforma privada de inteligencia comercial para e-commerce y dropshipping contraentrega en Colombia, con Estados Unidos como radar de tendencias. Cada semana propone de tres a cinco productos para probar, con su evidencia, su rentabilidad esperada y su riesgo, y aprende de los resultados.

**Estado:** Fase 1 en curso. Hay plan, configuración, motor de la metodología con pruebas, esquema de la base, la aplicación web con los doce módulos sobre datos sintéticos rotulados y el Worker que la publica en Cloudflare, cerrada por defecto. La calculadora de precios ya funciona con cifras propias. Cada mañana trae el catálogo de Dropi por DropKiller y propone cinco productos; al lado muestra lo que se mueve en seis países. De un producto elegido hace la página de venta, la publica en una tienda pública aparte, recibe los pedidos contra entrega y crea la orden en Dropi cuando un socio lo confirma. También arma la campaña de Meta, en pausa, y cada mañana dice si conviene seguirla.

## Qué hay

```text
├─ apps/web/             la aplicación: React, TypeScript, Tailwind, Vite
│  ├─ public/            logo, favicons e íconos del kit de marca, sin modificar
│  └─ src/
│     ├─ modules/        una pantalla por módulo
│     ├─ components/     piezas compartidas: tablas, puntajes, etiquetas de evidencia, gráficas
│     ├─ lib/            la metodología en TypeScript, con sus pruebas
│     └─ data/           datos sintéticos y la configuración generada desde config/
├─ apps/api/             el Worker de Cloudflare: decide quién entra, sirve la web y la API
│  ├─ src/               reglas de acceso, rutas y sus pruebas; tienda/ es el Worker público
│  ├─ scripts/           el despliegue: base de datos, migraciones y publicación
│  ├─ wrangler.json      configuración de la plataforma
│  └─ wrangler.tienda.json  configuración de la tienda pública
├─ config/
│  ├─ strategies.yaml    las diez estrategias de selección, con sus umbrales
│  ├─ parameters.yaml    pesos del POS y del DCS, supuestos de la calculadora, regla de pruebas
│  ├─ seleccion_diaria.yaml  qué se revisa cada mañana y cómo se escogen los cinco
│  ├─ exploracion.yaml   qué países se miran en «Qué se mueve» y cuántos productos de cada uno
│  ├─ dropi.yaml         ciudades en que se cotiza el envío
│  ├─ anuncios.yaml      cómo se arman las campañas de Meta, el tope diario y lo que se apaga
│  ├─ pagos.yaml         pago adelantado: descuento permitido y lo que cobra Whop
│  ├─ imagenes.yaml      modelos de fotos y textos, tamaños, packs y escenas
│  └─ categories.yaml    grupos de categoría y reglas regulatorias
├─ db/
│  ├─ migrations/        esquema de la base de la plataforma, en SQL numerado
│  ├─ tienda/            esquema de la base de la tienda pública
│  └─ check_migrations.py
├─ pipelines/
│  ├─ trusclick/         calculadora, decisión de pruebas, ventas estimadas, puntajes, estrategias, exportador de config/
│  └─ tests/             casos dorados: lo que dice la metodología, comprobado
├─ docs/                 plan maestro, metodología, fuentes, arquitectura, diseño, backlog, presupuesto
├─ .github/workflows/    integración continua y despliegue
└─ CLAUDE.md             contexto para continuar el trabajo con cualquier sesión de Claude
```

Lo que falta y en qué orden se construye está en [`docs/06-roadmap-y-backlog.md`](docs/06-roadmap-y-backlog.md). La estructura completa prevista está en [`docs/04-arquitectura-y-modelo-de-datos.md`](docs/04-arquitectura-y-modelo-de-datos.md), sección 9.

## Abrir la aplicación en su computador

Hace falta [Node.js](https://nodejs.org) 22 o superior. Con el repositorio descargado:

```bash
cd apps/web
npm ci            # una vez: instala lo necesario
npm run dev       # deja la aplicación en http://localhost:5173
```

Todo lo que se ve son datos sintéticos, y así lo dice la etiqueta naranja del encabezado. Nada se guarda ni sale del computador.

## Probar que todo funciona

```bash
pip install -e "pipelines[dev]"
pytest pipelines                              # 26 casos de la metodología
ruff check pipelines
python -m trusclick.exportar_config --check   # la web usa la misma configuración que config/
python db/check_migrations.py                 # 32 tablas en la base de la plataforma y 5 en la de la tienda

cd apps/web
npm run typecheck
npm test                                      # 99 casos: la metodología en pantalla da lo mismo que en Python
npm run build

cd ../api
npm ci
npm run typecheck
npm test                                      # 191 casos: quién entra, rutas, conexión con DropKiller y Dropi, captura diaria, países, imágenes, decisiones, tienda, pedidos, campañas, cobros y despliegue
npm run empaquetar                            # arma los dos Workers sin publicarlos
```

## Publicación

La plataforma se publica sola en Cloudflare cuando cambia la rama principal. El inicio de sesión lo hace Cloudflare Access, con un código al correo, y el costo es cero. Cómo funciona, cómo se abre para las tres cuentas y qué hacer si falla: [`docs/10-despliegue-y-acceso.md`](docs/10-despliegue-y-acceso.md).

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
| [`docs/09-cuentas-y-secretos.md`](docs/09-cuentas-y-secretos.md) | Qué cuentas hacen falta y con qué nombre se guarda cada secreto |
| [`docs/10-despliegue-y-acceso.md`](docs/10-despliegue-y-acceso.md) | Cómo se publica, cómo se abre el acceso y qué hacer cuando falla |
| [`docs/11-como-se-escogen-los-productos.md`](docs/11-como-se-escogen-los-productos.md) | **La selección explicada desde cero**, para quien nunca ha trabajado en comercio electrónico |
| [`docs/12-imagenes-con-chatgpt.md`](docs/12-imagenes-con-chatgpt.md) | Usar la suscripción de ChatGPT para las imágenes: conectarla, costos y fallas |
| [`docs/plan-maestro/index.html`](docs/plan-maestro/index.html) | El plan en una sola página, con diagramas y wireframes |

## Este repositorio es público

El código y la metodología están a la vista. Lo que nunca debe entrar aquí:

- Secretos, tokens y contraseñas. Van en GitHub Secrets y en los secretos del Worker.
- Correos de quienes tienen acceso. Van en la política de Cloudflare Access y en el secreto `ALLOWED_EMAILS`.
- Datos capturados, selecciones semanales y resultados de pruebas. Viven en el lago de datos y en la base.

Todos los derechos reservados. Publicar el código no concede licencia para usarlo.
