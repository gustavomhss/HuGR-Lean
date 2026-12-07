/** Synthetic process/admission fixture; never presented as a native cluster capture. */
export function kubectlNativeFixture(count = 12, namespace = "checkout") {
  const containers = ["api", "metrics"].map(name => ({ name, image: `registry.example.test/${name}:v2`,
    imagePullPolicy: "IfNotPresent", env: [{ name: "GREETING", value: "café 漢字 🔥" },
      { name: "CONFIG", value: "first\nsecond\tlast" }], ports: [{ containerPort: 8080, protocol: "TCP" }],
    resources: { requests: { cpu: "50m", memory: "64Mi" }, limits: { cpu: "200m", memory: "256Mi" } },
    readinessProbe: { httpGet: { path: "/ready", port: 8080 }, initialDelaySeconds: 1, periodSeconds: 2 },
    terminationMessagePath: "/dev/termination-log", terminationMessagePolicy: "File" }));
  return { apiVersion: "v1", kind: "List", metadata: { resourceVersion: "" },
    items: Array.from({ length: count }, (_, index) => ({ apiVersion: "v1", kind: "Pod",
      metadata: { name: `checkout-example-${index}`, namespace, uid: `pod-uid-${index}`,
        labels: { app: "checkout", "pod-template-hash": "example" },
        ownerReferences: [{ apiVersion: "apps/v1", kind: "ReplicaSet", name: "checkout-example",
          uid: "replica-set-uid", controller: true, blockOwnerDeletion: true }] },
      spec: { containers, nodeName: "worker-one", restartPolicy: "Always", serviceAccountName: "default",
        dnsPolicy: "ClusterFirst", schedulerName: "default-scheduler", terminationGracePeriodSeconds: 30,
        initContainers: [{ name: "bootstrap", image: "registry.example.test/init:v1", command: ["/bin/true"] }] },
      status: { phase: "Running", conditions: [{ type: "Ready", status: index < 2 ? "False" : "True" }],
        containerStatuses: containers.map(({ name, image }) => ({ name, image, imageID: `sha256:${name}-digest`,
          ready: index >= 2, restartCount: 0, started: index !== 0,
          state: index === 0 && name === "api" ? { waiting: { reason: "ErrImagePull", message: "pull failed" } }
            : { running: { startedAt: "2026-12-07T12:00:00Z" } }, lastState: {} })),
        initContainerStatuses: [{ name: "bootstrap", ready: true, restartCount: 0,
          state: { terminated: { reason: "Completed", exitCode: 0 } }, lastState: {} }] } })) };
}

export const kubectlNativeSource = (count = 12, namespace = "checkout"): string =>
  JSON.stringify(kubectlNativeFixture(count, namespace), null, 4) + "\n";

export const kubectlNativeArgv = ["kubectl", "get", "pods", "-n", "checkout", "-l", "app=checkout", "-o", "json"];
