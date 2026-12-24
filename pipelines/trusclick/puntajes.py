"""Product Opportunity Score (POS) y Data Confidence Score (DCS).

El POS dice qué tan buena parece la oportunidad; el DCS, cuánto se le puede creer.
Fórmulas, pesos y umbrales: docs/02, secciones 3.6 y 3.7. Los pesos llegan desde
config/parameters.yaml; aquí no hay ningún número de negocio escrito a mano salvo las
tres escalas absolutas, que también son parámetros de sus funciones.
"""
from __future__ import annotations

from collections.abc import Mapping, Sequence

NEUTRO = 50.0


def percentil(valor: float, grupo: Sequence[float], menos_es_mejor: bool = False) -> float:
    """Posición de `valor` dentro de `grupo`, de 0 a 100. Los empates quedan en la mitad."""
    if not grupo:
        raise ValueError("el grupo de comparación está vacío")
    menores = sum(1 for x in grupo if x < valor)
    iguales = sum(1 for x in grupo if x == valor)
    p = 100.0 * (menores + 0.5 * iguales) / len(grupo)
    return 100.0 - p if menos_es_mejor else p


def _lineal(valor: float, en_cero: float, en_cien: float) -> float:
    fraccion = (valor - en_cero) / (en_cien - en_cero)
    return 100.0 * min(1.0, max(0.0, fraccion))


def escala_rubrica(valor: float) -> float:
    """Rúbrica de 1 a 5 convertida a 0–100."""
    return _lineal(valor, 1.0, 5.0)


def escala_holgura(holgura: float, sin_espacio: float = 1.0, amplia: float = 2.5) -> float:
    """Holgura de CPA: 0 si no queda espacio para pauta, 100 si sobra."""
    return _lineal(holgura, sin_espacio, amplia)


def escala_anunciantes(anunciantes: int, pocos: int = 4, saturado: int = 30) -> float:
    """Saturación por anunciantes: 100 con pocos, 0 con el mercado saturado."""
    return _lineal(anunciantes, saturado, pocos)


def promedio_disponible(valores: Sequence[float | None]) -> float | None:
    """Promedio de los indicadores con dato. Un dato faltante nunca cuenta como cero."""
    presentes = [v for v in valores if v is not None]
    return sum(presentes) / len(presentes) if presentes else None


def pos(dimensiones: Mapping[str, float | None], pesos: Mapping[str, float],
        penalizaciones: Sequence[float] = (), tope_penalizacion: float = 0.30) -> dict:
    """Calcula el POS y lo deja explicado.

    `dimensiones` trae el puntaje 0–100 de cada dimensión, o None si no hay datos.
    El puntaje se contrae hacia 50 en proporción al peso sin datos, para que un
    producto con pocas dimensiones excelentes no encabece el ranking.
    """
    desconocidas = set(dimensiones) - set(pesos)
    if desconocidas:
        raise ValueError(f"dimensiones sin peso: {sorted(desconocidas)}")
    total = sum(pesos.values())
    con_dato = {d: v for d, v in dimensiones.items() if v is not None}
    peso_con_dato = sum(pesos[d] for d in con_dato)
    cobertura = peso_con_dato / total
    base = sum(pesos[d] * v for d, v in con_dato.items()) / peso_con_dato if con_dato else NEUTRO
    penalizacion = min(tope_penalizacion, sum(penalizaciones))
    ajustado = cobertura * base + (1 - cobertura) * NEUTRO
    return {
        "pos": round(ajustado * (1 - penalizacion), 1),
        "base": round(base, 1),
        "cobertura": round(cobertura, 3),
        "penalizacion": round(penalizacion, 3),
        # puntos que aporta cada dimensión al puntaje antes de penalizar
        "aportes": {d: round(pesos[d] * v / total, 1) for d, v in con_dato.items()},
    }


CORROBORACION = {0: 0.0, 1: 25.0, 2: 60.0, 3: 85.0}  # cuatro familias o más: 100
CALIDAD_EVIDENCIA = {"medido": 100.0, "estimado": 70.0, "manual": 60.0, "inferido": 40.0}


def frescura(edad_dias: float, plazo_dias: float) -> float:
    """100 dentro del plazo; baja en línea recta hasta 0 al doble del plazo."""
    return _lineal(edad_dias, 2 * plazo_dias, plazo_dias)


def dcs(cobertura: float, dias_historia: int, frescura_media: float, familias: int,
        calidad_medicion: float, pesos: Mapping[str, float]) -> float:
    """Data Confidence Score, 0–100. `cobertura` va de 0 a 1; el resto, de 0 a 100."""
    componentes = {
        "cobertura": 100.0 * cobertura,
        "historia": 100.0 * min(1.0, dias_historia / 30),
        "frescura": frescura_media,
        "corroboracion": CORROBORACION.get(familias, 100.0),
        "calidad": calidad_medicion,
    }
    return round(sum(pesos[c] * v for c, v in componentes.items()) / sum(pesos.values()), 1)


def lectura_dcs(valor: float, solida: float = 70.0, minima: float = 40.0) -> str:
    """'solida' puede entrar al Top; 'parcial' solo a exploración; 'insuficiente' no se recomienda."""
    if valor >= solida:
        return "solida"
    return "parcial" if valor >= minima else "insuficiente"
