import json

import pytest

import horarios_scraper as hs


def grupo(num, dias, inicio, fin, profesor="ANA", salon="", campus=""):
    return {
        "grupo": num, "nombre": "COM-11114-ALGORITMOS", "profesor": profesor,
        "creditos": "6", "horario": f"{inicio}-{fin}", "dias": dias,
        "salon": salon, "campus": campus, "inicio": inicio, "fin": fin,
    }


def materia(clave, grupos, nombre="ALGORITMOS"):
    return {"nombre": f"{clave}-{nombre}", "clave": clave, "grupos": grupos}


def js(clases, periodo="PRIMAVERA 2027 LICENCIATURA"):
    return (
        'var actualizado = "1796701763418.5566";\n'
        f"var periodo = {json.dumps(periodo)};\n"
        f"var clases = {json.dumps(clases)};\n"
        "var misProfesData = {};\n"
    )


THEORY = materia("COM-11114", [
    grupo("001", ["MA", "JU"], "08:30", "10:00"),
    grupo("002", ["LU", "MI"], "11:30", "13:00"),
])
LAB = materia("COM-11114-LAB", [grupo("001L", ["VI"], "09:00", "10:00")])


def test_parse_js():
    fuente = hs.parse_js(js({"COM-11114": THEORY}))
    assert fuente.periodo == "PRIMAVERA 2027 LICENCIATURA"
    assert fuente.actualizado.startswith("2026-12-")
    assert list(fuente.clases) == ["COM-11114"]


@pytest.mark.parametrize("body", [
    "<html>503</html>",
    'var periodo = "X";',
    js({"COM-11114": THEORY}).replace("var clases = {", "var clases = {roto"),
    js({}),
    js({"A-1": {"clave": "A-1"}}),
    js({"COM-11114": THEORY}, periodo="OTOÑO 2027 POSGRADO"),
])
def test_formato_invalido(body):
    with pytest.raises(hs.FuenteInvalida):
        hs.transformar(hs.parse_js(body))


def test_grupo_con_formato_del_frontend():
    data = hs.transformar(hs.parse_js(js({"COM-11114": THEORY})))
    assert data["COM-11114"][0] == {
        "crn": "001", "grupo": "001", "nombre": "ALGORITMOS", "profesor": "ANA",
        "horario": "08:30-10:00", "dias": "MA JU", "salon": "", "campus": "",
    }


def test_lab_se_fusiona_con_teoria_del_mismo_numero():
    data = hs.transformar(hs.parse_js(js({"COM-11114": THEORY, "COM-11114-LAB": LAB})))
    assert "COM-11114-LAB" not in data
    rows = [g for g in data["COM-11114"] if g["crn"] == "001"]
    assert [g["dias"] for g in rows] == ["MA JU", "VI"]
    assert [g["dias"] for g in data["COM-11114"] if g["crn"] == "002"] == ["LU MI"]


def test_lab_sin_teoria_queda_independiente():
    clases = {"COM-11114": materia("COM-11114", []), "COM-11114-LAB": LAB}
    data = hs.transformar(hs.parse_js(js(clases)))
    assert list(data) == ["COM-11114-LAB"]
    assert data["COM-11114-LAB"][0]["crn"] == "001L"


def test_lab_sin_numero_correspondiente_queda_independiente():
    lab = materia("COM-11114-LAB", [grupo("009L", ["VI"], "09:00", "10:00")])
    data = hs.transformar(hs.parse_js(js({"COM-11114": THEORY, "COM-11114-LAB": lab})))
    assert [g["crn"] for g in data["COM-11114-LAB"]] == ["009L"]
    assert len(data["COM-11114"]) == 2


def test_grupo_duplicado_es_error():
    g = grupo("001", ["MA"], "08:30", "10:00")
    with pytest.raises(hs.FuenteInvalida):
        hs.transformar(hs.parse_js(js({"COM-11114": materia("COM-11114", [g, g])})))


def datos(n):
    return {f"MAT-{i}": [{"crn": "001"}] for i in range(n)}


@pytest.mark.parametrize("nuevo,previo", [(69, 100), (19, None)])
def test_guard_rechaza(nuevo, previo):
    with pytest.raises(hs.FuenteInvalida):
        hs.validar_volumen(datos(nuevo), None if previo is None else datos(previo))


@pytest.mark.parametrize("nuevo,previo", [(70, 100), (130, 100), (20, None)])
def test_guard_acepta(nuevo, previo):
    hs.validar_volumen(datos(nuevo), None if previo is None else datos(previo))


def test_indice_conserva_otros_periodos_y_ordena():
    otono = {"slug": "otono_2026_licenciatura", "label": "OTOÑO 2026 LICENCIATURA"}
    viejo = {"slug": "primavera_2027_licenciatura", "label": "PRIMAVERA 2027 LICENCIATURA", "x": 1}
    nuevo = {**viejo, "x": 2}
    assert hs.actualizar_indice([viejo, otono], nuevo) == [otono, nuevo]


def test_main_escribe_y_es_idempotente(tmp_path, monkeypatch):
    monkeypatch.setattr(hs, "MIN_GRUPOS", 1)
    archivo = tmp_path / "datos.js"
    archivo.write_text(js({"COM-11114": THEORY}), encoding="utf-8")
    out = tmp_path / "out"
    args = ["--archivo", str(archivo), "--salida", str(out)]
    hs.main(args)
    primero = {p.name: p.read_bytes() for p in out.iterdir()}
    index = json.loads(primero["index.json"])
    assert index[0]["sinCrn"] is True
    assert set(primero) == {"index.json", "primavera_2027_licenciatura.json"}
    hs.main(args)
    assert {p.name: p.read_bytes() for p in out.iterdir()} == primero


def test_main_no_escribe_nada_si_falla(tmp_path):
    archivo = tmp_path / "datos.js"
    archivo.write_text("<html>503</html>", encoding="utf-8")
    out = tmp_path / "out"
    with pytest.raises(SystemExit) as e:
        hs.main(["--archivo", str(archivo), "--salida", str(out)])
    assert e.value.code != 0
    assert not out.exists()
