import assert from "node:assert/strict";
import { test } from "node:test";
import { admitKubectlPodsJson, kubectlPodsJsonTerminalReport, literalKubectlPodsJson } from "../src/cli/kubectl-native.js";
import { decodeKubectlPodsJsonV2, prototypeKubectlPodsJsonV2 } from "../src/profiles/kubectl-pods-json-v2.js";
import { kubectlNativeArgv, kubectlNativeFixture, kubectlNativeSource } from "./kubectl-native-fixture.js";

test("native pod JSON admission accepts explicit equivalent flags without rewriting argv", () => {
  const original = [...kubectlNativeArgv];
  for (const resource of ["pod", "pods", "po"]) {
    for (const argv of [
      ["kubectl", "get", resource, "-n", "checkout", "-l", "app=checkout", "-o", "json"],
      ["kubectl", "--namespace=checkout", "get", resource, "--selector=app=checkout", "--output=json"],
      ["kubectl", "-ncheckout", "get", "-ojson", resource, "-lapp=checkout"],
      ["kubectl", "get", "--output", "json", resource, "--selector", "app=checkout", "--namespace", "checkout"],
      ["kubectl", "get", resource, "-l=app=checkout", "-n=checkout", "-o=json"],
    ]) {
      const before = [...argv];
      assert.deepEqual(admitKubectlPodsJson(argv), { namespace: "checkout", selector: "app=checkout" });
      assert.deepEqual(argv, before);
    }
  }
  assert.deepEqual(kubectlNativeArgv, original);
  for (const selector of ["app=checkout", "app==checkout", "app=checkout,tier=frontend", "example.test/team=ops-1", "empty="]) {
    assert.equal(admitKubectlPodsJson([...original.slice(0, 6), selector, "-o", "json"])?.selector, selector);
  }
});

test("literal words and whole-value quoting have the same explicit admission", () => {
  for (const command of [
    "kubectl get pods -n checkout -l app=checkout -o json",
    "kubectl get 'pods' -n 'checkout' -l 'app=checkout' -o 'json'",
    'kubectl get po --namespace checkout --selector "app=checkout" --output json',
    "kubectl --namespace=checkout get pods --output=json --selector=app=checkout",
  ]) assert.deepEqual(literalKubectlPodsJson(command), { namespace: "checkout", selector: "app=checkout" });
});

test("names, ambiguous flags, other resources and shell syntax remain native", () => {
  const base = kubectlNativeArgv.join(" ");
  const commands = [
    base + " --watch", base + " -w", base + " --watch=false", base + " --watch-only", base + " -A", base + " --all-namespaces=false",
    base + " --context custom", base + " --kubeconfig file", base + " --field-selector=status.phase=Running", base + " --chunk-size=0",
    base + " --sort-by=.metadata.name", base + " --ignore-not-found", base + " --show-managed-fields", base + " --",
    base + " checkout-1", base.replace("pods", "pods/checkout-1"), base.replace("pods", "pods,services"), base.replace("pods", "all"),
    base.replace("get", "describe"), base.replace("get", "delete"), base.replace("-o json", "-o yaml"),
    base.replace(" -n checkout", ""), base.replace(" -l app=checkout", ""), base.replace(" -o json", ""),
    base + " --namespace checkout", base + " -l app=checkout", base + " --output=json", base + " -n", base + " --output=",
    base.replace("app=checkout", "app!=checkout"), base.replace("app=checkout", "app=checkout,app=other"),
    base.replace("app=checkout", "app"), base.replace("app=checkout", "'app in (checkout)'"),
    base.replace("-n checkout", "-n bad.namespace"), base.replace("-n checkout", "-n UPPER"),
    base.replace("kubectl", "/custom/kubectl"), base.replace("kubectl", "./kubectl"), "command " + base, "env " + base,
    "KUBECONFIG=file " + base, "'kubectl' " + base.slice(8),
    base + " | cat", base + " 2>&1", base + " >result", base + "; true", base + " && true", base + " || true", "(" + base + ")",
    base.replace("checkout", "$NAMESPACE"), base.replace("app=checkout", "`printf app=checkout`"),
    base.replace("app=checkout", "--selector=\"app=checkout\""), base + "\n", base + " # comment",
  ];
  for (const command of commands) assert.equal(literalKubectlPodsJson(command), undefined, command);
  assert.equal(literalKubectlPodsJson(base + " ".repeat(4096)), undefined);
});

test("route uses the exact frozen view and recovers the original LF and CRLF bytes", () => {
  const report = kubectlPodsJsonTerminalReport(kubectlNativeArgv); assert.ok(report);
  for (const source of [kubectlNativeSource(), kubectlNativeSource().replaceAll("\n", "\r\n"), kubectlNativeSource().trimEnd()]) {
    const expected = prototypeKubectlPodsJsonV2(source); assert.ok(expected);
    const view = report.reduce(source); assert.equal(view, expected.text);
    assert.equal(decodeKubectlPodsJsonV2(view!), source);
    assert.ok(Buffer.byteLength(view!) < Buffer.byteLength(source));
  }
});

test("unsupported or ambiguous output never acquires a candidate replacement", () => {
  const report = kubectlPodsJsonTerminalReport(kubectlNativeArgv); assert.ok(report);
  const valid = kubectlNativeSource(), duplicate = kubectlNativeFixture();
  duplicate.items[1]!.metadata.name = duplicate.items[0]!.metadata.name;
  for (const source of ["", "not JSON\n", valid.slice(0, -8), "Warning: native diagnostic\n" + valid,
    valid + "Warning: native diagnostic\n", "\ufeff" + valid, valid + "\0", valid + "\u001b[31m", " ".repeat(1024 * 1024) + valid,
    kubectlNativeSource(0), kubectlNativeSource(1), kubectlNativeSource(12, "another"), JSON.stringify(duplicate),
    valid.replace('"apiVersion": "v1"', '"apiVersion": "v1", "apiVersion": "v1"'),
  ]) assert.equal(report.reduce(source), undefined, source.slice(0, 80));
  assert.equal(kubectlPodsJsonTerminalReport([...kubectlNativeArgv, "--watch"]), undefined);
});
