"""Offline short workbook compositor. Requires apps/web dependencies and Chromium.

Only the four in-memory, fully checked pairs are written to an empty directory.
Rendering verifies the artifact, never the educational correctness of the key.
"""
from base64 import b64decode
from hashlib import sha256
from html import escape
from pathlib import Path
import json
import re
import subprocess
import unicodedata

from auto_pipeline import FILE_MARK, origin_label


_WEB = Path(__file__).resolve().parents[2] / "apps" / "web"
_LABELS = {"student": "학생용", "teacher": "교사용", "a": "독립 평가 A", "b": "독립 평가 B"}
_COLOURS = {"student": "#006957", "teacher": "#4b4787", "a": "#205d94", "b": "#8e4725"}
_KEY_MARK = re.compile(
    r"정\s*답|해\s*설|근거\s*예시|모범\s*답|답\s*[:：]|(?:answer\s*key|correct\s*answer)\b"
    r"|(?:^|\n)\s*[ABC]\s*[·∙•]", re.I
)


def _plain(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("missing text field")
    value = value.replace("\r\n", "\n").replace("\r", "\n").strip()
    if any(unicodedata.category(c) in {"Cf", "Cc", "Cs"} and c not in "\n\t" for c in value):
        raise ValueError("unexpected control character")
    return value


def _parts(task):
    body = _plain(task["text"])
    lines = body.splitlines()
    if len(lines) < 4 or not any(s.strip() for s in lines[:-3]):
        raise ValueError("passage and three choices required")
    if any(not re.fullmatch(letter + r"\.\s+\S.*", line.strip()) for letter, line in zip("ABC", lines[-3:])):
        raise ValueError("invalid choice layout")
    return "\n".join(lines[:-3]).strip(), [line.strip() for line in lines[-3:]]


def _blocked(units):
    forbidden = set()
    for u in units:
        if not isinstance(u["steps"], list) or len(u["steps"]) != 2:
            raise ValueError("two practice tasks per unit required")
        for task in [*u["steps"], u["a"], u["b"]]:
            _parts(task)
            _plain(task["prompt"])
            for field in ("answer", "why"):
                value = _plain(task[field])
                for line in [value, *value.splitlines()]:
                    key = unicodedata.normalize("NFKC", "".join(line.split())).casefold()
                    # Short tokens such as a choice letter necessarily occur on the question page.
                    if len(key) >= 6 or "·" in key:
                        forbidden.add(key)
    return sorted(forbidden)


_STYLE = """
*{box-sizing:border-box}
@page{size:A4 portrait;margin:0}
body{margin:0;background:#e7edf1;color:#182f41;font:11.2pt/1.48 "Malgun Gothic","Noto Sans KR",sans-serif;
  overflow-wrap:anywhere;word-break:keep-all;font-variant-ligatures:none}
section{width:210mm;height:296mm;padding:13mm 16mm;margin:5mm auto;background:white;
  display:flex;flex-direction:column;break-after:page;break-inside:avoid}
section:last-child{break-after:auto}
section>*{flex:none}
header,footer,.info{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1.5mm 4mm}
header{padding-bottom:2.5mm;border-bottom:2px solid var(--ink);font-weight:700;font-size:10pt}
.brand{color:var(--ink);font:900 16pt Arial,sans-serif;letter-spacing:-.7pt}
.info{margin:4mm 0 1.6mm;font-size:10pt;font-weight:bold;color:var(--ink)}
h1{font-size:18pt;line-height:1.32;margin:0 0 3mm;letter-spacing:-.45pt}
h2{font-size:11pt;line-height:1.46;margin:0 0 2mm;font-weight:bold}
p{white-space:pre-wrap;margin:0}
aside{border-left:3px solid var(--ink);padding:2mm 3mm;background:#f2f6f8;margin-bottom:3.5mm;font-size:10.5pt}
aside p+p{margin-top:1.5mm}
strong{color:var(--ink)}
.passage,.choice{font:12pt/1.49 Arial,"Malgun Gothic","Noto Sans KR",sans-serif;word-break:normal}
.passage{margin-bottom:3mm}
.choices{border-top:1px solid #9eafb8;margin-bottom:3mm}
.choice{border-bottom:1px solid #c3cfd5;padding:1.7mm 2mm;font-size:11.5pt}
.key{border:1px solid #899cab;padding:3mm;margin-bottom:3mm}
.key p+p{margin-top:2mm}
.key.sets{font-size:10pt;line-height:1.4;padding:2.4mm 3mm}
.key.sets p+p{margin-top:1.4mm}
.responses{flex:1;display:flex;flex-direction:column;min-height:55mm}
.spaces{display:flex;flex:1;flex-direction:column;margin-bottom:3mm}
.rule{flex:1;min-height:8mm;max-height:12mm;border-bottom:1px solid #8598a6}
.answerline{display:flex;align-items:center;gap:3mm;margin-bottom:2.2mm}
.square{width:13mm;height:10mm;border:1.5px solid #6b8392;border-radius:1mm}
.memo{font-size:10pt;font-weight:700;color:var(--ink)}
.teacher-notes{min-height:24mm;flex:1;margin:1mm 0 3mm}
.teacher-notes .rule{height:9mm}
footer{font-size:9pt;line-height:1.4;margin-top:auto;padding-top:2mm;border-top:1px solid #607b8b;color:#3d5364}
.page{font:bold 10pt Arial,sans-serif}
@media print{body{background:white}section{margin:0;print-color-adjust:exact}}
@media screen and (max-width:820px){
 section{width:auto;height:auto;min-height:unset;margin:12px 6px;padding:16px 14px}
 header,footer{font-size:9pt}h1{font-size:16pt}
}
"""


def _lines(n):
    return '<div class="rule"></div>' * n


def _body(role, spec, u, item, position, total):
    teacher = role == "teacher"
    exam = role in ("a", "b")
    num, slot, task = item
    passage, choices = _parts(task)
    if exam:
        # No lesson titles, teaching examples or follow-up hints in independent forms.
        title = _LABELS[role]
        part = f"문항 {num:02d}"
        context = ""
    else:
        title = escape(_plain(u["title"]))
        part = ("연습 " + slot if slot in ("1", "2") else "평가 " + slot)
        context = '<aside><p><strong>목표　</strong>' + escape(_plain(u["goal"])) + "</p>"
        if slot == "1":
            context += '<p><strong>읽기 안내　</strong>' + escape(_plain(u["teach"])) + "</p>"
        context += "</aside>"
    split = spec.get("origin", {}).get("kind") == "activity"
    listed = split and "\n함께 인정 · " in task["answer"]
    rule = ("기호 1점, 근거 1점을 따로 채점합니다. 근거는 근거 예시와 함께 인정 문장만 인정하고 불인정 문장은 0점입니다."
            if listed else "기호 1점, 인용 문장 1점을 따로 채점합니다. 인용은 예시와 다른 문장이어도 선택을 뒷받침하면 인정합니다.")
    if teacher:
        response = (
            '<div class="key' + (" sets" if listed else "") + '"><p><strong>정답　</strong>' + escape(_plain(task["answer"]))
            + '</p><p><strong>해설　</strong>' + escape(_plain(task["why"])) + "</p>"
            + ('<p><strong>채점　</strong>' + rule + '</p>' if split else "") + "</div>"
        )
        if slot == "2":
            response += '<aside><p><strong>후속 지도　</strong>' + escape(_plain(u["follow"])) + "</p></aside>"
        if not listed:
            response += '<div class="teacher-notes"><div class="memo">지도 기록</div>' + _lines(1 if split else 2) + "</div>"
    else:
        response = (
            '<div class="responses"><div class="answerline"><strong>선택한 기호</strong><div class="square"></div></div>'
            '<div class="memo">본문에서 인용한 문장</div><div class="spaces">'
            + _lines(5) + "</div></div>"
        )
    return (
        '<section><header><span class="brand">everyEN</span><span>' + escape(origin_label(spec)) + '</span>'
        f'<span>{spec["grade"]} · {spec["level"]}　{_LABELS[role]}</span></header>'
        f'<div class="info"><span>{escape(_plain(spec["topic"]))}</span><span>{num:02d}단원　{part}</span></div>'
        f'<h1>{title}</h1>{context}<h2>{escape(_plain(task["prompt"]))}</h2>'
        f'<p class="passage" lang="en">{escape(passage)}</p><div class="choices">'
        + "".join(f'<p class="choice" lang="en">{escape(choice)}</p>' for choice in choices)
        + "</div>" + response
        + '<footer><span>' + FILE_MARK + '</span>'
        + f'<span class="page">{position:02d} / {total:02d}</span></footer></section>'
    )


def _document(role, spec, units):
    pages = []
    for num, unit in enumerate(units, 1):
        if role in ("a", "b"):
            pages.append((unit, (num, role.upper(), unit[role])))
        else:
            pages.extend((unit, (num, str(i), t)) for i, t in enumerate(unit["steps"], 1))
            if role == "teacher":
                pages.extend((unit, (num, code.upper(), unit[code])) for code in ("a", "b"))
    html = (
        '<!doctype html><html lang="ko"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'">'
        f'<title>everyEN · 단기 워크북 · {_LABELS[role]}</title><style>'
        + ":root{--ink:" + _COLOURS[role] + "}" + _STYLE + "</style></head><body>"
        + "".join(_body(role, spec, unit, item, i, len(pages))
                  for i, (unit, item) in enumerate(pages, 1))
        + "</body></html>"
    )
    return {"role": role, "html": html, "pages": len(pages)}


# HTML and PDFs stay in memory until all eight artifacts pass. A single local browser
# handles all pages sequentially. Neither draft text nor destination is a CLI argument.
_PRINT = r"""
const fs = require("node:fs");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const local = require("node:module").createRequire(path.resolve("package.json"));
const {chromium} = local("@playwright/test");
const canonical = s => s.normalize("NFKC").replace(/\s+/gu, "");
(async()=>{
  const {getDocument} = await import(pathToFileURL(local.resolve("pdfjs-dist/legacy/build/pdf.mjs")));
  const {docs,blocked,markers} = JSON.parse(fs.readFileSync(0,"utf8"));
  const marker = new RegExp(markers,"iu");
  const browser = await chromium.launch({headless:true});
  const files = {};
  try {
    const tab = await browser.newPage({offline:true, viewport:{width:794, height:1123}});
    await tab.emulateMedia({media:"print"});
    for (const doc of docs) {
      const fail = msg => { throw new Error(doc.role+" "+msg); };
      const checkSecret = text => {
        if (doc.role==="teacher") return;
        const s=canonical(text).toLowerCase();
        if (marker.test(text.normalize("NFKC")) || blocked.some(k=>s.includes(k))) fail("answer material");
      };
      await tab.setContent(doc.html);
      const sheets = await tab.evaluate(async()=>{
        await document.fonts.ready;
        return [...document.querySelectorAll("section")].map(sheet=>{
          const b=sheet.getBoundingClientRect();
          const safe=[...sheet.querySelectorAll("*")].every(el=>{
            const r=el.getBoundingClientRect();
            return r.left>=b.left-0.5 && r.right<=b.right+0.5 &&
              r.top>=b.top+22 && r.bottom<=b.bottom-22 &&
              el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1;
          });
          return {safe,text:sheet.innerText,raw:sheet.textContent};
        });
      });
      if(sheets.length!==doc.pages)fail("sheet count");
      sheets.forEach(({safe,text,raw},i)=>{
        if(!safe)fail("layout overflow on sheet "+(i+1));
        checkSecret(text);checkSecret(raw);
      });
      const buffer=await tab.pdf({preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false});
      const job=getDocument({data:new Uint8Array(buffer),isEvalSupported:false,verbosity:0});
      const pdf=await job.promise;
      try {
        if(pdf.numPages!==doc.pages)fail("PDF page count");
        for(let i=1;i<=pdf.numPages;i++){
          const pg=await pdf.getPage(i);
          const v=pg.getViewport({scale:1});
          if(Math.abs(v.width-595.28)>2 || Math.abs(v.height-841.89)>2)fail("PDF A4 size");
          const items=(await pg.getTextContent()).items.filter(x=>x.str!==undefined);
          for(const x of items){
            if(!x.str.trim())continue;
            const [left,baseline]=v.convertToViewportPoint(x.transform[4],x.transform[5]);
            if(left<16 || left+x.width>v.width-16 || baseline-x.height<16 ||
               baseline+x.height*.3>v.height-16)fail("PDF clip on sheet "+i);
          }
          const actual=items.map(x=>x.str).join("");
          if(!actual || canonical(actual)!==canonical(sheets[i-1].text))fail("PDF text mismatch on sheet "+i);
          checkSecret(actual);
        }
      } finally { await job.destroy(); }
      files[doc.role]=buffer.toString("base64");
    }
  } finally {await browser.close();}
  process.stdout.write(JSON.stringify(files));
})().catch(e=>{console.error(e.message);process.exitCode=1});
"""


def render(spec, units, dest):
    """Return filename → SHA-256 for the four HTML/PDF pairs. Never overwrite files."""
    dest = Path(dest)
    if dest.is_symlink() or not dest.is_dir() or any(dest.iterdir()):
        raise ValueError("expected an existing empty directory")
    if (type(spec["count"]) is not int or not 1 <= spec["count"] <= 12
            or len(units) != spec["count"] or spec["grade"] not in ("중1", "중2", "중3")
            or spec["level"] not in ("기초", "표준", "심화")):
        raise ValueError("invalid short workbook specification")
    blocked = _blocked(units)
    docs = [_document(role, spec, units) for role in _LABELS]
    payload = json.dumps({"docs": docs, "blocked": blocked, "markers": _KEY_MARK.pattern},
                         ensure_ascii=False).encode("utf-8")
    job = subprocess.run(["node", "-e", _PRINT], cwd=_WEB, input=payload,
                         capture_output=True, timeout=120 + 20 * spec["count"])
    if job.returncode:
        raise RuntimeError("Print verification failed: " + job.stderr.decode("utf8", "replace")[:500])
    pdfs = json.loads(job.stdout)
    artifacts = {}
    for doc in docs:
        role = doc["role"]
        artifacts[role + ".html"] = doc["html"].encode("utf-8")
        artifacts[role + ".pdf"] = b64decode(pdfs[role], validate=True)
    if any(dest.iterdir()):
        raise ValueError("directory changed during rendering")
    digests = {}
    for name, contents in artifacts.items():
        with (dest / name).open("xb") as out:
            out.write(contents)
        digest = sha256(contents).hexdigest()
        if sha256((dest / name).read_bytes()).hexdigest() != digest:
            raise OSError("artifact digest mismatch")
        digests[name] = digest
    return digests
