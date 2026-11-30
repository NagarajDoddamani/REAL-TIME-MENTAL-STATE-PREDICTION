"""LSL metadata validation, rolling EEG windows, and trained-model inference."""
from __future__ import annotations

import json
import importlib.metadata
import math
import re
import sys
from collections import deque
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Iterable

import numpy as np

from eeg_features import extract_window_features


@dataclass(frozen=True)
class StreamMetadata:
    name: str
    stream_type: str
    source_id: str
    channel_count: int
    nominal_srate: float
    channel_format: str
    channel_labels: list[str]
    stream_id: str = ""


def extract_stream_metadata(info: Any) -> StreamMetadata:
    """Extract metadata from a pylsl StreamInfo-like object, including XML labels."""
    labels: list[str] = []
    try:
        node = info.desc().child("channels").child("channel")
        for _ in range(int(info.channel_count())):
            # LSL convention is <label>; some producers use <name>. Read
            # recognized metadata fields, never infer a label from position.
            label = ""
            for field in ("label", "name", "channel_name"):
                label = (node.child_value(field) or "").strip()
                if label:
                    break
            labels.append(label)
            node = node.next_sibling()
    except (AttributeError, TypeError):
        labels = []
    fmt = info.channel_format()
    fmt_names = {0: "undefined", 1: "float32", 2: "double64", 3: "string",
                 4: "int32", 5: "int16", 6: "int8", 7: "int64"}
    if hasattr(fmt, "name"):
        fmt_name = str(fmt.name)
    else:
        try:
            fmt_name = fmt_names.get(int(fmt), str(fmt))
        except (TypeError, ValueError):
            fmt_name = str(fmt).removeprefix("cf_")
    return StreamMetadata(str(info.name()), str(info.type()), str(info.source_id()),
                          int(info.channel_count()), float(info.nominal_srate()),
                          str(fmt_name), labels, str(info.uid()))


def map_eeg_channels(labels: list[str], expected: list[str]) -> dict[str, int]:
    """Automatically map expected EEG electrodes by labels; ignore extra LSL channels."""
    if not labels or not any(str(label).strip() for label in labels):
        raise ValueError(
            "LSL stream channel labels are blank or unavailable; cannot safely map the 19 EEG electrodes. "
            "Enable/publish electrode labels in EEGStudio's LSL Outlet. Automatic selection requires names."
        )
    expected_keys = {name.casefold() for name in expected}
    normalized = []
    for label in labels:
        value = str(label).strip().casefold()
        # Accept common labels such as "Fp1-Av", "EEG Fp1", and
        # "Fp1 (REF)" while avoiding partial matches such as "Fp10".
        matches = [token for token in re.findall(r"[a-z0-9]+", value)
                   if token in expected_keys]
        normalized.append(matches[0] if len(set(matches)) == 1 else value)
    named_labels = [value for value in normalized if value]
    duplicates = sorted({value for value in named_labels if named_labels.count(value) > 1})
    if duplicates:
        raise ValueError(f"duplicate LSL channel labels: {duplicates}")
    lookup = {label: index for index, label in enumerate(normalized) if label}
    missing = [name for name in expected if name.casefold() not in lookup]
    if missing:
        raise ValueError(f"required EEG channels missing from LSL stream: {missing}")
    return {name: lookup[name.casefold()] for name in expected}


def map_eeg_channels_by_configured_indices(mapping: dict[str, Any], expected: list[str],
                                           channel_count: int, expected_channel_count: int) -> dict[str, int]:
    """Validate a deliberately configured positional map for unlabeled LSL streams."""
    if channel_count != expected_channel_count:
        raise ValueError(
            f"unlabeled-stream mapping expects {expected_channel_count} channels; received {channel_count}"
        )
    if set(mapping) != set(expected):
        raise ValueError("configured positional map must contain every expected model channel exactly once")
    indices = [int(mapping[name]) for name in expected]
    if len(set(indices)) != len(indices):
        raise ValueError("configured positional map contains duplicate LSL channel indices")
    if any(index < 0 or index >= channel_count for index in indices):
        raise ValueError("configured positional map contains an index outside the incoming LSL stream")
    return {name: int(mapping[name]) for name in expected}


