# world-src/lib/ledger.py
# 장부: 자산마다 world-src/ledger/rows/<id>.json 한 장(여러 프로세스가 동시에 써도 서로 덮지 않음),
# compile() 이 그것을 모아 world-src/ledger/assets.jsonl(id 차례 · 한 줄 = 한 자산)을 만든다.
import json
import os

from .env import ROOT, canon_json, ensure_dir

DIR = os.path.join(ROOT, "ledger")
ROWS = os.path.join(DIR, "rows")
PATH = os.path.join(DIR, "assets.jsonl")


def read():
    rows = {}
    if os.path.isdir(ROWS):
        for f in sorted(os.listdir(ROWS)):
            if f.endswith(".json"):
                with open(os.path.join(ROWS, f), encoding="utf-8") as fh:
                    r = json.load(fh)
                rows[r["id"]] = r
    return rows


def put(row):
    ensure_dir(ROWS)
    tmp = os.path.join(ROWS, f".{row['id']}.tmp")
    with open(tmp, "w", encoding="utf-8", newline="\n") as f:
        f.write(canon_json(row) + "\n")
    os.replace(tmp, os.path.join(ROWS, f"{row['id']}.json"))


def compile():
    rows = read()
    ensure_dir(DIR)
    with open(PATH, "w", encoding="utf-8", newline="\n") as f:
        for k in sorted(rows):
            f.write(canon_json(rows[k]) + "\n")
    return len(rows)
