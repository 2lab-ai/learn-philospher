#!/usr/bin/env python3
"""
Extracts 1-bit pixel bitmap glyphs directly from Galmuri9.bdf and Galmuri11-Bold.bdf
for every character used in learn-philospher (plus full ASCII/digits/punctuation/UI symbols).
Zero anti-aliasing, zero browser fillText blur, compatible directly with pixelcore UiBatch.bitmap().
"""
import glob, json, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
BDF_9 = os.path.join(ROOT, '.cache/fonts/galmuri/Galmuri9.bdf')
BDF_11B = os.path.join(ROOT, '.cache/fonts/galmuri/Galmuri11-Bold.bdf')
OUT_JS = os.path.join(ROOT, 'game/assets/fonts/galmuri-bitmaps.js')

def collect_used_chars():
    chars = set()
    # Printable ASCII
    for cp in range(32, 127):
        chars.add(chr(cp))
    # Extra UI symbols & Korean title/menu phrases
    extra = (
        '▶◀▲▼★⚙✕→←↑↓·…—–‘’“”「」『』《》〈〉•✓✔✗'
        '아포리아 탐정단 철학의 진화 새 수사 시작 이어하기 주인공 소개 설정 '
        '견유 아포 이성 단서 사유 주머니 로고스 환약 밀레토스 항구 에페소스 엘레아 '
        '아테네 아고라 플라톤의 동굴 아리스토텔레스 리케이온 데카르트 서재 칸트 시계탑 존재의 카페 '
        '탈레스 헤라클레이토스 파르메니데스 소크라테스 플라톤 오컴 칸트 니체 비트겐슈타인 사르트르 '
        '걷기 보기 말하기 적용 스킵 다음 이미 들은 대사 클릭 이동 발견한 지도 사유 도감 '
        '상태 명령 파티 대화 보물상자 진화 해금 색수 해상도 사운드 조작 '
        '만물의 근원은 물이다 만물은 흐른다 존재는 하나다 너 자신을 알라 이데아와 그림자 '
        '중용과 논리학 오컴의 면도날 나는 생각한다 고로 존재한다 순수이성비판 영원회귀 '
        '언어의 한계 실존은 본질에 앞선다 비롯된다네 수증기와 얼음을 보게 확인하자 '
        '고대 중세 근대 현대 철학자 수사 단서 대화 선택지 계속하기 처음부터 갤러리 돌아가기'
    )
    chars.update(extra)
    patterns = [
        os.path.join(ROOT, 'crates/philosopher-core/src/*.rs'),
        os.path.join(ROOT, 'crates/philosopher-wasm/src/*.rs'),
        os.path.join(ROOT, 'game/*.js'),
        os.path.join(ROOT, 'game/*.html'),
        os.path.join(ROOT, 'game/i18n/*.json'),
        os.path.join(ROOT, 'game/assets/voices/voices.json'),
    ]
    for pat in patterns:
        for fp in glob.glob(pat):
            try:
                txt = open(fp, 'r', encoding='utf-8', errors='ignore').read()
                for ch in txt:
                    cp = ord(ch)
                    if (0xAC00 <= cp <= 0xD7A3) or (0x3131 <= cp <= 0x318E) or (0x2000 <= cp <= 0x26FF) or (0x3000 <= cp <= 0x303F):
                        chars.add(ch)
            except Exception:
                pass
    return sorted(ord(c) for c in chars)

def parse_bdf(bdf_path, wanted_cps):
    wanted = set(wanted_cps)
    glyphs = {}
    font_ascent = 8
    font_descent = 1
    with open(bdf_path, 'r', encoding='utf-8', errors='ignore') as f:
        in_char = False
        in_bitmap = False
        cp = None
        dwidth = 8
        bbx = (0, 0, 0, 0)
        rows = []
        for raw in f:
            line = raw.strip()
            if line.startswith('FONT_ASCENT '):
                font_ascent = int(line.split()[1])
            elif line.startswith('FONT_DESCENT '):
                font_descent = int(line.split()[1])
            elif line.startswith('STARTCHAR'):
                in_char = True
                in_bitmap = False
                cp = None
                rows = []
            elif in_char and line.startswith('ENCODING '):
                cp = int(line.split()[1])
            elif in_char and line.startswith('DWIDTH '):
                dwidth = int(line.split()[1])
            elif in_char and line.startswith('BBX '):
                parts = line.split()
                bbx = (int(parts[1]), int(parts[2]), int(parts[3]), int(parts[4]))
            elif in_char and line == 'BITMAP':
                in_bitmap = True
            elif in_char and line == 'ENDCHAR':
                if cp in wanted:
                    w, h, xoff, yoff = bbx
                    # Convert hex rows into compact bitstring (1 bit per px packed in base36/hex per row)
                    bits = []
                    for rhex in rows:
                        val = int(rhex, 16)
                        nbits = len(rhex) * 4
                        s = format(val, f'0{nbits}b')[:w]
                        bits.append(s)
                    # Trim empty rows? Keep exact w,h,xoff,yo where yo = font_ascent - (h + yoff)
                    yo = font_ascent - (h + yoff)
                    # Pack rows as hex string of exact width*height bits
                    bitstr = ''.join(bits)
                    packed = hex(int('1' + bitstr, 2))[2:] if bitstr else ''
                    glyphs[cp] = [w, h, dwidth, xoff, yo, packed]
                in_char = False
                in_bitmap = False
            elif in_bitmap:
                rows.append(line)
    return {
        'ascent': font_ascent,
        'descent': font_descent,
        'height': font_ascent + font_descent,
        'glyphs': glyphs,
    }

