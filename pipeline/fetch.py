"""Download a test set of fields from the latest ECMWF IFS run.

ECMWF is only a convenient free source of GRIB2 files for testing: convert.py
accepts any GRIB2 files, wherever they came from.
"""

import shutil
from pathlib import Path

from ecmwf.opendata import Client

# Forecast hours to download: 0, 3, 6 ... 48
STEPS = list(range(0, 49, 3))

SURFACE_PARAMS = ["2t", "msl", "10u", "10v"]
PRESSURE_PARAMS = ["t", "gh", "u", "v"]
PRESSURE_LEVELS = [850, 500]  # hPa

folder = Path(__file__).parent / "data" / "ecmwf"
shutil.rmtree(folder, ignore_errors=True)
folder.mkdir(parents=True)

# The AWS copy of the data: the ECMWF portal can be slow for larger downloads
# The mirror now and then answers "503 Service Unavailable" for a moment, so retry quickly
client = Client(source="aws", retry_after=5)

surface = client.retrieve(
    type="fc",
    step=STEPS,
    param=SURFACE_PARAMS,
    target=str(folder / "surface.grib2"),
)
run = surface.datetime
print(f"Run: {run:%Y-%m-%d %H} UTC")

# Ask for the same run, in case a newer one was published in between
client.retrieve(
    type="fc",
    date=int(f"{run:%Y%m%d}"),
    time=run.hour,
    step=STEPS,
    levtype="pl",
    levelist=PRESSURE_LEVELS,
    param=PRESSURE_PARAMS,
    target=str(folder / "pressure.grib2"),
)

for file in sorted(folder.iterdir()):
    print(f"Saved {file} ({file.stat().st_size / 1e6:.2f} MB)")