def estimate_rate(timestamps: Iterable[float], nominal_rate: float,
                  expected_rate: float, relative_tolerance: float = 0.02) -> dict[str, Any]:
    ts = np.asarray(list(timestamps), dtype=float)
    finite = ts[np.isfinite(ts)]
    intervals = np.diff(finite)
    positive = intervals[intervals > 0]
    duration = float(finite[-1] - finite[0]) if len(finite) > 1 else 0.0
    # LSL sources may deliver samples in bursts. Intra-chunk deltas can then
    # describe delivery timing rather than the effective rate of the samples.
    observed = float((len(finite) - 1) / duration) if duration > 0 else None
    median_interval = float(np.median(positive)) if len(positive) else None
    irregular = int(np.count_nonzero((intervals <= 0) | (intervals > 1.5 * median_interval))) if median_interval else 0
    time_reversed = bool(np.any(intervals < 0))
    compatible = (observed is not None and not time_reversed
                 and math.isclose(observed, expected_rate, rel_tol=relative_tolerance)
                 and (nominal_rate <= 0 or math.isclose(nominal_rate, expected_rate, rel_tol=relative_tolerance)))
    return {"nominal_rate_hz": float(nominal_rate), "observed_rate_hz": observed,
            "expected_rate_hz": float(expected_rate), "timestamp_count": int(len(ts)),
            "nonfinite_timestamp_count": int(np.count_nonzero(~np.isfinite(ts))),
            "nonpositive_interval_count": int(np.count_nonzero(intervals <= 0)),
            "time_reversed": time_reversed,
            "irregular_or_gap_interval_count": irregular,
            "median_interval_seconds": median_interval, "compatible": bool(compatible)}


class RollingWindowBuffer:
    """Emit complete ordered windows at fixed sample steps, preserving endpoints."""
    def __init__(self, channel_count: int, window_samples: int = 2000, step_samples: int = 1000,
                 expected_rate_hz: float | None = None, rate_tolerance: float = 0.02):
        if min(channel_count, window_samples, step_samples) < 1 or step_samples > window_samples:
            raise ValueError("invalid rolling-buffer dimensions")
        self.channel_count, self.window_samples, self.step_samples = channel_count, window_samples, step_samples
        self.expected_rate_hz, self.rate_tolerance = expected_rate_hz, rate_tolerance
        self.samples: deque[np.ndarray] = deque()
        self.timestamps: deque[float] = deque()
        self.next_window_start = 0
        self.total_samples = 0
        self.buffer_start = 0

    def push(self, samples: Iterable[Iterable[float]], timestamps: Iterable[float]) -> list[tuple[np.ndarray, float, float, int]]:
        values = np.asarray(list(samples), dtype=np.float64)
        times = np.asarray(list(timestamps), dtype=np.float64)
        if values.size == 0:
            return []
        if values.ndim != 2 or values.shape[1] != self.channel_count or len(times) != len(values):
            raise ValueError("sample chunk shape or timestamp count does not match stream metadata")
        if not np.isfinite(values).all() or not np.isfinite(times).all():
            raise ValueError("samples and timestamps must be finite")
        out = []
        for row, stamp in zip(values, times):
            self.samples.append(row.copy()); self.timestamps.append(float(stamp)); self.total_samples += 1
            while self.next_window_start + self.window_samples <= self.total_samples:
                start_in_buffer = self.next_window_start - self.buffer_start
                rows = list(self.samples)
                stamps = list(self.timestamps)
                end = start_in_buffer + self.window_samples
                window_times = np.asarray(stamps[start_in_buffer:end], dtype=float)
                intervals = np.diff(window_times)
                if np.any(intervals < 0):
                    raise ValueError("LSL timestamps move backwards inside EEG window")
                if np.any(intervals > 1.0):
                    raise ValueError("LSL timestamp interruption over 1 second inside EEG window")
                elapsed = float(window_times[-1] - window_times[0])
                if elapsed <= 0:
                    raise ValueError("EEG window timestamps do not span a measurable duration")
                observed_rate = (len(window_times) - 1) / elapsed
                if self.expected_rate_hz and not math.isclose(observed_rate,
                        self.expected_rate_hz, rel_tol=self.rate_tolerance):
                    raise ValueError(f"timestamp-span rate {observed_rate:.3f} Hz is incompatible with trained-model rate")
                out.append((np.asarray(rows[start_in_buffer:end]), stamps[start_in_buffer], stamps[end - 1], self.next_window_start))
                self.next_window_start += self.step_samples
            # Drop only samples that cannot belong to the next window.
            while self.samples and self.buffer_start < self.next_window_start:
                self.samples.popleft(); self.timestamps.popleft(); self.buffer_start += 1
        return out


