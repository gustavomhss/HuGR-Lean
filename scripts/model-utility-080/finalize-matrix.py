#!/usr/bin/env python3
"""Render the final bounded audit from independently reconciled results. No inference.

Usage: python finalize-matrix.py --config CONFIG.json [--output DIRECTORY]
The primary result is selected by the pre-inference cohort manifest. Never mix
models/configurations inside a pair or collect repetitions across cohorts.
"""
import argparse
import copy
from collections import Counter
import hashlib
import json
from pathlib import Path
import statistics
import tempfile
from urllib.parse import urlparse

ARMS = ('native', 'lean')
TOKENS = ('input', 'output', 'total')
BAD = {'FAIL_QUALIDADE', 'FAIL_ECONOMICO'}


def read(path):
    return json.loads(Path(path).read_text())


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def save(path, value):
    Path(path).write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + '\n')


def norm(path):
    return str(Path(path).resolve())


def finite_stats(values):
    values = [v for v in values if type(v) in (int, float)]
    return {'samples': len(values), 'median': statistics.median(values) if values else None,
            'min': min(values) if values else None, 'max': max(values) if values else None}


def add_usage(calls):
    return {key: sum(c.get('usage', {}).get(key) or 0 for c in calls if c.get('counted', True))
            for key in TOKENS}


def disposition(pairs, tasks):
    valid = [p for p in pairs if p.get('valid')]
    if any(p.get('qualityRegression') for p in valid):
        return 'FAIL_QUALIDADE'
    if len(valid) != 3:
        if any(t.get('attempted') and (t.get('unknownUsageAttempts', 0) or
               t.get('recordedStatus') not in ('correct', 'failed_at_declared_task_limit')) for t in tasks):
            return 'BLOQUEADO'
        return 'PARCIAL' if any(t.get('attempted') for t in tasks) else 'SEM_PROVA_SUFICIENTE'
    if not all(p.get('bothCorrect') for p in valid):
        return 'INCONCLUSIVO'
    differences = [p['delta']['total']['difference'] for p in valid]
    if all(d < 0 for d in differences):
        return 'PASS_DELIMITADO'
    if all(d >= 0 for d in differences):
        return 'FAIL_ECONOMICO'
    return 'INCONCLUSIVO'


def source_status(status):
    return {'PASS_DELIMITADO': 'PASS delimitado', 'FAIL_QUALIDADE': 'FAIL de qualidade',
            'FAIL_ECONOMICO': 'FAIL econômico', 'INCONCLUSIVO': 'INCONCLUSIVO'}.get(status, 'BLOQUEADO/PARCIAL')


def case_axes(pairs, tasks):
    valid = [p for p in pairs if p.get('valid')]
    quality = ('FAIL' if any(p.get('qualityRegression') for p in valid) else
               'PASS_DELIMITADO' if len(valid) == 3 and all(p.get('bothCorrect') for p in valid) else
               'INCONCLUSIVO' if len(valid) == 3 else 'SEM_PROVA_SUFICIENTE')
    if len(valid) != 3:
        economy = 'SEM_PROVA_SUFICIENTE'
    elif quality != 'PASS_DELIMITADO':
        economy = 'NAO_QUALIFICADO_POR_QUALIDADE'
    else:
        ds = [p['delta']['total']['difference'] for p in valid]
        economy = 'PASS_DELIMITADO' if all(d < 0 for d in ds) else 'FAIL' if all(d >= 0 for d in ds) else 'INCONCLUSIVO'
    return {'quality': quality, 'economy': economy,
            'qualityRegressionPairs': [p['repetition'] for p in valid if p.get('qualityRegression')],
            'totalIncreasePairs': [p['repetition'] for p in valid if p['delta']['total']['difference'] > 0],
            'totalTiePairs': [p['repetition'] for p in valid if p['delta']['total']['difference'] == 0],
            'completeValidPairs': len(valid)}


def clean_task(task, executions):
    fields = ('case', 'arm', 'repetition', 'attempted', 'terminal', 'correct', 'initialCorrect',
              'firstAnswerCorrect', 'knownUsage', 'usageComplete', 'traceValid', 'firstInput',
              'calls', 'recalls', 'answerRetries', 'unknownUsageAttempts', 'elapsedSeconds',
              'providerElapsedSeconds', 'recordedStatus', 'errors')
    result = {k: task.get(k) for k in fields}
    if task.get('attempted'):
        proof = executions[norm(task['execution'])]
        member = proof.get('member_prefix', 'execution') + '/tasks/' + task['case'] + '/r' + str(task['repetition']) + '-' + task['arm']
        result['proof'] = {'executionId': proof['id'], 'url': proof['url'], 'member': member}
    return result


def arm_result(tasks, calls):
    attempted = [t for t in tasks if t.get('attempted')]
    assessed = [t for t in attempted if t.get('traceValid') and t.get('terminal')]
    counted = [c for c in calls if c.get('counted', True)]
    known = add_usage(calls)
    first_calls=[c for c in calls if c.get('call')==1]
    first_kinds={'correctAnswer':0,'incorrectAnswer':0,'recall':0,'unassessed':0}
    for call in first_calls:
        if call.get('errors') or not call.get('usage',{}).get('complete'):
            first_kinds['unassessed']+=1
        elif call.get('recalls',0):
            first_kinds['recall']+=1
        elif call.get('grade') is not None:
            first_kinds['correctAnswer' if call.get('rawCorrect') else 'incorrectAnswer']+=1
        else:
            first_kinds['unassessed']+=1
    return {'plannedTasks': 3, 'attemptedTasks': len(attempted), 'validCompletedTasks': len(assessed),
            'firstGenerationKinds':first_kinds,
            'initialCorrect': sum(t.get('initialCorrect') is True for t in tasks),
            'initialAssessedTasks': sum(type(t.get('initialCorrect')) is bool for t in tasks),
            'firstAnswerCorrect': sum(t.get('firstAnswerCorrect') is True for t in tasks),
            'firstAnswerAssessedTasks': sum(type(t.get('firstAnswerCorrect')) is bool for t in tasks),
            'finalCorrect': sum(t.get('correct') is True for t in assessed),
            'finalAssessedTasks': len(assessed), 'knownUsage': known,
            'taskUsageComplete': len(attempted) == 3 and all(t.get('usageComplete') for t in attempted),
            'unknownUsageAttempts': sum(not c.get('usage', {}).get('complete') for c in calls),
            'unexecutedTasks': 3 - len(attempted), 'calls': len(calls),
            'recalls': sum(t.get('recalls', 0) for t in tasks),
            'answerRetries': sum(t.get('answerRetries', 0) for t in tasks),
            'knownSubcounts': {k: sum(c['usage'][k] for c in counted if c.get('usage', {}).get(k) is not None)
                               for k in ('reasoning', 'cachedInput')},
            'unknownSubcountAttempts': {k: sum(c.get('usage', {}).get(k) is None for c in calls)
                                       for k in ('reasoning', 'cachedInput')},
            'knownReportedCost': sum(c['usage']['cost'] for c in counted if c.get('usage', {}).get('cost') is not None),
            'unknownCostAttempts': sum(c.get('usage', {}).get('cost') is None for c in calls),
            'taskElapsedSeconds': finite_stats([t.get('elapsedSeconds') for t in attempted]),
            'providerElapsedSeconds': sum(c.get('elapsedSeconds') or 0 for c in calls)}


