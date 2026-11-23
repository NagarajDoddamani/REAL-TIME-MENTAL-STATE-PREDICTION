"""Replay EEG channels from a CSV file as a clearly simulated LSL EEG outlet.

This publisher is for end-to-end software testing only. It is not Mitsar hardware
and it generates replay-clock timestamps because the source CSV has no per-sample
timestamps. Only the configured scalp EEG columns are published.
"""
from __future__ import annotations

import argparse
import csv
import math
import sys
import time
from pathlib import Path
from typing import Iterator

EEG_CHANNELS = [
    "Fp1", "Fp2", "F7", "F3", "Fz", "F4", "F8", "T3", "C3", "Cz",
    "C4", "T4", "T5", "P3", "Pz", "P4", "T6", "O1", "O2",
]
PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CSV = PROJECT_ROOT / "data" / "raw" / "Hema_sunkad.csv"


def _delimiter(path: Path) -> str:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        first_line = handle.readline()
    semicolons, commas = first_line.count(";"), first_line.count(",")
    if semicolons == commas:
        raise ValueError("Could not determine CSV delimiter from its header.")
    return ";" if semicolons > commas else ","


def _channel_positions(path: Path, delimiter: str) -> tuple[list[str], list[int], int]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        header = next(csv.reader(handle, delimiter=delimiter), None)
    if not header:
        raise ValueError("CSV is empty or has no header row.")
    cleaned = [str(value).strip() for value in header]
    normalized: dict[str, list[int]] = {}
    for index, name in enumerate(cleaned):
        if name:
            normalized.setdefault(name.casefold(), []).append(index)
    missing = [name for name in EEG_CHANNELS if name.casefold() not in normalized]
    duplicates = [name for name in EEG_CHANNELS
                  if len(normalized.get(name.casefold(), [])) > 1]
    if missing or duplicates:
        details = []
        if missing:
            details.append("missing channels: " + ", ".join(missing))
        if duplicates:
            details.append("duplicate channels: " + ", ".join(duplicates))
        raise ValueError("CSV channel validation failed (" + "; ".join(details) + ").")
    positions = [normalized[name.casefold()][0] for name in EEG_CHANNELS]
    return cleaned, positions, len(cleaned)


def _read_eeg_rows(path: Path, delimiter: str, positions: list[int], header_width: int,
                   max_samples: int | None = None) -> Iterator[tuple[int, list[float], int]]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        rows = csv.reader(handle, delimiter=delimiter)
        next(rows, None)
        for line_number, row in enumerate(rows, start=2):
            if max_samples is not None and line_number - 2 >= max_samples:
                break
            if len(row) <= max(positions):
                raise ValueError(f"CSV row {line_number} has {len(row)} fields; required EEG columns are unavailable.")
            try:
                values = [float(row[index].strip()) for index in positions]
            except (ValueError, IndexError) as exc:
                raise ValueError(f"CSV row {line_number} contains an invalid EEG value: {exc}") from exc
            if not all(math.isfinite(value) for value in values):
                raise ValueError(f"CSV row {line_number} contains NaN or infinity in an EEG channel.")
            yield line_number, values, len(row)


def validate_csv(path: Path) -> tuple[str, list[int], int, int, int, int]:
    """Validate the full EEG payload before publishing, without buffering the file."""
    delimiter = _delimiter(path)
    _, positions, header_width = _channel_positions(path, delimiter)
    count = 0
    width_mismatches = 0
    first_width_mismatch: tuple[int, int] | None = None
    for line_number, _, width in _read_eeg_rows(path, delimiter, positions, header_width):
        count += 1
        if width != header_width:
            width_mismatches += 1
            if first_width_mismatch is None:
                first_width_mismatch = (line_number, width)
    if count == 0:
        raise ValueError("CSV contains no EEG data rows.")
    return delimiter, positions, header_width, count, width_mismatches, (first_width_mismatch[0] if first_width_mismatch else 0)


