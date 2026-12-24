import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import eccodes
import numpy as np
import pytest

from convert import convert, read_messages

FIXTURE = Path(__file__).parents[2] / "fixtures" / "2t.grib2"
FIXTURE_RUN = datetime(2026, 12, 19, 6, tzinfo=timezone.utc)


def write_copies(path: Path, changes: list[dict]):
    """Write a GRIB2 file holding a copy of the fixture for each set of changes."""
    with path.open("wb") as out:
        for change in changes:
            with FIXTURE.open("rb") as f:
                message = eccodes.codes_grib_new_from_file(f)
            for key, value in change.items():
                eccodes.codes_set(message, key, value)
            eccodes.codes_write(message, out)
            eccodes.codes_release(message)


@pytest.fixture
def grib(tmp_path):
    """Steps 3 and 0 of the same variable, out of order."""
    path = tmp_path / "test.grib2"
    write_copies(path, [{"step": 3}, {"step": 0}])
    return path


def load(output: Path):
    return json.loads((output / "latest.json").read_text())


def test_values_match_eccodes(tmp_path, grib):
    output = tmp_path / "out"
    convert([grib], output)

    catalogue = load(output)
    variable = catalogue["variables"][0]
    expected = next(eccodes.codes_get_values(m) for _, _, m in read_messages([FIXTURE]))

    for level in variable["levels"]:
        for time in level["times"]:
            stored = np.fromfile(output / time["file"], dtype="<i2")
            decoded = stored * variable["scale"] + variable["offset"]
            assert decoded.size == catalogue["grid"]["width"] * catalogue["grid"]["height"] == expected.size
            # Rounding to the nearest stored step can be out by at most half of one
            assert np.abs(decoded - expected).max() <= variable["scale"] / 2 + 1e-9


def test_file_values_can_be_recovered(tmp_path, grib):
    """Moving each stored value to the nearest one the file can hold gives back the original."""
    output = tmp_path / "out"
    convert([grib], output)
    variable = load(output)["variables"][0]
    time = variable["levels"][0]["times"][0]
    reference, step = time["packing"]["reference"], time["packing"]["step"]
    expected = next(eccodes.codes_get_values(m) for _, _, m in read_messages([FIXTURE]))

    decoded = np.fromfile(output / time["file"], dtype="<i2") * variable["scale"] + variable["offset"]
    recovered = reference + np.round((decoded - reference) / step) * step
    assert np.abs(recovered - expected).max() < 1e-9


def test_catalogue_describes_the_fields(tmp_path, grib):
    output = tmp_path / "out"
    convert([grib], output)
    catalogue = load(output)

    assert catalogue["grid"]["west"] == -180
    assert catalogue["grid"]["north"] == 90

    [variable] = catalogue["variables"]
    assert variable["id"] == "2t_heightAboveGround"
    assert variable["units"] == "K"
    assert variable["centre"] == "ecmf"
    assert [level["level"] for level in variable["levels"]] == [2]

    times = variable["levels"][0]["times"]
    assert [t["step"] for t in times] == [0, 3]
    assert times[0]["validTime"] == FIXTURE_RUN.isoformat()
    assert times[1]["validTime"] == (FIXTURE_RUN + timedelta(hours=3)).isoformat()
    assert times[0]["file"] == "2t_heightAboveGround/2/20261219T0600.bin"


def test_header_text(tmp_path, grib):
    """Each field gets its own message as text, without the data values."""
    output = tmp_path / "out"
    convert([grib], output)
    times = load(output)["variables"][0]["levels"][0]["times"]
    first, second = [(output / t["header"]).read_text(encoding="utf-8") for t in times]

    # The fixture file holds step 3 first, then step 0
    assert first.startswith("test.grib2, message 2\n")
    assert "forecastTime = 0\n" in first
    assert second.startswith("test.grib2, message 1\n")
    assert "forecastTime = 3\n" in second

    assert "codedValues = (1038240," in first
    assert "more values" not in first
    assert first.rstrip().endswith("7777 = 7777")


def test_raw_messages(tmp_path, grib):
    """Put back together in their original order, the messages are the same as the file."""
    output = tmp_path / "out"
    convert([grib], output)
    first, second = load(output)["variables"][0]["levels"][0]["times"]

    # The fixture file holds step 3 first, then step 0
    assert (output / second["message"]).read_bytes() + (output / first["message"]).read_bytes() == grib.read_bytes()


def test_code_tables(tmp_path, grib):
    """Every code table named in the headers is written out, with the meanings the headers give."""
    output = tmp_path / "out"
    convert([grib], output)
    tables = json.loads((output / "tables.json").read_text(encoding="utf-8"))
    header = load(output)["variables"][0]["levels"][0]["times"][0]["header"]
    text = (output / header).read_text(encoding="utf-8")

    named = re.findall(r" = (\d+) \[(.*?) *\((\S+\.table)\) \]", text)
    assert len(named) > 20
    for code, meaning, name in named:
        # Flags are printed as their bits, which aren't in the table as they are
        if not re.fullmatch("[01]{8}", meaning):
            assert [code, meaning] in [[row[0], row[2]] for row in tables[name]["rows"]]

    assert tables["grib2/tables/32/3.4.table"]["title"].startswith("Flag table 3.4")


def test_newest_run_wins(tmp_path):
    """The same valid time from two runs: only the newer run is kept."""
    path = tmp_path / "runs.grib2"
    # 06 UTC step 0 and 03 UTC step 3 are both valid at 06 UTC
    write_copies(path, [{"step": 0}, {"dataTime": 300, "step": 3}])
    convert([path], tmp_path / "out")

    [time] = load(tmp_path / "out")["variables"][0]["levels"][0]["times"]
    assert time["run"] == FIXTURE_RUN.isoformat()


def test_old_output_is_removed(tmp_path, grib):
    output = tmp_path / "out"
    output.mkdir()
    (output / "stale.bin").write_bytes(b"old")
    (output / "notes.txt").write_text("keep me")
    convert([grib], output)

    assert not (output / "stale.bin").exists()
    assert (output / "notes.txt").exists()
