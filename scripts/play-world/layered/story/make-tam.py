# 등대지기 Tam 의 자리 그림(바다거북). Codex 의 그림이 오면 같은 이름(keeper/tam-<rock|rest|point|talk>.webp, 900×700, 발 y 660)으로 덮는다. python make-tam.py <anime/keeper>
import os, re, subprocess, sys
from PIL import Image
out = sys.argv[1]; os.makedirs(out, exist_ok=True); L = 'stroke="#4a2c22" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"'
def tam(pose):
    up = pose != 'rock'; hx, hy = (640, 300) if up else (610, 520); s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 700"><defs><linearGradient id="s" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#9ec5a0"/><stop offset=".55" stop-color="#5f8f7c"/><stop offset="1" stop-color="#3a5f62"/></linearGradient><linearGradient id="k" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#bfe0a8"/><stop offset="1" stop-color="#7fb08a"/></linearGradient></defs>']
    if up:
        s.append(f'<path d="M170 600 q-60 30 -96 14 q30 -50 96 -52z" fill="url(#k)" {L}/>')
        s.append(f'<path d="M250 560 q-30 60 -14 100 h92 q14 -50 -4 -100z" fill="url(#k)" {L}/><path d="M236 634 h96" {L} stroke-width="5" opacity=".5"/>')
        s.append(f'<path d="M520 470 q70 -60 70 -160 q0 -60 50 -70 l70 40 q-10 150 -110 270z" fill="url(#k)" {L}/>')
    s.append(f'<path d="M130 590 q-8 -210 130 -290 q150 -80 280 20 q90 80 84 270 q-240 56 -494 0z" fill="url(#s)" {L}/>')
    for p in ('M300 300 l90 -22 l80 40 l-20 92 l-104 14 l-70 -56z', 'M276 368 l70 56 l-14 110 l-110 22 l-66 -70 q14 -86 76 -140z', 'M450 410 l98 -62 q56 66 62 150 l-60 56 l-90 -30z', 'M346 424 l104 -14 l10 114 l-60 44 l-68 -34z'): s.append(f'<path d="{p}" fill="#fff" fill-opacity=".13" stroke="#2f4f52" stroke-width="7" stroke-linejoin="round" opacity=".85"/>')
    s.append('<path d="M196 420 q30 -90 110 -130" fill="none" stroke="#e8ffe0" stroke-width="12" stroke-linecap="round" opacity=".55"/>')
    s.append('<g fill="#7fc36a" stroke="#3f6b3a" stroke-width="5"><path d="M210 318 q-26 -34 4 -54 q26 20 -4 54z"/><path d="M226 312 q6 -42 42 -38 q0 34 -42 38z"/></g><circle cx="256" cy="262" r="10" fill="#ffd76a" stroke="#b5762a" stroke-width="4"/>')
    if up:
        s.append(f'<path d="M130 590 q240 56 494 0 l10 30 q-250 62 -512 0z" fill="#e6cf9a" {L}/>')
        arm = 'M560 560 q90 -20 170 -110 q34 -22 52 6 q-50 130 -190 180z' if pose == 'point' else 'M520 560 q-10 60 14 100 h92 q0 -60 -22 -104z'
        s.append(f'<path d="{arm}" fill="url(#k)" {L}/>')
        s.append(f'<g transform="translate({hx} {hy})"><path d="M-84 20 q-16 -120 74 -134 q110 -10 128 78 q8 76 -62 98 q-110 26 -140 -42z" fill="url(#k)" {L}/><path d="M-50 -64 q40 -40 92 -32" fill="none" stroke="#f1ffe0" stroke-width="10" stroke-linecap="round" opacity=".6"/><g fill="none" {L} stroke-width="11"><path d="M-22 -18 q20 -26 42 0"/><path d="M58 -24 q18 -24 38 0"/></g><ellipse cx="-30" cy="14" rx="18" ry="11" fill="#ff9f7a" opacity=".6"/><ellipse cx="96" cy="8" rx="14" ry="10" fill="#ff9f7a" opacity=".6"/>' + (f'<path d="M20 16 q28 44 56 -4 q-28 8 -56 4z" fill="#8c3a34" {L} stroke-width="7"/>' if pose == 'talk' else f'<path d="M22 18 q26 24 54 -4" fill="none" {L} stroke-width="8"/>') + '<path d="M-20 62 q50 22 96 -12 q-4 44 -40 52 q-40 6 -56 -40z" fill="#f4f0e2" stroke="#b9ac93" stroke-width="6" stroke-linejoin="round"/></g>')
    else: s.append(f'<path d="M560 590 q0 -66 60 -64 q56 6 54 60 q-50 26 -114 4z" fill="#6f9786" {L}/><path d="M590 560 h30" {L} stroke-width="7"/>')
    s.append('</svg>'); open('/tmp/tam.svg', 'w').write(re.sub(r'<[^>]+>', lambda m: re.sub(r' stroke-width="\d+"(?=.* stroke-width)', '', m[0]), ''.join(s))); subprocess.run(['rsvg-convert', '-w', '900', '/tmp/tam.svg', '-o', '/tmp/tam.png'], check=True); Image.open('/tmp/tam.png').save(f'{out}/tam-{pose}.webp', quality=88)
for p in ('rock', 'rest', 'point', 'talk'): tam(p)
