import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import parse_log


class TestParseLog(unittest.TestCase):
    def test_haversine_one_degree_lat(self):
        dist = parse_log.haversine_m(-7.0, 112.0, -8.0, 112.0)
        self.assertAlmostEqual(dist, 111194.9, delta=50.0)

    def test_compute_metrics_bin_excludes_bench_idle(self):
        samples = {
            "voltages": [(0, 24.82), (60, 23.10), (120, 21.45)],
            "curr_tot_mah": [100, 4200, 11420],
            "gps_points": [
                (0, -7.2756, 112.7937, 10.0, 0.2),   # bench idle
                (10, -7.2756, 112.7937, 10.2, 0.3),  # bench idle
                (20, -7.2756, 112.7937, 25.0, 12.0), # airborne
                (30, -7.2746, 112.7937, 124.6, 18.0),
                (40, -7.2756, 112.7937, 15.0, 14.0),
            ],
            "rssi_values": [-72, -88, -80],
            "lq_values": [100, 85, 92],
            "armed_intervals": [(0, 120)],
        }
        res = parse_log.compute_metrics("BIN", samples)
        self.assertTrue(res["ok"])
        self.assertEqual(res["format"], "BIN")
        m = res["metrics"]
        self.assertEqual(m["voltage_pre_takeoff"], 24.82)
        self.assertEqual(m["voltage_post_landing"], 21.45)
        self.assertEqual(m["power_consumed_mah"], 11420)
        self.assertEqual(m["max_altitude_m"], 124.6)
        self.assertEqual(m["time_on_air_sec"], 30)  # intervals 10->20, 20->30, 30->40
        self.assertGreater(m["max_range_m"], 100.0)
        self.assertGreater(m["total_distance_m"], 200.0)
        self.assertEqual(m["rssi_min"], -88)
        self.assertEqual(m["lq_min"], 85)
        self.assertTrue(any("mAh" in w for w in res["warnings"]))
        self.assertFalse(any(".tlog" in w for w in res["warnings"]))

    def test_compute_metrics_missing_fields_return_null(self):
        res = parse_log.compute_metrics("TLOG", {})
        self.assertTrue(res["ok"])
        for val in res["metrics"].values():
            self.assertIsNone(val)
        self.assertTrue(any(".tlog" in w for w in res["warnings"]))

    def test_cli_missing_file_returns_json_error(self):
        script = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "parse_log.py")
        proc = subprocess.run([sys.executable, script, "--file", "does-not-exist.bin"], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 1)
        data = json.loads(proc.stdout)
        self.assertFalse(data["ok"])


if __name__ == "__main__":
    unittest.main()
