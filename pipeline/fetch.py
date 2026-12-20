"""Download global 2 m temperature from the latest ECMWF IFS run."""

from pathlib import Path

from ecmwf.opendata import Client

# Forecast hours to download: 0, 3, 6 ... 48
STEPS = list(range(0, 49, 3))

target = Path(__file__).parent / "data" / "2t.grib2"
target.parent.mkdir(exist_ok=True)

# The AWS copy of the data: the ECMWF portal can be slow for larger downloads
result = Client(source="aws").retrieve(
    type="fc",
    step=STEPS,
    param="2t",
    target=str(target),
)

print(f"Run: {result.datetime:%Y-%m-%d %H} UTC")
print(f"Steps: {len(STEPS)}, up to +{STEPS[-1]} hours")
print(f"Saved {target} ({target.stat().st_size / 1e6:.2f} MB)")
