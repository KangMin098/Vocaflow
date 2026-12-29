# art-src/game/words-isl5c/mk.py — scenes.txt 를 아홉 칸씩 묶어 prompts/F01..F05.txt 를 만든다(섬 5 빈 낱말 그림 45)
import os
L=[l.rstrip('\n').split('|',1) for l in open('scenes.txt',encoding='utf8') if '|' in l]
H='You MUST call the image_generation tool (do not just answer) exactly ONCE to create the picture described below. The attached image is a style reference (needle-felt look, same blue felt otter). Do not write code, do not run shell commands, do not create or edit any files yourself. After the image is generated, reply with the single word DONE.\n\nCreate a new sheet in the same needle-felt and thick cut-paper miniature style as the reference, warm key light from the upper left, the blue felt otter (#3566B0) is the only recurring character; same felt material. No text, no letters, no numbers, no human faces, nothing flat. One square 1:1 image, 3x3 equal cells, each object or scene centred and filling about 80% of its cell, the WHOLE object or the whole animal fully inside the cell with margin on every side, nothing cropped or cut off, NO floor shadow and no ground plane (the object stands alone), wide empty gutters, nothing crosses into another cell. BACKGROUND: fully transparent (real alpha channel), no white backing, no halo. CELLS, left to right, top to bottom: '
for k in range(0,len(L),9):
    cells=' '.join(f'{i+1}. {d}' for i,(w,d) in enumerate(L[k:k+9]))
    open(f'prompts/F{k//9+1:02d}.txt','w',encoding='utf8').write(H+cells+'\n')
    print(f'F{k//9+1:02d}',','.join(w for w,_ in L[k:k+9]))
