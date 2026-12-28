"""Descarga los horarios de licenciatura de la pagina oficial de Direccion Escolar.

Genera jsonHorarios/{slug}.json con forma Record<courseId, ScheduleGroup[]> (mismo
schema que src/types/schedule.ts) y actualiza el manifiesto jsonHorarios/index.json.

La pagina es un Google Sites: el buscador de horarios vive en un atributo
`data-code`, con los datos como JSON comprimido (zlib + base64). Nunca se ejecuta
el JS. Solo stdlib. `crn` se llena con el NRC.

Si algo no cuadra (formato distinto, caida brusca de grupos) termina con error
sin escribir ningun archivo.
"""
import argparse
import base64
import html
import json
import os
import re
import sys
import urllib.request
import zlib
from dataclasses import dataclass
from datetime import datetime, timezone

FUENTE_URL = "https://sites.google.com/view/direccionescolaritam/servicios-escolares"
OUT_DIR = "jsonHorarios"
EXAMENES_DIR = "jsonExamenes"
HEADERS = {"User-Agent": "GrafItam-horarios-scraper/3.0"}

MIN_GRUPOS = 20  # piso absoluto para un periodo nunca visto; bajo porque verano es chico (2026: 55 grupos)
MAX_CAIDA_PCT = 30  # contra el JSON existente del mismo periodo

DIAS = {"lunes": "LU", "martes": "MA", "miércoles": "MI", "jueves": "JU", "viernes": "VI", "sábado": "SA"}
MESES = (
    "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre"
).split()
TEMPORADAS = {"PRIMAVERA": 0, "VERANO": 1, "OTOÑO": 2}
# depto, clave, grupo, NRC, nombre, profesor, sesiones, salon, nota
COLUMNAS = 9


class FuenteInvalida(Exception):
    pass


@dataclass(frozen=True)
class Fuente:
    periodo: str
    actualizado: str  # ISO 8601 UTC
    filas: list


def descargar() -> str:
    request = urllib.request.Request(FUENTE_URL, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=30) as resp:
        return resp.read().decode("utf-8")


def _es_dataset_de_horarios(valor) -> bool:
    """Se reconoce por su forma: la pagina trae otros datasets (ej. examenes finales)."""
    filas = valor.get("rows") if isinstance(valor, dict) else None
    return bool(filas) and isinstance(filas, list) and all(
        isinstance(f, list) and len(f) == COLUMNAS and isinstance(f[6], list) for f in filas
    )


def _datasets(codigo: str):
    for texto in re.findall(r"""["'](e[A-Za-z0-9+/]{20,}={0,2})["']""", codigo):
        try:
            yield json.loads(zlib.decompress(base64.b64decode(texto)))
        except (ValueError, zlib.error):
            continue


def _filas_de_horarios(codigo: str) -> list:
    encontrados = [v["rows"] for v in _datasets(codigo) if _es_dataset_de_horarios(v)]
    if len(encontrados) != 1:
        raise FuenteInvalida(f"se esperaba un dataset de horarios y hay {len(encontrados)}")
    return encontrados[0]


def _unico(valores: set, que: str):
    if len(valores) != 1:
        raise FuenteInvalida(f"se esperaba un solo {que} y hay {len(valores)}: {sorted(valores)}")
    return valores.pop()


def _codigo(body: str) -> str:
    codigo = "\n".join(html.unescape(c) for c in re.findall(r'data-code="([^"]*)"', body))
    if not codigo:
        raise FuenteInvalida("la pagina no trae ningun `data-code`")
    return codigo


def _texto(codigo: str) -> str:
    # Parte del texto vive en strings de JS, con los acentos como \uXXXX.
    return re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m[1], 16)), html.unescape(codigo))


def parse_pagina(body: str) -> Fuente:
    codigo = _codigo(body)
    filas = _filas_de_horarios(codigo)

    texto = _texto(codigo)
    temporada, anio = _unico(
        set(re.findall(r"Horarios (Primavera|Verano|Otoño) (20\d\d)", texto)), "periodo"
    )
    dia, mes, anio_info = _unico(
        set(re.findall(r"Información al (\d{1,2}) de (\w+) de (20\d\d)", texto)),
        "fecha de informacion",
    )
    try:
        # Mediodia UTC: la fecha no cambia al mostrarse en hora de Mexico.
        momento = datetime(int(anio_info), MESES.index(mes.lower()) + 1, int(dia), 12, tzinfo=timezone.utc)
    except ValueError as e:
        raise FuenteInvalida(f"fecha de informacion invalida: {e}") from e
    return Fuente(f"{temporada.upper()} {anio} LICENCIATURA", momento.isoformat(timespec="seconds"), filas)