def publish(csv_path: Path, name: str, rate_hz: float, chunk_samples: int,
            max_samples: int | None = None) -> int:
    try:
        from pylsl import StreamInfo, StreamOutlet, cf_float32, local_clock
    except ImportError as exc:
        raise RuntimeError("pylsl is missing; install apps/EEGRT/requirements.txt first.") from exc
    if rate_hz <= 0 or chunk_samples < 1:
        raise ValueError("Rate and chunk size must be positive.")
    csv_path = csv_path.resolve()
    if not csv_path.is_file():
        raise FileNotFoundError(f"CSV file not found: {csv_path}")
    delimiter, positions, header_width, total_rows, mismatch_count, first_mismatch = validate_csv(csv_path)
    sample_limit = min(total_rows, max_samples) if max_samples is not None else total_rows
    if sample_limit < 1:
        raise ValueError("--max-samples must be at least 1.")

    info = StreamInfo(name, "EEG", len(EEG_CHANNELS), rate_hz, cf_float32,
                      f"SIMULATED_EEGDUME_{csv_path.stem.upper()}")
    desc = info.desc()
    desc.append_child_value("manufacturer", "Simulated CSV replay; not Mitsar hardware")
    desc.append_child_value("source_file", csv_path.name)
    desc.append_child_value("simulated", "true")
    channels = desc.append_child("channels")
    for channel_name in EEG_CHANNELS:
        channel = channels.append_child("channel")
        channel.append_child_value("label", channel_name)
        channel.append_child_value("type", "EEG")
    outlet = StreamOutlet(info, chunk_size=max(32, chunk_samples * 2), max_buffered=60)
    print(f"SIMULATED LSL outlet started: name={name!r}, type='EEG', source_id={info.source_id()!r}")
    print(f"Channels ({len(EEG_CHANNELS)}): {', '.join(EEG_CHANNELS)}")
    print(f"Replay: {csv_path} | delimiter={'semicolon' if delimiter == ';' else 'comma'} | "
          f"{sample_limit} samples at {rate_hz:g} Hz (~{sample_limit / rate_hz:.1f} s)")
    if mismatch_count:
        print(f"Note: {mismatch_count} rows differ from header width; all 19 required EEG values were valid. "
              f"First affected CSV line: {first_mismatch}.")
    print("This stream is simulated dataset replay. Press Ctrl+C to stop. Start/refresh EEGRT after this outlet appears.", flush=True)

    batch: list[list[float]] = []
    published = 0
    start_clock = local_clock()
    start_perf = time.perf_counter()
    try:
        for _, values, _ in _read_eeg_rows(csv_path, delimiter, positions, header_width, sample_limit):
            batch.append(values)
            if len(batch) >= chunk_samples:
                _publish_batch(outlet, batch, published, rate_hz, start_clock, start_perf)
                published += len(batch)
                batch.clear()
                if published % int(rate_hz * 10) < chunk_samples:
                    print(f"Replay samples sent: {published}/{sample_limit}", flush=True)
        if batch:
            _publish_batch(outlet, batch, published, rate_hz, start_clock, start_perf)
            published += len(batch)
        print(f"Replay completed: {published} samples sent. Outlet will close.", flush=True)
    except KeyboardInterrupt:
        print(f"Replay stopped by user after {published} samples.", flush=True)
    finally:
        del outlet
    return published


def _publish_batch(outlet: object, batch: list[list[float]], first_index: int,
                   rate_hz: float, start_clock: float, start_perf: float) -> None:
    for offset, sample in enumerate(batch):
        sample_index = first_index + offset
        deadline = start_perf + sample_index / rate_hz
        remaining = deadline - time.perf_counter()
        if remaining > 0:
            time.sleep(remaining)
        # StreamOutlet.push_sample supports one LSL timestamp per sample across
        # pylsl versions; keep replay timestamps spaced at the selected rate.
        outlet.push_sample(sample, start_clock + sample_index / rate_hz, pushthrough=True)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", type=Path, help="semicolon/comma CSV file to replay; prompts interactively if omitted")
    parser.add_argument("--name", default="EEGdume", help="simulated LSL stream name")
    parser.add_argument("--rate", type=float, default=500.0, help="replay rate in samples/second (default: 500)")
    parser.add_argument("--chunk-samples", type=int, default=25, help="samples published per chunk (default: 25)")
    parser.add_argument("--max-samples", type=int, help="optional sample cap for a short smoke test")
    args = parser.parse_args(argv)
    try:
        csv_path = args.csv
        if csv_path is None and sys.stdin.isatty():
            entered = input(f"CSV file to replay [{DEFAULT_CSV}]: ").strip()
            if entered:
                csv_path = Path(entered.strip('"').strip("'"))
        if csv_path is None:
            csv_path = DEFAULT_CSV
        publish(csv_path, args.name, args.rate, args.chunk_samples, args.max_samples)
        return 0
    except Exception as exc:
        print(f"Replay publisher stopped: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
