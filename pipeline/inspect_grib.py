"""Print what is inside a GRIB2 file (the first field in it).

Usage: uv run inspect_grib.py [file]
"""

import sys
from pathlib import Path

import eccodes

path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent / "data" / "ecmwf" / "surface.grib2"

KEYS = [
    "shortName", "name", "units",
    "typeOfLevel", "level",
    "dataDate", "dataTime", "step",
    "gridType", "Ni", "Nj",
    "latitudeOfFirstGridPointInDegrees", "longitudeOfFirstGridPointInDegrees",
    "latitudeOfLastGridPointInDegrees", "longitudeOfLastGridPointInDegrees",
    "iDirectionIncrementInDegrees", "jDirectionIncrementInDegrees",
    "jScansPositively", "iScansNegatively",
    "packingType", "bitsPerValue",
]

with path.open("rb") as f:
    message = eccodes.codes_grib_new_from_file(f)
    for key in KEYS:
        print(f"{key}: {eccodes.codes_get(message, key)}")

    values = eccodes.codes_get_values(message)
    print(f"points: {values.size}")
    for label, value in [("min", values.min()), ("mean", values.mean()), ("max", values.max())]:
        print(f"{label}: {value:.2f}")

    eccodes.codes_release(message)
