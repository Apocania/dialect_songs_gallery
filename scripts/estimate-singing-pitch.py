"""Estimate the predominant periodic pitch of a mono 22.05 kHz performance excerpt.

Usage: python scripts/estimate-singing-pitch.py excerpt.wav
Outputs catalog-compatible samples. Requires NumPy. Unreliable frames are null.
"""

import argparse
import json
import wave

import numpy as np


def estimate(samples, rate):
    if rate != 22050:
        raise ValueError("Expected mono PCM at 22050 Hz")
    window, hop, nfft = 1152, 441, 8192
    padded = np.pad(samples, (window // 2, window // 2))
    frames = np.lib.stride_tricks.sliding_window_view(padded, window)[::hop]
    magnitude = abs(np.fft.rfft(frames * np.hanning(window), n=nfft)) / window
    frequencies = np.fft.rfftfreq(nfft, 1 / rate)
    log_spectrum = np.maximum(-78, 20 * np.log10(magnitude + 1e-10))
    # Remove the broad spectral envelope to distinguish narrow harmonic peaks.
    cumulative = np.cumsum(np.pad(log_spectrum, ((0, 0), (26, 25)), mode="edge"), axis=1)
    prominence = log_spectrum - (cumulative[:, 51:] - cumulative[:, :-51]) / 51
    midi = np.arange(42, 76.01, 0.125)
    candidates = 440 * 2 ** ((midi - 69) / 12)
    salience = np.zeros((len(frames), len(midi)))
    for harmonic in range(1, 12):
        centers = np.rint(candidates * harmonic / frequencies[1]).astype(int)
        peak = np.maximum.reduce([prominence[:, centers + offset] for offset in range(-2, 3)])
        band_weight = np.where(candidates * harmonic < 390, 0.35, 1.0)
        band_weight *= np.where(candidates * harmonic > 3300, 0.4, 1.0)
        salience += np.clip(peak, 0, 25) * band_weight / np.sqrt(harmonic)

    # Track harmonic spacing through time. A large jump is possible at a new note.
    penalty = np.minimum(26, 2 * abs(midi[:, None] - midi[None, :]))
    parents = np.zeros(salience.shape, dtype=int)
    best = salience[0]
    for i in range(1, len(frames)):
        paths = best[:, None] - penalty
        parents[i] = paths.argmax(axis=0)
        best = paths.max(axis=0) + salience[i]
    choice = np.empty(len(frames), dtype=int)
    choice[-1] = best.argmax()
    for i in range(len(frames) - 2, -1, -1):
        choice[i] = parents[i + 1, choice[i + 1]]

    pitch = candidates[choice]
    band = (frequencies > 600) & (frequencies < 3600)
    power = magnitude[:, band] ** 2
    energy = power.sum(axis=1)
    periodicity = (power * np.cos(2 * np.pi * frequencies[band] / pitch[:, None])).sum(axis=1)
    periodicity /= np.maximum(energy, 1e-12)
    voiced = (
        (salience[np.arange(len(frames)), choice] >= 25)
        & (energy > 0.0025**2)
        & (periodicity > 0.47)
    )
    # A single 20 ms detection between two rejected frames is too brief to trace.
    supported = voiced & (np.r_[False, voiced[:-1]] | np.r_[voiced[1:], False])
    return [
        {"time": round(i * hop / rate, 3), "hz": round(float(hz), 1) if valid else None}
        for i, (hz, valid) in enumerate(zip(pitch, supported))
    ]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wav")
    args = parser.parse_args()
    with wave.open(args.wav, "rb") as source:
        if source.getnchannels() != 1 or source.getsampwidth() != 2:
            raise ValueError("Expected 16-bit mono PCM WAV")
        waveform = np.frombuffer(source.readframes(source.getnframes()), dtype="<i2") / 32768.0
        print(json.dumps(estimate(waveform, source.getframerate()), allow_nan=False))
