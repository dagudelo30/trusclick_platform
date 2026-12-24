"""Regla para matar, seguir o escalar una prueba con pauta.

Los pedidos se modelan como Poisson. La tasa λ son los pedidos obtenidos por cada CPA
máximo gastado: el producto es rentable si λ > 1. Con una distribución previa
Gamma(1, 1), después de gastar `gasto` y recibir `pedidos` la posterior es
Gamma(1 + pedidos, 1 + gasto / CPA máx). Ver docs/02, sección 3.11.
"""
from __future__ import annotations

import math

MATAR = "matar"
SEGUIR = "seguir"
ESCALAR = "escalar"


def probabilidad_rentable(pedidos: int, gasto: float, cpa_max: float, previa_forma: int = 1, previa_tasa: float = 1.0) -> float:
    """Probabilidad posterior de que el CPA real sea menor que el CPA máximo."""
    if pedidos < 0 or gasto < 0:
        raise ValueError("pedidos y gasto no pueden ser negativos")
    if cpa_max <= 0:
        return 0.0  # sin CPA máximo positivo no hay forma de ser rentable
    forma = previa_forma + pedidos  # entero, así que la cola de la Gamma es una suma de Poisson
    tasa = previa_tasa + gasto / cpa_max
    termino = math.exp(-tasa)
    total = termino
    for j in range(1, forma):
        termino *= tasa / j
        total += termino
    return min(1.0, total)


def decidir(pedidos: int, gasto: float, cpa_max: float, umbral_matar: float = 0.10, umbral_escalar: float = 0.80) -> str:
    """Devuelve 'matar', 'seguir' o 'escalar' según la probabilidad de ser rentable."""
    p = probabilidad_rentable(pedidos, gasto, cpa_max)
    if p < umbral_matar:
        return MATAR
    if p >= umbral_escalar:
        return ESCALAR
    return SEGUIR
