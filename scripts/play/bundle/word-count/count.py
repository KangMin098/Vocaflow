# scripts/play/bundle/word-count/count.py
# 셈 2(Python) — pages.json 의 본문 쪽 글을 정규식으로 센다. 셈 1(count-node.mjs)과 다른 구현이다.
# 실행: python -I scripts/play/bundle/word-count/count.py <pages.json> <counts-py.json>
import json
import re
import sys
import unicodedata

# \uaddc\uce59(pages@1): \ub0b1\ub9d0 = \uc720\ub2c8\ucf54\ub4dc \uae00\uc790\u00b7\uc22b\uc790([^\W_])\uc758 \uc5f0\uc18d, \uc0ac\uc774\ub97c ' \ub610\ub294 - \ud558\ub098\ub85c \uc774\uc740 \uac83\uae4c\uc9c0 \ud55c \ub0b1\ub9d0.
# \ucc98\uc74c \uc9c0\uc2dc\uc758 [A-Za-z0-9] \ub294 Gra\u00e7a\u00b7Nh\u00e2y \uac19\uc740 \uc774\ub984\uc744 \ub458\ub85c \ucabc\uac1c \uc148 1\uacfc \uc5b4\uae0b\ub098 \uc720\ub2c8\ucf54\ub4dc \uae00\uc790\ub85c \ub113\ud614\ub2e4(plan \uc758 rule_changes).
WORD = re.compile(r"[^\W_]+(?:['\u2019\-][^\W_]+)*")
QUOTES = str.maketrans({"\u2018": "'", "\u2019": "'", "\u201B": "'", "\u2032": "'", "\u201C": '"', "\u201D": '"', "\u201F": '"', "\u2033": '"'})


def count_text(text):
    return len(WORD.findall(unicodedata.normalize("NFC", text).translate(QUOTES)))


def main():
    src, dst = sys.argv[1], sys.argv[2]
    with open(src, encoding="utf-8") as f:
        pages = json.load(f)
    out = {p["bundle_id"]: sum(count_text(t) for t in p["kept"]) for p in pages}
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(out, f)
    print(json.dumps({"counted": len(out)}))


if __name__ == "__main__":
    main()
