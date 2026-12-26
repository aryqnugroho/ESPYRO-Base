#!/usr/bin/env python3
"""On-demand ArduPilot DataFlash (.bin) and MAVLink (.tlog) CLI parser for ESPYRO Base."""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
from typing import Any


TLOG_WARNING = (
    "Telemetry log (.tlog) bisa bolong saat sinyal putus. "
    "Cocokkan angkanya dengan DataFlash (.bin) atau hasil charger."
)
POWER_MODULE_WARNING = (
    "mAh berasal dari power module. Cocokkan dengan mAh yang masuk saat charging jika belum dikalibrasi."
)
CURRENT_FROZEN_WARNING = (
    "Sensor arus macet di {amps:.1f} A sepanjang log, jadi mAh tidak diisi. "
    "Periksa BATT_CURR_PIN dan kabel power module, lalu isi mAh dari charger."
)
CURRENT_MISSING_WARNING = (
    "Log ini tidak merekam arus, jadi mAh tidak diisi. Isi mAh dari charger. "
    "Agar terisi otomatis, pasang sensor arus dan set BATT_MONITOR = 4."
)

# Skipping other message types keeps a 45 MB log near 5 s instead of 20 s.
BIN_TYPES = ["BAT", "CURR", "GPS", "POS", "BARO", "EV", "RAD", "RSSI"]


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2.0) ** 2
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def _r2(value: float | None) -> float | None:
    return round(value, 2) if value is not None and math.isfinite(value) else None


def compute_metrics(fmt: str, samples: dict[str, Any]) -> dict[str, Any]:
    """Aggregate normalized telemetry samples into the strict PRD JSON contract."""
    voltages: list[tuple[float, float]] = [
        (t, v) for t, v in samples.get("voltages", []) if v is not None and v > 0
    ]
    gps_points: list[tuple[float, float, float, float | None, float | None]] = [
        p
        for p in samples.get("gps_points", [])
        if p[1] is not None and p[2] is not None and not (p[1] == 0.0 and p[2] == 0.0)
    ]
    curr_tot: list[float] = [c for c in samples.get("curr_tot_mah", []) if c is not None and c >= 0]
    currents: list[float] = [c for c in samples.get("currents", []) if c is not None and math.isfinite(c)]
    # A real sensor always moves with throttle; a flat reading means it is stuck or unplugged.
    current_frozen = len(currents) >= 100 and max(currents) - min(currents) < 0.01
    if current_frozen:
        curr_tot = []

    # The link is often off or out of view on the bench, so only the flight itself counts.
    moving = [p[0] for p in gps_points if p[4] is not None and p[4] >= 2.0]
    link_from, link_to = (moving[0], moving[-1]) if moving else (-math.inf, math.inf)
    rssi_values: list[float] = [r for t, r in samples.get("rssi_values", []) if link_from <= t <= link_to]
    lq_values: list[float] = [l for t, l in samples.get("lq_values", []) if link_from <= t <= link_to]
    armed_intervals: list[tuple[float, float]] = [
        (s, e) for s, e in samples.get("armed_intervals", []) if e > s
    ]

    voltage_pre = _r2(voltages[0][1]) if voltages else None
    voltage_post = _r2(voltages[-1][1]) if voltages else None

    total_distance_m: float | None = None
    max_range_m: float | None = None
    time_on_air_sec: int | None = None
    max_alt: float | None = None
    avg_speed: float | None = None
    max_speed: float | None = None

    if gps_points:
        alts = [p[3] for p in gps_points if p[3] is not None]
        if alts:
            max_alt = _r2(max(alts))
        speeds = [p[4] for p in gps_points if p[4] is not None and p[4] >= 0]
        flight_speeds = [s for s in speeds if s >= 2.0]
        if flight_speeds:
            avg_speed = _r2(sum(flight_speeds) / len(flight_speeds))
            max_speed = _r2(max(flight_speeds))
        elif speeds:
            avg_speed = _r2(sum(speeds) / len(speeds))
            max_speed = _r2(max(speeds))

    if len(gps_points) >= 2:
        home_lat, home_lon = gps_points[0][1], gps_points[0][2]
        dist_sum = 0.0
        max_rng = 0.0
        airborne_sec = 0.0
        for i in range(1, len(gps_points)):
            t0, lat0, lon0, _, spd0 = gps_points[i - 1]
            t1, lat1, lon1, _, spd1 = gps_points[i]
            dist_sum += haversine_m(lat0, lon0, lat1, lon1)
            rng = haversine_m(home_lat, home_lon, lat1, lon1)
            if rng > max_rng:
                max_rng = rng
            if t1 > t0 and ((spd0 is not None and spd0 >= 2.0) or (spd1 is not None and spd1 >= 2.0)):
                # Cap single-gap contribution to avoid inflated duration after RF dropouts
                airborne_sec += min(t1 - t0, 30.0)
        total_distance_m = _r2(dist_sum)
        max_range_m = _r2(max_rng)
        if airborne_sec > 0:
            time_on_air_sec = int(round(airborne_sec))

    if time_on_air_sec is None and armed_intervals:
        time_on_air_sec = int(round(sum(e - s for s, e in armed_intervals)))

    power_consumed_mah = int(round(max(curr_tot))) if curr_tot else None
    rssi_min = _r2(min(rssi_values)) if rssi_values else None
    lq_min = _r2(min(lq_values)) if lq_values else None

    warnings: list[str] = []
    if fmt == "TLOG":
        warnings.append(TLOG_WARNING)
    if power_consumed_mah is not None:
        warnings.append(POWER_MODULE_WARNING)
    elif current_frozen:
        warnings.append(CURRENT_FROZEN_WARNING.format(amps=currents[0]))
    elif voltages:
        warnings.append(CURRENT_MISSING_WARNING)

    return {
        "ok": True,
        "format": fmt,
        "metrics": {
            "voltage_pre_takeoff": voltage_pre,
            "voltage_post_landing": voltage_post,
            "time_on_air_sec": time_on_air_sec,
            "total_distance_m": total_distance_m,
            "max_range_m": max_range_m,
            "power_consumed_mah": power_consumed_mah,
            "max_altitude_m": max_alt,
            "avg_speed_ms": avg_speed,
            "max_speed_ms": max_speed,
            "rssi_min": rssi_min,
            "lq_min": lq_min,
        },
        "warnings": warnings,
    }


