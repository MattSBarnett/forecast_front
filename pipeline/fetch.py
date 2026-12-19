"""Download global 2 m temperature, step 0, from the latest ECMWF IFS run."""

from pathlib import Path

from ecmwf.opendata import Client

target = Path(__file__).parent / "data" / "2t.grib2"
target.parent.mkdir(exist_ok=True)

result = Client(source="ecmwf").retrieve(
    type="fc",
    step=0,
    param="2t",
    target=str(target),
)

print(f"Run: {result.datetime:%Y-%m-%d %H} UTC")
print(f"Saved {target} ({target.stat().st_size / 1e6:.2f} MB)")
