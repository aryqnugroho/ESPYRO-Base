import json
import os
import subprocess
import sys
import types
import unittest
from unittest import mock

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
            "rssi_values": [(5, -110), (20, -72), (30, -88), (40, -80)],  # t=5 is still on the bench
            "lq_values": [(5, 0), (20, 100), (30, 85), (40, 92)],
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

    def test_stuck_current_sensor_is_not_reported_as_mah(self):
        samples = {"voltages": [(0, 24.0)], "curr_tot_mah": [32136, 68348], "currents": [119.99] * 200}
        res = parse_log.compute_metrics("BIN", samples)
        self.assertIsNone(res["metrics"]["power_consumed_mah"])
        self.assertTrue(any("120.0 A" in w for w in res["warnings"]))

    def test_voltage_only_log_explains_missing_mah(self):
        nan = float("nan")
        res = parse_log.compute_metrics("BIN", {"voltages": [(0, 24.0)], "curr_tot_mah": [nan], "currents": [nan]})
        self.assertIsNone(res["metrics"]["power_consumed_mah"])
        self.assertIn(parse_log.CURRENT_MISSING_WARNING, res["warnings"])

    def test_bin_messages_map_to_samples(self):
        def msg(mtype, t, **fields):
            return types.SimpleNamespace(get_type=lambda: mtype, _timestamp=t, **fields)

        gps = {"Status": 3, "Lat": -7.6, "Lng": 112.8, "Alt": 154.4, "Spd": 20.0}
        messages = iter([
            msg("BARO", 1, Alt=5.0),
            msg("POS", 1, RelHomeAlt=122.4),
            msg("BARO", 1, Alt=9.0),
            msg("GPS", 2, I=0, **gps),
            msg("GPS", 2, I=1, **gps),
            msg("RAD", 3, RSSI=252, RemRSSI=103, RemNoise=0),
            msg("RAD", 3, RSSI=180, RemRSSI=170, RemNoise=45),  # SiK radio: other units
            msg("RSSI", 3, RXRSSI=1.0, RXLQ=-1.0),
            None,
        ])
        conn = types.SimpleNamespace(recv_match=lambda **_: next(messages))
        mavutil = types.SimpleNamespace(mavlink_connection=lambda _path: conn)
        with mock.patch.dict(sys.modules, {"pymavlink": types.SimpleNamespace(mavutil=mavutil)}):
            samples = parse_log.extract_with_pymavlink("x.bin", "BIN")
        self.assertEqual(samples["gps_points"], [(2.0, -7.6, 112.8, 122.4, 20.0)])
        self.assertEqual(samples["lq_values"], [(3.0, 99.0)])
        self.assertEqual(samples["rssi_values"], [(3.0, -103.0)])

    def test_cli_missing_file_returns_json_error(self):
        script = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "parse_log.py")
        proc = subprocess.run([sys.executable, script, "--file", "does-not-exist.bin"], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 1)
        data = json.loads(proc.stdout)
        self.assertFalse(data["ok"])


if __name__ == "__main__":
    unittest.main()
