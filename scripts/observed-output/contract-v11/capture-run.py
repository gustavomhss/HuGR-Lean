"""Run two disposable Kafka clusters and one fresh native capture on Linux.

The pinned archives are installed by the existing setup-native.py. Every
subprocess belongs to this run; shutdown and failures remain in the evidence.
"""
import argparse
import hashlib
import json
import os
import pathlib
import platform
import shutil
import signal
import subprocess
import sys
import time
from datetime import datetime, timezone


def now():
    return datetime.now(timezone.utc).isoformat()


def save(file, value):
    file.write_text(json.dumps(value, indent=2) + "\n")


def sha(file):
    with file.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def group_exists(pid):
    try:
        os.killpg(pid, 0)
        return True
    except ProcessLookupError:
        return False


def stop(process, graceful_signal=signal.SIGTERM):
    record = {"pid": process.pid, "startedShutdownAt": now(), "signals": []}
    if process.poll() is None or group_exists(process.pid):
        try:
            os.killpg(process.pid, graceful_signal)
            record["signals"].append(signal.Signals(graceful_signal).name)
        except ProcessLookupError:
            pass
    try:
        process.wait(timeout=20)
    except subprocess.TimeoutExpired:
        os.killpg(process.pid, signal.SIGKILL)
        record["signals"].append("SIGKILL")
        process.wait(timeout=5)
    # A leader's exit alone must not mask an owned descendant.
    deadline = time.monotonic() + 2
    while group_exists(process.pid) and time.monotonic() < deadline:
        time.sleep(0.05)
    if group_exists(process.pid):
        try:
            os.killpg(process.pid, signal.SIGKILL)
            record["signals"].append("SIGKILL-descendants")
        except ProcessLookupError:
            pass
        time.sleep(0.1)
    record.update(returncode=process.returncode, groupGone=not group_exists(process.pid), endedShutdownAt=now())
    record["qualified"] = record["groupGone"] and not any(value.startswith("SIGKILL") for value in record["signals"])
    return record


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--runtime", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    assert sys.platform == "linux", "New capture jobs run only on Linux"
    root = pathlib.Path(__file__).resolve().parents[3]
    runtime = pathlib.Path(args.runtime).resolve()
    output = pathlib.Path(args.out).resolve()
    output.mkdir(parents=True, exist_ok=False)
    native = output / "native"
    states = runtime / "contract-v11-clusters"
    states.mkdir(exist_ok=False)
    pins_path = root / "fixtures/observed-output/kafka/environment.json"
    pins = json.loads(pins_path.read_text())
    binary = runtime / "kafka-mcp"
    distribution = runtime / "kafka_2.13-4.1.2"
    assert sha(binary) == pins["producer"]["binarySha256"]
    for name in ["broker", "producer"]:
        assert sha(runtime / f"{name}.tar.gz") == pins[name]["archiveSha256"]
    shutil.copyfile(runtime / "runtime.json", output / "download-runtime.json")
    node = shutil.which("node")
    assert node
    child_environment = {key: os.environ[key] for key in ["PATH", "JAVA_HOME", "LANG", "LC_ALL"] if key in os.environ}
    identity = {"startedAt": now(), "platform": platform.platform(), "python": sys.version,
                "java": subprocess.check_output(["java", "--version"], text=True),
                "node": subprocess.check_output([node, "--version"], text=True).strip(),
                "nodeExecutableSHA256": sha(pathlib.Path(node)), "producerBinarySHA256": sha(binary),
                "brokerArchiveSHA256": sha(runtime / "broker.tar.gz"),
                "producerArchiveSHA256": sha(runtime / "producer.tar.gz"),
                "captureSupervisorSHA256": sha(pathlib.Path(__file__)),
                "frozenContractSHA256": sha(root / "scripts/observed-output/contract-v11/contract.json"),
                "networkScope": "Two separately formatted single-node loopback Kafka clusters; no model provider"}
    save(output / "runtime-identity.json", identity)
    brokers = []
    command = None
    opened_logs = []
    report = {"schema": "contract-v11-native-supervision-1", "startedAt": now(), "brokers": [], "failure": None}
    previous_handlers = {}
    def interrupted(signum, _frame):
        raise RuntimeError(f"Capture interrupted by {signal.Signals(signum).name}")
    for signum in [signal.SIGTERM, signal.SIGINT]:
        previous_handlers[signum] = signal.signal(signum, interrupted)
    try:
        for label, node_id, port in [("origin", 21, 29092), ("archive", 37, 39092)]:
            state = states / label
            state.mkdir()
            evidence = output / "brokers" / label
            evidence.mkdir(parents=True)
            config = state / "server.properties"
            config.write_text(f"""process.roles=broker,controller
node.id={node_id}
controller.quorum.bootstrap.servers=127.0.0.1:{port + 1}
listeners=PLAINTEXT://127.0.0.1:{port},CONTROLLER://127.0.0.1:{port + 1}
advertised.listeners=PLAINTEXT://127.0.0.1:{port},CONTROLLER://127.0.0.1:{port + 1}
inter.broker.listener.name=PLAINTEXT
controller.listener.names=CONTROLLER
listener.security.protocol.map=PLAINTEXT:PLAINTEXT,CONTROLLER:PLAINTEXT
log.dirs={state}/data
num.partitions=3
auto.create.topics.enable=false
offsets.topic.replication.factor=1
transaction.state.log.replication.factor=1
transaction.state.log.min.isr=1
group.initial.rebalance.delay.ms=0
""")
            shutil.copyfile(config, evidence / "server.properties")
            environment = {**child_environment, "LOG_DIR": str(state / "logs"), "KAFKA_HEAP_OPTS": "-Xms256m -Xmx512m"}
            cluster_id = subprocess.check_output([str(distribution / "bin/kafka-storage.sh"), "random-uuid"],
                                                 env=environment, text=True, timeout=30).strip()
            (evidence / "cluster-id.txt").write_text(cluster_id + "\n")
            format_argv = [str(distribution / "bin/kafka-storage.sh"), "format", "--standalone", "-t", cluster_id, "-c", str(config)]
            with (evidence / "format.log").open("wb") as target:
                formatted = subprocess.run(format_argv, env=environment, stdout=target, stderr=subprocess.STDOUT, timeout=60)
            save(evidence / "format-process.json", {"argv": format_argv, "returncode": formatted.returncode, "clusterID": cluster_id})
            assert formatted.returncode == 0, f"Formatting failed for {label}"
            log = (evidence / "broker.log").open("wb")
            opened_logs.append(log)
            argv = [str(distribution / "bin/kafka-server-start.sh"), str(config)]
            process = subprocess.Popen(argv, env=environment, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
            item = {"label": label, "nodeID": node_id, "port": port, "clusterID": cluster_id,
                    "argv": argv, "pid": process.pid, "startedAt": now()}
            brokers.append((process, evidence, item))
            report["brokers"].append(item)
        assert len({item[2]["clusterID"] for item in brokers}) == 2
        deadline = time.monotonic() + 90
        while True:
            for process, _evidence, item in brokers:
                assert process.poll() is None, f"Broker {item['label']} exited before readiness"
            if all("Kafka Server started" in (evidence / "broker.log").read_text(errors="replace") for _, evidence, _ in brokers):
                break
            assert time.monotonic() < deadline, "Timed out waiting for Kafka readiness"
            time.sleep(0.25)
        for _, _, item in brokers:
            item["readyObservedAt"] = now()
        argv = [node, str(root / "scripts/observed-output/contract-v11/capture-native.mjs"),
                f"--binary={binary}", f"--out={native}", "--origin-bootstrap=127.0.0.1:29092", "--archive-bootstrap=127.0.0.1:39092"]
        log = (output / "native-driver.log").open("wb")
        opened_logs.append(log)
        command = subprocess.Popen(argv, env=child_environment, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
        report["nativeDriver"] = {"argv": argv, "pid": command.pid, "startedAt": now()}
        command.wait(timeout=420)
        report["nativeDriver"].update(returncode=command.returncode, endedAt=now())
        assert command.returncode == 0, f"Native capture driver failed: {command.returncode}"
    except BaseException as error:
        report["failure"] = f"{type(error).__name__}: {error}"
    finally:
        for signum, handler in previous_handlers.items():
            signal.signal(signum, handler)
        if command:
            report.setdefault("nativeDriver", {})["cleanup"] = stop(command)
        for process, evidence, item in reversed(brokers):
            item["cleanup"] = stop(process)
            save(evidence / "process.json", item)
        for log in opened_logs:
            log.close()
        report["endedAt"] = now()
        report["cleanupProved"] = bool(command) and len(brokers) == 2 and all(
            item["cleanup"]["qualified"] for _, _, item in brokers) and report["nativeDriver"]["cleanup"]["qualified"]
        report["qualified"] = report["failure"] is None and report["cleanupProved"]
        save(output / "capture-supervision.json", report)
    print(json.dumps({"output": str(output), "qualified": report["qualified"], "failure": report["failure"]}))
    return 0 if report["qualified"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
