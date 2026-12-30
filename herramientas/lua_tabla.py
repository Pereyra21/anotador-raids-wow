import re,io
TOK=re.compile(r'\s+|--[^\n]*|("(?:\\.|[^"\\])*")|(-?\d+(?:\.\d+)?(?:e-?\d+)?)|([A-Za-z_]\w*)|(.)',re.S)
def toks(s,pos):
    while pos<len(s):
        m=TOK.match(s,pos); pos=m.end()
        if m.lastindex: yield m.lastindex,m.group(m.lastindex),pos
class P:
    def __init__(s,text,pos): s.g=toks(text,pos); s.next()
    def next(s): s.t=next(s.g,(0,None,0))
    def value(s):
        k,v,_=s.t
        if k==1:
            s.next(); 
            return re.sub(r'\\(\d{1,3}|.)',lambda m: chr(int(m[1])) if m[1].isdigit() else {'n':'\n'}.get(m[1],m[1]),v[1:-1])
        if k==2: s.next(); return float(v) if ('.' in v or 'e' in v) else int(v)
        if k==3: s.next(); return {'true':True,'false':False,'nil':None}[v]
        assert v=='{',v
        s.next(); d={}; n=1
        while s.t[1]!='}':
            if s.t[1]=='[':
                s.next(); key=s.value(); assert s.t[1]==']'; s.next(); assert s.t[1]=='='; s.next(); d[key]=s.value()
            elif s.t[0]==3 and s.t[1] not in('true','false','nil'):
                key=s.t[1]; s.next(); assert s.t[1]=='='; s.next(); d[key]=s.value()
            else: d[n]=s.value(); n+=1
            if s.t[1] in (',',';'): s.next()
        s.next(); return d
def tables(path,name):
    """une todas las tablas asignadas a `name` (directas o por merge)"""
    text=open(path,encoding='utf-8').read(); out={}
    starts=[m for m in re.finditer(r'^(?:ns\.\w+|N\.\w+|local \w+)\s*=|^merge\((N\.\w+, )?\(function\(\) return ',text,re.M)]
    cur=None
    for m in starts:
        s=m.group(0)
        if s.startswith('merge'):
            target=m.group(1)[:-2] if m.group(1) else cur
            if target==name: out.update(P(text,m.end()).value())
        else:
            cur=s.split('=')[0].strip()
            rest=text[m.end():].lstrip()
            if cur==name and rest.startswith('{') and not rest.startswith('{}'): out.update(P(text,m.end()).value())
    return out
