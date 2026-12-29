# 이야기의 작은 것들: 조약돌 · 발자국 · 물방울 · 배. python3 make-props.py <anime 폴더> <boat.png>
import sys,io,os
from PIL import Image
from playwright.sync_api import sync_playwright
O=sys.argv[1]+'/story';os.makedirs(O,exist_ok=True);K='#4a2c3a'
V={'pebble':(160,120,f'<defs><linearGradient id="a" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset=".6" stop-color="#e6dccf"/><stop offset="1" stop-color="#b9a9b0"/></linearGradient></defs><path d="M14 74C10 38 44 12 86 14C126 16 150 44 146 76C142 102 112 110 78 110C42 110 18 102 14 74Z" fill="url(#a)" stroke="{K}" stroke-width="6"/><path d="M40 44Q58 28 84 28" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" opacity=".9"/>'),
'print':(90,120,f'<g fill="#8a5a4a" opacity=".55"><path d="M45 44C66 44 72 66 68 84C64 104 26 104 22 84C18 66 24 44 45 44Z"/><ellipse cx="20" cy="36" rx="9" ry="12"/><ellipse cx="45" cy="24" rx="10" ry="13"/><ellipse cx="70" cy="36" rx="9" ry="12"/></g>'),
'drop':(150,190,f'<defs><radialGradient id="d" cx=".38" cy=".5"><stop offset="0" stop-color="#eaffff"/><stop offset=".55" stop-color="#8fe0ee"/><stop offset="1" stop-color="#3f9fc9"/></radialGradient></defs><path d="M75 14C98 58 132 84 132 122C132 156 106 178 75 178C44 178 18 156 18 122C18 84 52 58 75 14Z" fill="url(#d)" stroke="#2c6a8c" stroke-width="6"/><path d="M42 118Q42 92 60 74" stroke="#fff" stroke-width="11" fill="none" stroke-linecap="round"/><circle cx="48" cy="140" r="6" fill="#fff"/>'),
'hum':(240,220,'<defs><radialGradient id="h" cx=".45" cy=".35"><stop offset="0" stop-color="#7d76a8"/><stop offset="1" stop-color="#443d6e"/></radialGradient></defs><path d="M120 18C178 18 214 62 214 122C214 154 226 178 230 204C200 196 184 210 160 204C142 200 134 210 118 208C96 206 84 212 66 204C46 198 30 208 10 204C20 180 28 156 28 122C28 62 62 18 120 18Z" fill="url(#h)"/><ellipse cx="88" cy="112" rx="13" ry="18" fill="#fff6cf"/><ellipse cx="146" cy="112" rx="13" ry="18" fill="#fff6cf"/><path d="M104 146Q117 156 130 146" stroke="#fff6cf" stroke-width="6" fill="none" stroke-linecap="round"/>')}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for n,(w,h,s) in V.items(): g=b.new_page(viewport={'width':w,'height':h});g.set_content(f'<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}">{s}</svg>');Image.open(io.BytesIO(g.screenshot(omit_background=True))).save(f'{O}/{n}.webp',quality=92);g.close()
    b.close()
Image.open(sys.argv[2]).convert('RGBA').save(O+'/boat.webp',quality=90)
