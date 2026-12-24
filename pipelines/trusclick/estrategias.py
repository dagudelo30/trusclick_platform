"""Evalúa las estrategias de config/strategies.yaml sobre los indicadores de un concepto.

Cada estrategia es una lista de condiciones. Si falta un indicador que la estrategia
necesita, el resultado es «sin datos», no «no califica»: un dato faltante nunca se
trata como cero.
"""
from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

CALIFICA = "califica"
NO_CALIFICA = "no_califica"
SIN_DATOS = "sin_datos"

OPERADORES = {
    ">=": lambda v, x: v >= x,
    "<=": lambda v, x: v <= x,
    ">": lambda v, x: v > x,
    "<": lambda v, x: v < x,
    "==": lambda v, x: v == x,
    "entre": lambda v, x: x[0] <= v <= x[1],
    "en": lambda v, x: v in x,
    "no_en": lambda v, x: v not in x,
}


@dataclass(frozen=True)
class Resultado:
    estrategia: int
    nombre: str
    estado: str
    incumplidas: list[str] = field(default_factory=list)
    faltantes: list[str] = field(default_factory=list)


def cargar(ruta: str | Path) -> list[dict[str, Any]]:
    """Lee y valida el archivo de estrategias."""
    estrategias = yaml.safe_load(Path(ruta).read_text(encoding="utf-8"))["estrategias"]
    for e in estrategias:
        for c in e["condiciones"]:
            if c["op"] not in OPERADORES:
                raise ValueError(f"estrategia {e['id']}: operador desconocido {c['op']!r}")
    return estrategias


def evaluar(estrategia: Mapping[str, Any], indicadores: Mapping[str, Any]) -> Resultado:
    """Aplica una estrategia a los indicadores de un concepto."""
    incumplidas, faltantes = [], []
    for c in estrategia["condiciones"]:
        valor = indicadores.get(c["indicador"])
        if valor is None:
            faltantes.append(c["indicador"])
        elif not OPERADORES[c["op"]](valor, c["valor"]):
            incumplidas.append(f"{c['indicador']} {c['op']} {c['valor']}")
    estado = NO_CALIFICA if incumplidas else SIN_DATOS if faltantes else CALIFICA
    return Resultado(estrategia["id"], estrategia["nombre"], estado, incumplidas, faltantes)


def evaluar_todas(estrategias: list[Mapping[str, Any]], indicadores: Mapping[str, Any]) -> list[Resultado]:
    return [evaluar(e, indicadores) for e in estrategias]
