import re,sys,json
BUT=json.load(open('but.json',encoding='utf8'))
for f in sys.argv[1:]:
    s=open(f,encoding='utf8').read()
    def rep(m):
        id=m.group(1); body=m.group(2)
        if "but:" in body[:200]: return m.group(0)
        return m.group(0).replace("items[id] = item(id, {\n", "items[id] = item(id, {\n    but: "+json.dumps(BUT[id],ensure_ascii=False).replace('"',"'")+",\n",1)
    s=re.sub(r"const id = '(M2409#\d+)'\n(.*?items\[id\] = item\(id, \{\n)", rep, s, flags=re.S)
    open(f,'w',encoding='utf8').write(s)
