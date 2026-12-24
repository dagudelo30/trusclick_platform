"""Casos dorados de la metodología. Si alguno falla, la plataforma dejó de calcular lo
que dice docs/02-metodologia-de-seleccion.md."""
import math
from pathlib import Path

import pytest
import yaml

from trusclick import calculadora as calc
from trusclick import decision, estrategias, puntajes
from trusclick.ventas_estimadas import bajas_diarias, estimar

CONFIG = Path(__file__).resolve().parents[2] / "config"
PARAMETROS = yaml.safe_load((CONFIG / "parameters.yaml").read_text(encoding="utf-8"))
ESTRATEGIAS = estrategias.cargar(CONFIG / "strategies.yaml")


# ---------- Calculadora ----------

def test_cpa_maximo_reproduce_el_ejemplo_de_la_metodologia():
    sin_comision = {"k": 0.85, "flete_ida": 15_000, "flete_retorno": 15_000, "comision": 0.0}
    assert calc.cpa_maximo(90_000, 30_000, calc.Supuestos(d=0.80, **sin_comision)) == pytest.approx(25_500)
    assert calc.cpa_maximo(90_000, 30_000, calc.Supuestos(d=0.65, **sin_comision)) == pytest.approx(15_937.5)


@pytest.mark.parametrize("costo, precio, esperado", [
    (30_000, 90_000, (14_943, 21_165, 27_387)),    # regla 3x
    (45_000, 119_900, (22_845, 30_283, 37_720)),   # ejemplo del plan v4
    (52_000, 120_000, (19_032, 25_883, 32_734)),   # regla 7; el valor exacto es 25.882,5
    (116_000, 200_000, (26_988, 35_063, 43_138)),  # regla 8; el valor exacto es 35.062,5
])
def test_tabla_del_multiplicador(costo, precio, esperado):
    # redondeo convencional (medio hacia arriba), igual que en pantalla; round() de Python redondea al par
    obtenido = tuple(math.floor(calc.cpa_maximo(precio, costo, calc.Supuestos(d=d)) + 0.5) for d in (0.65, 0.75, 0.85))
    assert obtenido == esperado


def test_el_multiplicador_no_decide():
    regla_3x = calc.cpa_maximo(90_000, 30_000)      # 3,00 veces el costo
    regla_8 = calc.cpa_maximo(200_000, 116_000)     # 1,72 veces el costo
    assert regla_8 > regla_3x


def test_precio_sugerido_es_el_inverso_del_cpa_maximo():
    for costo, redondeado in ((52_000, 126_600), (116_000, 191_900)):
        precio = calc.precio_sugerido(costo, cpa_esperado=20_000, holgura=1.5)
        assert round(precio, -2) == redondeado
        assert calc.holgura_cpa(precio, costo, 20_000) == pytest.approx(1.5)


def test_roas_y_supuestos_invalidos():
    assert calc.roas_equilibrio(90_000, 30_000) == pytest.approx(4.25, abs=0.005)
    assert calc.roas_equilibrio(40_000, 39_000) is None  # no hay CPA que lo haga rentable
    with pytest.raises(ValueError):
        calc.Supuestos(d=0)
    with pytest.raises(ValueError):
        calc.Supuestos(comision=1)


# ---------- Matar, seguir o escalar ----------

@pytest.mark.parametrize("veces, matar_hasta, escalar_desde", [(3, 1, 6), (5, 2, 8), (10, 6, 14)])
def test_tabla_de_matar_o_escalar(veces, matar_hasta, escalar_desde):
    cpa_max = 25_000
    decisiones = [decision.decidir(pedidos, veces * cpa_max, cpa_max) for pedidos in range(30)]
    assert decisiones[: matar_hasta + 1] == [decision.MATAR] * (matar_hasta + 1)
    assert decisiones[matar_hasta + 1 : escalar_desde] == [decision.SEGUIR] * (escalar_desde - matar_hasta - 1)
    assert set(decisiones[escalar_desde:]) == {decision.ESCALAR}


