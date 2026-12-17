"""Read-only technical audit of the 44 rendered Korean EFL editions. No network or microphone."""
import os
for key in ("OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "OMP_NUM_THREADS", "NUMEXPR_NUM_THREADS"):
    os.environ[key] = "1"
import base64, csv, hashlib, html, json, re, subprocess, sys
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np

if len(sys.argv)!=4:
    raise SystemExit("Usage: full-audio-check.py <full44> <studio/audio> <new-report.json>")
ROOT = Path(sys.argv[1])
STORE = Path(sys.argv[2])
RATE = 16000
REASONS = {
    "no_script": "교사용 대본 없음", "missing_source": "대본 SHA256 키의 원본 MP3 없음",
    "source_mismatch": "교사용 MP3와 대본 키 원본의 바이트 불일치",
    "copy_mismatch": "동일 문항 학생용 MP3가 없거나 교사용과 다름",
    "decode_error": "FFmpeg 디코딩 실패", "no_signal": "20ms RMS -45dBFS 이상인 구간 없음",
    "quiet": "전체 RMS -38dBFS 미만", "saturation": "절댓값 32760 이상 샘플 비율 0.1% 초과",
    "silence": "시작·끝 무음 각 1초 초과, 중간 무음 2초 초과 또는 전체 무음 비율 75% 초과",
    "duration": "0.20초 미만 또는 대본 낱말당 3초 초과",
    "rate": "5단어 이상에서 분당 35단어 미만 또는 210단어 초과",
    "relative_rate": "동일 권·문항 위치·길이군 안에서 중앙 속도의 0.55배 미만 또는 1.8배 초과 (5건 이상)",
    "collision": "서로 다른 대본에 동일한 디코딩 PCM 사용",
    "reused": "같은 대본의 동일 PCM이 여러 문항에 포함됨"
}
def sha(data):
    return hashlib.sha256(data).hexdigest()

def articles(source,reading=False):
    chapter = ""
    for section in re.findall(r"<article\b[^>]*>(.*?)</article>", source, re.S):
        if "<audio" not in section and "낭독 대본　" not in section:
            continue
        label = html.unescape(re.search(r"<h3>(.*?)</h3>", section, re.S)[1])
        if match:=re.match(r"\d+단원", label): chapter=match[0]
        if label in ("확인 A","확인 B"): label=chapter+" 독립 "+label
        script = re.search(r"낭독 대본　(.*?)</p>", section, re.S)
        if reading:
            # The entire passage above the choices doubles as the reading script.
            task=re.search(r'<div class="task">([^<]*)</div>',section)
            if not task or script or not re.fullmatch(r'[^\r\n]+\r?\nA\. [^\r\n]+\r?\nB\. [^\r\n]+\r?\nC\. [^\r\n]+',task[1]):
                raise ValueError("reading passage or choices missing")
            script=re.match(r'([^\r\n]+)',task[1])
        sound = re.search(r'data:audio/mpeg;base64,([^"]*)"', section)
        label = re.sub(r"^(\d+단원) · 확인 ([AB])$",r"\1 독립 확인 \2",label)
        yield label, html.unescape(script[1]).replace("\r\n","\n") if script else "", base64.b64decode(sound[1],validate=True) if sound else b""

def db(signal):
    return round(20*np.log10(max(float(signal),1e-6)),2)

def analyze(data, path, n, reasons):
    command = ["ffmpeg","-hide_banner","-loglevel","error","-nostdin","-xerror","-threads","1",
               "-filter_threads","1","-f","mp3","-i",str(path) if path else "pipe:0",
               "-threads","1","-ac","1","-ar",str(RATE),"-f","s16le","pipe:1"]
    proc = subprocess.run(command, input=None if path else data, capture_output=True, timeout=40)
    if proc.returncode or not proc.stdout:
        reasons.append("decode_error")
        return {}
    x = np.frombuffer(proc.stdout,dtype="<i2").astype(np.float64)/32768
    duration = len(x)/RATE
    wpm = n*60/duration
    rms = db(np.sqrt(np.mean(x*x)))
    clipped = float(np.mean(np.abs(x)>=32760/32768))
    frame = RATE//50
    series = np.pad(x,(0,(-len(x))%frame)).reshape(-1,frame)
    active = np.flatnonzero(np.mean(series*series,axis=1)>=10**(-4.5))
    start = active[0]*.02 if len(active) else duration
    end = max(0,duration-(active[-1]+1)*.02) if len(active) else duration
    gap = float(max(np.diff(active)-1,default=0))*.02
    silence = 1-len(active)/len(series)
    if not len(active): reasons.append("no_signal")
    if rms < -38: reasons.append("quiet")
    if clipped>.001: reasons.append("saturation")
    if max(start,end)>1 or gap>2 or silence>.75: reasons.append("silence")
    if duration<.20 or duration>3*max(n,1): reasons.append("duration")
    if n>=5 and not 35<=wpm<=210: reasons.append("rate")
    return dict(pcm_sha256=sha(proc.stdout),seconds=round(duration,4),wpm=round(wpm,2),
                rms_dbfs=rms,peak_dbfs=db(np.max(np.abs(x))),clipped_pct=round(100*clipped,5),
                silent_pct=round(100*silence,2),lead_s=round(float(start),3),
                tail_s=round(float(end),3),longest_inner_s=round(gap,3))

def main():
    output = Path(sys.argv[3])
    table = output.with_suffix(".csv")
    if output.exists() or table.exists(): raise FileExistsError("Existing evidence preserved")
    index=(ROOT/"index.html").read_text(encoding="utf8")
    books=sorted(ROOT/name for name in set(re.findall(r"(\d{2}-[a-f0-9]{12})/",index)))
    assert [int(x.name[:2]) for x in books]==list(range(1,45))
    rows, summary, extras = [], [], []
    groups, pcm = defaultdict(list), defaultdict(list)
    for book in books:
        ident = int(book.name[:2])
        before = len(rows)
        learner = defaultdict(list)
        teacher = []
        files={}
        assert (book/"teacher.html").exists() and (book/"student.html").exists()
        for source in book.glob("*.html"):
            data=source.read_bytes()
            files[source.name]=sha(data)
            body=data.decode("utf-8-sig")
            parts=list(articles(body,ident==22))
            assert sum(bool(blob) for _,_,blob in parts)==body.count("<audio"), source
            if source.stem=="teacher":
                if ident==22:
                    assert len(parts)==body.count("<article>") and all(t and b for _,t,b in parts),source
                else:
                    assert len(parts)==body.count("낭독 대본　"), source
                teacher=parts
            else:
                for label,copy_text,blob in parts:
                    learner[label].append((source.stem,sha(blob),copy_text))
        for label,text,blob in teacher:
            reasons=[]
            text_hash=sha(text.encode())
            path=STORE/("full-"+text_hash+".mp3")
            original_hash = sha(path.read_bytes()) if path.is_file() else None
            words = len(re.findall(r"[A-Za-z]+(?:['’][A-Za-z]+)*|[0-9]+",text))
            stem = STORE/(("paced-word-v2-" if words==1 else "paced-v1-")+text_hash+"-"+str(original_hash))
            stamp = stem.with_suffix(".sha256")
            if stamp.exists():
                path = stem.with_suffix(".mp3")
                if sha(path.read_bytes()) != stamp.read_text("ascii"):
                    raise ValueError("damaged listening variant")
            audio_hash=sha(blob)
            copies=learner.pop(label,[])
            if not text: reasons.append("no_script")
            if not path.is_file(): reasons.append("missing_source")
            elif sha(path.read_bytes())!=audio_hash: reasons.append("source_mismatch")
            if len(copies)!=1 or copies[0][1]!=audio_hash or (ident==22 and copies[0][2]!=text): reasons.append("copy_mismatch")
            n=len(re.findall(r"[A-Za-z]+(?:['’][A-Za-z]+)*|\d+",text))
            signal=analyze(blob,path if path.is_file() and "source_mismatch" not in reasons else None,n,reasons)
            row=dict(book=ident,task=label,edition=book.name,learner_file="|".join(x for x,_,_ in copies),
                     original_sha256=original_hash,adjusted=stamp.exists(),script=text,words=n,script_sha256=text_hash,mp3_sha256=audio_hash,**signal,reasons=reasons)
            rows.append(row)
            if signal:
                pcm[signal["pcm_sha256"]].append(row)
                groups[ident,label.split("·")[-1].strip() if "·" in label else label[-1],min(n,5)].append(row)
        extras.extend((ident,k,v) for k,v in learner.items())
        summary.append(dict(book=ident,teacher_clips=len(teacher),html_sha256=files))
        if len(rows)>before: print(ident,len(rows),flush=True)
    for members in pcm.values():
        if len(members)>1:
            code="collision" if len({r["script_sha256"] for r in members})>1 else "reused"
            for r in members:r["reasons"].append(code)
    for members in groups.values():
        if len(members)<5:continue
        baseline=float(np.median([r["wpm"] for r in members]))
        for r in members:
            if baseline and not .55<=r["wpm"]/baseline<=1.8:r["reasons"].append("relative_rate")
    flags=Counter(code for row in rows for code in row["reasons"])
    results=dict(books=len(books),books_with_audio=sum(x["teacher_clips"]>0 for x in summary),
                 teacher_clips=len(rows),decoded=sum(map(len,pcm.values())),unique_pcm=len(pcm),
                 matched_store=sum(not set(r["reasons"])&{"missing_source","source_mismatch","no_script"} for r in rows),
                 matched_learner=sum("copy_mismatch" not in r["reasons"] for r in rows),
                 extra_learner=extras,total_seconds=round(sum(r.get("seconds",0) for r in rows),3),
                 flagged=sum(bool(r["reasons"]) for r in rows),reason_counts=dict(flags))
    print(results,flush=True)
    evidence=dict(summary=results,books=summary,reason_definitions=REASONS,
                  scope="로컬 신호 및 파일 연결 검사만 수행. 대본·학생용·교사용·MP3 바이트 대조는 발화 내용 일치나 발음 검증이 아님.",
                  asr=dict(performed=False,reason="음성 인식과 발음 평가는 이 검사의 범위 밖입니다."),
                  method="16kHz 모노 PCM, 20ms 단위 RMS -45dBFS 기준. WPM은 대본의 영어 낱말 및 숫자 개수와 전체 길이 기준. 이상치는 기술 참고용.",rows=rows)
    serialized=json.dumps(evidence,ensure_ascii=False,indent=2)
    with table.open("x",encoding="utf-8-sig",newline="") as f:
        writer=csv.DictWriter(f,fieldnames=list(dict.fromkeys(k for r in rows for k in r))+["details"])
        writer.writeheader()
        for r in rows:
            writer.writerow(dict(r,reasons="|".join(r["reasons"]),details=" / ".join(REASONS[c] for c in r["reasons"])))
    with output.open("x",encoding="utf8") as f:f.write(serialized)
if __name__=="__main__": main()