def summarize_case(case, source, executions, cohort=None):
    tasks = source['tasks'] if source else []
    pairs = source['pairs'] if source else []
    calls = source['calls'] if source else []
    status = disposition(pairs, tasks)
    if source and source['case'].get('status') != source_status(status):
        raise ValueError('Independent case disposition disagrees: ' + case['id'])
    valid = [p for p in pairs if p.get('valid')]
    cohort = cohort or {'id':'nemotron','model':'nvidia/nemotron-3-ultra-550b-a55b:free','provider':'Nvidia',
                        'inferenceConfigVersion':'nemotron-nvidia-disabled-reasoning-seeded-v1'}
    result = {'id': case['id'], 'routes': case.get('routes', []), 'source': case.get('source'),
              'finalDisposition': status, 'axes': case_axes(pairs, tasks),
              'harness': 'frozen-observation-080-v1','cohort':cohort['id'], 'model':cohort['model'],
              'provider':cohort['provider'],'inferenceConfigVersion':cohort['inferenceConfigVersion'],
              'nativeActivationClaim': False,
              'observation': {'nativeBytes': len(case['native'].encode()), 'leanBytes': len(case['lean'].encode()),
                              'nativeSha256': hashlib.sha256(case['native'].encode()).hexdigest(),
                              'leanSha256': hashlib.sha256(case['lean'].encode()).hexdigest()},
              'arms': {arm: arm_result([t for t in tasks if t['arm'] == arm],
                                      [c for c in calls if c['arm'] == arm]) for arm in ARMS},
              'deltaTotalPercent': finite_stats([p['delta']['total']['percent'] for p in valid]),
              'counterexamples': {key: [p['repetition'] for p in valid if p.get(key)] for key in
                   ('firstInputDownTotalUp', 'cumulativeInputDownTotalUp', 'observationBytesDownTotalUp')},
              'pairs': pairs, 'tasks': [clean_task(t, executions) for t in tasks],
              'calls': [],
              'primaryProofs': [], 'limitations': case.get('limitations', [])}
    seen = set()
    for t in tasks:
        if t.get('attempted'):
            proof = executions[norm(t['execution'])]
            if proof['id'] not in seen:
                result['primaryProofs'].append({k: v for k, v in proof.items() if k != 'directory'})
                seen.add(proof['id'])
    for call in calls:
        proof = executions[norm(call['execution'])]
        retained = {k: call.get(k) for k in ('case','arm','repetition','call','generationId','usage',
                    'counted','httpStatus','elapsedSeconds','grade','rawCorrect','finishReason','recalls',
                    'errors','limitations','requestSha256','responseSha256')}
        member = proof.get('member_prefix','execution') + '/tasks/' + call['case'] + '/r' + str(call['repetition']) + '-' + call['arm'] + '/call-' + str(call['call'])
        retained['proof'] = {'executionId':proof['id'],'url':proof['url'],'member':member}
        result['calls'].append(retained)
    return result


def row_disposition(cases):
    statuses = [c['finalDisposition'] for c in cases]
    if 'FAIL_QUALIDADE' in statuses:
        return 'FAIL_QUALIDADE'
    if 'FAIL_ECONOMICO' in statuses:
        return 'FAIL_ECONOMICO'
    if statuses and all(s == 'PASS_DELIMITADO' for s in statuses):
        return 'PASS_DELIMITADO'
    if statuses and all(s in ('PASS_DELIMITADO', 'INCONCLUSIVO') for s in statuses):
        return 'INCONCLUSIVO'
    if statuses and all(s == 'BLOQUEADO' for s in statuses):
        return 'BLOQUEADO'
    if statuses and all(s == 'SEM_PROVA_SUFICIENTE' for s in statuses):
        return 'SEM_PROVA_SUFICIENTE'
    return 'PARCIAL'


def finish_row(row, by_case):
    result = copy.deepcopy(row)
    selected = [by_case[c] for c in dict.fromkeys(row.get('caseIds', []) + row.get('transferredCaseIds', []))]
    category = row['category']
    if category == 'control':
        final, quality, economy = 'FORA_DO_CRIVO_DE_ECONOMIA', 'NAO_APLICAVEL_IDENTIDADE', 'NAO_APLICAVEL'
        preservation = 'PASS_CONTROLE_DE_IDENTIDADE'
    elif category == 'support':
        final, quality, economy = 'FORA_DO_CRIVO_DE_ECONOMIA', 'NAO_APLICAVEL_APOIO', 'NAO_APLICAVEL'
        preservation = 'VINCULADA_AS_PROVAS_DE_APOIO'
    elif category == 'delivery':
        final, quality, economy = 'PARCIAL', 'VINCULADA_AOS_CASOS', 'SEM_PROVA_DE_SESSAO_COMPLETA'
        preservation = 'DELIMITADA_PELAS_PROVAS_DE_ENTREGA'
    elif selected:
        final = row_disposition(selected)
        quality = ('FAIL' if any(c['axes']['quality'] == 'FAIL' for c in selected) else
                   'PASS_DELIMITADO' if all(c['axes']['quality'] == 'PASS_DELIMITADO' for c in selected) else
                   'RESULTADO_POR_SUBCASO')
        economy = ('FAIL_EM_SUBCASO' if any(c['axes']['economy'] == 'FAIL' for c in selected) else
                   'PASS_DELIMITADO' if all(c['axes']['economy'] == 'PASS_DELIMITADO' for c in selected) else
                   'RESULTADO_POR_SUBCASO')
        preservation = 'DELIMITADA_PELO_CORPUS_E_REPLAY_INSTALADO'
    elif row['historicalSemanticStatus'] == 'PASS_DELIMITADO_REAPROVEITADO':
        final, quality, economy = 'PASS_DELIMITADO_REAPROVEITADO', 'PASS_DELIMITADO_REAPROVEITADO', 'PASS_DELIMITADO_REAPROVEITADO'
        preservation = 'PASS_REAPROVEITADO'
    else:
        final, quality, economy = 'SEM_PROVA_SUFICIENTE', 'SEM_PROVA_SUFICIENTE', 'SEM_PROVA_SUFICIENTE'
        preservation = 'DELIMITADA_PELAS_PROVAS_EXISTENTES'
    result.update({'finalDisposition': final, 'preservationStatus': preservation,
                   'newSemanticStatus': final if selected else 'SEM_NOVO_CASO_PROPRIO',
                   'fullTaskCostStatus': economy,
                   'qualityStatus': quality,
                   'nativeWholeSessionCostStatus': 'NAO_APLICAVEL' if category in ('control', 'support') else 'SEM_PROVA_SUFICIENTE',
                   'newResult': {'directCaseIds': row.get('caseIds', []), 'transferredCaseIds': row.get('transferredCaseIds', []),
                                 'caseResults': [{'id': c['id'], 'disposition': c['finalDisposition'], 'axes': c['axes']} for c in selected],
                                 'scope': 'Qualidade e custo completo do harness semântico nos recortes listados. Entrega e sessão nativas são eixos separados.'
                                          if selected else 'Sem nova chamada atribuída a esta linha; consultar provas reaproveitadas e limites.'}})
    return result


