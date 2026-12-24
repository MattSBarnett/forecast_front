"""Read the GRIB code tables that come with ecCodes, which say what each code in a header means."""

import ctypes
import os
import sys
from functools import cache
from pathlib import Path

import eccodes
from gribapi.bindings import library_path

# Where ecCodes says its tables are when they are built into its library
BUILT_IN = "/MEMFS/"


@cache
def libraries():
    """The library holding the built-in tables, and the C library to read them with. None if there isn't one."""
    found = sorted(Path(library_path).parent.glob("*eccodes_memfs*"))
    if not found:
        return None
    tables = ctypes.CDLL(str(found[0]))
    tables.codes_memfs_open.restype = ctypes.c_void_p
    tables.codes_memfs_open.argtypes = [ctypes.c_char_p]
    c = ctypes.CDLL("ucrtbase" if sys.platform == "win32" else None)
    c.fread.restype = ctypes.c_size_t
    c.fread.argtypes = [ctypes.c_void_p, ctypes.c_size_t, ctypes.c_size_t, ctypes.c_void_p]
    c.fclose.argtypes = [ctypes.c_void_p]
    return tables, c


def read_built_in(path: str) -> bytes | None:
    if not (found := libraries()):
        return None
    tables, c = found
    file = tables.codes_memfs_open(path.encode())
    if not file:
        return None
    content = b""
    buffer = ctypes.create_string_buffer(65536)
    while size := c.fread(buffer, 1, len(buffer), file):
        content += buffer.raw[:size]
    c.fclose(file)
    return content


def read_table(name: str) -> dict | None:
    """One table, such as "grib2/tables/32/1.2.table", or None if it can't be found."""
    for folder in eccodes.codes_definition_path().split(os.pathsep):
        path = f"{folder}/{name}"
        if path.startswith(BUILT_IN):
            content = read_built_in(path)
        else:
            content = Path(path).read_bytes() if Path(path).is_file() else None
        if content is not None:
            return parse_table(content.decode("utf-8", errors="replace"))
    return None


def parse_table(text: str) -> dict:
    """Each row is a code, its abbreviation and its meaning. In flag tables it's a bit, its value and its meaning."""
    lines = [line.strip() for line in text.splitlines()]
    title = lines[0].lstrip("# ") if lines and lines[0].startswith("#") else None
    rows = [line.split(maxsplit=2) for line in lines if line and not line.startswith("#")]
    return {"title": title, "rows": [row for row in rows if len(row) == 3]}
