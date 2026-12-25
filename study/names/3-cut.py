"""Cut out of every file the lines a reader needs: around each use of the old name, and around each use of the list or function that holds it.
python3 -I 3-cut.py"""
import json,re
from pathlib import Path
D=Path(__file__).parent/'data'; F=json.loads((D/'files.json').read_text()); repo=json.loads((D/'repo.json').read_text())
OLD=re.compile(r'excessive[\s_\-]*heat',re.I)
DEF=re.compile(r'(?:(?:const|let|var|def|function|func|fn|static|final|private|public|val|class|export)\s+)*([A-Za-z_$][\w$]*)\s*(?::[^=\n]{0,80})?(?:=|\(|:)\s*')
out=D/'forms'; out.mkdir(exist_ok=True)
for x in out.glob('*'): x.unlink()
# other program files of the same repository that hold the new name: then the program knows it
EXT=set('py js mjs cjs ts tsx jsx vue svelte go rs java kt swift cs rb php c cc cpp h ino sh lua dart yaml yml html'.split())
BAD=re.compile(r'(test|fixture|mock|sample|example|vendor|node_modules|dist)',re.I)
key=[]; knows=0
rest=[h for h in F if h['old'] and not h['new']]
for h in rest:
    if any(p.rsplit('.',1)[-1].lower() in EXT and not BAD.search(p) for p in repo.get(h['repo'],[])): knows+=1; continue
    L=[l if len(l)<260 else None for l in h['text'].split('\n')]
    raw=h['text'].split('\n')
    def show(i,pat=OLD):
        l=raw[i]
        if len(l)<260: return l
        m=pat.search(l)
        return ('… '+l[max(0,m.start()-110):m.end()+130]+' …') if m else l[:160]+' …'
    want=set(); names=[]
    uses=[i for i,l in enumerate(raw) if OLD.search(l)]
    for i in uses[:12]:
        want.update(range(max(0,i-14),min(len(raw),i+15)))
        ind=len(raw[i])-len(raw[i].lstrip())
        for j in range(i,max(-1,i-260),-1):
            l=raw[j]; il=len(l)-len(l.lstrip())
            if l.strip() and (il<ind or j==i):
                m=DEF.match(l.strip())
                if m and len(m.group(1))>2 and m.group(1) not in ('return','if','for','while','case','switch','elif','else','not'):
                    names.append(m.group(1)); want.update(range(max(0,j-2),min(len(raw),j+3)))
                if l.strip(): ind=min(ind,il) if j!=i else ind
                if il==0 and j!=i: break
    names=list(dict.fromkeys(names))[:8]
    for n in names:
        k=0
        for i,l in enumerate(raw):
            if re.search(r'(?<![\w$])'+re.escape(n)+r'(?![\w$])',l) and i not in uses:
                want.update(range(max(0,i-7),min(len(raw),i+10))); k+=1
                if k>=6: break
    # where alerts come in
    k=0
    for i,l in enumerate(raw):
        if 'alerts/active' in l or 'api.weather.gov' in l:
            want.update(range(max(0,i-3),min(len(raw),i+8))); k+=1
            if k>=3: break
    ids=sorted(want); text=[]; last=-2
    for i in ids:
        if i!=last+1: text.append('   ⋮')
        text.append(f'{i+1:5} {show(i)}'); last=i
    t='\n'.join(text)
    n=len(key)+1; cut=len(t)>15000
    if cut: t=t[:15000]+'\n   ⋮ (cut here)'
    (out/f'{n:03}.txt').write_text(t); key.append({'n':n,'repo':h['repo'],'path':h['path'],'names':names,'uses':len(uses),'chars':len(t),'cut':cut,'pushed':h['pushed'],'stars':h['stars'],'fork':h['fork']})
(D/'key.json').write_text(json.dumps(key,indent=1))
print('repositories asked',len(repo),'of',len(rest),'| another file knows the new name',knows,'| forms',len(key),'| characters',sum(k['chars'] for k in key),'| cut',sum(k['cut'] for k in key))
