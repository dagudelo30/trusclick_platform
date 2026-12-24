"""Ventas estimadas a partir de la serie diaria de stock de un producto o variante.

Son una estimación, nunca ventas reales: una baja de stock puede ser un ajuste de
inventario. Por eso las reposiciones no restan, los saltos atípicos se excluyen y se
cuentan aparte, y el resultado siempre viaja con la etiqueta «estimado».
"""
from __future__ import annotations

import statistics
from dataclasses import dataclass
from itertools import pairwise

MIN_BAJAS_PARA_FILTRAR = 8  # con menos observaciones no hay base para llamar atípico a nada


@dataclass(frozen=True)
class Estimacion:
    ventas: int  # unidades estimadas en la ventana
    dias_con_venta: int
    dias_observados: int  # días de la ventana con dato de stock comparable
    saltos_atipicos: int  # bajas excluidas por parecer ajustes de inventario


def bajas_diarias(stock: list[int | None]) -> list[int | None]:
    """Baja de stock de cada día frente al anterior. Reposición = 0; sin dato = None."""
    bajas: list[int | None] = []
    for ayer, hoy in pairwise(stock):
        bajas.append(None if ayer is None or hoy is None else max(0, ayer - hoy))
    return bajas


def umbral_salto(bajas: list[int | None], factor: float = 3.0) -> float | None:
    """Tercer cuartil más `factor` veces el rango intercuartílico de las bajas positivas."""
    positivas = [b for b in bajas if b]
    if len(positivas) < MIN_BAJAS_PARA_FILTRAR:
        return None
    q1, _, q3 = statistics.quantiles(positivas, n=4, method="inclusive")
    return q3 + factor * max(q3 - q1, 1.0)


def estimar(stock: list[int | None], ventana: int = 7, factor: float = 3.0) -> Estimacion:
    """Ventas estimadas en los últimos `ventana` días de una serie ordenada por fecha.

    El umbral de salto se calcula con toda la serie disponible y se aplica a la ventana.
    """
    if ventana < 1:
        raise ValueError("la ventana debe ser de al menos un día")
    bajas = bajas_diarias(stock)
    limite = umbral_salto(bajas, factor)
    ventas = dias = observados = saltos = 0
    for baja in bajas[-ventana:]:
        if baja is None:
            continue
        observados += 1
        if limite is not None and baja > limite:
            saltos += 1
            continue
        if baja > 0:
            ventas += baja
            dias += 1
    return Estimacion(ventas, dias, observados, saltos)
