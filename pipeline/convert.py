"""Turn GRIB2 files into a catalogue and binary fields the web app can read.

Works on any GRIB2 files: the catalogue is built from what is inside them.

Usage: uv run convert.py [files...] [--output folder]
"""

import argparse
import json
import re
import shutil
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import eccodes
import numpy as np

from tables import read_table

HERE = Path(__file__).parent
DEFAULT_SOURCES = HERE / "data" / "ecmwf"
DEFAULT_OUTPUT = HERE.parent / "web" / "public" / "data"

# Values are stored as 16-bit integers, spread over most of the 16-bit range
STORED_RANGE = 60000


def read_messages(paths):
    """Yield (file number, message number, message) for every field in the files."""
    for file_number, path in enumerate(paths):
        with path.open("rb") as f:
            message_number = 0
            while (message := eccodes.codes_grib_new_from_file(f)) is not None:
                try:
                    yield file_number, message_number, message
                finally:
                    eccodes.codes_release(message)
                message_number += 1


def to_time(date: int, time: int) -> datetime:
    return datetime.strptime(f"{date}{time:04d}", "%Y%m%d%H%M").replace(tzinfo=timezone.utc)


def unsupported_reason(message) -> str | None:
    """Why this field can't be shown yet, or None if it can."""
    get = lambda key: eccodes.codes_get(message, key)
    if get("gridType") != "regular_ll":
        return f"grid type {get('gridType')}"
    if get("jScansPositively") or get("iScansNegatively"):
        return "rows or columns in an unexpected order"
    if get("bitmapPresent"):
        return "missing values"
    return None


# The ways of packing where every value is reference + a whole number * step
EVEN_PACKINGS = {
    "grid_simple", "grid_ccsds", "grid_jpeg", "grid_png", "grid_complex", "grid_complex_spatial_differencing",
}


def packing(message) -> dict | None:
    """The values the file is able to hold, so the web app can recover exactly the ones it does."""
    get = lambda key: eccodes.codes_get(message, key)
    if get("packingType") not in EVEN_PACKINGS:
        return None
    decimal = 10.0 ** get("decimalScaleFactor")
    return {"reference": get("referenceValue") / decimal, "step": 2.0 ** get("binaryScaleFactor") / decimal}


def describe(message) -> dict:
    """Everything the catalogue needs to know about one field."""
    get = lambda key: eccodes.codes_get(message, key)
    return {
        "shortName": get("shortName"),
        "name": get("name"),
        "units": get("units"),
        "levelType": get("typeOfLevel"),
        # The producing centre, such as "ecmf" for ECMWF, so the web app knows who to credit
        "centre": get("centre"),
        "level": get("level"),
        "run": to_time(get("dataDate"), get("dataTime")),
        "validTime": to_time(get("validityDate"), get("validityTime")),
        "step": get("step"),
        "packing": packing(message),
        "grid": {
            "width": get("Ni"),
            "height": get("Nj"),
            # Position of the first value, with longitude in the range -180 to 180
            "west": (get("longitudeOfFirstGridPointInDegrees") + 180) % 360 - 180,
            "north": get("latitudeOfFirstGridPointInDegrees"),
            "lonStep": get("iDirectionIncrementInDegrees"),
            # Negative because rows run from north to south
            "latStep": -get("jDirectionIncrementInDegrees"),
        },
    }


def scan(paths):
    """Find the usable fields. When a time is available from several runs, the newest wins."""
    chosen = {}
    grid = None
    skipped = Counter()

    for file_number, message_number, message in read_messages(paths):
        reason = unsupported_reason(message)
        if reason:
            skipped[reason] += 1
            continue

        field = describe(message)
        grid = grid or field["grid"]
        if field["grid"] != grid:
            skipped["a different grid from the first field"] += 1
            continue

        values = eccodes.codes_get_values(message)
        field |= {"where": (file_number, message_number), "min": float(values.min()), "max": float(values.max())}

        key = (field["shortName"], field["levelType"], field["level"], field["validTime"])
        if key not in chosen or field["run"] > chosen[key]["run"]:
            chosen[key] = field

    return list(chosen.values()), grid, skipped


def encoding(low: float, high: float) -> tuple[float, float]:
    """The scale and offset that stretch low..high across the 16-bit range."""
    scale = (high - low) / STORED_RANGE or 1.0
    return scale, (low + high) / 2


def clear(output: Path):
    """Remove what an earlier conversion wrote (and nothing else)."""
    if not output.exists():
        return
    for item in output.iterdir():
        if item.is_dir():
            shutil.rmtree(item)
        elif item.suffix in {".bin", ".json"}:
            item.unlink()