def test_probabilidad_rentable_en_los_bordes():
    assert decision.probabilidad_rentable(0, 0, 25_000) == pytest.approx(0.3679, abs=1e-4)  # solo la previa
    assert decision.probabilidad_rentable(5, 100_000, 0) == 0.0
    with pytest.raises(ValueError):
        decision.probabilidad_rentable(-1, 0, 25_000)


# ---------- Ventas estimadas ----------

def test_las_reposiciones_no_restan_y_los_faltantes_no_cuentan():
    assert bajas_diarias([100, 90, None, 80, 300, 295]) == [10, None, None, 0, 5]
    e = estimar([100, 90, None, 80, 300, 295], ventana=7)
    assert (e.ventas, e.dias_con_venta, e.dias_observados, e.saltos_atipicos) == (15, 2, 3, 0)


def test_un_salto_atipico_se_excluye_y_se_cuenta():
    stock = [1000]
    for baja in (10, 12, 9, 11, 10, 13, 8, 12, 400, 11):  # 400 parece un ajuste de inventario
        stock.append(stock[-1] - baja)
    e = estimar(stock, ventana=7)
    assert e.saltos_atipicos == 1
    assert e.ventas == 10 + 13 + 8 + 12 + 11 + 11  # las seis bajas normales de la ventana
    assert e.dias_con_venta == 6


def test_con_poca_historia_no_se_filtra_nada():
    e = estimar([500, 490, 480, 80], ventana=7)
    assert e.saltos_atipicos == 0 and e.ventas == 420


# ---------- POS y DCS ----------

def test_los_pesos_suman_cien_por_bloques_de_veinticinco():
    p = PARAMETROS["pos"]["pesos"]
    assert sum(p.values()) == 100
    assert p["traccion"] + p["impulso_y_temporada"] == 25
    assert p["saturacion"] + p["persistencia_publicitaria"] == 25
    assert p["problema_y_recompra"] + p["radar_internacional"] == 25
    assert p["rentabilidad"] + p["oferta_y_logistica"] == 25
    assert sum(PARAMETROS["dcs"]["pesos"].values()) == 100


def test_percentil_y_escalas_absolutas():
    grupo = [10, 20, 20, 30, 40]
    assert puntajes.percentil(20, grupo) == 40.0
    assert puntajes.percentil(20, grupo, menos_es_mejor=True) == 60.0
    assert puntajes.escala_rubrica(4) == 75.0
    assert (puntajes.escala_holgura(1.0), puntajes.escala_holgura(1.75), puntajes.escala_holgura(3)) == (0.0, 50.0, 100.0)
    assert (puntajes.escala_anunciantes(2), puntajes.escala_anunciantes(17), puntajes.escala_anunciantes(40)) == (100.0, 50.0, 0.0)


def test_pos_completo_es_la_suma_ponderada():
    pesos = PARAMETROS["pos"]["pesos"]
    r = puntajes.pos({d: 80.0 for d in pesos}, pesos)
    assert r["pos"] == 80.0 and r["cobertura"] == 1.0
    assert sum(r["aportes"].values()) == pytest.approx(80.0)


def test_pos_se_contrae_hacia_cincuenta_cuando_faltan_dimensiones():
    pesos = PARAMETROS["pos"]["pesos"]
    solo_dos = {d: None for d in pesos} | {"traccion": 100.0, "rentabilidad": 100.0}
    r = puntajes.pos(solo_dos, pesos)
    assert r["cobertura"] == pytest.approx(0.32)
    assert r["pos"] == pytest.approx(0.32 * 100 + 0.68 * 50)  # 66, no 100
    assert puntajes.pos({d: None for d in pesos}, pesos)["pos"] == 50.0


