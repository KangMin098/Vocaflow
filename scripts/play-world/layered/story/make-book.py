# 친구 책의 겉과 속(닫힌 겉장 · 펼친 책 · 한 쪽). 글자는 없다. python3 make-book.py <anime 폴더>
import sys,io,os
from PIL import Image
from playwright.sync_api import sync_playwright
O=sys.argv[1]+'/book';os.makedirs(O,exist_ok=True)
D='''<defs><linearGradient id="t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b9c9d"/><stop offset=".55" stop-color="#17777f"/><stop offset="1" stop-color="#0f5866"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".5" stop-color="#e9ab3e"/><stop offset="1" stop-color="#b3701f"/></linearGradient>
<linearGradient id="p" x1="0" x2="1"><stop offset="0" stop-color="#fff9e6"/><stop offset=".8" stop-color="#fdeec7"/><stop offset="1" stop-color="#dcb67c"/></linearGradient><linearGradient id="q" x1="1" x2="0"><stop offset="0" stop-color="#fff9e6"/><stop offset=".8" stop-color="#fdeec7"/><stop offset="1" stop-color="#dcb67c"/></linearGradient>
<radialGradient id="m"><stop offset="0" stop-color="#fff6d8"/><stop offset="1" stop-color="#f3d08a"/></radialGradient><filter id="b"><feGaussianBlur stdDeviation="7"/></filter></defs>'''
K='#3f2836'
def corner(x,y,sx,sy): return f'<g transform="translate({x} {y}) scale({sx} {sy})"><path d="M0 0H128Q132 34 100 40Q104 66 78 74Q74 104 40 100Q34 132 0 128Z" fill="url(#g)" stroke="{K}" stroke-width="6" stroke-linejoin="round"/><circle cx="42" cy="42" r="15" fill="#fff0b8" stroke="#a8691f" stroke-width="5"/></g>'
def star(x,y,r): 
    import math;return '<path d="M'+' L'.join(f'{x+math.sin(i*math.pi/4)*(r if i%2==0 else r*.36):.1f} {y-math.cos(i*math.pi/4)*(r if i%2==0 else r*.36):.1f}' for i in range(8))+'Z" fill="url(#g)"/>'
cover=f'''<svg xmlns="http://www.w3.org/2000/svg" width="660" height="820">{D}<rect x="10" y="10" width="640" height="800" rx="34" fill="url(#t)" stroke="{K}" stroke-width="9"/><rect x="16" y="16" width="52" height="788" rx="26" fill="#0c4a57" opacity=".75"/><path d="M78 20V800" stroke="#8fe0d8" stroke-width="4" opacity=".5"/>
<rect x="104" y="46" width="510" height="728" rx="26" fill="none" stroke="url(#g)" stroke-width="9"/><rect x="122" y="64" width="474" height="692" rx="20" fill="none" stroke="#f2c565" stroke-width="3" opacity=".7"/>
<ellipse cx="359" cy="376" rx="196" ry="212" fill="{K}"/><ellipse cx="359" cy="376" rx="190" ry="206" fill="url(#g)"/><ellipse cx="359" cy="376" rx="164" ry="180" fill="{K}"/><ellipse cx="359" cy="376" rx="159" ry="175" fill="url(#m)"/><path d="M212 300A159 175 0 0 1 330 206" stroke="#fff" stroke-width="12" fill="none" opacity=".7" stroke-linecap="round"/>
{star(359,664,44)}{star(262,668,20)}{star(456,668,20)}{star(359,112,24)}<path d="M150 664Q190 640 232 664M486 664Q528 640 568 664" stroke="url(#g)" stroke-width="7" fill="none" stroke-linecap="round"/>{corner(552+88,20,-1,1)}{corner(552+88,800,-1,-1)}<path d="M110 30Q330 12 560 30" stroke="#a6f0e4" stroke-width="6" opacity=".55" fill="none" stroke-linecap="round"/></svg>'''
def pages(n):
    return ''.join(f'<path d="M660 {66-i*4}C560 {30-i*4} 240 {22-i*4} {44+i*6} {50-i*3}V{742-i*7}C240 {716-i*7} 560 {724-i*7} 660 {760-i*7}Z" fill="{"#e6c58c" if i%2 else "#f6e2b4"}" stroke="{K}" stroke-width="3"/><path d="M660 {66-i*4}C760 {30-i*4} 1080 {22-i*4} {1276-i*6} {50-i*3}V{742-i*7}C1080 {716-i*7} 760 {724-i*7} 660 {760-i*7}Z" fill="{"#e6c58c" if i%2 else "#f6e2b4"}" stroke="{K}" stroke-width="3"/>' for i in range(n))
opened=f'''<svg xmlns="http://www.w3.org/2000/svg" width="1320" height="820">{D}<rect x="10" y="44" width="1300" height="752" rx="34" fill="url(#t)" stroke="{K}" stroke-width="9"/><rect x="626" y="40" width="68" height="762" rx="20" fill="#0c4a57" stroke="{K}" stroke-width="7"/>{pages(5)}
<path d="M660 48C560 12 240 4 72 36V712C240 686 560 694 660 730Z" fill="url(#p)" stroke="{K}" stroke-width="6" stroke-linejoin="round"/><path d="M660 48C760 12 1080 4 1248 36V712C1080 686 760 694 660 730Z" fill="url(#q)" stroke="{K}" stroke-width="6" stroke-linejoin="round"/><path d="M660 50V728" stroke="#a87a48" stroke-width="16" opacity=".5" filter="url(#b)"/>
{corner(18,52,1,1)}{corner(1302,52,-1,1)}{corner(18,788,1,-1)}{corner(1302,788,-1,-1)}</svg>'''
# 모서리 장식이 쪽 위로 올라오지 않게 책 겉에만 둔다
opened=opened.replace(corner(18,52,1,1)+corner(1302,52,-1,1)+corner(18,788,1,-1)+corner(1302,788,-1,-1),'').replace(pages(5),corner(18,52,.8,.8)+corner(1302,52,-.8,.8)+corner(18,788,.8,-.8)+corner(1302,788,-.8,-.8)+pages(5))
page=f'''<svg xmlns="http://www.w3.org/2000/svg" width="600" height="740">{D}<path d="M4 48C104 12 424 4 592 36V712C424 686 104 694 4 730Z" fill="url(#q)" stroke="{K}" stroke-width="6" stroke-linejoin="round"/></svg>'''
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for n,s in (('cover',cover),('open',opened),('page',page)):
        w,h=[int(x) for x in __import__('re').search(r'width="(\d+)" height="(\d+)"',s).groups()];g=b.new_page(viewport={'width':w,'height':h});g.set_content('<body style="margin:0">'+s);Image.open(io.BytesIO(g.screenshot(omit_background=True))).save(f'{O}/{n}.webp',quality=90);g.close()
    b.close()
