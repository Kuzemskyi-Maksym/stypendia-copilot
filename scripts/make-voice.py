"""Speaks scripts/video-cues.json with Kokoro (local, Apache 2.0) into one wav, each line at its cue time.
Usage: python scripts/make-voice.py kokoro.onnx voices.bin out.wav     Needs: pip install kokoro-onnx soundfile"""
import json
import sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

LENGTHS = [5, 20, 55, 20, 30, 20, 15]  # scene lengths, as in record-video.mjs
LEAD, GAP = 0.15, 0.1
# The built-in dictionary misreads these names.
FIXES = {"mˈæksɪm": "mɑksˈɪm", "kjˈɪv": "kˈiːjɪv", "stˈaɪpndiə": "stɪpˈɛndiə"}
tts = Kokoro(sys.argv[1], sys.argv[2])
scenes = json.load(open("scripts/video-cues.json", encoding="utf8"))
cues, offset = [], 0
for length, scene in zip(LENGTHS, scenes, strict=True):
    for i, (at, text, *spoken) in enumerate(scene):
        end = scene[i + 1][0] if i + 1 < len(scene) else length
        cues.append((offset + at, end - at, spoken[0] if spoken else text))
    offset += length

track = None
late = False
for at, room, text in cues:
    phonemes = tts.tokenizer.phonemize(text, "en-us")
    for wrong, right in FIXES.items():
        phonemes = phonemes.replace(wrong, right)
    audio, rate = tts.create(phonemes, voice="am_michael", speed=1.0, is_phonemes=True)
    loud = np.flatnonzero(np.abs(audio) > 0.01)
    audio = audio[loud[0] : loud[-1] + int(rate * 0.08)]
    if track is None:
        track = np.zeros(int(offset * rate), dtype=np.float32)
    seconds = len(audio) / rate
    fits = LEAD + seconds + GAP <= room
    late |= not fits
    print(f"{at:6.1f}s  {seconds:4.1f} of {room:4.1f}s  {'' if fits else 'TOO LONG  '}{text}")
    start = int((at + LEAD) * rate)
    part = audio[: len(track) - start]
    track[start : start + len(part)] += part
sf.write(sys.argv[3], track, rate)
sys.exit(1 if late else 0)
