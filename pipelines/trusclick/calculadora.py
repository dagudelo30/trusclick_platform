"""Calculadora de rentabilidad por pedido recibido.

Todo se mide por pedido recibido, que es la unidad que reporta el administrador de
anuncios. La fórmula y sus supuestos están en docs/02-metodologia-de-seleccion.md,
sección 3.10. Los valores por defecto son supuestos de arranque: se reemplazan por las
tasas reales de cada producto y ciudad en cuanto haya pedidos propios.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Supuestos:
    """Parámetros operativos de la contraentrega."""

    k: float = 0.85  # pedidos que se despachan sobre pedidos recibidos
    d: float = 0.75  # despachos que se entregan
    flete_ida: float = 15_000
    flete_retorno: float = 15_000
    comision: float = 0.02  # comisión de recaudo, como fracción del precio
    merma: float = 0.0  # pérdida por cada devolución

    def __post_init__(self) -> None:
        if not 0 < self.k <= 1 or not 0 < self.d <= 1:
            raise ValueError("k y d deben estar entre 0 (excluido) y 1")
        if not 0 <= self.comision < 1:
            raise ValueError("la comisión debe estar entre 0 y 1 (excluido)")
        if min(self.flete_ida, self.flete_retorno, self.merma) < 0:
            raise ValueError("fletes y merma no pueden ser negativos")


POR_DEFECTO = Supuestos()


def cpa_maximo(precio: float, costo: float, s: Supuestos = POR_DEFECTO) -> float:
    """Costo de pauta por pedido recibido con el que la utilidad es cero.

    CPA máx = k · [ d · (P · (1 − com) − C) − F_ida − (1 − d) · (F_ret + m) ]
    Puede ser negativo: el producto pierde plata incluso con pauta gratis.
    """
    entregado = s.d * (precio * (1 - s.comision) - costo)
    devuelto = (1 - s.d) * (s.flete_retorno + s.merma)
    return s.k * (entregado - s.flete_ida - devuelto)


def utilidad_por_pedido(precio: float, costo: float, cpa: float, s: Supuestos = POR_DEFECTO) -> float:
    """Utilidad esperada por pedido recibido, dado el CPA real o esperado."""
    return cpa_maximo(precio, costo, s) - cpa


def holgura_cpa(precio: float, costo: float, cpa_esperado: float, s: Supuestos = POR_DEFECTO) -> float:
    """CPA máximo dividido por el CPA esperado. Con 1 o menos no hay espacio para pauta."""
    if cpa_esperado <= 0:
        raise ValueError("el CPA esperado debe ser positivo")
    return cpa_maximo(precio, costo, s) / cpa_esperado


def roas_equilibrio(precio: float, costo: float, s: Supuestos = POR_DEFECTO) -> float | None:
    """Facturación por peso de pauta con la que no se gana ni se pierde. None si no existe."""
    maximo = cpa_maximo(precio, costo, s)
    return precio / maximo if maximo > 0 else None


def precio_sugerido(costo: float, cpa_esperado: float, holgura: float = 1.5, s: Supuestos = POR_DEFECTO) -> float:
    """Precio mínimo con que el CPA máximo es `holgura` veces el CPA esperado.

    Es el «precio de calculadora» de las estrategias 7 y 8.
    """
    if cpa_esperado <= 0 or holgura <= 0:
        raise ValueError("CPA esperado y holgura deben ser positivos")
    por_despacho = holgura * cpa_esperado / s.k + s.flete_ida + (1 - s.d) * (s.flete_retorno + s.merma)
    return (por_despacho / s.d + costo) / (1 - s.comision)
