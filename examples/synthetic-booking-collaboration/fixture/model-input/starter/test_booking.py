import json
from pathlib import Path
import unittest
from booking import report


class ReportTests(unittest.TestCase):
    def test_sample(self):
        records = json.loads(Path(__file__).with_name("reservations.json").read_text())
        self.assertEqual(report(records), {"conflicts": [["a", "b"]]})

    def test_empty(self):
        self.assertEqual(report([]), {"conflicts": []})

    def test_invalid_interval(self):
        with self.assertRaises(ValueError):
            report([{"id": "a", "room": "x", "start": 10, "end": 10}])


if __name__ == "__main__":
    unittest.main()