def test_las_penalizaciones_tienen_tope():
    pesos = PARAMETROS["pos"]["pesos"]
    todas = list(PARAMETROS["pos"]["penalizaciones"].values())  # 0,15 + 0,10 + 0,10
    r = puntajes.pos({d: 80.0 for d in pesos}, pesos, todas, PARAMETROS["pos"]["tope_penalizacion"])
    assert r["penalizacion"] == 0.30 and r["pos"] == pytest.approx(56.0)


def test_dcs_y_su_lectura():
    pesos = PARAMETROS["dcs"]["pesos"]
    assert puntajes.dcs(1.0, 30, 100.0, 4, 100.0, pesos) == 100.0
    recien_capturado = puntajes.dcs(cobertura=0.4, dias_historia=3, frescura_media=100.0, familias=1, calidad_medicion=70.0, pesos=pesos)
    assert recien_capturado == pytest.approx(12 + 2 + 15 + 5 + 10.5)
    assert puntajes.lectura_dcs(recien_capturado) == "parcial"
    assert puntajes.lectura_dcs(70) == "solida" and puntajes.lectura_dcs(39.9) == "insuficiente"
    assert (puntajes.frescura(1, 2), puntajes.frescura(3, 2), puntajes.frescura(5, 2)) == (100.0, 50.0, 0.0)


# ---------- Estrategias ----------

def test_estan_las_diez_estrategias_con_los_umbrales_de_andres():
    assert [e["id"] for e in ESTRATEGIAS] == list(range(1, 11))
    regla_1 = {c["indicador"]: c["valor"] for c in ESTRATEGIAS[0]["condiciones"]}
    assert (regla_1["ventas_7d"], regla_1["stock"], regla_1["costo"], regla_1["dias_con_venta_30d"]) == (100, 400, 20_000, 15)
    regla_9 = {c["indicador"]: c["valor"] for c in ESTRATEGIAS[8]["condiciones"]}
    assert regla_9["ventas_7d"] == [100, 500] and regla_9["ventas_30d"] == [1000, 3000]


def test_una_estrategia_califica_no_califica_o_no_tiene_datos():
    regla_1 = ESTRATEGIAS[0]
    bueno = {"ventas_7d": 140, "stock": 900, "costo": 28_000, "categoria": "hogar", "proporcion_7d_30d": 0.34, "dias_con_venta_30d": 22}
    assert estrategias.evaluar(regla_1, bueno).estado == estrategias.CALIFICA
    lento = bueno | {"proporcion_7d_30d": 0.23}
    r = estrategias.evaluar(regla_1, lento)
    assert r.estado == estrategias.NO_CALIFICA and r.incumplidas == ["proporcion_7d_30d >= 0.3"]
    assert estrategias.evaluar(regla_1, bueno | {"categoria": "moda"}).estado == estrategias.NO_CALIFICA
    sin_historia = {k: v for k, v in bueno.items() if k != "dias_con_venta_30d"}
    r = estrategias.evaluar(regla_1, sin_historia)
    assert r.estado == estrategias.SIN_DATOS and r.faltantes == ["dias_con_venta_30d"]


def test_un_concepto_puede_calificar_en_varias_estrategias():
    concepto = {"ventas_7d": 45, "stock": 350, "edad_dias": 6, "dias_con_venta_7d": 6, "anunciantes_co": 2, "pais": "CO",
                "proveedores_dropi": 1, "precio_sugerido": 131_000, "costo": 55_000, "categoria": "hogar"}
    califican = {r.estrategia for r in estrategias.evaluar_todas(ESTRATEGIAS, concepto) if r.estado == estrategias.CALIFICA}
    assert califican == {6, 7, 10}


# ---------- Configuración de la web ----------

def test_la_configuracion_de_la_web_esta_al_dia():
    from trusclick import exportar_config

    assert exportar_config.DESTINO.read_text(encoding="utf-8") == exportar_config.generar(), \
        "corre: python -m trusclick.exportar_config"
