import pymupdf as pdf
from pathlib import Path as P
import sys
root=P(sys.argv[1])
for tag in ['19a','19b','19student','37student']:
 f=root/('long-'+tag+'.pdf')
 with pdf.open(f) as doc:
  text=''.join(''.join(p.get_text().split()) for p in doc)
  print(f.name,text.count('연습문장을읽고타당한근거를두개씩적습니다.'), 'ANSWEREND'+f.stem[5:] in text)
  if text.count('연습문장을읽고타당한근거를두개씩적습니다.')!=18 or 'ANSWEREND'+tag not in text:
   raise ValueError('truncated response '+tag)
