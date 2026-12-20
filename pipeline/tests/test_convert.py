import json
from pathlib import Path

import eccodes
import numpy as np
import pytest

from convert import convert, read_messages

FIXTURE = Path(__file__).parents[2] / "fixtures" / "2t.grib2"


@pytest.fixture
def two_steps(tmp_path):
    """A GRIB2 file with two steps, out of order, made from the fixture."""
    path = tmp_path / "two_steps.grib2"
    with path.open("wb") as out:
        for step in (3, 0):
            with FIXTURE.open("rb") as f:
                message = eccodes.codes_grib_new_from_file(f)
            eccodes.codes_set(message, "step", step)
            eccodes.codes_write(message, out)
            eccodes.codes_release(message)
    return path


def test_output_matches_eccodes(tmp_path, two_steps):
    output = tmp_path / "out"
    convert(two_steps, output)

    info = json.loads((output / "latest.json").read_text())
    expected = next(eccodes.codes_get_values(m) for m in read_messages(FIXTURE))

    for entry in info["steps"]:
        stored = np.fromfile(output / entry["file"], dtype="<i2")
        decoded = stored * info["scale"] + info["offset"]
        assert decoded.size == info["width"] * info["height"] == expected.size
        # Rounding to the nearest 0.01 can be out by at most half of that
        assert np.abs(decoded - expected).max() <= info["scale"] / 2 + 1e-9

    assert info["firstLongitude"] == -180
    assert info["firstLatitude"] == 90


def test_steps_are_listed_in_order(tmp_path, two_steps):
    convert(two_steps, tmp_path / "out")
    info = json.loads((tmp_path / "out" / "latest.json").read_text())

    assert [s["step"] for s in info["steps"]] == [0, 3]
    assert [s["file"] for s in info["steps"]] == ["2t_000.bin", "2t_003.bin"]
    assert info["steps"][0]["validTime"] == "2026-12-19T06:00:00+00:00"
    assert info["steps"][1]["validTime"] == "2026-12-19T09:00:00+00:00"
    assert info["file"] == "2t_000.bin"
