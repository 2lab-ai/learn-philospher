#!/usr/bin/env python3
"""
Generate soma-voice MP3 assets + voiced-activity-aligned karaoke subtitle timestamps
+ 30fps mouth-openness envelopes for Aporia Detectives: Evolution of Philosophy.

Runs sequentially against soma-voice (default http://blade-4090:9999) to prevent GPU OOM.
Caches each clip in game/assets/voices/<id>.mp3 and writes game/assets/voices/voices.json.
"""
import array
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.request
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "game" / "assets" / "voices"
RAW_DIR = ROOT / ".cache" / "voices-raw"
SOMA_URL = os.environ.get("SOMA_VOICE_URL", "http://blade-4090:9999")

LINES = [
    # Opening Protagonist Intro (3)
    ("intro_narrator", "narrator", "cwon",
     "어느 비 내리는 밤, 인류가 수천 년간 쌓아 올린 사유의 근원이 통째로 도난당했다."),
    ("intro_gyeonyu", "gyeonyu", "arthur-morgan",
     "내 이름은 견유. 논리와 냉소로 사건을 푸는 사설 탐정이지. 사건 냄새가 진동하는군."),
    ("intro_apo", "apo", "egirl",
     "난 파트너 아포! 철학자들이 삼백 년 고민할 질문에 삼 초 만에 딴지를 거는 토끼라고!"),

    # Act 0 Prologue: 2-bit 320x200 Office & Logos Pill (4)
    ("pro_apo_warn", "apo", "egirl",
     "잠깐, 견유! 책상 위에 굴러다니는 정체불명의 알약을 그냥 삼키겠다고?!"),
    ("pro_gyeonyu_pill", "gyeonyu", "arthur-morgan",
     "로고스 환약이라 적혀 있군. 미스터리한 약은 직접 먹어봐야 단서가 풀리는 법이야."),
    ("pro_apo_trip", "apo", "egirl",
     "으악, 화면이 일그러진다! 견유, 우리 지금 어디로 빨려 들어가는 거야?!"),
    ("pro_gyeonyu_wake", "gyeonyu", "arthur-morgan",
     "바다 냄새가 나는데... 맙소사, 기원전 밀레토스 항구까지 날아온 모양이군."),

    # Scene 1: Miletus Harbor — Thales (4)
    ("s1_thales_open", "thales", "narrator",
     "신화 말고, 자연 안에서 답을 찾아보게! 바다와 증기와 얼음을 관통하는 근원이 무엇인가?"),
    ("s1_apo_banter", "apo", "egirl",
     "포세이돈 삼지창으로 찌르면 파도가 치는 거 아니었어요? 아, 할아버지 눈빛이 무섭네!"),
    ("s1_gyeonyu_solve", "gyeonyu", "arthur-morgan",
     "액체 바다, 기체 증기, 고체 얼음. 모습만 다를 뿐 전부 물이라는 하나의 자연 원리, 아르케로군."),
    ("s1_thales_praise", "thales", "narrator",
     "훌륭하군, 탐정. 신화의 장막을 걷어낸 순간, 세계에 다시 색채가 돌아올 걸세!"),

    # Scene 2: Ephesus & Elea — Heraclitus vs Parmenides (4)
    ("s2_heraclitus", "heraclitus", "elon",
     "같은 강물에 두 번 발을 담글 수는 없네. 불꽃처럼 만물은 끊임없이 흐르고 변하니까!"),
    ("s2_parmenides", "parmenides", "narrator",
     "감각에 속지 말게. 참된 존재는 태어나지도 사라지지도 않는, 흔들림 없는 하나의 구일 뿐이야."),
    ("s2_gyeonyu_solve", "gyeonyu", "arthur-morgan",
     "강물은 매 순간 변하지만, 강이라는 존재의 질서와 구조는 유지된다. 변화와 불변의 양면이군."),
    ("s2_apo_cheer", "apo", "egirl",
     "와, 파업하던 뱃사공이 다시 노를 젓기 시작했어! 역시 말싸움엔 탐정이 최고라니까!"),

    # Scene 3: Athens Agora — Socrates (4)
    ("s3_socrates_open", "socrates", "narrator",
     "자네, 정말로 자기가 안다고 믿는가? 나는 내가 아무것도 모른다는 사실 하나만은 분명히 안다네."),
    ("s3_gyeonyu_ask", "gyeonyu", "arthur-morgan",
     "화려한 궤변으로 진실을 파는 소피스트에게 반례를 던져, 스스로 모순을 깨닫게 만드는 산파술이군."),
    ("s3_socrates_praise", "socrates", "narrator",
     "바로 그것일세! 질문을 멈추지 않는 영혼만이 가짜 지혜를 꿰뚫어 볼 수 있지."),
    ("s3_apo_quip", "apo", "egirl",
     "질문에 질문으로 답하기... 나도 집세 독촉할 때 써먹어야겠다!"),

    # Scene 4: Plato's Cave (4)
    ("s4_plato_open", "plato", "narrator",
     "고개를 돌려보게. 평생 동굴 벽의 그림자만 본 자에겐, 그 어둠이 세상의 전부로 보인다네."),
    ("s4_apo_cave", "apo", "egirl",
     "어, 진짜네! 벽에 비친 괴물이 알고 보니 횃불 앞 나무 인형 그림자였잖아!"),
    ("s4_gyeonyu_solve", "gyeonyu", "arthur-morgan",
     "감각이 비추는 그림자를 넘어, 변치 않는 본질인 이데아와 태양을 향해 걸어 나가야 해."),
    ("s4_plato_praise", "plato", "narrator",
     "동굴 밖의 빛은 처음엔 눈부시지만, 진정한 앎은 언제나 그 빛 너머에 있다네."),

    # Scene 5: Aristotle's Lyceum (4)
    ("s5_aristotle_open", "aristotle", "elon",
     "대리석 덩어리만 보고는 조각상을 알 수 없지. 재료, 형태, 만든 이, 그리고 목적까지 네 원인을 보게."),
    ("s5_gyeonyu_solve", "gyeonyu", "arthur-morgan",
     "용기란 무모함과 비겁함 사이의 적확한 균형, 즉 중용에서 완성되는 실천적 덕이군."),
    ("s5_aristotle_praise", "aristotle", "elon",
     "정확하네. 이제 고대의 기둥들이 모두 세워졌으니, 아고라의 사유의 문이 열릴 걸세."),
    ("s5_apo_gate", "apo", "egirl",
     "오오, 아고라 저쪽 문에서 빛이 새어 나와! 고대 다음 시대엔 뭐가 기다릴까?"),

    # Scene 6: Ockham & Descartes Study (4)
    ("s6_descartes_open", "descartes", "narrator",
     "감각도 꿈도 나를 속일 수 있지. 모든 것을 의심할 때, 끝내 의심할 수 없는 단 하나가 무엇인가?"),
    ("s6_gyeonyu_razor", "gyeonyu", "arthur-morgan",
     "불필요한 가설은 오컴의 면도날로 베어내고, 의심하고 있는 나 자신의 사유, 코기토만 남기는군."),
    ("s6_descartes_praise", "descartes", "narrator",
     "나는 생각한다, 고로 존재한다. 의심의 끝에서 우리는 비로소 흔들리지 않는 주춧돌을 찾았네."),
    ("s6_apo_wax", "apo", "egirl",
     "촛불에 녹은 밀랍을 눈으로만 믿으면 큰일 나겠네! 내 당근도 녹기 전에 챙겨야지."),

    # Scene 7: Kant's Königsberg Walk (4)
    ("s7_kant_open", "kant", "elon",
     "세상을 그대로 보는 게 아닐세. 인간의 이성이라는 안경이 시간과 공간의 질서를 부여하는 거지."),
    ("s7_gyeonyu_solve", "gyeonyu", "arthur-morgan",
     "거짓 약속이 보편 법칙이 되면 신뢰 자체가 무너진다. 타인을 수단이 아닌 목적으로 대하는 정언명령이군."),
    ("s7_kant_praise", "kant", "elon",
     "내 안의 도덕 법칙과 밤하늘의 별이 마침내 맞물렸군. 저 앞의 존재의 문을 열어보게."),
    ("s7_apo_door", "apo", "egirl",
     "잠깐, 저 문 너머는 공기가 완전 달라... 차원이 바뀌는 느낌이야!"),

    # Scene 8: Modern Philosophy 3D Teaser — Nietzsche, Wittgenstein, Sartre & Finale (6)
    ("s8_apo_3d", "apo", "egirl",
     "우와아! 견유, 우리 지금 완전히 입체가 됐어! 내 토끼 귀가 사방으로 돌아간다고!"),
    ("s8_nietzsche", "nietzsche", "narrator",
     "만약 네 삶이 영원히 똑같이 되풀이된다면, 너는 그 순간을 기꺼이 사랑할 수 있는가? 아모르 파티!"),
    ("s8_wittgenstein", "wittgenstein", "elon",
     "말할 수 없는 것에 대해서는 침묵해야 하네. 네가 밟고 올라온 사다리는, 다 오른 뒤 던져버리게."),
    ("s8_sartre", "sartre", "elon",
     "실존은 본질에 앞선다네. 인간은 자유롭도록 선고받았지. 변명 대신 네 선택으로 너를 정의하게."),
    ("s8_gyeonyu_finale", "gyeonyu", "arthur-morgan",
     "고대의 물에서 현대의 자유까지... 철학은 정답을 외우는 시험이 아니라, 스스로 질문을 살아내는 여정이었군."),
    ("s8_apo_finale", "apo", "egirl",
     "사건 해결! 다음엔 어떤 시대로 가볼까, 탐정 양반? 우리 아포리아 탐정단은 아직 끝나지 않았어!"),
]


