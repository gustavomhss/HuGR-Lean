"""Finite command matrix; controlled fault variants are not native captures."""
import shlex


def positive(case):
    return [
        ("short", f"kubectl get pods -n {case} -l app={case} -o json"),
        ("pod", f"kubectl get pod --namespace {case} --selector app={case} --output json"),
        ("po", f"kubectl get po --output=json --selector=app={case} --namespace={case}"),
        ("attached", f"kubectl get pods -n{case} -lapp={case} -ojson"),
        ("before-get", f"kubectl -n {case} get pods -l app={case} -o json"),
        ("quoted", f"kubectl get pods -n '{case}' -l 'app={case}' -o 'json'"),
    ]


def replay(directory, fixture):
    ordinary = positive("cart")[0][1]
    matrix = [{"id": key, "command": command, "mode": "success", "reduce": True}
              for key, command in positive("cart")]
    for key, command in (
        ("named", "kubectl get pods cart -n cart -l app=cart -o json"),
        ("watch", ordinary + " --watch"),
        ("all-namespaces", ordinary + " -A"),
        ("unknown", ordinary + " --unknown"),
        ("duplicate", ordinary + " --namespace=cart"),
        ("mixed", ordinary.replace("get pods", "get pods,services")),
        ("manifest", ordinary + " -f input.yaml"),
        ("describe", ordinary.replace("get pods", "describe pods")),
        ("delete", ordinary.replace("get pods", "delete pods")),
        ("pipe", ordinary + " | cat"),
        ("nested-bash-pipe", "bash -c " + shlex.quote(ordinary) + " | cat"),
        ("custom-path", shlex.quote(str(directory / "native/kubectl")) + ordinary[len("kubectl"):]),
    ):
        matrix.append({"id": key, "command": command, "mode": "success", "reduce": False})
    for mode in ("warning", "partial-failure", "invalid-utf8", "control", "one-pod", "empty", "oversize"):
        matrix.append({"id": mode, "command": ordinary, "mode": mode, "reduce": False})
    matrix.extend([
        {"id": "alias", "command": ordinary, "mode": "success", "reduce": False, "emissions": 0,
         "before": "alias kubectl=" + shlex.quote("cat " + shlex.quote(str(fixture)) + "; :"), "after": "unalias kubectl"},
        {"id": "function", "command": ordinary, "mode": "success", "reduce": False, "emissions": 0,
         "before": "kubectl() { cat " + shlex.quote(str(fixture)) + "; }", "after": "unset -f kubectl"},
    ])
    return matrix
