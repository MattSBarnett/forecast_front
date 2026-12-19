"""Turn the downloaded GRIB2 file into files the web app can read."""

import json
from datetime import datetime, timezone
from pathlib import Path

import eccodes
import numpy as np

HERE = Path(__file__).parent
SOURCE = HERE / "data" / "2t.grib2"
OUTPUT = HERE.parent / "web" / "public" / "data"

# Stored as 16-bit integers: kelvin = stored * SCALE + OFFSET
SCALE = 0.01
OFFSET = 273.15


def convert(source: Path, output: Path) -> None:
    with source.open("rb") as f:
        message = eccodes.codes_grib_new_from_file(f)

    try:
        get = lambda key: eccodes.codes_get(message, key)
        width, height = get("Ni"), get("Nj")
        kelvin = eccodes.codes_get_values(message)
        run = datetime.strptime(f"{get('dataDate')}{get('dataTime'):04d}", "%Y%m%d%H%M")
        first_lon = get("longitudeOfFirstGridPointInDegrees")

        info = {
            "variable": get("shortName"),
            "units": get("units"),
            "run": run.replace(tzinfo=timezone.utc).isoformat(),
            "step": get("step"),
            "file": f"{get('shortName')}.bin",
            "width": width,
            "height": height,
            # Position of the first value, with longitude in the range -180 to 180
            "firstLongitude": (first_lon + 180) % 360 - 180,
            "firstLatitude": get("latitudeOfFirstGridPointInDegrees"),
            "longitudeStep": get("iDirectionIncrementInDegrees"),
            # Negative because rows run from north to south
            "latitudeStep": -get("jDirectionIncrementInDegrees"),
            "scale": SCALE,
            "offset": OFFSET,
            "min": round(float(kelvin.min()), 2),
            "max": round(float(kelvin.max()), 2),
        }
    finally:
        eccodes.codes_release(message)

    # Little-endian, row by row, which is what the browser expects
    stored = np.round((kelvin - OFFSET) / SCALE).astype("<i2")

    output.mkdir(parents=True, exist_ok=True)
    (output / info["file"]).write_bytes(stored.tobytes())
    (output / "latest.json").write_text(json.dumps(info, indent=2) + "\n")


if __name__ == "__main__":
    convert(SOURCE, OUTPUT)
    print(f"Wrote {OUTPUT}")