def sh(*cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def synth_one(cid: str, voice: str, text: str) -> Path:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    mp3_out = OUT_DIR / f"{cid}.mp3"
    raw_mp3 = RAW_DIR / f"{cid}.raw.mp3"

    if not mp3_out.exists() or mp3_out.stat().st_size < 4000:
        if not raw_mp3.exists() or raw_mp3.stat().st_size < 4000:
            payload = json.dumps({"voice": voice, "text": text}).encode("utf-8")
            last_err = None
            for attempt in range(3):
                try:
                    req = urllib.request.Request(
                        f"{SOMA_URL}/api/tts/chunk",
                        data=payload,
                        headers={"Content-Type": "application/json"},
                    )
                    with urllib.request.urlopen(req, timeout=180) as r:
                        data = r.read()
                    if len(data) < 4000:
                        raise RuntimeError(f"audio too small ({len(data)} bytes)")
                    raw_mp3.write_bytes(data)
                    break
                except Exception as e:
                    last_err = e
                    time.sleep(3 * (attempt + 1))
            else:
                raise RuntimeError(f"soma-voice failed for {cid}: {last_err}")

        # Trim silence & normalize loudness cleanly into lightweight web MP3
        sh(
            "ffmpeg", "-y", "-i", str(raw_mp3),
            "-ac", "1", "-ar", "24000",
            "-af", (
                "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.02,"
                "areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05,areverse,"
                "loudnorm=I=-16:TP=-1.5:LRA=11"
            ),
            "-b:a", "64k",
            str(mp3_out),
        )
    return mp3_out


def char_weight(ch: str) -> float:
    code = ord(ch)
    if 0xAC00 <= code <= 0xD7A3:
        # Hangul syllable: slightly longer if it has a final consonant (jongseong)
        jong = (code - 0xAC00) % 28
        return 1.18 if jong else 1.0
    if ch.isalnum():
        return 0.72
    if ch in ".?!":
        return 0.9
    if ch == ",":
        return 0.55
    if ch.isspace():
        return 0.16
    return 0.2


def analyze_audio_and_align(mp3_path: Path, text: str) -> dict:
    """Decode MP3 to 16kHz PCM, extract 30fps mouth envelope and voiced-activity karaoke timing."""
    sr = 16000
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        wav_path = tf.name
    try:
        sh("ffmpeg", "-y", "-i", str(mp3_path), "-ac", "1", "-ar", str(sr), "-f", "wav", wav_path)
        with wave.open(wav_path, "rb") as w:
            nframes = w.getnframes()
            pcm = array.array("h", w.readframes(nframes))
    finally:
        if os.path.exists(wav_path):
            os.unlink(wav_path)

    dur = len(pcm) / sr
    if dur <= 0.05:
        raise RuntimeError(f"Invalid audio duration {dur} for {mp3_path}")

    # 1. 30fps mouth envelope [0..100]
    fps = 30
    hop30 = sr // fps
    raw_env = []
    for i in range(0, len(pcm), hop30):
        seg = pcm[i:i + hop30]
        if not seg:
            continue
        rms = math.sqrt(sum(x * x for x in seg) / len(seg)) / 32768.0
        raw_env.append(rms)
    sorted_env = sorted(raw_env) if raw_env else [1e-4]
    peak = sorted_env[int(len(sorted_env) * 0.96)] or 1e-4
    env = [min(100, int(round((min(1.0, e / peak) ** 0.68) * 100))) for e in raw_env]

    # 2. 10ms RMS frames for voiced activity weighting (karaoke sync)
    hop10 = sr // 100  # 10ms
    frames = []
    for i in range(0, len(pcm), hop10):
        seg = pcm[i:i + hop10]
        if not seg:
            continue
        rms = math.sqrt(sum(x * x for x in seg) / len(seg)) / 32768.0
        frames.append(rms)

    f_sorted = sorted(frames) if frames else [1e-4]
    f_peak = f_sorted[int(len(f_sorted) * 0.95)] or 1e-4
    floor = max(f_peak * 0.07, 0.004)

    # Smooth 3-frame energy
    smooth = []
    for i in range(len(frames)):
        lo = max(0, i - 1)
        hi = min(len(frames), i + 2)
        smooth.append(sum(frames[lo:hi]) / (hi - lo))

    # Build cumulative speech activity curve (high slope during voiced speech, low slope during pauses!)
    # This naturally holds karaoke highlight across real spoken pauses and sweeps cleanly through voiced syllables!
    activity = []
    for v in smooth:
        if v >= floor:
            # Active speech contributes strongly; normalize softly so loud/quiet syllables progress evenly
            a = 0.35 + 0.65 * min(1.0, (v / f_peak) ** 0.45)
        else:
            # Real pause in audio: very low progression so punctuation absorbs pauses naturally!
            a = 0.03
        activity.append(a)

    cum = [0.0]
    for a in activity:
        cum.append(cum[-1] + a)
    total_act = cum[-1] or 1.0

    def time_at_progress(p: float) -> float:
        target = max(0.0, min(1.0, p)) * total_act
        # Binary search in cum
        lo, hi = 0, len(cum) - 1
        while lo < hi:
            mid = (lo + hi) // 2
            if cum[mid] < target:
                lo = mid + 1
            else:
                hi = mid
        idx = max(1, lo)
        prev_v = cum[idx - 1]
        cur_v = cum[idx]
        frac = (target - prev_v) / max(1e-9, cur_v - prev_v)
        t = ((idx - 1) + frac) * 0.01
        return round(min(dur, max(0.0, t)), 3)

    # Split text into clauses on punctuation while keeping exact character indices
    weights = [char_weight(ch) for ch in text]
    # Add extra pause weight right after sentence/clause breaks so pauses in speech land on punctuation
    for i, ch in enumerate(text):
        if ch in ".?!":
            weights[i] += 1.25 if i < len(text) - 1 else 0.15
        elif ch == ",":
            weights[i] += 0.65
    total_w = sum(weights) or 1.0

    # Per-character intervals (compact [t0, t1] per char index)
    char_times = []
    acc = 0.0
    for w in weights:
        t0 = time_at_progress(acc / total_w)
        acc += w
        t1 = time_at_progress(acc / total_w)
        char_times.append([t0, max(t0 + 0.02, t1)])

    # Group into word/token spans for fast DOM rendering
    tokens = []
    for m in re.finditer(r"\S+|\s+", text):
        s, e = m.span()
        tok_text = m.group(0)
        t0 = char_times[s][0]
        t1 = char_times[e - 1][1]
        tokens.append({
            "t": tok_text,
            "s": t0,
            "e": round(min(dur, t1), 3),
        })

    return {
        "duration": round(dur, 3),
        "env": env,
        "tokens": tokens,
    }


def main():
    manifest = {}
    t_start = time.time()
    for idx, (cid, speaker, voice, text) in enumerate(LINES, 1):
        t0 = time.time()
        mp3_path = synth_one(cid, voice, text)
        meta = analyze_audio_and_align(mp3_path, text)
        manifest[cid] = {
            "id": cid,
            "speaker": speaker,
            "voice": voice,
            "file": f"assets/voices/{cid}.mp3",
            "text": text,
            "duration": meta["duration"],
            "env": meta["env"],
            "tokens": meta["tokens"],
        }
        # Save manifest incrementally so progress is always usable
        (OUT_DIR / "voices.json").write_text(
            json.dumps(manifest, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
        print(
            f"[{idx:02d}/{len(LINES)}] {cid} ({voice}) dur={meta['duration']:.2f}s "
            f"bytes={mp3_path.stat().st_size} elapsed={time.time()-t0:.1f}s",
            flush=True,
        )
    total_bytes = sum((OUT_DIR / f"{cid}.mp3").stat().st_size for cid, *_ in LINES)
    print(
        f"DONE: {len(LINES)} lines, {total_bytes/1024/1024:.2f} MB total, "
        f"wall={time.time()-t_start:.1f}s",
        flush=True,
    )


if __name__ == "__main__":
    main()