def esc(text):
    return str(text).replace('|', '\\|').replace('\n', ' ')


def number(value):
    return '—' if value is None else f'{value:,}'.replace(',', '.') if type(value) is int else f'{value:.2f}'.replace('.', ',')


def moneyless_tokens(arm, key):
    if not arm['attemptedTasks']:
        return '—'
    return number(arm['knownUsage'][key]) + (' + ?' if arm['unknownUsageAttempts'] else ' †' if arm['unexecutedTasks'] else '')


def stats_text(stats):
    if not stats['samples']:
        return '—'
    return f"{number(stats['median'])}% [{number(stats['min'])}; {number(stats['max'])}]"


def quality_text(arm):
    return f"{arm['firstAnswerCorrect']}/{arm['firstAnswerAssessedTasks']} → {arm['finalCorrect']}/{arm['finalAssessedTasks']}"


def first_generation_text(arm):
    return '/'.join(str(arm['firstGenerationKinds'][k]) for k in ('correctAnswer','incorrectAnswer','recall','unassessed'))


def case_markdown(cases, detail_json='model-results.json'):
    lines = ['# Resultados por caso do modelo', '',
             'Cada linha é um cenário congelado, com até três pares. N = original; L = Lean. As colunas entrada/saída/total somam todas as chamadas tentadas com uso conhecido, inclusive recuperação e novas tentativas. `+ ?` indica consumo desconhecido; `†` indica que há slots não executados. `—` indica ausência de execução, não custo zero.', '',
             'G1 separa resposta correta, resposta errada, pedido de recall e resposta indisponível. Um pedido de recall não é pontuado como resposta errada. A coluna de acertos compara a primeira resposta textual com a conclusão, N e L separadamente, com denominadores de observações avaliáveis. C/R/T = chamadas / pedidos de recuperação (incluídos os recusados) / novas tentativas. A variação do total é mediana [mínimo; máximo] dos pares válidos; cada caso mantém os três pares no JSON.', '',
             'Cada linha usa uma única coorte de modelo e configuração. Resultados do mesmo caso em outra coorte permanecem no apêndice; não completam as três repetições desta linha.', '',
             'Os campos `elapsedSeconds` preservados no JSON incluem esperas do harness, limitação de taxa e agendamento da API. Esses tempos não medem aceleração do produto em uma sessão nativa.', '',
             '| Caso | Coorte | Tarefas tentadas/válidas (N; L) | G1 correta/errada/recall/? (N; L) | 1ª resposta textual→final (N; L) | Entrada N→L | Saída N→L | Total N→L | C/R/T (N; L) | Pares válidos | Δ total mediana [mín; máx] | Disposição; qualidade / economia | Prova |',
             '| --- | --- | --- | --- | --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- |']
    for c in cases:
        n, l = [c['arms'][a] for a in ARMS]
        cells = [f"`{c['id']}`", c['cohort'], f"{n['attemptedTasks']}/{n['validCompletedTasks']}; {l['attemptedTasks']}/{l['validCompletedTasks']}", first_generation_text(n)+'; '+first_generation_text(l), quality_text(n) + '; ' + quality_text(l)]
        cells += [moneyless_tokens(n, k) + ' → ' + moneyless_tokens(l, k) for k in TOKENS]
        cells += [f"{n['calls']}/{n['recalls']}/{n['answerRetries']}; {l['calls']}/{l['recalls']}/{l['answerRetries']}",
                  f"{c['axes']['completeValidPairs']}/3", stats_text(c['deltaTotalPercent']),
                  f"{c['finalDisposition']}; {c['axes']['quality']} / {c['axes']['economy']}",
                  ' · '.join(f"[{p['id']}]({p['url']})" for p in c['primaryProofs']) or 'Sem execução']
        lines.append('| ' + ' | '.join(esc(x) for x in cells) + ' |')
    lines += ['', '## Entrada menor e total maior', '',
              '| Caso / repetição / coorte | Primeira entrada N→L | Entrada acumulada N→L | Total N→L | Qualidade N/L | Interpretação |',
              '| --- | ---: | ---: | ---: | --- | --- |']
    counterexamples = 0
    for c in cases:
        for p in c['pairs']:
            if not p.get('valid') or not (p.get('firstInputDownTotalUp') or p.get('cumulativeInputDownTotalUp')):
                continue
            counterexamples += 1
            row = [f"`{c['id']}` r{p['repetition']} ({c['cohort']})",
                   f"{number(p['firstInput']['native'])}→{number(p['firstInput']['lean'])}",
                   f"{number(p['delta']['input']['native'])}→{number(p['delta']['input']['lean'])}",
                   f"{number(p['delta']['total']['native'])}→{number(p['delta']['total']['lean'])} ({number(p['delta']['total']['percent'])}%)",
                   str(p['nativeCorrect']) + '/' + str(p['leanCorrect']),
                   'Entrada acumulada menor' if p.get('cumulativeInputDownTotalUp') else 'Somente a primeira entrada é menor']
            lines.append('| ' + ' | '.join(row) + ' |')
    if not counterexamples:
        lines.append('| Nenhum par válido observado com essas condições | — | — | — | — | Ausência neste recorte; não é garantia universal |')
    lines += ['', '## Prova primária por caso', '']
    for c in cases:
        lines += ['### '+c['id'], '',
                  f"Coorte `{c['cohort']}`; modelo `{c['model']}`; provedor `{c['provider']}`; configuração `{c['inferenceConfigVersion']}`. Disposição: **{c['finalDisposition']}**. Qualidade: {c['axes']['quality']}; economia: {c['axes']['economy']}.", '']
        if c['primaryProofs']:
            for proof in c['primaryProofs']:
                lines.append(f"- [Artifact {proof['id']}]({proof['url']}), SHA-256 `{proof.get('sha256','não informado')}`. Membros: `{proof.get('member_prefix','execution')}/tasks/{c['id']}/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [{detail_json}]({detail_json}).")
        else:
            lines.append('Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.')
        lines += ['', 'Limite: '+' '.join(c['limitations']), '']
    return '\n'.join(lines).rstrip() + '\n'


