"""Print what is inside the downloaded GRIB2 file."""

from pathlib import Path

import eccodes

path = Path(__file__).parent / "data" / "2t.grib2"

KEYS = [
    "shortName", "name", "units",
    "dataDate", "dataTime", "step",
    "gridType", "Ni", "Nj",
    "latitudeOfFirstGridPointInDegrees", "longitudeOfFirstGridPointInDegrees",
    "latitudeOfLastGridPointInDegrees", "longitudeOfLastGridPointInDegrees",
    "iDirectionIncrementInDegrees", "jDirectionIncrementInDegrees",
    "packingType", "bitsPerValue",
]

with path.open("rb") as f:
    message = eccodes.codes_grib_new_from_file(f)
    for key in KEYS:
        print(f"{key}: {eccodes.codes_get(message, key)}")

    values = eccodes.codes_get_values(message)
    print(f"points: {values.size}")
    for label, value in [("min", values.min()), ("mean", values.mean()), ("max", values.max())]:
        print(f"{label}: {value:.2f} K ({value - 273.15:.2f} C)")

    eccodes.codes_release(message)
