"""Descarga los horarios del periodo LICENCIATURA vigente desde horariositam.com.

Genera jsonHorarios/{slug}.json con forma Record<courseId, ScheduleGroup[]> (mismo
schema que src/types/schedule.ts) y actualiza el manifiesto jsonHorarios/index.json.

La fuente es un JS estatico que declara `periodo`, `actualizado` y `clases`; los
literales se parsean como JSON, nunca se ejecuta el JS. Solo stdlib.

La fuente no publica CRN: `crn` se llena con el numero de grupo (unico dentro de
la materia) y el periodo se marca `sinCrn` para que la UI no lo muestre como CRN.

Si algo no cuadra (formato distinto, caida brusca de grupos) termina con error
sin escribir ningun archivo.
"""
import argparse
import json
import os
import re
import sys
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timezone

FUENTE_URL = "https://horariositam.com/js/datos/datos_index.js"
OUT_DIR = "jsonHorarios"
HEADERS = {"User-Agent": "GrafItam-horarios-scraper/2.0"}

MIN_GRUPOS = 20  # piso absoluto para un periodo nunca visto; bajo porque verano es chico (2026: 55 grupos)
MAX_CAIDA_PCT = 30  # contra el JSON existente del mismo periodo

LAB_SUFIJO = "-LAB"
PREFIJO_CLAVE_RE = re.compile(r"^[A-Z]+-\d+-")
TEMPORADAS = {"PRIMAVERA": 0, "VERANO": 1, "OTOÑO": 2}


class FuenteInvalida(Exception):
    pass


@dataclass(frozen=True)
class Fuente:
    periodo: str
    actualizado: str  # ISO 8601 UTC
    clases: dict


def descargar() -> str:
    request = urllib.request.Request(FUENTE_URL, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=30) as resp:
        return resp.read().decode("utf-8")


def _literal(body: str, nombre: str):
    match = re.search(rf"\b(?:var|let|const)\s+{nombre}\s*=\s*", body)
    if not match:
        raise FuenteInvalida(f"no se encontro la variable `{nombre}`")
    try:
        return json.JSONDecoder().raw_decode(body, match.end())[0]
    except ValueError as e:
        raise FuenteInvalida(f"`{nombre}` no es JSON valido: {e}") from e


def parse_js(body: str) -> Fuente:
    periodo = _literal(body, "periodo")
    clases = _literal(body, "clases")
    try:
        momento = datetime.fromtimestamp(float(_literal(body, "actualizado")) / 1000, timezone.utc)
    except (TypeError, ValueError, OverflowError) as e:
        raise FuenteInvalida(f"`actualizado` no es un timestamp en ms: {e}") from e
    if not isinstance(periodo, str) or not isinstance(clases, dict) or not clases:
        raise FuenteInvalida("`periodo` debe ser string y `clases` un objeto no vacio")
    return Fuente(periodo, momento.isoformat(timespec="seconds"), clases)


def _convertir_grupo(clave: str, g: dict) -> dict:
    try:
        row = {
            "crn": g["grupo"],
            "grupo": g["grupo"],
            "nombre": PREFIJO_CLAVE_RE.sub("", g["nombre"]),
            "profesor": g["profesor"],
            "horario": g["horario"],
            "dias": " ".join(g["dias"]),
            "salon": g["salon"],
            "campus": g["campus"],
        }
    except (KeyError, TypeError) as e:
        raise FuenteInvalida(f"grupo con formato inesperado en {clave}: {e!r}") from e
    if not re.fullmatch(r"\d{1,2}:\d{2}-\d{1,2}:\d{2}", row["horario"]) or not row["dias"]:
        raise FuenteInvalida(f"horario o dias inesperados en {clave} grupo {row['grupo']}")
    return row


def transformar(fuente: Fuente) -> dict[str, list[dict]]:
    if "LICENCIATURA" not in fuente.periodo.upper():
        raise FuenteInvalida(f"el periodo publicado no es de licenciatura: {fuente.periodo!r}")

    data: dict[str, list[dict]] = {}
    for clave, materia in fuente.clases.items():
        grupos = materia.get("grupos") if isinstance(materia, dict) else None
        if not isinstance(grupos, list):
            raise FuenteInvalida(f"{clave} no trae la lista `grupos`")
        rows = [_convertir_grupo(clave, g) for g in grupos]
        if len({r["grupo"] for r in rows}) != len(rows):
            raise FuenteInvalida(f"{clave} trae numeros de grupo repetidos")
        if rows:
            data[clave] = rows

    # Los labs vienen como materia aparte: X-LAB/001L es una sesion mas de X/001.
    # Sin grupo de teoria con ese numero, el lab se queda como materia X-LAB.
    for clave_lab in [c for c in data if c.endswith(LAB_SUFIJO)]:
        teoria = data.get(clave_lab.removesuffix(LAB_SUFIJO), [])
        por_numero = {r["grupo"]: r for r in teoria}
        sueltos = []
        for lab in data[clave_lab]:
            pareja = por_numero.get(lab["grupo"].removesuffix("L"))
            if pareja and lab["grupo"].endswith("L"):
                teoria.append({**lab, "crn": pareja["crn"], "grupo": pareja["grupo"], "nombre": pareja["nombre"]})
            else:
                sueltos.append(lab)
        if sueltos:
            data[clave_lab] = sueltos
        else:
            del data[clave_lab]

    return data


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
    parser.add_argument("--archivo", help="usar una copia local de datos_index.js en vez de descargar")
    parser.add_argument("--salida", default=OUT_DIR, help=f"directorio de salida (default: {OUT_DIR})")
    args = parser.parse_args(argv)

    try:
        if args.archivo:
            with open(args.archivo, encoding="utf-8") as f:
                body = f.read()
        else:
            body = descargar()
        fuente = parse_js(body)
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
                "sinCrn": True,
            },
        )
    except (FuenteInvalida, OSError, ValueError) as e:
        sys.exit(f"ERROR: {e}\nNo se escribio ningun archivo.")

    os.makedirs(args.salida, exist_ok=True)
    _escribir_json(out_path, data, sort_keys=True)
    _escribir_json(index_path, index)
    print(f"{fuente.periodo}: {len(data)} materias, {_contar_grupos(data)} grupos -> {out_path}")


if __name__ == "__main__":
    main()
