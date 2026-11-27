"""Generate a quiet nine-second synthetic audio fixture; no real song or voice."""

import math
import struct
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
segments = [
    (0, 0.8, 440),
    (0.8, 2.3, 349.23),
    (2.3, 3, 392),
    (3, 5, 329.63),
    (5, 6.2, 392),
    (6.2, 9, 440),
]


def generate(destination: Path):
    destination.parent.mkdir(parents=True, exist_ok=True)
    rate = 22050
    with wave.open(str(destination), "wb") as output:
        output.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        frames = bytearray()
        for n in range(rate * 9):
            t = n / rate
            start, end, hz = next(s for s in segments if s[0] <= t < s[1])
            envelope = max(0, min(1, (t - start) / 0.04, (end - t) / 0.08))
            sample = int(2600 * envelope * math.sin(2 * math.pi * hz * (t - start)))
            frames.extend(struct.pack("<h", sample))
        output.writeframes(frames)


if __name__ == "__main__":
    destination = ROOT / "tests/fixtures/media/audio/demo.wav"
    generate(destination)
    print(f"已生成合成测试音频：{destination}")