def matrix_markdown(matrix):
    counts = matrix['finalSummary']
    lines = ['# Matriz final da validação 0.8.0', '',
             f"Base `{matrix['sourceCommit']}`, tag `{matrix['tag']}`, pacote SHA-256 `{matrix['packageSha256']}`.", '',
             f"O inventário contém {len(matrix['inventoryCoverage'])} itens sobrepostos mapeados em {len(matrix['rows'])} linhas. O lote semântico possui {len(matrix['caseResults'])} cenários únicos. Essas contagens não são o número de compressores independentes.", '',
             'Resultados por caso: ' + '; '.join(f'{k}: {v}' for k, v in counts['caseDispositions'].items()) + '.', '',
             'PASS e FAIL abaixo referem-se ao recorte semântico ou à prova reaproveitada descrita. Identidade/preservação, entrega e economia da sessão nativa são eixos diferentes. Nenhum PASS do replay promove automaticamente uma entrada de host. [Contas por caso](model-results.md).', '',
             '| Família / modo | Entradas | Disposição do recorte | Qualidade | Economia no recorte | Casos diretos / transferidos | Provas | Limite |',
             '| --- | --- | --- | --- | --- | --- | --- | --- |']
    proofs = {p['id']: p for p in matrix['evidenceIndex']}
    case_index = {c['id']:c for c in matrix['caseResults']}
    for r in matrix['rows']:
        links = []
        for pid in dict.fromkeys(r['reusedProofIds']):
            evidence = proofs[pid]
            links.append(f"[{pid}]({evidence['links'][0]})" if evidence.get('links') else pid)
        cases = ', '.join('['+x+'](model-results.md#'+x+')' for x in r.get('caseIds', [])) or '—'
        if r.get('transferredCaseIds'):
            cases += '; equivalência: ' + ', '.join('['+x+'](model-results.md#'+x+')' for x in r['transferredCaseIds'])
        new_proofs = {}
        for cid in r.get('caseIds', []) + r.get('transferredCaseIds', []):
            for proof in case_index[cid]['primaryProofs']:
                new_proofs[proof['id']]=proof
        links += [f"[A/B {p['id']}]({p['url']})" for p in new_proofs.values()]
        cells = [r['family'] + ' / ' + r['mode'], ', '.join(r['entryPoints']), r['finalDisposition'],
                 r['qualityStatus'], r['fullTaskCostStatus'], cases, ' · '.join(links), ' '.join(r['limitations'])]
        lines.append('| ' + ' | '.join(esc(x) for x in cells) + ' |')
    lines += ['', '## Catálogo das entradas e limites da entrega', '',
              '| Entrada | Superfície / modo | Admissão | Prova de entrega / limite |', '| --- | --- | --- | --- |']
    for e in matrix['entryPoints']:
        lines.append('| ' + ' | '.join(esc(x) for x in (e['id'], e['surface'] + ' / ' + e['mode'], e['admission'], e['nativeDelivery'])) + ' |')
    lines += ['', '## Provas reaproveitadas', '',
              '| ID | Disposição | Origem | Alcance | Limite |', '| --- | --- | --- | --- |']
    for p in matrix['evidenceIndex']:
        links = ' · '.join(f'[fonte {i+1}]({url})' for i, url in enumerate(p.get('links', [])))
        lines.append('| ' + ' | '.join(esc(x) for x in (p['id'], p['status'], links, p['scope'], p['limits'])) + ' |')
    lines += ['', '## Execuções novas e contabilidade', '']
    for p in matrix['newExecutionProofs']:
        lines.append(f"- [{p['id']}]({p['url']}): run `{p.get('run', 'não informado')}`, attempt `{p.get('attempt', 'não informado')}`, artifact `{p.get('artifact', 'não informado')}`, SHA-256 `{p.get('sha256', 'não informado')}`.")
    lines += ['', 'Subtotal conhecido de todas as chamadas novas: ' + ', '.join(f'{k}={number(v)}' for k, v in counts['knownUsage'].items()) +
              f". Tentativas com uso desconhecido: {counts['unknownUsageAttempts']}. Tarefas não executadas: {counts['unexecutedTasks']}. Esse subtotal não é promovido a total completo quando existem desconhecidos.", '',
              '## Exclusões', '']
    for e in matrix['excluded']:
        lines.append('- ' + e['scope'] + ': ' + e['reason'])
    lines += ['', '## Limites restantes', ''] + ['- '+x for x in matrix['remainingLimitations']]
    if matrix.get('primarySelection'):
        lines += ['', '## Seleção de coorte congelada antes do Muse', '',
                  'Dois casos já encerrados como FAIL de qualidade no Nemotron continuam primários nessa coorte. Os outros 62 cenários usam Muse com sua configuração válida. O seletor foi congelado antes das inferências Muse e não depende de qual resultado ficou melhor.', '',
                  f"SHA-256 do seletor: `{matrix['primarySelection']['sha256']}`. [Todas as coortes e resultados anteriores](cohort-results.md). [Contabilidade por coorte](cohort-cost-ledger.md).", '',
                  'Os percentuais de economia são calculados somente por caso/par dentro da mesma coorte. A soma administrativa do uso conhecido de todas as tentativas não é um percentual de economia entre modelos. A tentativa Muse HTTP400 pertence à configuração rejeitada e continua com uso desconhecido.']
    return '\n'.join(lines).rstrip() + '\n'