def _dias(texto: str) -> str:
    nombres = [n for n in re.split(r",\s*|\s+y\s+", texto.strip().lower()) if n]
    if not nombres or any(n not in DIAS for n in nombres):
        raise FuenteInvalida(f"dias inesperados: {texto!r}")
    return " ".join(DIAS[n] for n in nombres)


def _horario(texto: str) -> str:
    match = re.fullmatch(r"(\d{1,2}):(\d{2}) a (\d{1,2}):(\d{2})", texto.strip())
    if not match:
        raise FuenteInvalida(f"horario inesperado: {texto!r}")
    h1, m1, h2, m2 = match.groups()
    return f"{int(h1):02d}:{m1}-{int(h2):02d}:{m2}"


def _convertir_fila(fila: list) -> list[dict]:
    """Una fila por sesion y profesor, que es la forma que esperan groupByCrn y el buscador."""
    _, clave, grupo, nrc, nombre, profesor, sesiones, salon, nota = fila
    if not all(isinstance(v, str) and v for v in (clave, grupo, nrc, nombre)):
        raise FuenteInvalida(f"fila sin clave, grupo, NRC o nombre: {fila[1:5]}")
    if salon and nota:
        salon = f"{salon} ({nota})"

    rows = []
    for sesion in sesiones:
        try:
            dias, horas, salon_sesion = sesion
            base = {
                "crn": nrc, "grupo": grupo, "nombre": nombre, "horario": _horario(horas),
                "dias": _dias(dias), "salon": salon_sesion or salon, "campus": "",
            }
        except (ValueError, TypeError, AttributeError) as e:
            raise FuenteInvalida(f"sesion con formato inesperado en {clave} grupo {grupo}: {sesion!r}") from e
        rows += [{**base, "profesor": p.strip()} for p in (profesor or "").split(" / ")]
    return rows


def transformar(fuente: Fuente) -> dict[str, list[dict]]:
    data: dict[str, list[dict]] = {}
    grupos, nrcs, sin_horario = set(), set(), []
    for fila in fuente.filas:
        rows = _convertir_fila(fila)
        clave, grupo, nrc = fila[1], fila[2], fila[3]
        if (clave, grupo) in grupos or nrc in nrcs:
            raise FuenteInvalida(f"grupo o NRC repetido: {clave} grupo {grupo}, NRC {nrc}")
        grupos.add((clave, grupo))
        nrcs.add(nrc)
        if rows:
            data.setdefault(clave, []).extend(rows)
        else:
            sin_horario.append(f"{clave}/{grupo}")
    if sin_horario:
        print(f"AVISO: grupos sin horario, omitidos: {', '.join(sin_horario)}", file=sys.stderr)
    return data


def _es_dataset_de_examenes(valor) -> bool:
    filas = valor.get("rows") if isinstance(valor, dict) else None
    return (
        bool(filas) and isinstance(filas, list) and "days" in valor and "depts" in valor
        and all(isinstance(f, list) and len(f) == 8 for f in filas)
    )


def parse_examenes(body: str) -> tuple[str, dict[str, list[dict]]]:
    """Regresa (slug del periodo, {clave: [{grupo, fecha, hora, salon}]})."""
    codigo = _codigo(body)
    encontrados = [v for v in _datasets(codigo) if _es_dataset_de_examenes(v)]
    if len(encontrados) != 1:
        raise FuenteInvalida(f"se esperaba un dataset de examenes y hay {len(encontrados)}")
    temporada, anio = _unico(
        set(re.findall(r"Exámenes finales (Primavera|Verano|Otoño) (20\d\d)", _texto(codigo))),
        "periodo de examenes",
    )

    data: dict[str, list[dict]] = {}
    valor = encontrados[0]
    for fila in valor["rows"]:
        try:
            depto, numero, grupo, _, _, dia, hora, salon = fila
            clave = f"{valor['depts'][depto][0]}-{numero}"
            examen = {"grupo": grupo, "fecha": valor["days"][dia][0], "hora": hora, "salon": salon}
        except (ValueError, TypeError, IndexError, KeyError) as e:
            raise FuenteInvalida(f"examen con formato inesperado: {fila!r}") from e
        if examen not in data.setdefault(clave, []):
            data[clave].append(examen)
    return slugify(f"{temporada} {anio} LICENCIATURA"), data


