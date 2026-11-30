"""Inspect an LSL outlet and write a metadata/sample-quality audit report.

This utility never writes EEG sample values. It only reports per-channel
summary statistics needed to diagnose stream labels, order, rate, and quality.
"""
from __future__ import annotations

import argparse
from dataclasses import dataclass
from datetime import datetime, timezone
import math
from pathlib import Path
import re
import statistics
import sys
import time
from typing import Any


EXPECTED_EEG_CHANNELS = [
    "Fp1", "Fp2", "F7", "F3", "Fz", "F4", "F8", "T3", "C3", "Cz",
    "C4", "T4", "T5", "P3", "Pz", "P4", "T6", "O1", "O2",
]
SCRIPT_DIR = Path(__file__).resolve().parent
DEFAULT_REPORT_DIR = SCRIPT_DIR / "reports"


@dataclass
class ChannelStats:
    finite_count: int = 0
    nonfinite_count: int = 0
    nonnumeric_count: int = 0
    minimum: float = math.inf
    maximum: float = -math.inf
    total: float = 0.0
    total_squares: float = 0.0

    def add(self, value: Any) -> None:
        try:
            number = float(value)
        except (TypeError, ValueError, OverflowError):
            self.nonnumeric_count += 1
            return
        if not math.isfinite(number):
            self.nonfinite_count += 1
            return
        self.finite_count += 1
        self.minimum = min(self.minimum, number)
        self.maximum = max(self.maximum, number)
        self.total += number
        self.total_squares += number * number

    def summary(self) -> tuple[float | None, float | None, float | None, float | None]:
        if not self.finite_count:
            return None, None, None, None
        mean = self.total / self.finite_count
        variance = max(0.0, self.total_squares / self.finite_count - mean * mean)
        return self.minimum, self.maximum, mean, math.sqrt(variance)


def _format(value: Any) -> str:
    if value is None:
        return "unavailable"
    if isinstance(value, float):
        return f"{value:.9g}"
    return str(value)


def _xml_channel_labels(info: Any) -> list[str]:
    labels: list[str] = []
    try:
        node = info.desc().child("channels").child("channel")
        for _ in range(int(info.channel_count())):
            label = ""
            for field in ("label", "name", "channel_name"):
                label = (node.child_value(field) or "").strip()
                if label:
                    break
            labels.append(label)
            node = node.next_sibling()
    except (AttributeError, TypeError, RuntimeError):
        return []
    return labels


def _channel_format(info: Any) -> str:
    value = info.channel_format()
    names = {0: "undefined", 1: "float32", 2: "double64", 3: "string",
             4: "int32", 5: "int16", 6: "int8", 7: "int64"}
    if hasattr(value, "name"):
        return str(value.name)
    try:
        return names.get(int(value), str(value))
    except (TypeError, ValueError):
        return str(value)


def _metadata(info: Any) -> dict[str, Any]:
    return {
        "name": str(info.name()),
        "type": str(info.type()),
        "source_id": str(info.source_id()),
        "uid": str(info.uid()),
        "channel_count": int(info.channel_count()),
        "nominal_rate_hz": float(info.nominal_srate()),
        "channel_format": _channel_format(info),
        "labels": _xml_channel_labels(info),
    }


def _canonical_electrode(label: str) -> str | None:
    expected = {name.casefold(): name for name in EXPECTED_EEG_CHANNELS}
    tokens = re.findall(r"[a-z0-9]+", str(label).casefold())
    matches = {token for token in tokens if token in expected}
    return expected[next(iter(matches))] if len(matches) == 1 else None


def _mapping_result(labels: list[str], channel_count: int) -> tuple[str, dict[str, int], list[str], list[str], list[str]]:
    if len(labels) < channel_count:
        labels = [*labels, *([""] * (channel_count - len(labels)))]
    labels = labels[:channel_count]
    recognized: dict[str, int] = {}
    duplicate_names: list[str] = []
    extras: list[str] = []
    for index, raw_label in enumerate(labels):
        label = str(raw_label).strip()
        if not label:
            continue
        electrode = _canonical_electrode(label)
        if electrode:
            if electrode in recognized:
                duplicate_names.append(electrode)
            else:
                recognized[electrode] = index
        else:
            extras.append(f"{index}: {label}")
    missing = [name for name in EXPECTED_EEG_CHANNELS if name not in recognized]
    duplicates = sorted(set(duplicate_names))
    if duplicates:
        state = f"INVALID: duplicate expected channel labels: {', '.join(duplicates)}"
    elif missing:
        if not any(str(label).strip() for label in labels):
            state = "UNRESOLVED: all channel labels are blank; do not infer electrode identities from position or values"
        else:
            state = "INCOMPLETE: missing expected channels: " + ", ".join(missing)
    else:
        state = "VERIFIED BY CHANNEL LABELS: all expected electrodes have unique labels"
    return state, recognized, missing, extras, duplicates


