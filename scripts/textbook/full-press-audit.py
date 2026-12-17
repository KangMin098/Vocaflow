"""Offline PDF regression audit. Requires pymupdf. No network or grade decisions."""
import argparse
import csv
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import unicodedata
import pymupdf

def normalized(s):
    # Browser PDFs can draw emoji as paths. Their visual identity needs a separate check.
    return re.sub('[^가-힣A-Za-z0-9]+', '', unicodedata.normalize('NFKC', s))

class Articles(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.current = None
    def handle_starttag(self, tag, attrs):
        if tag == 'article':
            self.current = []
    def handle_data(self, data):
        if self.current is not None:
            self.current.append(data)
    def handle_endtag(self, tag):
        if tag == 'article':
            self.parts.append(normalized(''.join(self.current)))
            self.current = None

def verify(receipts, directory, entry):
    k, role = entry['k'], entry['role']
    if role not in ('a', 'b', 'student', 'teacher') or type(k) is not int or not 1 <= k <= 44:
        raise ValueError('unexpected export')
    meta = json.loads((receipts / f'preview-{k}.json').read_bytes())
    html = meta['files'][role]
    pdf = directory / f'{k:02}-{role}.pdf'
    if (meta['edition'] != entry['edition'] or meta['id'] != entry['id'] or
            meta['digest'] != entry['digest'] or meta['status'] != 'pass' or
            sha256(html.encode()).hexdigest() != entry['html'] or
            sha256(pdf.read_bytes()).hexdigest() != entry['pdf']):
        raise ValueError(f'stale receipt {pdf.name}')
    parser = Articles()
    parser.feed(html)
    if len(parser.parts) != entry['articles'] or not parser.parts:
        raise ValueError('article count')
    issues, pages = [], []
    with pymupdf.open(pdf) as doc:
        for number, page in enumerate(doc, 1):
            if abs(page.rect.width-595.3)>2 or abs(page.rect.height-841.9)>2:
                issues.append(f'{number}쪽 A4 규격')
            blocks = page.get_text('blocks')
            if any(x[0]<-1 or x[2]>page.rect.width+1 or x[1]<-1 or x[3]>page.rect.height+1 for x in blocks):
                issues.append(f'{number}쪽 텍스트 경계')
            text = page.get_text()
            if entry['digest'][:12] not in normalized(text):
                issues.append(f'{number}쪽 머리글')
            if not re.search(rf'(?<!\d){number}\s*/\s*{len(doc)}(?!\d)',text):
                issues.append(f'{number}쪽 번호')
            if not any(x[1]>38 and x[1]<page.rect.height-40 and normalized(x[4]) for x in blocks):
                issues.append(f'{number}쪽 본문 없음')
            pages.append(normalized(text))
    if not pages:
        raise ValueError('empty PDF')
    for i, text in enumerate(parser.parts, 1):
        if not text or not any(text in page for page in pages):
            issues.append(f'{i}번째 활동 분할 또는 추출 불일치')
    if entry['oversize']:
        issues.append('본문 영역 높이 초과')
    return [k, role, entry['edition'], entry['pdf'], len(pages), len(parser.parts), ' / '.join(issues)]

def main():
    p = argparse.ArgumentParser()
    p.add_argument('receipts', type=Path)
    p.add_argument('directory', type=Path)
    args = p.parse_args()
    entries = json.loads((args.directory / 'manifest.json').read_bytes())['files']
    if not entries or len({(e['k'],e['role']) for e in entries}) != len(entries):
        raise ValueError('empty or duplicate exports')
    results = [verify(args.receipts, args.directory, e) for e in entries]
    with (args.directory / 'audit.csv').open('w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(['번호','구분','출력 판본','PDF SHA256','쪽','활동','기술 확인 필요'])
        w.writerows(results)
    issues = sum(bool(r[-1]) for r in results)
    print('files',len(results),'pages',sum(r[4] for r in results),'flagged',issues)
    if issues:
        raise SystemExit(1)

if __name__ == '__main__':
    main()
