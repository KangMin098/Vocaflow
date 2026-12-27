# art-src/game/words-isl6/build.py — scenes.txt 를 9칸 시트 프롬프트로 (프롬프트 파일 prompts/Sxx.txt + 칸 순서 cells.json)
import json,os
rows=[l.rstrip('\n').split('|',1) for l in open('scenes.txt',encoding='utf8') if '|' in l]
os.makedirs('prompts',exist_ok=True)
HEAD=("You MUST call the image_generation tool (do not just answer) exactly ONCE to create the picture described below. The attached image is a style reference (needle-felt look, same blue felt otter). Do not write code, do not run shell commands, do not create or edit any files yourself. After the image is generated, reply with the single word DONE.\n\n"
"Create a new sheet in the same needle-felt and thick cut-paper miniature style as the reference, warm key light from the upper left, the blue felt otter (#3566B0) is the only recurring character; same felt material. No text, no letters, no numbers, no human faces, nothing flat. One square 1:1 image, 3x3 equal cells, each object or scene centred and filling about 88% of its cell with a small natural floor shadow only, wide empty gutters, nothing crosses into another cell. BACKGROUND: fully transparent (real alpha channel), no white backing, no halo. CELLS, left to right, top to bottom: ")
cells={}
for i in range(0,len(rows),9):
    g=rows[i:i+9]; n=f'S{i//9+1:02d}'
    body=' '.join(f'{j+1}. {s}' for j,(w,s) in enumerate(g))
    if len(g)<9: body+=' '+' '.join(f'{j+1}. (leave empty)' for j in range(len(g),9))
    open(f'prompts/{n}.txt','w',encoding='utf8').write(HEAD+body+'\n')
    cells[n]=[w for w,s in g]+['-']*(9-len(g))
json.dump(cells,open('cells.json','w'),indent=1)
print(len(rows),len(cells))
