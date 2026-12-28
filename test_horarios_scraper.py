"""Pruebas del robot de horarios sin tocar la red: python -m pytest test_horarios_scraper.py"""
import json

import pytest

import horarios_scraper as hs

OTONO = {"slug": "otono_2026_licenciatura", "label": "OTOÑO 2026 LICENCIATURA", "sCode": "3077",
         "scrapedAt": "2026-09-21T16:53:05+00:00", "materiasConGrupos": 521}
PRIMAVERA = {"slug": "primavera_2027_licenciatura", "label": "PRIMAVERA 2027 LICENCIATURA", "sCode": "3159",
             "scrapedAt": "2026-12-08T03:49:23.418Z", "materiasConGrupos": 551, "provisional": True,
             "fuente": {"nombre": "horariositam.com", "url": "https://horariositam.com/"}}


def materias(n, crn="1234"):
    return {f"MAT-{10000 + i}": [{"crn": crn, "grupo": "001"}] for i in range(n)}


@pytest.fixture
def correr(tmp_path, monkeypatch):
    monkeypatch.setattr(hs, "OUT_DIR", str(tmp_path))
    (tmp_path / "index.json").write_text(json.dumps([OTONO, PRIMAVERA]), encoding="utf-8")
    for p in (OTONO, PRIMAVERA):
        (tmp_path / f"{p['slug']}.json").write_text(json.dumps(materias(1, "previo")), encoding="utf-8")

    def _correr(menu, datos):
        monkeypatch.setattr(hs, "discover_periodos", lambda s: [{"sCode": p["sCode"], "label": p["label"]} for p in menu])
        monkeypatch.setattr(hs, "scrape_periodo", lambda s, p: datos[p["sCode"]])
        hs.main()
        leer = lambda n: json.loads((tmp_path / f"{n}.json").read_text(encoding="utf-8"))
        return leer("index"), leer

    return _correr, tmp_path


def test_datos_oficiales_reemplazan_a_los_provisionales(correr):
    index, leer = correr[0]([PRIMAVERA], {"3159": materias(560)})
    assert [p["slug"] for p in index] == [PRIMAVERA["slug"]]
    assert "provisional" not in index[0] and "fuente" not in index[0]
    assert len(leer(PRIMAVERA["slug"])) == 560


def test_el_periodo_provisional_se_conserva_si_el_itam_aun_no_lo_publica(correr):
    index, leer = correr[0]([OTONO], {"3077": materias(500)})
    assert [p["slug"] for p in index] == [OTONO["slug"], PRIMAVERA["slug"]]
    assert index[1]["provisional"] is True
    assert leer(PRIMAVERA["slug"])["MAT-10000"][0]["crn"] == "previo"


def test_una_corrida_incompleta_no_reemplaza_lo_que_ya_habia(correr):
    index, leer = correr[0]([OTONO, PRIMAVERA], {"3077": materias(91), "3159": materias(0)})
    assert index == [OTONO, PRIMAVERA]
    assert leer(OTONO["slug"])["MAT-10000"][0]["crn"] == "previo"


def test_sin_periodos_en_el_menu_no_escribe_nada(correr):
    antes = (correr[1] / "index.json").read_text(encoding="utf-8")
    with pytest.raises(SystemExit):
        correr[0]([], {})
    assert (correr[1] / "index.json").read_text(encoding="utf-8") == antes