def _stream_line(index: int, meta: dict[str, Any]) -> str:
    label_summary = ", ".join(label if label else "<blank>" for label in meta["labels"])
    if not label_summary:
        label_summary = "not exposed by resolver"
    return (
        f"[{index}] name={meta['name']!r}; type={meta['type']!r}; "
        f"source_id={meta['source_id']!r}; uid={meta['uid']!r}; "
        f"channels={meta['channel_count']}; nominal_rate_hz={_format(meta['nominal_rate_hz'])}; "
        f"format={meta['channel_format']}; resolver_labels={label_summary}"
    )


def audit_stream(info: Any, index: int, duration_seconds: float, connect_timeout: float,
                 expected_rate_hz: float, rate_tolerance: float) -> list[str]:
    from pylsl import StreamInlet

    lines: list[str] = []
    resolver_meta = _metadata(info)
    lines.append("SELECTED STREAM (resolver metadata)")
    lines.append(_stream_line(index, resolver_meta))
    # pylsl/liblsl expects an integer max_buflen; passing 22.0 raises a ctypes
    # ArgumentError even though the value is numerically valid.
    max_buffer_seconds = int(math.ceil(max(10.0, duration_seconds + 2.0)))
    inlet = StreamInlet(info, max_buflen=max_buffer_seconds, processing_flags=0)
    lines.append(f"Connection requested with timeout: {connect_timeout:g} seconds")
    inlet.open_stream(timeout=connect_timeout)
    try:
        connected_info = inlet.info()
        meta = _metadata(connected_info)
        lines.append("")
        lines.append("CONNECTED INLET METADATA (used for channel inspection)")
        lines.append(_stream_line(index, meta))
        if meta["channel_count"] != resolver_meta["channel_count"]:
            lines.append(
                f"WARNING: resolver channel count {resolver_meta['channel_count']} differs from connected "
                f"inlet count {meta['channel_count']}"
            )
        labels = list(meta["labels"])
        if len(labels) < meta["channel_count"]:
            labels.extend([""] * (meta["channel_count"] - len(labels)))
        mapping_state, mapping, missing, extras, duplicates = _mapping_result(labels, meta["channel_count"])
        lines.append(f"Expected channel mapping: {mapping_state}")
        lines.append(f"Expected EEG channels: {', '.join(EXPECTED_EEG_CHANNELS)}")
        lines.append("Anonymous signal numbering (one-based display number; LSL index is zero-based):")
        for channel_index in range(meta["channel_count"]):
            label = labels[channel_index] if channel_index < len(labels) else ""
            lines.append(
                f"  Signal {channel_index + 1} (LSL index {channel_index}): "
                f"{label if label else '<blank>'}"
            )
        lines.append("Mapped EEG channel indices: " + (
            ", ".join(f"{name}={mapping[name]}" for name in EXPECTED_EEG_CHANNELS if name in mapping)
            or "none"))
        lines.append("Additional/non-EEG labeled fields: " + (", ".join(extras) or "none identified"))
        lines.append("Missing expected EEG labels: " + (", ".join(missing) or "none"))
        lines.append("Duplicate expected EEG labels: " + (", ".join(duplicates) or "none"))

        nominal = meta["nominal_rate_hz"]
        nominal_compatible = nominal > 0 and math.isclose(
            nominal, expected_rate_hz, rel_tol=rate_tolerance)
        lines.append("")
        lines.append("SAMPLE CAPTURE")
        lines.append(f"Capture duration requested: {duration_seconds:g} seconds")
        lines.append(f"Nominal LSL rate: {_format(nominal)} Hz")
        lines.append(f"Expected model rate for comparison only: {expected_rate_hz:g} Hz")
        lines.append(f"Nominal rate within {rate_tolerance * 100:g}% tolerance: {'yes' if nominal_compatible else 'no / unknown'}")

        timestamps: list[float] = []
        stats = [ChannelStats() for _ in range(meta["channel_count"])]
        sample_count = 0
        malformed_row_count = 0
        wrong_width_count = 0
        timestamp_missing_count = 0
        sample_python_types: set[str] = set()
        started = time.monotonic()
        capture_error: str | None = None
        while time.monotonic() - started < duration_seconds:
            try:
                samples, chunk_timestamps = inlet.pull_chunk(timeout=0.25, max_samples=512)
            except Exception as exc:  # preserve a useful partial audit on interruption
                capture_error = f"{type(exc).__name__}: {exc}"
                break
            if not samples:
                continue
            sample_count += len(samples)
            if len(chunk_timestamps) < len(samples):
                timestamp_missing_count += len(samples) - len(chunk_timestamps)
            for timestamp in chunk_timestamps:
                try:
                    timestamps.append(float(timestamp))
                except (TypeError, ValueError, OverflowError):
                    timestamps.append(float("nan"))
            for sample in samples:
                if not isinstance(sample, (list, tuple)):
                    malformed_row_count += 1
                    continue
                if len(sample) != meta["channel_count"]:
                    wrong_width_count += 1
                if len(sample) < meta["channel_count"]:
                    malformed_row_count += 1
                for channel_index in range(meta["channel_count"]):
                    if channel_index < len(sample):
                        sample_python_types.add(type(sample[channel_index]).__name__)
                        stats[channel_index].add(sample[channel_index])
                    else:
                        stats[channel_index].nonnumeric_count += 1

        finite_timestamps = [value for value in timestamps if math.isfinite(value)]
        intervals = [right - left for left, right in zip(finite_timestamps, finite_timestamps[1:])]
        positive_intervals = [value for value in intervals if value > 0]
        median_interval = statistics.median(positive_intervals) if positive_intervals else None
        observed_span_rate = (
            (len(finite_timestamps) - 1) / (finite_timestamps[-1] - finite_timestamps[0])
            if len(finite_timestamps) > 1 and finite_timestamps[-1] > finite_timestamps[0]
            else None
        )
        observed_median_rate = 1.0 / median_interval if median_interval else None
        duration = finite_timestamps[-1] - finite_timestamps[0] if len(finite_timestamps) > 1 else None
        nonfinite_timestamp_count = len(timestamps) - len(finite_timestamps)
        nonpositive_intervals = sum(value <= 0 for value in intervals)
        gap_limit = 1.5 * median_interval if median_interval else None
        gap_count = sum(value > gap_limit for value in intervals) if gap_limit else 0

        lines.append(f"Samples received: {sample_count}")
        lines.append(f"Timestamp values received: {len(timestamps)}")
        lines.append(f"Missing timestamps relative to samples: {timestamp_missing_count}")
        lines.append(f"Non-finite timestamps: {nonfinite_timestamp_count}")
        lines.append(f"Observed duration from LSL timestamps: {_format(duration)} seconds")
        lines.append(f"Observed rate from full timestamp span: {_format(observed_span_rate)} Hz")
        lines.append(f"Observed rate from median positive interval: {_format(observed_median_rate)} Hz")
        lines.append(f"Median positive sample interval: {_format(median_interval)} seconds")
        lines.append(f"Non-positive timestamp intervals: {nonpositive_intervals}")
        lines.append(f"Intervals greater than 1.5x median interval: {gap_count}")
        lines.append(f"Sample value Python types seen: {', '.join(sorted(sample_python_types)) or 'none'}")
        lines.append(f"Rows with unexpected sample width: {wrong_width_count}")
        lines.append(f"Malformed sample rows: {malformed_row_count}")
        invalid_channels = [
            str(index) for index, value in enumerate(stats)
            if value.nonfinite_count or value.nonnumeric_count
        ]
        flat_channels = []
        empty_channels = []
        for index, value in enumerate(stats):
            _, _, _, channel_std = value.summary()
            if value.finite_count == 0:
                empty_channels.append(str(index))
            elif channel_std is not None and channel_std <= 1e-12:
                flat_channels.append(str(index))
        lines.append("Channels containing invalid values (zero-based indices): " +
                     (", ".join(invalid_channels) or "none"))
        lines.append("Channels with no finite samples (zero-based indices): " +
                     (", ".join(empty_channels) or "none"))
        lines.append("Flat channels (std <= 1e-12; check signal/units; zero-based indices): " +
                     (", ".join(flat_channels) or "none"))
        if capture_error:
            lines.append(f"CAPTURE ERROR: {capture_error}")

        lines.append("")
        lines.append("PER-CHANNEL NUMERIC QUALITY SUMMARY (raw EEG values are not written to this report)")
        lines.append("signal | LSL index | label | finite | nonfinite | nonnumeric | min | max | mean | std")
        for channel_index, channel_stats in enumerate(stats):
            label = labels[channel_index] if channel_index < len(labels) else ""
            minimum, maximum, mean, std = channel_stats.summary()
            lines.append(
                f"Signal {channel_index + 1} | {channel_index} | {label or '<blank>'} | {channel_stats.finite_count} | "
                f"{channel_stats.nonfinite_count} | {channel_stats.nonnumeric_count} | "
                f"{_format(minimum)} | {_format(maximum)} | {_format(mean)} | {_format(std)}"
            )

        lines.append("")
        lines.append("AUDIT CONCLUSION")
        if mapping_state.startswith("VERIFIED"):
            lines.append("Channel identities can be mapped from connected LSL labels; confirm the labels match the EEGStudio montage.")
        else:
            lines.append("Channel-to-electrode mapping is not established. Do not use positional guesses for model predictions.")
        if observed_span_rate is None:
            lines.append("Observed sampling rate could not be established from the captured timestamps.")
        elif not math.isclose(observed_span_rate, expected_rate_hz, rel_tol=rate_tolerance):
            lines.append("Observed rate differs from the configured model rate; inference should remain blocked pending investigation.")
        else:
            lines.append("Observed rate is numerically compatible with the model rate; this is not a calibration or hardware certification.")
        lines.append("Signal units and raw-versus-processed status remain unknown unless verified separately.")
        return lines
    finally:
        try:
            inlet.close_stream()
        except Exception:
            pass


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stream-index", type=int,
                        help="explicit stream index from the discovered stream list; never auto-selects")
    parser.add_argument("--duration", type=float, default=15.0,
                        help="seconds to inspect actual samples (default: 15)")
    parser.add_argument("--resolve-wait", type=float, default=3.0,
                        help="seconds to wait for LSL discovery (default: 3)")
    parser.add_argument("--connect-timeout", type=float, default=10.0,
                        help="seconds to wait for the selected inlet (default: 10)")
    parser.add_argument("--expected-rate", type=float, default=500.0,
                        help="comparison rate from current training configuration (default: 500)")
    parser.add_argument("--rate-tolerance", type=float, default=0.02,
                        help="relative tolerance for rate comparison (default: 0.02)")
    parser.add_argument("--report-dir", type=Path, default=DEFAULT_REPORT_DIR,
                        help="directory for the plain-text report")
    args = parser.parse_args(argv)
    if args.duration <= 0 or args.resolve_wait <= 0 or args.connect_timeout <= 0:
        parser.error("duration, resolve-wait, and connect-timeout must be positive")
    if args.expected_rate <= 0 or not 0 <= args.rate_tolerance < 1:
        parser.error("expected-rate must be positive and rate-tolerance must be in [0, 1)")

    report_lines = [
        "EEGRT LSL STREAM AUDIT",
        f"Report created UTC: {datetime.now(timezone.utc).isoformat()}",
        f"Expected model channels: {len(EXPECTED_EEG_CHANNELS)}",
        f"Expected model rate for comparison: {args.expected_rate:g} Hz (not imposed on stream)",
        "No EEG sample values are stored by this audit script.",
        "Physical units and raw-versus-processed status are unknown; received samples are not modified.",
        "",
    ]
    try:
        from pylsl import resolve_streams
    except ImportError as exc:
        report_lines.extend(["AUDIT ERROR", "pylsl is not installed in this Python environment.", str(exc)])
        return _write_report(args.report_dir, report_lines, 2)

    try:
        streams = list(resolve_streams(wait_time=args.resolve_wait))
        report_lines.append(f"Discovered stream count: {len(streams)}")
        if streams:
            report_lines.append("DISCOVERED STREAMS (resolver view)")
            report_lines.extend(_stream_line(i, _metadata(info)) for i, info in enumerate(streams))
            potential_events = [
                i for i, info in enumerate(streams)
                if any(token in (str(info.type()) + " " + str(info.name())).casefold()
                       for token in ("marker", "event", "trigger"))
            ]
            report_lines.append("Potential marker/event stream indices by name/type only: " +
                                (", ".join(map(str, potential_events)) or "none detected"))
        else:
            report_lines.append("No LSL outlet was discovered. Start EEGStudio's LSL Outlet and retry.")

        if args.stream_index is None:
            report_lines.extend([
                "",
                "NO STREAM SELECTED: This tool does not automatically choose a stream.",
                "Run again with --stream-index N after reviewing the discovered list.",
            ])
            return _write_report(args.report_dir, report_lines, 0)
        if args.stream_index < 0 or args.stream_index >= len(streams):
            report_lines.append(f"AUDIT ERROR: stream index {args.stream_index} is out of range.")
            return _write_report(args.report_dir, report_lines, 2)

        report_lines.append("")
        report_lines.extend(audit_stream(
            streams[args.stream_index], args.stream_index, args.duration,
            args.connect_timeout, args.expected_rate, args.rate_tolerance))
        return _write_report(args.report_dir, report_lines, 0)
    except KeyboardInterrupt:
        report_lines.extend(["", "AUDIT INTERRUPTED by user."])
        return _write_report(args.report_dir, report_lines, 130)
    except Exception as exc:
        report_lines.extend(["", "AUDIT ERROR", f"{type(exc).__name__}: {exc}"])
        return _write_report(args.report_dir, report_lines, 1)


def _write_report(report_dir: Path, lines: list[str], exit_code: int) -> int:
    report_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S_%fZ")
    report_path = report_dir / f"lsl_stream_audit_{stamp}.txt"
    report_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    print(f"\nReport saved: {report_path}")
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
