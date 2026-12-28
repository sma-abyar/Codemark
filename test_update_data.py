"""Offline checks for the two public leaderboard formats."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import update_data as data


class DataTests(unittest.TestCase):
    def test_split_chunk_and_reference(self):
        chunks = ['{"rows":[{"agentName":"Cod', 'ex","id":1}],"benchmarkRows":["$x:rows:0"]}']
        page = "".join(f'self.__next_f.push([1,{json.dumps(c)}])' for c in chunks)
        rows = data.resolve_rows(data.decode_flight(page))
        self.assertEqual(rows, [{"agentName": "Codex", "id": 1}])

    def test_scores_keep_distinct_scales(self):
        fixtures = []
        for i in range(150):
            fixtures.append({
                "release": {"name": f"Model {i}"},
                "modelCreatorName": "Creator",
                "intelligenceIndex": 61.2,
                "omniscience": -15,
                "price1mOutputTokens": 0,
                "scores": {**dict.fromkeys(data.FRACTIONS, 0.435),
                           "aime-2025": 0, "aa-briefcase": 1399.2,
                           "gdpval-aa-normalized": -3.2, "ifbench": None,
                           "unknown": 10},
            })
        result = data.model_rows(json.dumps({"initialModels": fixtures}, separators=(",", ":")))[0]
        self.assertEqual(result["scores"]["gpqa-diamond"], 43.5)
        self.assertEqual(result["scores"]["aime-2025"], 0)
        self.assertEqual(result["scores"]["intelligenceIndex"], 61.2)
        self.assertEqual(result["scores"]["aa-briefcase"], 1399.2)
        self.assertEqual(result["scores"]["gdpval-aa-normalized"], -3.2)
        self.assertEqual(result["scores"]["omniscience"], -15)
        self.assertNotIn("ifbench", result["scores"])
        self.assertNotIn("unknown", result["scores"])
        self.assertIsNone(result["input"])
        self.assertEqual(result["output"], 0)

    def test_invalid_fractions(self):
        for v in [True, "0.5", float("nan"), -0.5, 65]:
            with self.assertRaises(ValueError):
                data.number(v, fraction=True)

    def test_failed_second_source_preserves_snapshot(self):
        with tempfile.TemporaryDirectory() as root:
            out = Path(root) / "data.js"
            out.write_text("previous", encoding="utf-8")
            with (patch.object(data, "OUT", str(out)),
                  patch.object(data, "fetch_blob", side_effect=["", '{"initialModels":[]}']),
                  patch.object(data, "resolve_rows", return_value=[{}] * 40),
                  patch.object(data, "map_row", return_value=(["agent", "model"], "creator", False)),
                  self.assertRaisesRegex(ValueError, "incomplete model")):
                data.main()
            self.assertEqual(out.read_text(encoding="utf-8"), "previous")

