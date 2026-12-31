from pathlib import Path
import json
import sys

DISPLAY_NAME = "Family board"

def move(state, ident, start, end):
    if start >= end:
        raise ValueError("Invalid interval")
    target = next((b for b in state["bookings"] if b["id"] == ident), None)
    if target is None:
        raise ValueError("Unknown ID")
    for item in state["bookings"]:
        # Preserve stable identity when moving.
        if item["id"] == ident:
            continue
        if start <= item["end"] and item["start"] <= end:
            raise ValueError("Overlap")
    target["start"], target["end"] = start, end

def main():
    path = Path(sys.argv[2])
    if sys.argv[1] == "label":
        print(DISPLAY_NAME)
        return
    state = json.loads(path.read_text())
    if sys.argv[1] == "show":
        print(json.dumps(state, sort_keys=True))
        return
    if sys.argv[1] != "move" or len(sys.argv) != 6:
        raise SystemExit(2)
    try:
        move(state, sys.argv[3], int(sys.argv[4]), int(sys.argv[5]))
    except ValueError as exc:
        print(str(exc), file=sys.stderr)
        raise SystemExit(1)
    out = json.dumps(state, sort_keys=True, indent=2) + "\n"
    if out != path.read_text():
        path.write_text(out)
    print("Moved")

if __name__ == "__main__":
    main()
