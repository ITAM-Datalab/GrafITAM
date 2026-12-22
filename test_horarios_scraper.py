import base64
import html
import json
import zlib

import pytest

import horarios_scraper as hs


def fila(clave="COM-11114", grupo="001", nrc="1198", sesiones=None, profesor="Lopez Ana", salon="311", nota=""):
    if sesiones is None:
        sesiones = [["Martes y jueves", "08:30 a 10:00", ""]]
    return [0, clave, grupo, nrc, "ALGORITMOS", profesor, sesiones, salon, nota]


def blob(valor):
    return base64.b64encode(zlib.compress(json.dumps(valor).encode())).decode()


def examen(clave="11114", grupo="001", dia=0, hora="07:00", salon=""):
    return [0, clave, grupo, "ALGORITMOS", "Lopez Ana", dia, hora, salon]


def examenes(filas):
    return {"depts": [["COM", "Computacion"]], "days": [["2026-12-07", "Lunes", "Lun"]], "rows": filas}


EXAMENES = examenes([examen()])
NOTA_EXAMENES = 'var N="documento \\u201cEx\\u00e1menes finales Oto\\u00f1o 2026\\u201d";'


def pagina(filas, titulo="Horarios Primavera 2027", fecha="21 de diciembre de 2026", extra="", ex=EXAMENES,
           nota=NOTA_EXAMENES):
    codigo = (
        f"<h2>{titulo}</h2><script>"
        f'var NOTA="Informaci\\u00f3n al {fecha}.";'
        f'{nota}var Z="{blob(ex)}";'
        f'var Z2="{blob({"depts": [["COM", "Computacion"]], "rows": filas})}";'
        f"{extra}</script>"
    )
    return f'<html><div data-code="{html.escape(codigo, quote=True)}"></div></html>'


def transformar(*filas):
    return hs.transformar(hs.parse_pagina(pagina(list(filas))))


def test_parse_pagina():
    fuente = hs.parse_pagina(pagina([fila()]))
    assert fuente.periodo == "PRIMAVERA 2027 LICENCIATURA"
    assert fuente.actualizado == "2026-12-21T12:00:00+00:00"
    assert fuente.filas == [fila()]


@pytest.mark.parametrize("body", [
    "<html>503</html>",
    pagina([]),
    pagina([fila()[:8]]),
    pagina([fila()], titulo="Horarios"),
    pagina([fila()], extra="<h2>Horarios Otoño 2027</h2>"),
    pagina([fila()], fecha="pronto"),
    pagina([fila()], extra=f'var Z3="{blob({"depts": [], "rows": [fila()]})}";'),
])
def test_pagina_invalida(body):
    with pytest.raises(hs.FuenteInvalida):
        hs.parse_pagina(body)


def test_titulo_escapado_en_js():
    fuente = hs.parse_pagina(pagina([fila()], titulo="Horarios Oto\\u00f1o 2027"))
    assert fuente.periodo == "OTOÑO 2027 LICENCIATURA"


def test_grupo_con_formato_del_frontend():
    assert transformar(fila()) == {"COM-11114": [{
        "crn": "1198", "grupo": "001", "nombre": "ALGORITMOS", "profesor": "Lopez Ana",
        "horario": "08:30-10:00", "dias": "MA JU", "salon": "311", "campus": "",
    }]}


def test_una_fila_por_sesion_y_profesor_con_salon_de_la_sesion():
    sesiones = [["Lunes, miércoles y viernes", "7:00 a 8:30", ""], ["Sábado", "09:00 a 10:00", "LI1"]]
    rows = transformar(fila(sesiones=sesiones, profesor="Lopez Ana / Ruiz Luis"))["COM-11114"]
    assert [(r["dias"], r["horario"], r["salon"], r["profesor"]) for r in rows] == [
        ("LU MI VI", "07:00-08:30", "311", "Lopez Ana"),
        ("LU MI VI", "07:00-08:30", "311", "Ruiz Luis"),
        ("SA", "09:00-10:00", "LI1", "Lopez Ana"),
        ("SA", "09:00-10:00", "LI1", "Ruiz Luis"),
    ]


