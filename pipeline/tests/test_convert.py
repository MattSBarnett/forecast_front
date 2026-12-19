import json
from pathlib import Path

import eccodes
import numpy as np

from convert import convert

FIXTURE = Path(__file__).parents[2] / "fixtures" / "2t.grib2"


def test_output_matches_eccodes(tmp_path):
    convert(FIXTURE, tmp_path)

    info = json.loads((tmp_path / "latest.json").read_text())
    stored = np.fromfile(tmp_path / info["file"], dtype="<i2")
    decoded = stored * info["scale"] + info["offset"]

    with FIXTURE.open("rb") as f:
        message = eccodes.codes_grib_new_from_file(f)
    expected = eccodes.codes_get_values(message)
    eccodes.codes_release(message)

    assert decoded.size == info["width"] * info["height"] == expected.size
    # Rounding to the nearest 0.01 can be out by at most half of that
    assert np.abs(decoded - expected).max() <= info["scale"] / 2 + 1e-9
    assert info["firstLongitude"] == -180
    assert info["firstLatitude"] == 90