def extract_with_pymavlink(file_path: str, fmt: str) -> dict[str, Any]:
    from pymavlink import mavutil  # Lazy import keeps CLI error reporting clean when missing

    conn = mavutil.mavlink_connection(file_path)
    voltages: list[tuple[float, float]] = []
    curr_tot: list[float] = []
    currents: list[float] = []
    gps_points: list[tuple[float, float, float, float | None, float | None]] = []
    rssi_values: list[tuple[float, float]] = []
    lq_values: list[tuple[float, float]] = []
    armed_intervals: list[tuple[float, float]] = []

    armed_start: float | None = None
    last_speed: float | None = None
    last_alt: float | None = None
    has_pos = False
    last_t = 0.0

    while True:
        msg = conn.recv_match(type=BIN_TYPES if fmt == "BIN" else None, blocking=False)
        if msg is None:
            break
        mtype = msg.get_type()
        ts = getattr(msg, "_timestamp", None)
        if ts is None:
            t_us = getattr(msg, "TimeUS", None)
            ts = (t_us / 1e6) if t_us is not None else last_t
        t_sec = float(ts)
        if t_sec > last_t:
            last_t = t_sec

        if fmt == "BIN":
            if mtype in ("BAT", "CURR"):
                v = getattr(msg, "Volt", None)
                if v is not None:
                    voltages.append((t_sec, float(v)))
                c_tot = getattr(msg, "CurrTot", None)
                if c_tot is not None:
                    curr_tot.append(float(c_tot))
                amps = getattr(msg, "Curr", None)
                if amps is not None:
                    currents.append(float(amps))
            elif mtype == "GPS":
                status = getattr(msg, "Status", 0)
                # A second GPS (I=1) would interleave with the first and double the distance.
                if status >= 3 and getattr(msg, "I", 0) == 0:
                    lat = float(getattr(msg, "Lat", 0.0))
                    lon = float(getattr(msg, "Lng", 0.0))
                    spd = getattr(msg, "Spd", last_speed)
                    # GPS.Alt is above sea level; the form wants height above home, as in .tlog.
                    gps_points.append((t_sec, lat, lon, last_alt, float(spd) if spd is not None else None))
            elif mtype == "POS":
                alt = getattr(msg, "RelHomeAlt", None)
                if alt is not None:
                    has_pos = True
                    last_alt = float(alt)
            elif mtype == "BARO":
                alt = getattr(msg, "Alt", None)
                if alt is not None and not has_pos:
                    last_alt = float(alt)
            elif mtype == "EV":
                ev_id = getattr(msg, "Id", None)
                if ev_id == 10 and armed_start is None:
                    armed_start = t_sec
                elif ev_id == 11 and armed_start is not None:
                    armed_intervals.append((armed_start, t_sec))
                    armed_start = None
            elif mtype == "RAD":
                # ELRS in MAVLink mode reports LQ * 2.55 as RSSI and -dBm as RemRSSI, with RemNoise fixed at 0.
                # SiK radios use the same message with other units, so they are left out.
                if msg.RemNoise == 0 and msg.RemRSSI > 0:
                    lq_values.append((t_sec, float(round(msg.RSSI / 2.55))))
                    rssi_values.append((t_sec, -float(msg.RemRSSI)))
            elif mtype == "RSSI":
                lq = getattr(msg, "RXLQ", None)
                if lq is not None and lq >= 0:  # -1 means the receiver does not report it
                    lq_values.append((t_sec, float(lq)))
        else:
            if mtype == "SYS_STATUS":
                mv = getattr(msg, "voltage_battery", None)
                if mv is not None and mv > 0 and mv != 65535:
                    voltages.append((t_sec, float(mv) / 1000.0))
            elif mtype == "BATTERY_STATUS":
                mah = getattr(msg, "current_consumed", None)
                if mah is not None and mah >= 0:
                    curr_tot.append(float(mah))
            elif mtype == "VFR_HUD":
                spd = getattr(msg, "groundspeed", None)
                alt = getattr(msg, "alt", None)
                if spd is not None:
                    last_speed = float(spd)
                if alt is not None:
                    last_alt = float(alt)
            elif mtype == "GLOBAL_POSITION_INT":
                lat = float(getattr(msg, "lat", 0)) / 1e7
                lon = float(getattr(msg, "lon", 0)) / 1e7
                rel_alt = float(getattr(msg, "relative_alt", 0)) / 1000.0
                gps_points.append((t_sec, lat, lon, rel_alt, last_speed))
            elif mtype == "HEARTBEAT":
                base_mode = getattr(msg, "base_mode", 0)
                is_armed = bool(base_mode & 128)
                if is_armed and armed_start is None:
                    armed_start = t_sec
                elif not is_armed and armed_start is not None:
                    armed_intervals.append((armed_start, t_sec))
                    armed_start = None
            elif mtype in ("RADIO_STATUS", "RC_CHANNELS"):
                rssi = getattr(msg, "rssi", None)
                if rssi is not None and rssi != 255:
                    rssi_values.append((t_sec, float(rssi)))

    if armed_start is not None and last_t > armed_start:
        armed_intervals.append((armed_start, last_t))

    return {
        "voltages": voltages,
        "curr_tot_mah": curr_tot,
        "currents": currents,
        "gps_points": gps_points,
        "rssi_values": rssi_values,
        "lq_values": lq_values,
        "armed_intervals": armed_intervals,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="ESPYRO Base ArduPilot log parser")
    parser.add_argument("--file", required=True, help="Path to .bin or .tlog file")
    args = parser.parse_args(argv)

    path = args.file
    if not os.path.isfile(path):
        print(json.dumps({"ok": False, "error": f"File not found: {path}"}))
        return 1

    ext = os.path.splitext(path)[1].lower()
    if ext == ".bin":
        fmt = "BIN"
    elif ext == ".tlog":
        fmt = "TLOG"
    else:
        print(json.dumps({"ok": False, "error": f"Format file {ext or 'tanpa ekstensi'} tidak didukung. Unggah file .bin atau .tlog."}))
        return 1

    try:
        samples = extract_with_pymavlink(path, fmt)
    except ImportError:
        print(json.dumps({
            "ok": False,
            "error": "pymavlink belum terpasang di Python server, jadi log tidak terbaca. "
            "Pasang lewat langkah \"Parser log penerbangan\" di README, lalu unggah ulang.",
        }))
        return 1
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}))
        return 1

    result = compute_metrics(fmt, samples)
    if all(value is None for value in result["metrics"].values()):
        print(json.dumps({"ok": False, "error": "Tidak ada data penerbangan di file ini. Pastikan filenya log ArduPilot yang utuh."}))
        return 1

    print(json.dumps(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
