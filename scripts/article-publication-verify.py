import csv,hashlib,json,pathlib,re,subprocess,sys
P=pathlib.Path
def git(*args):return subprocess.check_output(['git',*args])
def pick(o,ks):return {k:o[k] for k in ks}
def same_sub(a,b):assert all(k in b and v==b[k] for k,v in a.items()),a
p=P('docs/benchmark/engineering-task-economy-article.md');article=p.read_text();data=json.loads(p.with_name('engineering-task-economy-evidence.json').read_text())
assert data['schema']=='engineering-task-economy-article-citation-snapshot-v1'
assert data['tokenizer']['encoding']=='o200k_base' and data['tokenizer']['package_sha256']=='67ae64fbbe889ff19b74d4e95a16da403b24aee6a506b74a9b84908a5d6f15a1'
sources={}
for s in data['sources']:
 c=s['commit'];n=s['pr'];assert re.fullmatch('[0-9a-f]{40}',c)
 for k in ('report','numeric','per_task'):
  if k not in s:continue
  v=s[k];spec=c+':'+v['path'];b=git('show',spec)
  assert git('rev-parse',spec).decode().strip()==v['git_blob_sha1']
  assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==v['git_blob_sha1']
 sources[n]=json.loads(git('show',c+':'+s['numeric']['path']))
assert set(sources)=={325,326,327,330,331,334,335}
same_sub(data['live_325'],sources[325])
assert data['live_326']['scored_slots']==sources[326]['scored_slots']==8 and data['live_326']['complete_fixes']==sources[326]['complete_fixes']==8
s=next(s for s in data['sources'] if s['pr']==326);rs=list(csv.DictReader(git('show',s['commit']+':'+s['per_task']['path']).decode().splitlines()))
assert data['live_326']['rows']==[{'task':x['task_id'],'arm':x['arm'],'verified_fix':x['external_pass']=='true','measured_input_bytes':int(x['measured_input_bytes']),'failed_public_attempts':int(x['failed_public_attempts']),'solver_recalls':int(x['solver_recalls']),'reviewer_recalls':int(x['reviewer_recalls'])} for x in rs]
for k,v in data['live_326']['arms'].items():
 same_sub(v,sources[330]['summary']['by326'][k])
 assert v['totalBytes']==sum(int(x['measured_input_bytes']) for x in rs if x['arm']==k)
 assert v['solverBytes']+v['lucyBytes']==v['totalBytes']
 assert v['totalBytes']==sources[326]['arms'][k]['total_bytes']
assert sum(x['failed_public_attempts'] for x in data['live_326']['rows'])==1 and not sum(x['solver_recalls']+x['reviewer_recalls'] for x in data['live_326']['rows'])
assert data['direct_327']['captures']==sources[327]['scopes']['all']['n']==13
assert data['direct_327']['displayed_body_proxy_tokens']=={k:v['body_full'] for k,v in sources[327]['scopes']['all']['arms'].items()}
assert data['partial_330']==sources[330]['summary']['sum325']
for k,v in data['fixed_331']['groups'].items():
 s=sources[331]['summary'][k];assert v['n']==s['n'] and v['historical_fixes']==s['historical_fixes']
 for a,z in v['arms'].items():
  assert z=={m:s['arms'][a][m]['conditional_total_with_recovery_requests'] for m in z}
for k,v in data['fixed_331']['capture_counts'].items():
 rows=[r for r in sources[331]['capture_rows'] if r['arm']==k];fail=[r for r in rows if r['exit']!=0]
 assert v=={'captures':len(rows),'failures':len(fail),'failures_missing_literal_names':sum(r['missing']['failure_names'] for r in fail),'failures_missing_literal_lines':sum(r['missing']['diagnostic_lines'] for r in fail),'failures_exact_native_full':sum(r['native_full_verified'] is True for r in fail),'changed_exact_native_full':sum(r['transformed'] and r['native_full_verified'] is True for r in rows)}
atlas=data['atlas_334'];same_sub(pick(atlas,['planned','raw_reserved','raw_total_selected_markers','raw_overlong_unadjudicated','raw_without_markers']),sources[334])
for k,v in atlas['arms'].items():same_sub(v,sources[334]['arms'][k])
for k,v in atlas['archived'].items():same_sub(v,sources[334]['strata'][k]['failure'])
same_sub(atlas['rtk_passing_tests'],sources[334]['strata']['rtk']['tests'])
for k,v in data['sift_335']['groups'].items():
 s=sources[335]['groups'][k];assert v['n']==s['n']
 for a,z in v['receipt_only_100pct_diagnostic'].items():same_sub(z,s['policies']['diag']['100']['receipt_only'][a])
assert sum(v['measured'] for v in atlas['arms'].values())==1031
def fmt(x):return f'{x:,}'
def row(label,*cells):return '| '+label+' | '+' | '.join(str(c) for c in cells)+' |'
for k,label in [('raw','Raw'),('rtk','RTK'),('lean-cli','Lean CLI'),('lean-mcp','Lean MCP')]:
 rows=[r for r in data['live_326']['rows'] if r['arm']==k];r04=next(r for r in rows if r['task']=='lean-tap-admission');r05=next(r for r in rows if r['task']=='lean-event-occurrence');assert row(label,fmt(r04['measured_input_bytes']),fmt(r05['measured_input_bytes']),'2/2',fmt((r04['measured_input_bytes']+r05['measured_input_bytes'])/2).removesuffix('.0')) in article
 g=data['fixed_331']['groups']['325_success']['arms'][k];assert row(label,*(fmt(g[m]) for m in ('none','failure_literals','full_raw'))) in article
for k,label in [('raw','Raw'),('lean','HuGR Lean 0.16.2'),('rtk','RTK 1.4.0'),('trs','TRS 0.12.2'),('sift','Sift (ctx 2.7.1)'),('l0','l0-compressor 0.3.1'),('cc','Context Compress 2026.8.3'),('cca','CCA 0.2.0'),('leanctx','LeanCTX 3.12.29 (71 eligible)')]:
 v=atlas['arms'][k];assert row(label,fmt(v['initial_tokens']),fmt(v['initial_diagnostics'])+'/'+fmt(v['diagnostics']),f"{v['fully_exact_original_available']}/{v['measured']}") in article
for k,v in data['sift_335']['groups'].items():
 if k=='tests':continue
 a=v['receipt_only_100pct_diagnostic'];assert all(fmt(x['total_tokens']) in article for x in a.values())
assert f"{100*(1-887174/1220116):.2f}%" in article and f"{100*(1-4280235/4806165):.2f}%" in article
assert f"{100*(1-43011/59582):.1f}%" in article and f"{100*(1-43011/92041):.1f}%" in article
# Validate actual Markdown links to pinned public repo blobs without touching raw evidence.
for ref,path,anchor in re.findall(r'https://github\.com/gustavomhss/HuGR-Lean/blob/([0-9a-f]{40})/([^\s)#]+)(#[^\s)]+)?',article):
 b=git('show',ref+':'+path)
 if anchor=='#demo-35-seconds':assert b'### Demo (35 seconds)' in b
assert '(engineering-task-economy-evidence.json)' in article
assert '[Engineering-task economy article](docs/benchmark/engineering-task-economy-article.md)' in P('README.md').read_text()
assert '**Disclosure:**' in article and 'AI assistance' in article and 'affiliated' in article and 'not 0.16.3' in article
print('Verified seven pinned report/aggregate blob identities, all snapshot numeric inputs, article tables, percentages and links')
