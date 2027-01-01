#!/usr/bin/env python3
"""Local meeting room conflict report."""
import json
from pathlib import Path
import sys


def validate(records):
    if not isinstance(records, list):
        raise ValueError("Expected an array of reservations")
    seen = set()
    for record in records:
        if not isinstance(record, dict):
            raise ValueError("Invalid reservation")
        ident, room = record.get("id"), record.get("room")
        start, end = record.get("start"), record.get("end")
        if (not isinstance(ident, str) or not ident or ident in seen
                or not isinstance(room, str) or not room
                or type(start) is not int or type(end) is not int
                or not 0 <= start < end <= 1440):
            raise ValueError("Invalid reservation")
        seen.add(ident)


def report(records):
    validate(records)
    ordered = sorted(records, key=lambda x: (x["room"], x["start"], x["end"], x["id"]))
    conflicts = []
    for left, right in zip(ordered, ordered[1:]):
        if left["room"] == right["room"] and left["end"] > right["start"]:
            conflicts.append(sorted([left["id"], right["id"]]))
    return {"conflicts": sorted(conflicts)}


def main(argv):
    if len(argv) != 2 or argv[0] != "report":
        print("Usage: python3 booking.py report <input.json>", file=sys.stderr)
        return 2
    try:
        records = json.loads(Path(argv[1]).read_text(encoding="utf-8"))
        result = report(records)
    except (OSError, ValueError) as exc:
        print(str(exc), file=sys.stderr)
        return 2
    print(json.dumps(result, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
