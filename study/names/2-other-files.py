"""For every file with only the old name: does another file of the same repository hold the new one? Slow on purpose, GitHub allows 10 searches a minute."""
import json,subprocess,time
from pathlib import Path
D=Path(__file__).parent/'data'; F=json.loads((D/'files.json').read_text()); out=D/'repo.json'; got=json.loads(out.read_text()) if out.exists() else {}
todo=[h['repo'] for h in F if h['old'] and not h['new'] and h['repo'] not in got]
for r in todo:
    for t in range(8):
        p=subprocess.run(['gh','api','-X','GET','search/code','-f',f'q="Extreme Heat" repo:{r}','-f','per_page=20'],capture_output=True,text=True)
        if p.returncode==0: break
        time.sleep(15)
    else: print('failed',r); continue
    j=json.loads(p.stdout); got[r]=[i['path'] for i in j['items']]; out.write_text(json.dumps(got,indent=1)); time.sleep(6.4)
print('done',len(got),'with the new name somewhere',sum(bool(v) for v in got.values()))
