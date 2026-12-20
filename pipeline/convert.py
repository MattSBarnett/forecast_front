"""Turn the downloaded GRIB2 file into files the web app can read."""

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

import eccodes
import numpy as np

HERE = Path(__file__).parent
SOURCE = HERE / "data" / "2t.grib2"
OUTPUT = HERE.parent / "web" / "public" / "data"

# Stored as 16-bit integers: kelvin = stored * SCALE + OFFSET
SCALE = 0.01
OFFSET = 273.15


def read_messages(source: Path):
    """Yield each field in a GRIB2 file in turn (one per forecast step)."""
    with source.open("rb") as f:
        while (message := eccodes.codes_grib_new_from_file(f)) is not None:
            try:
                yield message
            finally:
                eccodes.codes_release(message)


def describe_grid(message) -> dict:
    """The details that are the same for every step."""
    get = lambda key: eccodes.codes_get(message, key)
    run = datetime.strptime(f"{get('dataDate')}{get('dataTime'):04d}", "%Y%m%d%H%M")
    first_lon = get("longitudeOfFirstGridPointInDegrees")

    return {
        "variable": get("shortName"),
        "units": get("units"),
        "run": run.replace(tzinfo=timezone.utc).isoformat(),
        "width": get("Ni"),
        "height": get("Nj"),
        # Position of the first value, with longitude in the range -180 to 180
        "firstLongitude": (first_lon + 180) % 360 - 180,
        "firstLatitude": get("latitudeOfFirstGridPointInDegrees"),
        "longitudeStep": get("iDirectionIncrementInDegrees"),
        # Negative because rows run from north to south
        "latitudeStep": -get("jDirectionIncrementInDegrees"),
        "scale": SCALE,
        "offset": OFFSET,
    }


def write_step(message, grid: dict, output: Path) -> dict:
    """Write one step's values to a binary file and return its entry for the list."""
    step = eccodes.codes_get(message, "step")
    kelvin = eccodes.codes_get_values(message)
    name = f"{grid['variable']}_{step:03d}.bin"

    # Little-endian, row by row, which is what the browser expects
    stored = np.round((kelvin - OFFSET) / SCALE).astype("<i2")
    (output / name).write_bytes(stored.tobytes())

    valid_time = datetime.fromisoformat(grid["run"]) + timedelta(hours=step)
    return {
        "step": step,
        "validTime": valid_time.isoformat(),
        "file": name,
        "min": round(float(kelvin.min()), 2),
        "max": round(float(kelvin.max()), 2),
    }


def convert(source: Path, output: Path) -> None:
    output.mkdir(parents=True, exist_ok=True)

    grid = None
    steps = []
    for message in read_messages(source):
        grid = grid or describe_grid(message)
        steps.append(write_step(message, grid, output))
    steps.sort(key=lambda entry: entry["step"])

    info = {
        **grid,
        # The website shows this one until it can switch between steps
        "step": steps[0]["step"],
        "file": steps[0]["file"],
        "min": min(entry["min"] for entry in steps),
        "max": max(entry["max"] for entry in steps),
        "steps": steps,
    }
    # Written last, so it only ever lists files that exist
    (output / "latest.json").write_text(json.dumps(info, indent=2) + "\n")


if __name__ == "__main__":
    convert(SOURCE, OUTPUT)
    print(f"Wrote {OUTPUT}")