def build_legacy(config, output):
    matrix = read(config['matrix'])
    frozen_cases, input_manifest = {}, []
    accepted_hashes = {p['sha256'] for p in matrix['campaignCaseFiles']}
    for filename in config['case_files']:
        digest = sha(filename)
        if digest not in accepted_hashes:
            raise ValueError('Case file is not frozen in matrix: '+filename)
        cases = read(filename)
        input_manifest.append({'type': 'cases', 'filename': Path(filename).name, 'sha256': digest, 'count': len(cases)})
        for case in cases:
            if case['id'] in frozen_cases:
                raise ValueError('Duplicate case across input sets: '+case['id'])
            frozen_cases[case['id']] = case
    if set(frozen_cases) != set(matrix['caseToPrimaryRow']):
        raise ValueError('Case files do not match complete matrix mapping')
    executions = {}
    execution_ids = set()
    for p in config['executions']:
        if p['id'] in execution_ids or norm(p['directory']) in executions:
            raise ValueError('Duplicate execution proof')
        if urlparse(p['url']).scheme != 'https' or urlparse(p['url']).hostname != 'github.com':
            raise ValueError('Execution proof requires an actual GitHub HTTPS link')
        executions[norm(p['directory'])] = p
        execution_ids.add(p['id'])
    sources, calls_all, generation_ids, reconciliation_errors = {}, [], set(), []
    for group in config.get('reconciliations', []):
        directory = Path(group['directory'])
        files = {name: read(directory/(name+'.json')) for name in ('summary','cases','pairs','tasks','calls')}
        if files['summary']['casesSha256'] != sha(group['case_file']):
            raise ValueError('Reconciliation case digest mismatch: '+str(directory))
        reconciliation_errors += files['summary'].get('errors', [])
        expected = {c['id'] for c in read(group['case_file'])}
        if expected != {c['case'] for c in files['cases']}:
            raise ValueError('Reconciliation case list mismatch')
        for name in files:
            input_manifest.append({'type':'reconciliation/'+name,'group':group['id'],
                                   'filename':name+'.json','sha256':sha(directory/(name+'.json'))})
        for call in files['calls']:
            if call.get('case') not in expected:
                raise ValueError('Unplanned call must be reconciled before final rendering')
            ident = call.get('generationId')
            if ident and ident in generation_ids:
                raise ValueError('Duplicate generation across final input: '+ident)
            if ident:
                generation_ids.add(ident)
            if norm(call['execution']) not in executions:
                raise ValueError('Missing primary proof link for attempted execution: '+call['execution'])
        calls_all += files['calls']
        for row in files['cases']:
            cid = row['case']
            if cid in sources:
                raise ValueError('Reconcile all executions of a case set together; duplicate case: '+cid)
            tasks = [t for t in files['tasks'] if t['case'] == cid]
            pairs = [p for p in files['pairs'] if p['case'] == cid]
            if len(tasks) != 6 or len({(t['arm'],t['repetition']) for t in tasks}) != 6 or len(pairs) != 3:
                raise ValueError('Each case requires six unique task slots and three pair slots: '+cid)
            sources[cid] = {'case':row,'tasks':tasks,'pairs':pairs,'calls':[c for c in files['calls'] if c['case']==cid]}
    case_results = [summarize_case(c,sources.get(c['id']),executions) for c in frozen_cases.values()]
    by_case = {c['id']:c for c in case_results}
    matrix['rows'] = [finish_row(r,by_case) for r in matrix['rows']]
    matrix.update({'phase':'final_audit_with_explicit_dispositions','newResultRule':'Three complete valid pairs, both arms correct in every pair, and strictly lower Lean total in every pair for PASS. Any valid quality regression remains FAIL. All three non-saving pairs with preserved quality are FAIL economic; mixed signs are inconclusive. Missing usage/tasks remain explicit.',
                   'resultRule':'Final dispositions refer to named recuts only; controls/support have economy N/A, delivery entries remain partial, native full-session economy is separate.',
                   'caseResults':case_results,'inputManifest':input_manifest,
                   'newExecutionProofs':[{k:v for k,v in p.items() if k!='directory'} for p in executions.values()],
                   'finalSummary':{'caseDispositions':dict(Counter(c['finalDisposition'] for c in case_results)),
                                   'rowDispositions':dict(Counter(r['finalDisposition'] for r in matrix['rows'])),
                                   'attemptedCalls':len(calls_all),'uniqueGenerationIds':len(generation_ids),
                                   'knownUsage':add_usage(calls_all),
                                   'unknownUsageAttempts':sum(not c['usage']['complete'] for c in calls_all),
                                   'unexecutedTasks':sum(c['arms'][a]['unexecutedTasks'] for c in case_results for a in ARMS),
                                   'validPairs':sum(c['axes']['completeValidPairs'] for c in case_results),
                                   'reconciliationErrors':reconciliation_errors}})
    matrix['statusLegend'] = {
        'PASS_DELIMITADO':'Três pares válidos; ambos corretos e total Lean estritamente menor em cada par, somente neste recorte.',
        'FAIL_QUALIDADE':'Pelo menos um par válido com original correto e Lean incorreto.',
        'FAIL_ECONOMICO':'Três pares válidos e corretos, todos sem economia total.',
        'INCONCLUSIVO':'Amostra válida sem conclusão conforme o critério, inclusive resultados econômicos mistos.',
        'PARCIAL':'Há prova útil, mas falta parte da comparação ou da entrega.',
        'BLOQUEADO':'Tentativa impedida por dependência concreta; o motivo e o custo desconhecido permanecem nos recibos.',
        'SEM_PROVA_SUFICIENTE':'A ausência de execução ou de prova completa impede a conclusão.',
        'FORA_DO_CRIVO_DE_ECONOMIA':'Controle de identidade ou apoio; sem alegação independente de economia.',
        'PASS_DELIMITADO_REAPROVEITADO':'Prova histórica e equivalência ao publicado suficientes apenas para o recorte descrito.'}
    if any(r['finalDisposition'] is None for r in matrix['rows']) or 'PENDENTE_RESULTADOS' in json.dumps(matrix):
        raise ValueError('Unresolved placeholders in final matrix')
    if reconciliation_errors and any(c['finalDisposition']=='PASS_DELIMITADO' for c in case_results):
        raise ValueError('Cannot render PASS while independent reconciliation has global errors')
    output.mkdir(parents=True,exist_ok=True)
    save(output/'final-matrix.json',matrix)
    save(output/'model-results.json',case_results)
    save(output/'final-summary.json',matrix['finalSummary'])
    (output/'final-matrix.md').write_text(matrix_markdown(matrix))
    (output/'model-results.md').write_text(case_markdown(case_results))
    return matrix['finalSummary']


