from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "EEGRT"))

from eeg_service import session_report


class WellbeingInteractionArchiveTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.root = Path(self.temp_dir.name)
        self.session_id = "4f5b2ca0-d923-4ff3-ae95-7c5c6e8f6407"
        metadata_dir = self.root / "metadata"
        metadata_dir.mkdir()
        (metadata_dir / "stream_metadata_test.json").write_text(json.dumps({
            "session_id": self.session_id,
            "sample_count": 1,
            "summary": {},
        }), encoding="utf-8")

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_session_report_loads_wellbeing_interactions(self):
        interactions_dir = self.root / "interactions"
        interactions_dir.mkdir()
        interaction = {
            "session_id": self.session_id,
            "type": "self_rating",
            "phase": "before",
            "rating": 3,
        }
        (interactions_dir / f"{self.session_id}.jsonl").write_text(
            json.dumps(interaction) + "\n", encoding="utf-8")

        report = session_report(self.session_id, self.root)

        self.assertEqual(report["wellbeing_interactions"], [interaction])

    def test_session_report_without_interactions_returns_empty_list(self):
        report = session_report(self.session_id, self.root)

        self.assertEqual(report["wellbeing_interactions"], [])

    def test_session_report_reports_corrupt_interaction_log(self):
        interactions_dir = self.root / "interactions"
        interactions_dir.mkdir()
        (interactions_dir / f"{self.session_id}.jsonl").write_text(
            "{not json}\n", encoding="utf-8")

        with self.assertRaisesRegex(ValueError, "Cannot read wellbeing interaction"):
            session_report(self.session_id, self.root)


if __name__ == "__main__":
    unittest.main()
