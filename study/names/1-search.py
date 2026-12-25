"""Search GitHub code, keep what RULE.md says, store the files. python3 -I 1-search.py"""
import json,subprocess,time,re,hashlib,sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
H=Path(__file__).parent; D=H/'data'; D.mkdir(exist_ok=True)
def gh(*a):
    r=subprocess.run(['gh','api',*a],capture_output=True,text=True); return r.stdout if r.returncode==0 else None
Q='"Excessive Heat Warning" "api.weather.gov"'
hits=[]; total=None
f=D/'hits.json'
if f.exists(): hits=json.loads(f.read_text())
else:
    for page in range(1,11):
        for t in range(6):
            o=gh('-X','GET','search/code','-f',f'q={Q}','-f','per_page=100','-f',f'page={page}')
            if o: break
            time.sleep(12)
        if not o: print('page',page,'failed'); break
        j=json.loads(o); total=j['total_count']
        hits+=[{'repo':i['repository']['full_name'],'fork':i['repository']['fork'],'path':i['path'],'sha':i['sha'],'url':i['url']} for i in j['items']]
        print('page',page,len(j['items']),'of',total,'incomplete' if j['incomplete_results'] else '')
        if len(j['items'])<100: break
        time.sleep(7)
    f.write_text(json.dumps(hits,indent=1))
print('results',len(hits),'repositories',len({h['repo'] for h in hits}))
EXT=set('py js mjs cjs ts tsx jsx vue svelte go rs java kt swift cs rb php c cc cpp h ino sh lua dart yaml yml html'.split())
BAD=re.compile(r'(test|fixture|mock|sample|example|vendor|node_modules|dist)',re.I)
kept=[]; why={}; shas=set()
for h in hits:
    e=h['path'].rsplit('.',1)[-1].lower() if '.' in h['path'] else ''
    if e not in EXT: k='data or text file'
    elif BAD.search(h['path']): k='test, sample or built file'
    elif h['sha'] in shas: k='same content'
    elif any(x['repo']==h['repo'] for x in kept): k='second file of a repository'
    else: k=None; kept.append(h)
    shas.add(h['sha'])
    if k: why[k]=why.get(k,0)+1
print('left out',why,'kept',len(kept))
def meta(h):
    o=gh(f"repos/{h['repo']}")
    if not o: return h|{'gone':True}
    j=json.loads(o); return h|{'pushed':j['pushed_at'],'archived':j['archived'],'stars':j['stargazers_count'],'fork':j['fork'],'licence':(j.get('license') or {}).get('spdx_id')}
with ThreadPoolExecutor(6) as ex: kept=list(ex.map(meta,kept))
live=[h for h in kept if not h.get('gone') and not h['archived'] and h['pushed']>='2025-03-04']
print('gone',sum(1 for h in kept if h.get('gone')),'archived',sum(1 for h in kept if h.get('archived')),'last push before the change',sum(1 for h in kept if h.get('pushed','9')<'2025-03-04' and not h.get('archived')),'left',len(live))
def body(h):
    o=subprocess.run(['gh','api',h['url'],'-H','Accept: application/vnd.github.raw'],capture_output=True)
    return h|{'text':o.stdout.decode('utf8','replace') if o.returncode==0 else ''}
with ThreadPoolExecutor(6) as ex: live=list(ex.map(body,live))
NEW=re.compile(r'extreme[\s_\-]*heat',re.I); OLD=re.compile(r'excessive[\s_\-]*heat',re.I)
for h in live:
    h['old']=bool(OLD.search(h['text'])); h['new']=bool(NEW.search(h['text'])); h['lines']=h['text'].count('\n')+1
(D/'files.json').write_text(json.dumps(live,ensure_ascii=False))
print('files read',sum(1 for h in live if h['text']),'| hold the old name',sum(h['old'] for h in live),'| hold the new name too',sum(h['old'] and h['new'] for h in live),'| only the old name',sum(h['old'] and not h['new'] for h in live))
