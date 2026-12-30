"""Copia config/*.yaml a un JSON que la aplicación web puede importar.

La fuente de verdad son los YAML. El JSON se genera, no se edita a mano:

    python -m trusclick.exportar_config            # escribe el archivo
    python -m trusclick.exportar_config --check    # falla si está desactualizado
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import yaml

RAIZ = Path(__file__).resolve().parents[2]
DESTINO = RAIZ / "apps" / "web" / "src" / "data" / "config.generated.json"


def generar() -> str:
    def leer(nombre: str) -> dict:
        return yaml.safe_load((RAIZ / "config" / nombre).read_text(encoding="utf-8"))

    datos = {
        "aviso": "Archivo generado desde config/*.yaml. No editar: correr python -m trusclick.exportar_config",
        "parametros": leer("parameters.yaml"),
        "estrategias": leer("strategies.yaml")["estrategias"],
        "categorias": leer("categories.yaml"),
        "seleccion_diaria": leer("seleccion_diaria.yaml"),
        "exploracion": leer("exploracion.yaml"),
        "imagenes": leer("imagenes.yaml"),
        "dropi": leer("dropi.yaml"),
        "anuncios": leer("anuncios.yaml"),
        "pagos": leer("pagos.yaml"),
    }
    return json.dumps(datos, ensure_ascii=False, indent=2) + "\n"


def main() -> None:
    contenido = generar()
    if "--check" in sys.argv:
        if not DESTINO.exists() or DESTINO.read_text(encoding="utf-8") != contenido:
            raise SystemExit(f"{DESTINO.relative_to(RAIZ)} está desactualizado: corre python -m trusclick.exportar_config")
        print("configuración de la web al día")
        return
    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    DESTINO.write_text(contenido, encoding="utf-8")
    print(f"escrito {DESTINO.relative_to(RAIZ)}")


if __name__ == "__main__":
    main()