class TrainedModel:
    """Load the saved artifact and enforce its recorded feature/channel contract."""
    def __init__(self, model_path: Path, metadata_path: Path, config_path: Path):
        import joblib
        self.metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
        self.config = json.loads(config_path.read_text(encoding="utf-8"))
        self._validate_runtime_versions()
        self.model = joblib.load(model_path)
        self.channels = list(self.metadata["channel_names_and_order"])
        self.feature_names = list(self.metadata["feature_names_and_order"])
        if self.channels != list(self.config["eeg_channels"]):
            raise ValueError("saved model channel order differs from EEG configuration")
        if int(self.metadata["sampling_frequency_hz"]) != int(self.config["sampling_frequency_hz"]):
            raise ValueError("saved model sampling rate differs from EEG configuration")
        if not hasattr(self.model, "n_features_in_") or self.model.n_features_in_ != len(self.feature_names):
            raise ValueError("model feature count differs from model metadata")
        if hasattr(self.model, "feature_names_in_") and list(self.model.feature_names_in_) != self.feature_names:
            raise ValueError("model feature names/order differ from model metadata")

    def _validate_runtime_versions(self) -> None:
        """Refuse to unpickle an artifact under libraries unlike its training runtime."""
        expected_python = str(self.metadata.get("python_version") or "")
        actual_python = f"{sys.version_info.major}.{sys.version_info.minor}"
        expected_python_pair = ".".join(expected_python.split(".")[:2])
        mismatches = []
        if expected_python_pair and expected_python_pair != actual_python:
            mismatches.append(f"Python {expected_python_pair} required; current Python is {actual_python}")

        expected_libraries = self.metadata.get("library_versions", {})
        for distribution in ("numpy", "scipy", "scikit-learn", "joblib", "xgboost"):
            expected = expected_libraries.get(distribution)
            if not expected:
                continue
            try:
                actual = importlib.metadata.version(distribution)
            except importlib.metadata.PackageNotFoundError:
                actual = "not installed"
            if actual != str(expected):
                mismatches.append(f"{distribution} {expected} required; current version is {actual}")
        if mismatches:
            details = "; ".join(mismatches)
            raise RuntimeError(
                "Model runtime is incompatible with the saved artifact: " + details +
                ". Create the EEGRT Python 3.10 environment with "
                "`py -3.10 -m venv .venv` then "
                "`.\\.venv\\Scripts\\python.exe -m pip install -r requirements.txt`, "
                "and restart the app."
            )

    def predict_window(self, window: np.ndarray, start_timestamp: float, end_timestamp: float,
                       window_index: int) -> dict[str, Any]:
        features = self.extract_features(window)
        if list(features) != self.feature_names:
            raise ValueError("live feature names/order do not match saved model metadata")
        x = np.asarray([[features[key] for key in self.feature_names]], dtype=float)
        # Run the classifier before optional dashboard summaries. A problem
        # with the graph payload must never prevent a valid model prediction.
        label = int(self.model.predict(x)[0])
        classes = [int(value) for value in getattr(self.model, "classes_", [])]
        result: dict[str, Any] = {"window_index": window_index, "window_start_timestamp": start_timestamp,
            "window_end_timestamp": end_timestamp, "prediction": label,
            "predicted_condition": {0: "baseline", 1: "stress"}.get(label, "unknown"),
            "prediction_text": {0: "Predicted baseline condition", 1: "Predicted stress condition"}.get(label, "Unknown class"),
            "model_algorithm": self.metadata.get("model_algorithm"),
            "model_version": self.metadata.get("model_created_utc"),
            "relative_band_power": {},
            "units_status": self.metadata.get("signal_units_status", "unverified")}
        if hasattr(self.model, "predict_proba"):
            probabilities = self.model.predict_proba(x)[0]
            result["baseline_probability"] = float(probabilities[classes.index(0)]) if 0 in classes else None
            result["stress_probability"] = float(probabilities[classes.index(1)]) if 1 in classes else None
        # Dashboard-only mean relative power across the model's channels. Keep
        # this isolated from inference and omit invalid values instead of
        # allowing JSON serialization to abort the prediction event.
        bands = self.config.get("frequency_bands_hz", {})
        for band in bands:
            values = [features.get(f"{channel}_{band}_relative_power") for channel in self.channels]
            finite = []
            for value in values:
                try:
                    number = float(value)
                except (TypeError, ValueError):
                    continue
                if math.isfinite(number):
                    finite.append(number)
            if finite:
                result["relative_band_power"][band] = float(np.mean(finite))
        return result

    def extract_features(self, window: np.ndarray) -> dict[str, float]:
        """Use the same feature function and schema as offline training."""
        features = extract_window_features(window, self.channels, self.config)
        if list(features) != self.feature_names:
            raise ValueError("live feature names/order do not match saved model metadata")
        return features