def build_catalogue(fields: list[dict], grid: dict) -> dict:
    variables = {}
    for field in sorted(fields, key=lambda f: (f["shortName"], f["level"], f["validTime"])):
        id = f"{field['shortName']}_{field['levelType']}"
        variable = variables.setdefault(id, {
            "id": id,
            "shortName": field["shortName"],
            "name": field["name"],
            "units": field["units"],
            "levelType": field["levelType"],
            "centre": field["centre"],
            "levels": {},
        })
        variable["levels"].setdefault(field["level"], []).append(field)

    catalogue = []
    for variable in variables.values():
        all_fields = [f for times in variable["levels"].values() for f in times]
        low = min(f["min"] for f in all_fields)
        high = max(f["max"] for f in all_fields)
        scale, offset = encoding(low, high)
        catalogue.append({
            **{k: v for k, v in variable.items() if k != "levels"},
            "scale": scale,
            "offset": offset,
            "min": low,
            "max": high,
            "levels": [
                {
                    "level": level,
                    "times": [
                        {
                            "validTime": f["validTime"].isoformat(),
                            "run": f["run"].isoformat(),
                            "step": f["step"],
                            "file": field_path(f),
                            "header": header_path(f),
                            "message": message_path(f),
                            # Left out if our own steps are too coarse to tell the file's values apart
                            "packing": f["packing"] if f["packing"] and scale < f["packing"]["step"] else None,
                            "min": f["min"],
                            "max": f["max"],
                        }
                        for f in times
                    ],
                }
                for level, times in variable["levels"].items()
            ],
        })
    return {"generated": datetime.now(timezone.utc).isoformat(), "grid": grid, "variables": catalogue}


def field_path(field: dict) -> str:
    return f"{field['shortName']}_{field['levelType']}/{field['level']}/{field['validTime']:%Y%m%dT%H%M}.bin"


def header_path(field: dict) -> str:
    return field_path(field).removesuffix(".bin") + ".txt"


def message_path(field: dict) -> str:
    return field_path(field).removesuffix(".bin") + ".grib2"


# How ecCodes prints the data: a line describing it, then the first hundred values in braces
DATA_VALUES = re.compile(r"^(\S+ +codedValues = \(.*?\)) \{\n.*?^\}.*?\n", re.MULTILINE | re.DOTALL)


# The code table that ecCodes names after the meaning of a code, such as (grib2/tables/32/1.2.table)
TABLE_NAME = re.compile(r"\((\S+\.table)\) \]$", re.MULTILINE)


def write_header(message, source: str, target: Path) -> set[str]:
    """Write the message as plain text, without the data values. Returns the code tables it uses."""
    # ecCodes can only write to a real file, so tidy up its text afterwards
    with target.open("w", encoding="utf-8") as f:
        eccodes.codes_dump(message, f, "wmo")
    text = DATA_VALUES.sub(r"\1\n", target.read_text(encoding="utf-8"))
    target.write_text(f"{source}\n\n{text}", encoding="utf-8", newline="\n")
    return set(TABLE_NAME.findall(text))


def write_tables(names: set[str], target: Path) -> None:
    """Write the code tables the headers use, so the web app can explain them."""
    tables = {name: read_table(name) for name in sorted(names)}
    if missing := [name for name, table in tables.items() if table is None]:
        print(f"Could not read {len(missing)} code tables: {', '.join(missing)}")
    found = {name: table for name, table in tables.items() if table}
    target.write_text(json.dumps(found, ensure_ascii=False) + "\n", encoding="utf-8")


def convert(paths: list[Path], output: Path) -> None:
    fields, grid, skipped = scan(paths)
    for reason, count in skipped.items():
        print(f"Skipped {count} fields: {reason}")
    if not fields:
        raise SystemExit("No usable fields found")

    catalogue = build_catalogue(fields, grid)
    encodings = {v["id"]: (v["scale"], v["offset"]) for v in catalogue["variables"]}
    wanted = {field["where"]: field for field in fields}

    clear(output)
    tables = set()
    for file_number, message_number, message in read_messages(paths):
        field = wanted.get((file_number, message_number))
        if field is None:
            continue
        scale, offset = encodings[f"{field['shortName']}_{field['levelType']}"]
        stored = np.round((eccodes.codes_get_values(message) - offset) / scale).astype("<i2")

        target = output / field_path(field)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(stored.tobytes())

        # The message exactly as it is in the file, for the raw view
        (output / message_path(field)).write_bytes(eccodes.codes_get_message(message))

        source = f"{paths[file_number].name}, message {message_number + 1}"
        tables |= write_header(message, source, output / header_path(field))

    write_tables(tables, output / "tables.json")

    # Written last, so it only ever lists files that exist
    (output / "latest.json").write_text(json.dumps(catalogue, indent=2) + "\n")

    names = ", ".join(v["id"] for v in catalogue["variables"])
    print(f"Wrote {len(fields)} fields ({len(catalogue['variables'])} variables: {names})")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("files", nargs="*", type=Path, help="GRIB2 files (default: the ECMWF download)")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    files = args.files or sorted(DEFAULT_SOURCES.glob("*.grib2"))
    if not files:
        raise SystemExit("No GRIB2 files found: run fetch.py or name some files")
    convert(files, args.output)
    print(f"Output in {args.output}")
