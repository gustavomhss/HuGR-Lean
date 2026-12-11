# Auditoria independente da coleta concluída

Estes scripts leem os recibos retidos offline, sem chamar o modelo e sem
importar o harness ou o reconciliador. A primeira revisão refez a contabilidade
e reconstruiu os 11 gabaritos dos originais; uma segunda revisão conferiu os
argumentos, bytes, faixas e mensagens das buscas. A revisão do protocolo e dos
executores também foi feita separadamente.

- [Auditoria bruta e gabaritos](audit.json), [chamadas](calls.json),
  [pares](pairs.json) e [21 arquivos preservados](preserved-files.json).
- [Auditoria das 18 buscas](recall-audit.json), com 407 verificações.
- [Hashes dos pacotes e reprodução dos resultados](verification.json).
- Scripts [audit.py](audit.py) e [audit-recall.py](audit-recall.py).

Os scripts publicados diferem dos usados na primeira auditoria apenas pela
seleção de diretórios: recebem `--root` e `--output`. Executá-los novamente
produziu os mesmos JSONs, byte a byte. Não houve mudança de avaliador ou
seleção de respostas.

## Reproduzir sem inferência

A partir da raiz deste checkout, prepare uma pasta temporária e um checkout
separado da auditoria fixada. O `git worktree add` abaixo cria um checkout
destacado separado, sem alterar a branch da PR.

```bash
evidence_dir="$PWD/docs/evidence/model-utility-fixes"
audit_work="$(mktemp -d)"
cp "$evidence_dir/raw/run-48881161840.zip" "$audit_work/prior-48881161840.zip"
cp "$evidence_dir/raw/run-48885173954.zip" "$audit_work/continuation-48885173954.zip"
python3 - "$audit_work" <<'PY'
import hashlib, pathlib, stat, sys, zipfile
root = pathlib.Path(sys.argv[1])
archives = (
    ('prior-48881161840.zip', 'prior', 'cfca97c448b3487484ee42bf97d0f315533b3c2e13eb292e69c062a336739b15'),
    ('continuation-48885173954.zip', 'continuation', 'ab068f3dc8d7bb439baab04057794db3ba9aebaf880cd005c9b3a39672021c37'),
)
for name, target, digest in archives:
    archive = root / name
    assert hashlib.sha256(archive.read_bytes()).hexdigest() == digest
    destination = root / target
    destination.mkdir()
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        for member in z.infolist():
            path = destination / member.filename
            assert path.resolve().is_relative_to(destination.resolve())
            assert not stat.S_ISLNK(member.external_attr >> 16)
            if member.is_dir():
                path.mkdir(parents=True, exist_ok=True)
            else:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(z.read(member))
PY
git worktree add --detach "$audit_work/audit" fc19ab2459ccaf0d40ac6f663a9174f25298563b
python3 -B scripts/model-utility-fixes/reconcile-continuation.py \
  --audit-root "$audit_work/audit" \
  --prior-archive "$audit_work/prior-48881161840.zip" \
  --prior-evidence "$audit_work/prior" \
  --cases "$audit_work/continuation/fixtures/cases.json" \
  --plan "$audit_work/continuation/continuation-plan.json" \
  --execution "$audit_work/continuation/execution" \
  --output "$audit_work/recount"
python3 "$evidence_dir/independent/audit.py" \
  --root "$audit_work" --output "$audit_work/independent"
python3 "$evidence_dir/independent/audit-recall.py" \
  --root "$audit_work" --output "$audit_work/independent"
```

São esperados 82 IDs únicos, 246.370 tokens, 54/54 tarefas candidatas corretas,
33 pares válidos e nenhum erro novo de integridade. O erro histórico de fanout
permanece no ledger; seu custo de 1.947 tokens não é removido. Os casos
econômicos negativos e a falha do diagnóstico de eventos publicados não fazem
os scripts de integridade falharem: são resultados conservados e relatados.

Os caminhos absolutos nos relatórios originais apontam para o runner que fez
a coleta. Ao comparar relatórios gerados em outro checkout, substitua somente
as raízes `prior` e `continuation` de cada ambiente por marcadores iguais. Não
remova campos, erros, custos, respostas ou estatísticas para obter igualdade.

Nenhuma das 18 buscas retidas foi truncada. As provas de truncamento e de
passagem nativa são as verificações de produto do CI inicial, não uma nova
inferência realizada por esses auditores.