def cohort_costs(cohort, cases, calls, summary, primary_selector):
    counted = [c for c in calls if c.get('counted', True)]
    return {'id':cohort['id'],'model':cohort['model'],'provider':cohort['provider'],
            'inferenceConfigVersion':cohort['inferenceConfigVersion'],
            'role':cohort.get('role','model_comparison'),
            'primaryCases':sum(primary_selector.get(c['id'])==cohort['id'] for c in cases),
            'caseCount':len(cases),'caseDispositions':dict(Counter(c['finalDisposition'] for c in cases)),
            'attemptedCalls':len(calls),'uniqueGenerationIds':len({c['generationId'] for c in calls if c.get('generationId')}),
            'knownUsage':add_usage(calls),'unknownUsageAttempts':sum(not c['usage']['complete'] for c in calls),
            'knownSubcounts':{k:sum(c['usage'][k] for c in counted if c['usage'].get(k) is not None)
                             for k in ('reasoning','cachedInput')},
            'unknownSubcountAttempts':{k:sum(c['usage'].get(k) is None for c in calls) for k in ('reasoning','cachedInput')},
            'knownReportedCost':sum(c['usage']['cost'] for c in counted if c['usage'].get('cost') is not None),
            'unknownCostAttempts':sum(c['usage'].get('cost') is None for c in calls),
            'validPairs':sum(c['axes']['completeValidPairs'] for c in cases),
            'attemptedTasks':sum(c['arms'][a]['attemptedTasks'] for c in cases for a in ARMS),
            'unexecutedTasks':sum(c['arms'][a]['unexecutedTasks'] for c in cases for a in ARMS),
            'attemptsAccountingComplete':bool(summary) and all(c['usage']['complete'] for c in calls),
            'reconciliationErrors':summary.get('errors',[]) if summary else [],
            'limitations':summary.get('limitations',[]) if summary else ['Reconciliation not yet supplied; no executed result inferred.'],
            'economyPoolingAllowed':False}


def cost_ledger_markdown(ledger):
    lines = ['# Contabilidade de todas as coortes', '',
             'Cada linha mantém um modelo e uma configuração de inferência. A seleção primária é congelada antes do Muse; todos os custos anteriores continuam aqui. Não se combinam repetições, comparações ou percentuais entre linhas.', '',
             '| Coorte | Modelo / provedor | Configuração | Casos primários / casos do plano | Chamadas / gerações | Entrada conhecida | Saída conhecida | Total conhecido | Uso desconhecido | Pares válidos |',
             '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |']
    for c in ledger:
        suffix = ' + ?' if c['unknownUsageAttempts'] else ''
        cells = [c['id'], c['model']+' / '+c['provider'], c['inferenceConfigVersion'],
                 f"{c['primaryCases']} / {c['caseCount']}",f"{c['attemptedCalls']} / {c['uniqueGenerationIds']}"]
        cells += [(number(c['knownUsage'][k])+suffix) if c['attemptedCalls'] else '—' for k in TOKENS]
        cells += [str(c['unknownUsageAttempts']),str(c['validPairs'])]
        lines.append('| '+' | '.join(esc(x) for x in cells)+' |')
    lines += ['', 'Uso desconhecido não é zero. Em particular, o HTTP400 da configuração Muse rejeitada não pode ser somado ao efeito pareado da configuração Muse válida como se fossem a mesma tarefa. O total completo da campanha continua desconhecido enquanto essas tentativas não tiverem usage.', '',
              'O JSON guarda raciocínio e cache como subcontagens, além do custo monetário informado. Raciocínio já incluído em completion_tokens não é somado novamente. Não há percentual global de economia entre modelos.']
    return '\n'.join(lines).rstrip()+'\n'


def load_frozen_selection(config, frozen_cases):
    selection = read(config['selection_file'])
    selection_plan = read(config['selection_plan'])
    if selection_plan.get('selectionSha256') != sha(config['selection_file']):
        raise ValueError('Frozen pre-inference selection digest mismatch')
    if selection.get('frozenBeforeMuseInference') is not True or selection.get('mixedModelPairsAllowed') is not False or selection.get('previousCohortRetainedInFull') is not True:
        raise ValueError('Selection must be frozen, disallow mixed pairs, and retain the prior cohort')
    selector = selection.get('primaryModelByCase',{})
    if set(selector) != set(frozen_cases) or selection.get('allUniqueCases') != len(frozen_cases):
        raise ValueError('Primary selection must cover each unique case exactly once')
    if set(selector.values()) != {'nemotron','muse'}:
        raise ValueError('Primary selection must use the two predeclared comparison cohorts')
    closed = {cid for cid,cohort in selector.items() if cohort=='nemotron'}
    if closed != set(selection_plan.get('closedCasesNotRepeated',[])):
        raise ValueError('Closed negative selection differs from the frozen execution plan')
    if {cid for cid,cohort in selector.items() if cohort=='muse'} != set(selection['museCaseIds']):
        raise ValueError('Muse case subset differs from frozen selector')
    return selection, selection_plan


def select_primary_cases(case_ids, selector, cohorts):
    """Exact cohort lookup, never ranking or pooling the observed results."""
    indexed = {}
    for cohort in cohorts:
        for case in cohort['caseResults']:
            key = (cohort['id'],case['id'])
            if key in indexed:
                raise ValueError('Duplicate case inside one inference cohort')
            indexed[key] = case
    selected = {}
    for cid in case_ids:
        key = (selector[cid],cid)
        if key not in indexed:
            raise ValueError('Frozen primary cohort result missing: '+cid)
        selected[cid] = indexed[key]
    return selected