cps = collect_used_chars()
f9 = parse_bdf(BDF_9, cps)
f11 = parse_bdf(BDF_11B, cps)

os.makedirs(os.path.dirname(OUT_JS), exist_ok=True)
with open(OUT_JS, 'w', encoding='utf-8') as out:
    out.write('// Auto-generated 1-bit Zero-AA Korean bitmap fonts from SIL OFL Galmuri9 & Galmuri11-Bold\n')
    out.write('export const GALMURI_DATA = ')
    json.dump({'g9': f9, 'g11b': f11}, out, separators=(',', ':'))
    out.write(';\n')
    out.write('''
const cache = new WeakMap();
function unpackGlyph(entry) {
  const [w, h, adv, xo, yo, packed] = entry;
  const bits = new Uint8Array(w * h);
  if (packed && w > 0 && h > 0) {
    const bin = BigInt('0x' + packed).toString(2).slice(1);
    for (let i = 0; i < bits.length && i < bin.length; i++) {
      bits[i] = bin.charCodeAt(i) === 49 ? 1 : 0;
    }
  }
  return { w, h, adv, xo, yo, bits };
}

export function getBitmapFont(kind = 'g9') {
  const raw = GALMURI_DATA[kind] || GALMURI_DATA.g9;
  let map = cache.get(raw);
  if (!map) {
    map = new Map();
    for (const [k, v] of Object.entries(raw.glyphs)) {
      map.set(Number(k), unpackGlyph(v));
    }
    cache.set(raw, map);
  }
  return { ascent: raw.ascent, descent: raw.descent, height: raw.height, glyphs: map };
}

export function measureBitmapText(text, kind = 'g9', scale = 1) {
  const font = getBitmapFont(kind);
  let x = 0;
  for (const ch of String(text)) {
    const g = font.glyphs.get(ch.codePointAt(0));
    x += (g ? g.adv : (ch === ' ' ? 4 : 6)) * scale;
  }
  return x;
}

export function wrapBitmapText(text, maxWidth, kind = 'g9', scale = 1) {
  const font = getBitmapFont(kind);
  const charW = (ch) => {
    const g = font.glyphs.get(ch.codePointAt(0));
    return (g ? g.adv : (ch === ' ' ? 4 : 6)) * scale;
  };
  const strW = (s) => {
    let sum = 0;
    for (const c of s) sum += charW(c);
    return sum;
  };
  const lines = [];
  for (const para of String(text).split('\\n')) {
    const words = para.split(/(\s+)/).filter(Boolean);
    let cur = '';
    let w = 0;
    for (const word of words) {
      const ww = strW(word);
      if (w + ww <= maxWidth || cur.length === 0) {
        if (cur.length === 0 && /^\s+$/.test(word)) continue;
        cur += word;
        w += ww;
      } else if (/^\s+$/.test(word)) {
        continue;
      } else {
        lines.push(cur.trimEnd());
        cur = word;
        w = ww;
      }
    }
    if (cur.trim().length > 0 || lines.length === 0) lines.push(cur.trimEnd());
  }
  return lines;
}

/**
 * Draw 1-bit crisp zero-AA Korean/ASCII text directly onto a pixelcore UiBatch OR a 2D ImageData RGBA buffer!
 */
export function drawBitmapTextUi(ui, text, x, y, opts = {}) {
  const kind = opts.kind || 'g9';
  const scale = opts.scale || 1;
  const color = opts.color ?? 0xffffff;
  const outline = opts.outline ?? null;
  const shadow = opts.shadow ?? null;
  const font = getBitmapFont(kind);
  let cx = Math.round(x);
  const cy = Math.round(y);
  if (opts.align === 'center') cx -= Math.round(measureBitmapText(text, kind, scale) / 2);
  else if (opts.align === 'right') cx -= measureBitmapText(text, kind, scale);

  for (const ch of String(text)) {
    const g = font.glyphs.get(ch.codePointAt(0));
    if (g && g.w > 0 && g.h > 0) {
      const gx = cx + g.xo * scale;
      const gy = cy + g.yo * scale;
      if (outline !== null) {
        ui.bitmap(g.bits, g.w, g.h, gx - scale, gy, outline, 1, scale);
        ui.bitmap(g.bits, g.w, g.h, gx + scale, gy, outline, 1, scale);
        ui.bitmap(g.bits, g.w, g.h, gx, gy - scale, outline, 1, scale);
        ui.bitmap(g.bits, g.w, g.h, gx, gy + scale, outline, 1, scale);
      }
      if (shadow !== null) {
        ui.bitmap(g.bits, g.w, g.h, gx + scale, gy + scale, shadow, 1, scale);
      }
      ui.bitmap(g.bits, g.w, g.h, gx, gy, color, 1, scale);
    }
    cx += (g ? g.adv : (ch === ' ' ? 4 : 6)) * scale;
  }
  return cx;
}

/**
 * Draw 1-bit crisp zero-AA Korean/ASCII text directly into a raw RGBA Uint8ClampedArray framebuffer (width x height).
 * Guaranteed 0 anti-aliasing pixels and 0 dithering!
 */
export function drawBitmapTextRgba(rgba, width, height, text, x, y, opts = {}) {
  const kind = opts.kind || 'g9';
  const scale = opts.scale || 1;
  const rgb = opts.rgb || [255, 255, 255];
  const outlineRgb = opts.outlineRgb || null;
  const shadowRgb = opts.shadowRgb || null;
  const font = getBitmapFont(kind);
  let cx = Math.round(x);
  const cy = Math.round(y);
  if (opts.align === 'center') cx -= Math.round(measureBitmapText(text, kind, scale) / 2);
  else if (opts.align === 'right') cx -= measureBitmapText(text, kind, scale);

  const stamp = (g, gx, gy, col) => {
    for (let row = 0; row < g.h; row++) {
      for (let colIdx = 0; colIdx < g.w; colIdx++) {
        if (!g.bits[row * g.w + colIdx]) continue;
        for (let sy = 0; sy < scale; sy++) {
          const py = gy + row * scale + sy;
          if (py < 0 || py >= height) continue;
          for (let sx = 0; sx < scale; sx++) {
            const px = gx + colIdx * scale + sx;
            if (px < 0 || px >= width) continue;
            const i = (py * width + px) * 4;
            rgba[i] = col[0];
            rgba[i + 1] = col[1];
            rgba[i + 2] = col[2];
            rgba[i + 3] = 255;
          }
        }
      }
    }
  };

  for (const ch of String(text)) {
    const g = font.glyphs.get(ch.codePointAt(0));
    if (g && g.w > 0 && g.h > 0) {
      const gx = cx + g.xo * scale;
      const gy = cy + g.yo * scale;
      if (outlineRgb) {
        stamp(g, gx - 1, gy, outlineRgb);
        stamp(g, gx + 1, gy, outlineRgb);
        stamp(g, gx, gy - 1, outlineRgb);
        stamp(g, gx, gy + 1, outlineRgb);
        if (opts.thickOutline) {
          stamp(g, gx - 1, gy - 1, outlineRgb);
          stamp(g, gx + 1, gy - 1, outlineRgb);
          stamp(g, gx - 1, gy + 1, outlineRgb);
          stamp(g, gx + 1, gy + 1, outlineRgb);
        }
      }
      if (shadowRgb) stamp(g, gx + Math.max(1, Math.floor(scale / 2)), gy + Math.max(1, Math.floor(scale / 2)), shadowRgb);
      stamp(g, gx, gy, rgb);
    }
    cx += (g ? g.adv : (ch === ' ' ? 4 : 6)) * scale;
  }
  return cx;
}
''')

size_kb = os.path.getsize(OUT_JS) / 1024
print(f'Built {OUT_JS}: {len(f9["glyphs"])} g9 glyphs, {len(f11["glyphs"])} g11b glyphs ({size_kb:.1f} KB)')
