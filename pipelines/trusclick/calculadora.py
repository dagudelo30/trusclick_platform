"""Calculadora de precios: la de Andrés, tal como la usa en su hoja.

Suma los costos de una venta y calcula el precio que deja el margen buscado. La fórmula y
los valores por defecto están en docs/02-metodologia-de-seleccion.md, sección 3.10. Los
valores por defecto viven en config/parameters.yaml y se pueden cambiar desde la pantalla.

Dos cosas que la fórmula no hace, a propósito, porque la hoja tampoco las hace: no cobra la
pauta de los pedidos que se devuelven y no cobra un flete de regreso aparte.
"""
from __future__ import annotations

import math
from dataclasses import dataclass


@dataclass(frozen=True)
class Supuestos:
    """Valores de una venta contraentrega. Los porcentajes van como fracción."""

    flete: float = 20_000
    efectividad: float = 0.85  # envíos que se entregan
    costos_admin: float = 0
    fulfillment: float = 2_000
    cpa: float = 15_000  # costo por compra en el administrador de anuncios
    cancelaciones: float = 0.20  # pedidos que se cancelan antes de despachar
    margen: float = 0.20  # utilidad sobre el precio de venta

    def __post_init__(self) -> None:
        if not 0 < self.efectividad <= 1:
            raise ValueError("la efectividad de entrega debe estar entre 0 (excluido) y 1")
        if not 0 <= self.cancelaciones < 1 or not 0 <= self.margen < 1:
            raise ValueError("las cancelaciones y el margen deben estar entre 0 y 1 (excluido)")
        if min(self.flete, self.costos_admin, self.fulfillment, self.cpa) < 0:
            raise ValueError("los costos no pueden ser negativos")


POR_DEFECTO = Supuestos()


def flete_con_devoluciones(s: Supuestos = POR_DEFECTO) -> float:
    """El flete de cada venta entregada carga también con los envíos que no se entregan."""
    return s.flete / s.efectividad


def cpa_costeado(s: Supuestos = POR_DEFECTO) -> float:
    """La pauta de cada pedido despachado carga también con los pedidos cancelados."""
    return s.cpa / (1 - s.cancelaciones)


def costos_totales(costo: float, s: Supuestos = POR_DEFECTO, unidades: int = 1) -> float:
    """Costo de una venta. Un paquete de varias unidades paga un solo flete y una sola pauta."""
    if unidades < 1:
        raise ValueError("un paquete tiene al menos una unidad")
    return unidades * costo + flete_con_devoluciones(s) + s.costos_admin + s.fulfillment + cpa_costeado(s)


def precio_sugerido(costo: float, s: Supuestos = POR_DEFECTO, unidades: int = 1) -> float:
    """Precio que deja el margen buscado. Es el «precio de calculadora» de las estrategias 7 y 8."""
    return costos_totales(costo, s, unidades) / (1 - s.margen)


def precio_comparacion(sugerido: float, recargo: float = 0.35) -> float:
    """Precio tachado que acompaña al precio de venta."""
    return sugerido * (1 + recargo)


def precio_comercial(precio: float, terminacion: int = 990) -> int:
    """El precio más cercano hacia arriba que termina en `terminacion`: 130.349 pasa a 130.990."""
    return math.ceil((precio - terminacion) / 1000) * 1000 + terminacion


def utilidad(precio: float, costo: float, s: Supuestos = POR_DEFECTO, unidades: int = 1) -> float:
    """Lo que queda de una venta a ese precio."""
    return precio - costos_totales(costo, s, unidades)


def margen(precio: float, costo: float, s: Supuestos = POR_DEFECTO, unidades: int = 1) -> float:
    """Utilidad como fracción del precio."""
    if precio <= 0:
        raise ValueError("el precio debe ser positivo")
    return utilidad(precio, costo, s, unidades) / precio


def cpa_maximo(precio: float, costo: float, s: Supuestos = POR_DEFECTO, unidades: int = 1) -> float:
    """CPA del administrador de anuncios con el que la utilidad queda en cero.

    Puede ser negativo: el producto pierde plata incluso con pauta gratis.
    """
    sin_pauta = precio - (costos_totales(costo, s, unidades) - cpa_costeado(s))
    return sin_pauta * (1 - s.cancelaciones)


def holgura_cpa(precio: float, costo: float, s: Supuestos = POR_DEFECTO) -> float:
    """CPA máximo dividido por el CPA esperado. Con 1 o menos no hay espacio para pauta."""
    if s.cpa <= 0:
        raise ValueError("el CPA debe ser positivo")
    return cpa_maximo(precio, costo, s) / s.cpa


def roas_equilibrio(precio: float, costo: float, s: Supuestos = POR_DEFECTO) -> float | None:
    """Facturación por peso de pauta con la que no se gana ni se pierde. None si no existe."""
    maximo = cpa_maximo(precio, costo, s)
    return precio / maximo if maximo > 0 else None