def build_cohorts(config, output):
    matrix = read(config['matrix'])
    frozen_cases, input_manifest = {}, []
    accepted_hashes = {p['sha256'] for p in matrix['campaignCaseFiles']}
    for filename in config['case_files']:
        digest = sha(filename)
        if digest not in accepted_hashes:
            raise ValueError('Case file is not frozen in matrix: '+filename)
        cases = read(filename)
        input_manifest.append({'type':'cases','filename':Path(filename).name,'sha256':digest,'count':len(cases)})
        for case in cases:
            if case['id'] in frozen_cases:
                raise ValueError('Duplicate original case identity: '+case['id'])
            frozen_cases[case['id']] = case
    if set(frozen_cases) != set(matrix['caseToPrimaryRow']):
        raise ValueError('Case files do not match complete matrix mapping')
    selection, selection_plan = load_frozen_selection(config,frozen_cases)
    selector = selection['primaryModelByCase']
    input_manifest += [{'type':'primary-selection','filename':Path(config['selection_file']).name,'sha256':sha(config['selection_file'])},
                       {'type':'selection-plan','filename':Path(config['selection_plan']).name,'sha256':sha(config['selection_plan'])}]
    executions, execution_ids = {}, set()
    for p in config['executions']:
        if p['id'] in execution_ids or norm(p['directory']) in executions:
            raise ValueError('Duplicate execution proof')
        if urlparse(p['url']).scheme != 'https' or urlparse(p['url']).hostname != 'github.com':
            raise ValueError('Execution proof requires an actual GitHub HTTPS link')
        executions[norm(p['directory'])]=p
        execution_ids.add(p['id'])
    cohort_ids = [c['id'] for c in config['cohorts']]
    if len(set(cohort_ids)) != len(cohort_ids) or not {'nemotron','muse','muse-rejected'} <= set(cohort_ids):
        raise ValueError('Explicit disjoint Nemotron, rejected Muse and valid Muse cohort IDs are required')
    all_calls, generation_ids, cohort_results, ledger = [], set(), [], []
    for cohort in config['cohorts']:
        if cohort['id']=='muse' and any(cohort.get(k)!=selection_plan.get(k) for k in ('model','provider','inferenceConfigVersion')):
            raise ValueError('Valid Muse cohort model/configuration differs from the frozen plan')
        if cohort['id']=='nemotron' and any(cohort.get(k)!=selection_plan['priorModels'][0].get(k) for k in ('model','provider')):
            raise ValueError('Preserved Nemotron identity differs from the frozen handoff')
        if cohort['id']=='muse-rejected' and any(cohort.get(k)!=selection_plan.get(k) for k in ('model','provider')):
            raise ValueError('Rejected setup model/provider differs from the preserved Muse attempt')
        case_set = read(cohort['case_file'])
        expected = {c['id'] for c in case_set}
        if len(expected) != len(case_set):
            raise ValueError('Duplicate case inside cohort '+cohort['id'])
        for c in case_set:
            if c['id'] not in frozen_cases or c != frozen_cases[c['id']]:
                raise ValueError('Case content changed between cohorts: '+c['id'])
        if cohort['id'] in ('muse','muse-rejected'):
            if sha(cohort['case_file']) != selection_plan['casesSha256'] or expected != set(selection['museCaseIds']):
                raise ValueError('Muse subset/hash differs from pre-inference plan')
        input_manifest.append({'type':'cohort-cases','cohort':cohort['id'],'filename':Path(cohort['case_file']).name,'sha256':sha(cohort['case_file']),'count':len(case_set)})
        sources, calls, summary = {}, [], None
        directory_arg = cohort.get('directory')
        if directory_arg:
            directory = Path(directory_arg)
            files = {name:read(directory/(name+'.json')) for name in ('summary','cases','pairs','tasks','calls')}
            summary = files['summary']
            if summary['casesSha256'] != sha(cohort['case_file']):
                raise ValueError('Cohort reconciliation case digest mismatch: '+cohort['id'])
            for key in ('model','provider','inferenceConfigVersion'):
                if summary.get(key) != cohort.get(key):
                    raise ValueError('Cannot combine inference configurations: '+cohort['id']+'/'+key)
            if expected != {c['case'] for c in files['cases']}:
                raise ValueError('Cohort reconciliation case list mismatch')
            for name in files:
                input_manifest.append({'type':'reconciliation/'+name,'cohort':cohort['id'],'filename':name+'.json','sha256':sha(directory/(name+'.json'))})
            calls = files['calls']
            for call in calls:
                if call['case'] not in expected:
                    raise ValueError('Unplanned cohort call')
                ident = call.get('generationId')
                if ident and ident in generation_ids:
                    raise ValueError('Duplicate generation across cohorts: '+ident)
                if ident:
                    generation_ids.add(ident)
                if norm(call['execution']) not in executions:
                    raise ValueError('Missing primary proof link: '+call['execution'])
                if executions[norm(call['execution'])].get('cohort') != cohort['id']:
                    raise ValueError('Execution assigned to wrong cohort: '+call['execution'])
            for row in files['cases']:
                cid = row['case']
                tasks = [t for t in files['tasks'] if t['case']==cid]
                pairs = [p for p in files['pairs'] if p['case']==cid]
                if cid in sources or len(tasks)!=6 or len({(t['arm'],t['repetition']) for t in tasks})!=6 or len(pairs)!=3:
                    raise ValueError('Each cohort case requires six unique task slots and three pairs: '+cid)
                sources[cid]={'case':row,'tasks':tasks,'pairs':pairs,'calls':[c for c in calls if c['case']==cid]}
        elif not config.get('allow_unfinished_cohorts') or cohort['id']!='muse':
            raise ValueError('Missing reconciliation for required cohort: '+cohort['id'])
        results = [summarize_case(c,sources.get(c['id']),executions,cohort) for c in case_set]
        if summary and summary.get('errors') and any(c['finalDisposition']=='PASS_DELIMITADO' for c in results):
            raise ValueError('Cannot promote a cohort with global reconciliation errors')
        for c in results:
            c['selectedAsPrimary']=selector[c['id']]==cohort['id']
        if cohort['id']=='nemotron':
            own_results={c['id']:c for c in results}
            for cid in selection_plan['closedCasesNotRepeated']:
                if own_results.get(cid,{}).get('finalDisposition') != 'FAIL_QUALIDADE':
                    raise ValueError('Frozen closed negative is missing from preserved Nemotron receipts: '+cid)
        costs=cohort_costs(cohort,results,calls,summary,selector)
        if cohort['id']=='nemotron':
            prior=selection_plan['priorModels'][0]
            if any(costs[k]!=prior[v] for k,v in (('attemptedCalls','attemptedRequests'),('knownUsage','knownUsage'),
                    ('unknownUsageAttempts','unknownUsageAttempts'),('validPairs','validPairs'))):
                raise ValueError('Preserved Nemotron ledger differs from frozen pre-Muse totals')
        if cohort['id']=='muse-rejected' and (costs['attemptedCalls']!=selection_plan['priorMuseRejectedAttempts'] or
                costs['unknownUsageAttempts']!=selection_plan['priorMuseRejectedUnknownUsage'] or costs['uniqueGenerationIds'] or costs['validPairs']):
            raise ValueError('Rejected Muse setup receipt was dropped or mixed with valid inference')
        ledger.append(costs)
        cohort_results.append({'id':cohort['id'],'model':cohort['model'],'provider':cohort['provider'],
                               'inferenceConfigVersion':cohort['inferenceConfigVersion'],'accounting':costs,'caseResults':results})
        all_calls += calls
    selected_results=select_primary_cases(frozen_cases,selector,cohort_results)
    primary=[selected_results[cid] for cid in frozen_cases]
    matrix['rows']=[finish_row(r,selected_results) for r in matrix['rows']]
    summary={'uniquePrimaryCases':len(primary),'caseDispositions':dict(Counter(c['finalDisposition'] for c in primary)),
             'primaryCasesByCohort':dict(Counter(c['cohort'] for c in primary)),
             'rowDispositions':dict(Counter(r['finalDisposition'] for r in matrix['rows'])),
             'attemptedCalls':len(all_calls),'uniqueGenerationIds':len(generation_ids),'knownUsage':add_usage(all_calls),
             'knownUsageScope':'Administrative subtotal of every recorded attempt across cohorts; no pooled economy comparison.',
             'unknownUsageAttempts':sum(not c['usage']['complete'] for c in all_calls),
             'unexecutedTasks':sum(c['arms'][a]['unexecutedTasks'] for c in primary for a in ARMS),
             'unexecutedTaskScope':'Nominal three-repetition slots in primary cohorts, including intentionally unrun repetitions of closed negative cases.',
             'intentionalUnexecutedSlotsInClosedNegativeCases':sum(c['arms'][a]['unexecutedTasks'] for c in primary if c['cohort']=='nemotron' for a in ARMS),
             'selectedMuseUnexecutedTasks':sum(c['arms'][a]['unexecutedTasks'] for c in primary if c['cohort']=='muse' for a in ARMS),
             'validPairs':sum(c['axes']['completeValidPairs'] for c in primary),
             'validPairCountScope':'Count of primary paired observations; no mixed-model percentage or median.',
             'reconciliationErrors':[{'cohort':c['id'],'errors':c['reconciliationErrors']} for c in ledger if c['reconciliationErrors']],
             'cohortAccounting':ledger,'pooledEconomyAllowed':False}
    matrix.update({'phase':'final_audit_with_frozen_model_cohort_selection',
                   'resultRule':'The frozen pre-Muse selector determines one primary cohort per case. Never combine models, configurations, repetitions or choose the best observed result. Three complete valid same-cohort pairs are required for PASS. All prior attempts remain in the cohort appendix and accounting.',
                   'newResultRule':'Any valid quality regression remains FAIL. All three correct non-saving pairs are FAIL economic; mixed signs are inconclusive. Missing usage/tasks remain explicit.',
                   'caseResults':primary,'inputManifest':input_manifest,'finalSummary':summary,
                   'primarySelection':{'sha256':sha(config['selection_file']),'manifest':selection,'planSha256':sha(config['selection_plan'])},
                   'cohortAccounting':ledger,'newExecutionProofs':[{k:v for k,v in p.items() if k!='directory'} for p in executions.values()]})
    for declared in config.get('presentation_proofs',[]):
        proof=next((p for p in executions.values() if p['id']==declared['executionId']),None)
        evidence=next((p for p in matrix['evidenceIndex'] if p['id']==declared['evidenceId']),None)
        if not proof or not evidence:
            raise ValueError('Presentation proof references an unknown execution/evidence ID')
        evidence['links']=[proof['url']]+[url for url in evidence['links'] if url!=proof['url']]
        evidence['primaryInstalledProof']={'url':proof['url'],'artifactSha256':proof['sha256'],
                                           'member':declared['member'],'memberSha256':declared['memberSha256']}
        evidence['scope']+=' Recibo instalado no membro '+declared['member']+' do artifact vinculado; SHA-256 '+declared['memberSha256']+'.'
    matrix['statusLegend']={
        'PASS_DELIMITADO':'Three valid pairs in the same selected cohort, all correct and all cheaper in Lean.',
        'FAIL_QUALIDADE':'At least one valid quality regression in the selected cohort; no replacement by another model.',
        'FAIL_ECONOMICO':'All three valid correct pairs in the selected cohort have no total saving.',
        'INCONCLUSIVO':'Valid comparison did not meet the frozen conclusion criterion.',
        'PARCIAL':'Useful but incomplete comparison or delivery evidence.',
        'BLOQUEADO':'Concrete blocked attempt; retain unknown usage.',
        'SEM_PROVA_SUFICIENTE':'No complete proof for the selected cohort.',
        'FORA_DO_CRIVO_DE_ECONOMIA':'Identity control or supporting utility, not an independent saving claim.',
        'PASS_DELIMITADO_REAPROVEITADO':'Bounded historical proof transferred to the published presentation.'}
    if any(r['finalDisposition'] is None for r in matrix['rows']) or 'PENDENTE_RESULTADOS' in json.dumps(matrix):
        raise ValueError('Unresolved final disposition placeholders')
    output.mkdir(parents=True,exist_ok=True)
    for filename,value in [('final-matrix.json',matrix),('model-results.json',primary),('final-summary.json',summary),
                           ('cohort-results.json',cohort_results),('cohort-cost-ledger.json',ledger),('primary-selection.json',selection)]:
        save(output/filename,value)
    (output/'final-matrix.md').write_text(matrix_markdown(matrix))
    (output/'model-results.md').write_text(case_markdown(primary))
    (output/'cohort-cost-ledger.md').write_text(cost_ledger_markdown(ledger))
    appendix=['# Apêndice: todas as coortes, sem substituição de resultados','',
              'Resultados completos de cada modelo/configuração. O seletor congelado indica quais casos são primários; todos os demais permanecem como evidência anterior. Não se combinam pares entre seções.','']
    for c in cohort_results:
        appendix += ['## '+c['id'],'',f"Modelo `{c['model']}`, provedor `{c['provider']}`, configuração `{c['inferenceConfigVersion']}`.",'',
                     case_markdown(c['caseResults'], detail_json='cohort-results.json').replace('# Resultados por caso do modelo','### Resultados desta coorte',1)]
    (output/'cohort-results.md').write_text('\n'.join(appendix).rstrip()+'\n')
    return summary


def build(config,output):
    return build_cohorts(config,output) if config.get('selection_file') else build_legacy(config,output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--config',required=True,type=Path)
    parser.add_argument('--output',type=Path)
    parser.add_argument('--check',action='store_true',help='Regenerate in a temporary directory and compare bytes with the declared output directory; never modify recorded outputs.')
    args = parser.parse_args()
    config = read(args.config)
    output = (args.output or Path(config['output_directory'])).resolve()
    if args.check:
        with tempfile.TemporaryDirectory(prefix='lean080-matrix-check-') as temporary:
            generated=Path(temporary)
            build(config,generated)
            names=sorted(p.name for p in generated.iterdir() if p.is_file())
            changed=[name for name in names if not (output/name).is_file() or (output/name).read_bytes()!=(generated/name).read_bytes()]
            print(json.dumps({'checkedFiles':names,'matched':len(names)-len(changed),'changedOrMissing':changed},ensure_ascii=False,indent=2))
            raise SystemExit(1 if changed else 0)
    else:
        print(json.dumps(build(config,output),ensure_ascii=False,indent=2))
