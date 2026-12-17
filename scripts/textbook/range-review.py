"""Independent local Claude Code checks for built-in original units only."""
import argparse, concurrent.futures, hashlib, hmac, json, os, shutil, subprocess, uuid
from pathlib import Path

BASE = Path(__file__).resolve().parents[2] / 'work/everyen-studio'
def encode(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':'))
def sha(s):
    return hashlib.sha256(s.encode()).hexdigest()
def signed(file, payload, secret):
    body = encode(payload)
    record = dict(payload=body, signature=hmac.digest(secret, body.encode(), 'sha256').hex())
    tmp = file.with_suffix('.' + uuid.uuid4().hex)
    tmp.write_text(encode(record), 'utf8')
    os.replace(tmp, file)
def ask(prompt):
    cmd = [shutil.which('claude.cmd') or 'claude', '-p','--tools','','--no-session-persistence','--output-format','json']
    r = subprocess.run(cmd,input=prompt.encode(),capture_output=True,timeout=900,check=True)
    meta = json.loads(r.stdout)
    if meta.get('is_error') or not meta.get('modelUsage'):
        raise ValueError('Claude unavailable')
    result = json.loads(meta['result'].strip().removeprefix('```json').removesuffix('```').strip())
    return dict(session=meta['session_id'],models=list(meta['modelUsage']),promptHash=sha(prompt),result=result)
def tasks(u):
    return u['steps']+[u['a'],u['b']]
def evaluate(group, folder, secret):
    nums = [str(x['unit']['id']) for x in group]
    label = '-'.join(nums)
    def run(role,prompt):
        file=folder/(label+'-'+role+'.json')
        if file.exists():
            v=json.loads(file.read_text('utf8'))
            if v['promptHash'] != sha(prompt):
                raise ValueError('stale vote')
        else:
            v=ask(prompt)
            if not isinstance(v['result'],dict) or set(v['result']) != set(nums):
                raise ValueError('invalid vote ids '+label+' '+role)
            file.write_text(encode(v),'utf8')
        return v
    paper={str(x['unit']['id']):[{k:v for k,v in t.items() if k not in ('answer','why')} for t in tasks(x['unit'])] for x in group}
    votes=[]
    for role,task in [('solve','직접 풀고 허용 답을 짧게 써라.'),('challenge','독립 풀이와 복수정답, 정보부족, 이견을 짧게 써라.')]:
        prompt='한국 EFL 교재 검수만. '+task+' 마지막 두 문제는 서로 별개 시험 A, B이며 다른 문제를 참고하지 않는다. audio는 교사 음성 대본. 산출 과제는 한 예나 필수조건으로 답한다. 설명 없이 각 ID를 키로 활동 수만큼 순서대로 짧은 문자열 배열인 JSON 객체만. '+encode(paper)
        v=run(role,prompt)
        if any(not isinstance(v['result'][k],list) or len(v['result'][k])!=len(paper[k]) for k in nums):
            prompt+=' 각 ID별 JSON 배열 길이를 정확히 맞춰라. 복합 소문항의 여러 답은 한 문자열에 모두 포함한다. 입력 객체 하나당 문자열 하나. 길이 '+encode({k:len(paper[k]) for k in nums})
            v=run(role+'-shape',prompt)
        for k in nums:
            if not isinstance(v['result'][k],list) or len(v['result'][k])!=len(paper[k]): raise ValueError('blind count '+label)
        votes.append(v)
    key={str(x['unit']['id']):[x['unit'],{k:v for k,v in x['profile'].items() if k!='refs'},[r[:3] for r in x['profile']['refs']]] for x in group}
    prompt=('교재 검수만. 자체 모의 발췌 미니단원이지 전권·공식 인증이 아니다. 각 활동을 두 독립 풀이와 대조해 정답·근거·모호성·서술 채점 기준·연령·A/B 독립성 및 요구기능을 검증한다. '
            '풀이가 다르면 근거로 해소하고 미해결 오류는 hold. 개방형 유효한 다른 예는 허용. text와 art는 학생에게, audio는 소리로 제시하며 교사는 전체를 본다. '
            '시장 대응도는 별도 평가. 해당 제품 핵심 기능을 직접 연습하면 direct, 일부면 partial, 없으면 absent. 외부 우위나 성과 추정 금지. '
            '각 ID 문자열을 키로 JSON 객체만 출력. 각 값은 {"checks":["pass","hold"],"reason":"문제별 보류 사유 또는 통과 판단 근거","match":"direct|partial|absent","gap":"공개 기준 대비 구체적 잔여 한계"} 형식. '
            'checks는 steps 순서 다음 a,b까지 정확히 한 항목씩. reason, gap 한국어. '+encode(key)+' 풀이 '+encode([v['result'] for v in votes]))
    votes.append(run('key',prompt))
    for x,k in zip(group,nums):
        vs=[{**v,'result':v['result'][k]} for v in votes]
        if len(vs[-1]['result']['checks'])!=len(paper[k]):raise ValueError('key count '+label)
        signed(BASE/('range-'+x['hash']+'.json'),dict(hash=x['hash'],votes=vs),secret)
        print(k,vs[-1]['result']['match'],vs[-1]['result']['checks'],flush=True)
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('id',type=uuid.UUID)
    ap.add_argument('--authorized-originals',action='store_true',required=True)
    args=ap.parse_args()
    folder=BASE/str(args.id)
    raw=(folder/'range.json').read_bytes()
    request=json.loads(raw)
    if request['schema']!='range/1' or request['id']!=str(args.id):raise ValueError('request')
    key=BASE/'.review-key'
    if not key.exists():
        with key.open('xb') as f:f.write(os.urandom(32))
    secret=key.read_bytes()
    if len(secret)!=32:raise ValueError('secret')
    entries=request['entries']
    for x in entries:
        if sha(encode([x['profile'],x['unit'],x['render']]))!=x['hash']:raise ValueError('hash')
    # Reuse only unchanged signed unit checks. Holds remain bound to their content.
    groups=[entries[i:i+4] for i in range(0,len(entries),4)]
    def check(g):
        if not all((BASE/('range-'+x['hash']+'.json')).exists() for x in g):
            missing=[x for x in g if not (BASE/('range-'+x['hash']+'.json')).exists()]
            evaluate(missing,folder,secret)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(check,groups))
    signed(folder/'range-proof.json',dict(request=hashlib.sha256(raw).hexdigest()),secret)
if __name__=='__main__':
    main()
