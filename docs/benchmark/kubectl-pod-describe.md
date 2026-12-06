# Native kubectl pod describe benchmark

## Source and observed signal

The public Kubeflow KServe job collected `kubectl describe pods -n "$namespace"` into files under the artifact `kserve-test-logs`. The workflow was at commit `5c180b704131f8f1b0d841c3749d9e1a7b2c77ce`, run `46466159104`, artifact `15402942174`. The capture is genuine native output from CI. It covers several namespaces and includes a real readiness failure. It is a grammar and noise sample. The mixed same-ReplicaSet rollout and competitor comparison remain to be measured. The run records kubectl and Kubernetes v1.37.0, with node image `kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5`. [Run and artifact](https://github.com/kubeflow/community-distribution/actions/runs/46466159104#artifacts) · [Capture step at source commit](https://github.com/kubeflow/community-distribution/blob/5c180b704131f8f1b0d841c3749d9e1a7b2c77ce/.github/workflows/kserve_test.yaml)

| File | Bytes | Lines | Pod blocks | Repeated nonblank bytes | SHA-256 |
| --- | ---: | ---: | ---: | ---: | --- |
| `cert-manager-pods.txt` | 8,216 | 186 | 3 | 2,914 (35.5%) | `5a7e42dd126e0e2f9189d822012b9131c657b4d44672e942ab9f58c1bafb10b3` |
| `istio-system-pods.txt` | 21,022 | 489 | 4 | 9,173 (43.6%) | `f785e1bac7e896506391885c77b2796de352aa3c3f5081a4046a43293577ae2e` |
| `kserve-pods.txt` | 18,938 | 445 | 4 | 6,198 (32.7%) | `7cc9795c83bb9260785c49a826e7b20847a48966263f030ade8efbd0cbbdc796` |
| `kubeflow-pods.txt` | 13,538 | 275 | 1 | 1,827 (13.5%) | `32589d636d55ba7d07160d4cb01bbb28db6e59b40ab26d8b1537401442d6aac7` |
| `kubeflow-system-pods.txt` | 0 | 0 | 0 | 0 (n/a) | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `kubeflow-user-example-com-pods.txt` | 13,086 | 276 | 1 | 1,812 (13.8%) | `7073fe01a93d23d79bde0de5590e5c1d1cd3a6eb791db3685af8f0f42b80400f` |

The repeated-byte calculation counts every exact occurrence after the first per file, including repeated headings and repetition across unrelated owners. It estimates how much redundancy is visible before encoding or source references. It is not the savings of a proposed view. In the final file, line 276 reports an `Unhealthy` warning with HTTP 500 from the readiness probe of `kserve-container`. Keep the one-pod sample as a native-passthrough and event-attribution control. It cannot establish multi-replica readability.

## Reproduce the input inspection

Run with GitHub CLI authentication for public artifact access. This recipe needs `gh` and Python 3. Capture hashes and evidence rather than copying the artifact into the branch. GitHub reports expiry on 2026-12-07 at 16:48:41 UTC. After expiry the pinned recipe below generates fresh native inputs for new measurements. The stored hashes identify the historical files.

```bash
set -euo pipefail
kube_capture="$(mktemp -d "${TMPDIR:-/tmp}/lean-kube-capture.XXXXXX")"
gh run download 46466159104 -R kubeflow/community-distribution \
  --name kserve-test-logs --dir "$kube_capture"
python3 - "$kube_capture" <<'PY'
from collections import Counter
from hashlib import sha256
from pathlib import Path
import re
import sys

directory = Path(sys.argv[1])
files = sorted(directory.glob("*-pods.txt"))
assert len(files) == 6, [path.name for path in files]
for path in files:
    original = path.read_bytes()
    lines = original.splitlines(keepends=True)
    counts = Counter(line for line in lines if line.strip())
    repeated = sum((count - 1) * len(line) for line, count in counts.items())
    pod_count = len(re.findall(rb"^Name:", original, re.MULTILINE))
    percent = f"{repeated / len(original):.1%}" if original else "n/a"
    print(path.name, len(original), len(lines), pod_count, repeated, percent,
          sha256(original).hexdigest())
    for number, line in enumerate(lines, 1):
        if re.search(rb"^\s+Warning\s+Unhealthy\b", line):
            print(f"  line {number} {line.decode('utf-8').strip()}")
PY
```

## Collect a native mixed-replica case

Run this in an isolated Linux workspace with Docker, kind 0.30.0, kubectl 1.32.2 and Bash. It creates and cleans up a uniquely named kind cluster with a private kubeconfig. The workload starts with 12 ready replicas, then introduces two different faults in pods of the same ReplicaSet. It captures the original default command and both explicit event variants. The node image and multi-architecture app image are pinned. [Kind node image provenance](https://github.com/kubernetes-sigs/kind/releases/tag/v0.27.0)

```bash
#!/usr/bin/env bash
set -euo pipefail
out=$(mktemp -d "${TMPDIR:-/tmp}/lean-kube-kind.XXXXXX")
cluster="lean-pods-$(basename "$out" | tr '[:upper:]' '[:lower:]' | cut -d. -f2)"
export KUBECONFIG="$out/kubeconfig"
cleanup() { kind delete cluster --name "$cluster" --kubeconfig "$KUBECONFIG" >&2; }
trap cleanup EXIT
printf 'Capture directory %s\n' "$out"
kind create cluster --name "$cluster" --kubeconfig "$KUBECONFIG" --wait 120s \
  --image kindest/node:v1.32.2@sha256:f226345927d7e348497136874b6d207e0b32cc52154ad8323129352923a3142f
kubectl version -o json > "$out/versions.json"
kubectl create namespace checkout
cat <<'YAML' | kubectl -n checkout apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout
spec:
  replicas: 12
  selector:
    matchLabels: {app: checkout}
  template:
    metadata:
      labels: {app: checkout}
    spec:
      containers:
        - name: app
          image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
          command: ["sleep", "3600"]
          resources:
            limits: {memory: 32Mi}
          readinessProbe:
            exec:
              command: ["test", "!", "-f", "/tmp/not-ready"]
            periodSeconds: 2
        - name: sidecar
          image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
          command: ["sleep", "3600"]
YAML
kubectl -n checkout rollout status deployment/checkout --timeout=120s
pods=$(kubectl -n checkout get pods -l app=checkout -o name | LC_ALL=C sort)
pull_pod=$(printf '%s\n' "$pods" | sed -n '1p')
probe_pod=$(printf '%s\n' "$pods" | sed -n '2p')
printf '%s\n%s\n' "$pull_pod" "$probe_pod" > "$out/affected-pods.txt"
kubectl -n checkout exec "$probe_pod" -c app -- touch /tmp/not-ready
kubectl -n checkout set image "$pull_pod" app=registry.invalid/lean-test/no-image:missing
for round in $(seq 1 30); do
  kubectl describe pods -n checkout -l app=checkout --show-events=true > "$out/pods-events.txt"
  if grep -Eq 'ErrImagePull|ImagePullBackOff' "$out/pods-events.txt" &&
    grep -Fq 'Readiness probe failed' "$out/pods-events.txt"; then
    kubectl describe pods -n checkout -l app=checkout --show-events=false > "$out/pods-no-events.txt"
    kubectl describe pods -n checkout -l app=checkout > "$out/pods-default.txt"
    kubectl events -n checkout --types=Warning > "$out/warnings.txt"
    kubectl -n checkout get pods -l app=checkout -o json > "$out/truth.json"
    wc -lc "$out"/pods-*.txt
    exit 0
  fi
  sleep 2
done
exit 1
```

On v1.37.0 with multiple matches, capture explicit `--show-events=true` as well as the untouched default command. The client defaults to omitting events for multiple matches. Capture explicit `--show-events=false` for a reliable negative control on both versions. [v1.32.2 command source](https://github.com/kubernetes/kubectl/blob/v0.32.2/pkg/cmd/describe/describe.go) · [v1.37.0 command source](https://github.com/kubernetes/kubectl/blob/v0.37.0/pkg/cmd/describe/describe.go)

## Compare the views

1. Verify the ground truth from the captured pod status and rendered event output. Record the diagnostic reporter, pod, container when known, and source line. Keep the cluster mutation in fixture setup. Run the observed Lean command with the original argv.
2. Hold out a second workload with different pod/container names and a mixed rollout across two ReplicaSets. Reuse the pinned isolated cluster recipe with a second deployment. Stage the second ReplicaSet by changing the app probe in the pod template after the first group is ready. Use a RollingUpdate with maxUnavailable 0, maxSurge 2, and a readiness condition that keeps the new pods unready. Capture while both ReplicaSets are still present, and verify controller identity from the observed ground truth. Preserve each raw capture, exit result, SHA-256, workload source, and expected pod/container/event truth file. Include an older warning on a currently ready pod and a missing event section in controls. Prefer a disposable cluster such as [kind](https://kind.sigs.k8s.io/docs/user/quick-start/). The Lean feature uses only the one native describe call.
3. For readability, score each renderer against the same ground truth and fixed captured observations. Compare native describe, the candidate view, LeanCTX on the same command, and native warning events as an alternate workflow. Pin the LeanCTX version and capture its real output. When a renderer requires a live run, freeze the test state and verify material fields match before tallying. Do not treat changing event age as a byte failure across separate live invocations. Measure byte recovery against the original held by the collector within the same execution, plus a deterministic process fixture.
4. Use five fresh sessions per renderer and capture, one fixed model/settings pair, and randomized renderer order. Ask the same question each time. Which pods are unready now, which container is implicated for each, and which original condition or event supports that answer? Mark missing evidence accurately. Record correctness, time to first correct answer, extra calls including recall, first-view bytes and tokens including the receipt, full-workflow tokens and added process/view latency. Set a 60-second limit per answer. Keep wrong and timed-out answers in the correctness denominator and assign them the time limit for the time-to-correct metric. Pin the tokenizer and report per-case outcomes and medians. Apply K3 before integrating activation.

[LeanCTX describe support](https://leanctx.com/docs/cli-reference/) · [RTK coverage](https://github.com/rtk-ai/rtk/blob/develop/docs/guide/resources/what-rtk-covers.md) · [Native warning events](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_events/)