def guardar_examenes(body: str, salida: str) -> None:
    """Un fallo aqui solo avisa: los horarios ya se publicaron."""
    try:
        slug, data = parse_examenes(body)
        path = os.path.join(salida, f"{slug}.json")
        nuevos = sum(map(len, data.values()))
        antes = sum(map(len, (_leer_json(path) or {}).values()))
        if nuevos < MIN_GRUPOS or nuevos * 100 < antes * (100 - MAX_CAIDA_PCT):
            raise FuenteInvalida(f"solo {nuevos} examenes (antes {antes})")
    except (FuenteInvalida, OSError, ValueError) as e:
        print(f"AVISO: examenes no actualizados: {e}", file=sys.stderr)
        return
    os.makedirs(salida, exist_ok=True)
    _escribir_json(path, data, sort_keys=True)
    print(f"examenes: {nuevos} -> {path}")


def _contar_grupos(data: dict[str, list[dict]]) -> int:
    return sum(len({r["crn"] for r in rows}) for rows in data.values())


def validar_volumen(nuevo: dict, previo: dict | None) -> None:
    n = _contar_grupos(nuevo)
    if n < MIN_GRUPOS:
        raise FuenteInvalida(f"solo {n} grupos, el minimo es {MIN_GRUPOS}")
    if previo is not None:
        antes = _contar_grupos(previo)
        if n * 100 < antes * (100 - MAX_CAIDA_PCT):
            raise FuenteInvalida(f"los grupos caerian de {antes} a {n} (maximo permitido: -{MAX_CAIDA_PCT}%)")


def slugify(label: str) -> str:
    s = label.lower()
    for a, b in (("á", "a"), ("é", "e"), ("í", "i"), ("ó", "o"), ("ú", "u"), ("ñ", "n")):
        s = s.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "_", s).strip("_")


def _orden_periodo(entrada: dict) -> tuple[int, int]:
    label = entrada["label"].upper()
    anio = re.search(r"\b(20\d{2})\b", label)
    temporada = next((v for k, v in TEMPORADAS.items() if k in label), -1)
    return (int(anio.group(1)) if anio else 0, temporada)


def actualizar_indice(index: list[dict], entrada: dict) -> list[dict]:
    otros = [e for e in index if e["slug"] != entrada["slug"]]
    # El ultimo de la lista es el periodo default de la UI.
    return sorted([*otros, entrada], key=_orden_periodo)


def _leer_json(path: str):
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def _escribir_json(path: str, valor, **kwargs) -> None:
    with open(path + ".tmp", "w", encoding="utf-8") as f:
        json.dump(valor, f, ensure_ascii=False, indent=2, **kwargs)
    os.replace(path + ".tmp", path)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--archivo", help="usar una copia local del HTML de la pagina en vez de descargar")
    parser.add_argument("--salida", default=OUT_DIR, help=f"directorio de salida (default: {OUT_DIR})")
    parser.add_argument("--salida-examenes", default=EXAMENES_DIR, help=f"default: {EXAMENES_DIR}")
    args = parser.parse_args(argv)

    try:
        if args.archivo:
            with open(args.archivo, encoding="utf-8") as f:
                body = f.read()
        else:
            body = descargar()
        fuente = parse_pagina(body)
        data = transformar(fuente)
        slug = slugify(fuente.periodo)
        out_path = os.path.join(args.salida, f"{slug}.json")
        index_path = os.path.join(args.salida, "index.json")
        validar_volumen(data, _leer_json(out_path))
        index = actualizar_indice(
            _leer_json(index_path) or [],
            {
                "slug": slug,
                "label": fuente.periodo,
                "sCode": "",
                "scrapedAt": fuente.actualizado,
                "materiasConGrupos": len(data),
            },
        )
    except (FuenteInvalida, OSError, ValueError) as e:
        sys.exit(f"ERROR: {e}\nNo se escribio ningun archivo.")

    os.makedirs(args.salida, exist_ok=True)
    _escribir_json(out_path, data, sort_keys=True)
    _escribir_json(index_path, index)
    print(f"{fuente.periodo}: {len(data)} materias, {_contar_grupos(data)} grupos -> {out_path}")
    guardar_examenes(body, args.salida_examenes)


if __name__ == "__main__":
    main()
