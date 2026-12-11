"""Research-only full-row Docker view. No cycles or positional formulas."""
import collections
import json
import os
import re

FIELDS = ['CONTAINER ID', 'IMAGE', 'COMMAND', 'CREATED', 'STATUS', 'PORTS', 'NAMES']
ORDER = [6, 0, 1, 2, 3, 4, 5]


def parse(raw):
    text = raw.decode('ascii')
    if not text.endswith('\n') or '\r' in text:
        raise ValueError('unexpected table framing')
    lines = text[:-1].split('\n')
    starts = [lines[0].index(h) for h in FIELDS]
    widths = [b-a for a,b in zip(starts, starts[1:])]
    rows = [[line[a:b].rstrip(' ') for a,b in zip(starts, starts[1:]+[None])]
            for line in lines[1:]]
    if not rows or render(rows, widths) != raw:
        raise ValueError('noncanonical fixed-width table')
    if any('|' in v or '\n' in v or v != v.strip() for row in rows for v in row):
        raise ValueError('ambiguous field delimiter')
    if len({r[6] for r in rows}) != len(rows):
        raise ValueError('duplicate names')
    return rows, widths


def render(rows, widths):
    return ('\n'.join(''.join(v.ljust(w) for v,w in zip(row,widths))+row[-1]
                     for row in [FIELDS]+rows)+'\n').encode('ascii')


def state(status):
    if status == 'Created': return status
    m = re.match(r'^Exited \(-?\d+\)', status)
    if m: return m.group()
    if status.startswith('Up '):
        m = re.search(r'\([^()]+\)$', status)
        return 'Up' + (' '+m.group() if m else '')
    raise ValueError('unsupported state')


def encode(raw, coded=True):
    rows, widths = parse(raw)
    summary = 'Total containers: '+str(len(rows))+'\nStates (ignoring elapsed time): '+', '.join(
        f'{k}={n}' for k,n in collections.Counter(state(r[4]) for r in rows).items())+'\n'
    lines = ['Docker containers in original order. Fields separated by |. Blank PORTS means no published ports.']
    prefix = os.path.commonprefix([r[6] for r in rows])
    prefix = prefix if len(prefix)>6 else ''
    if prefix: lines.append('Name prefix (prepend to every NAMES cell): '+prefix)
    cols, maps = [], {}
    for c in ORDER:
        counts = collections.Counter(r[c] for r in rows)
        if c not in (6,0) and len(counts)==1:
            lines.append('All '+FIELDS[c]+': '+next(iter(counts)))
        elif (coded and c in (1,2,3,4) and len(counts)<len(rows)*.7 and
              sum(len(v)*n for v,n in counts.items())>sum(len(v)+4 for v in counts)+len(rows)*2):
            maps[c] = {v:str(i) for i,v in enumerate(counts)}
            lines.append(FIELDS[c]+' codes: '+' | '.join(k+'='+v for v,k in maps[c].items()))
            cols.append(c)
        else:
            cols.append(c)
    lines.append('|'.join(FIELDS[c]+(' code' if c in maps else '') for c in cols))
    lines.extend('|'.join(maps[c][row[c]] if c in maps else row[c][len(prefix):] if c==6 else row[c]
                          for c in cols) for row in rows)
    view = '\n'.join(lines)+'\n'
    assert decode(view,widths) == raw
    return view, widths, summary


def decode(view,widths):
    lines = view.splitlines()[1:]
    prefix, defaults, maps = '', {}, {}
    while not lines[0].startswith('NAMES|'):
        line = lines.pop(0)
        if line.startswith('Name prefix (prepend to every NAMES cell): '):
            prefix = line.split(': ',1)[1]
        elif line.startswith('All '):
            col, val = line[4:].split(': ',1)
            defaults[FIELDS.index(col)] = val
        else:
            col, vals = line.split(' codes: ',1)
            maps[FIELDS.index(col)] = dict(v.split('=',1) for v in vals.split(' | '))
    cols = [FIELDS.index(s.removesuffix(' code')) for s in lines.pop(0).split('|')]
    rows=[]
    for line in lines:
        cells=line.split('|')
        if len(cells)!=len(cols): raise ValueError('bad row')
        row=['']*7
        for c,v in defaults.items(): row[c]=v
        for c,v in zip(cols,cells): row[c]=maps[c][v] if c in maps else prefix+v if c==6 else v
        rows.append(row)
    return render(rows,widths)


if __name__ == '__main__':
    import hashlib
    import pathlib
    import subprocess
    import sys
    import zipfile
    archive, tokenizer, dest = map(pathlib.Path,sys.argv[1:])
    assert hashlib.sha256(archive.read_bytes()).hexdigest()=='6d3e12acb44d1ea79717833f95caafc7ef65c7eb648cfae610259d161a7828c1'
    data, records = {}, {}
    with zipfile.ZipFile(archive) as z:
        p=json.loads(z.read('plan/plan.json'))
        for r in p['records']:
            k=r['key'];raw=z.read(f'plan/cases/{k}/native.stdout')
            assert hashlib.sha256(raw).hexdigest()==r['rawHash']
            literal,w,s=encode(raw,False);coded,w2,s2=encode(raw,True)
            assert w==w2 and s==s2
            data[k]={'native':s+raw.decode(),'literal':s+literal,'dict':s+coded}
            records[k]={'widths':w,'summary':s,'candidates':{'literal':literal,'dict':coded}}
    js='const fs=require("node:fs");const enc=require(process.argv[1]).open();const d=JSON.parse(fs.readFileSync(0,"utf8"));console.log(JSON.stringify(Object.fromEntries(Object.entries(d).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([a,b])=>[a,enc.encode(b,[],[]).length]))]))));'
    counts=json.loads(subprocess.check_output(['node','-e',js,str(tokenizer.resolve())],input=json.dumps(data).encode()))
    for k,r in records.items():
        choice=min(('literal','dict'),key=lambda x:counts[k][x])
        r['choice']=choice;r['view']=r.pop('candidates')[choice];r['localTokens']=counts[k]
        assert decode(r['view'],r['widths'])==data[k]['native'][len(r['summary']):].encode()
    result={'records':records,'exactRecoveries':len(records),'localNativeTokens':sum(v['native'] for v in counts.values()),
            'localReadableTokens':sum(counts[k][r['choice']] for k,r in records.items()),
            'scope':'same generic state summary for both arms; full row values; width metadata retained outside prompt; choose by local token count, not questions'}
    dest.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k!='records'}),flush=True)