def test_nota_se_anexa_al_salon_del_grupo():
    assert transformar(fila(salon="106", nota="Aulas PF"))["COM-11114"][0]["salon"] == "106 (Aulas PF)"
    assert transformar(fila(salon="", nota="Aulas PF"))["COM-11114"][0]["salon"] == ""


def test_grupo_sin_horario_se_omite_con_aviso(capsys):
    data = transformar(fila(), fila(clave="MAT-24407", nrc="2000", sesiones=[]))
    assert list(data) == ["COM-11114"]
    assert "MAT-24407" in capsys.readouterr().err


@pytest.mark.parametrize("mala", [
    fila(sesiones=[["Domingo", "08:30 a 10:00", ""]]),
    fila(sesiones=[["Lunes", "por confirmar", ""]]),
    fila(nrc=""),
])
def test_fila_inesperada_es_error(mala):
    with pytest.raises(hs.FuenteInvalida):
        transformar(mala)


@pytest.mark.parametrize("otra", [fila(nrc="1199"), fila(grupo="002")])
def test_grupo_o_nrc_duplicado_es_error(otra):
    with pytest.raises(hs.FuenteInvalida):
        transformar(fila(), otra)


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
    archivo = tmp_path / "pagina.html"
    archivo.write_text(pagina([fila()]), encoding="utf-8")
    out = tmp_path / "out"
    args = ["--archivo", str(archivo), "--salida", str(out), "--salida-examenes", str(tmp_path / "ex")]
    hs.main(args)
    primero = {p.name: p.read_bytes() for p in out.iterdir()}
    index = json.loads(primero["index.json"])
    assert "sinCrn" not in index[0]
    assert set(primero) == {"index.json", "primavera_2027_licenciatura.json"}
    hs.main(args)
    assert {p.name: p.read_bytes() for p in out.iterdir()} == primero


def test_main_no_escribe_nada_si_falla(tmp_path):
    archivo = tmp_path / "pagina.html"
    archivo.write_text("<html>503</html>", encoding="utf-8")
    out = tmp_path / "out"
    with pytest.raises(SystemExit) as e:
        hs.main(["--archivo", str(archivo), "--salida", str(out)])
    assert e.value.code != 0
    assert not out.exists()


def test_examenes():
    body = pagina([fila()], ex=examenes([examen(), examen(), examen(grupo="002", salon="101")]))
    slug, data = hs.parse_examenes(body)
    assert slug == "otono_2026_licenciatura"
    assert data == {"COM-11114": [
        {"grupo": "001", "fecha": "2026-12-07", "hora": "07:00", "salon": ""},
        {"grupo": "002", "fecha": "2026-12-07", "hora": "07:00", "salon": "101"},
    ]}


@pytest.mark.parametrize("body", [
    pagina([fila()], nota=""),
    pagina([fila()], ex=examenes([])),
    pagina([fila()], ex=examenes([examen(dia=5)])),
])
def test_examenes_invalidos(body):
    with pytest.raises(hs.FuenteInvalida):
        hs.parse_examenes(body)


def correr(tmp_path, body):
    archivo = tmp_path / "pagina.html"
    archivo.write_text(body, encoding="utf-8")
    hs.main(["--archivo", str(archivo), "--salida", str(tmp_path / "h"), "--salida-examenes", str(tmp_path / "e")])


def test_main_escribe_examenes(tmp_path, monkeypatch):
    monkeypatch.setattr(hs, "MIN_GRUPOS", 1)
    correr(tmp_path, pagina([fila()]))
    assert (tmp_path / "e" / "otono_2026_licenciatura.json").exists()


def test_fallo_de_examenes_no_frena_horarios(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(hs, "MIN_GRUPOS", 1)
    correr(tmp_path, pagina([fila()], nota=""))
    assert (tmp_path / "h" / "index.json").exists()
    assert not (tmp_path / "e").exists()
    assert "AVISO: examenes" in capsys.readouterr().err
