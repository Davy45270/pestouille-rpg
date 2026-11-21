"""Exécution ciblée : python3 tests/assets/test_effacer_miroir.py."""
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools/assets"))
from decouper import effacer


class EffacementMiroirTest(unittest.TestCase):
    def test_la_zone_recoit_la_source_retournee_horizontalement(self):
        rouge, vert, bleu, noir = b"\xff\x00\x00", b"\x00\xff\x00", b"\x00\x00\xff", b"\x00\x00\x00"
        with tempfile.TemporaryDirectory() as tmp:
            planche = Path(tmp) / "planche.ppm"
            resultat = Path(tmp) / "resultat.png"
            planche.write_bytes(b"P6\n6 1\n255\n" + rouge + vert + bleu + noir * 3)
            effacer(str(planche), [{
                "zone": [3, 1, 3, 0],
                "source": [0, 0],
                "methode": "clonage",
                "plume": 0,
                "miroir": True,
            }], str(resultat))
            pixels = subprocess.check_output(["magick", str(resultat), "-depth", "8", "rgb:-"])
            self.assertEqual(pixels, rouge + vert + bleu + bleu + vert + rouge)


if __name__ == "__main__":
    unittest.main(verbosity=2)
