"""Download the already qualified public archives and verify them before extraction."""
import hashlib
import json
import pathlib
import platform
import shutil
import subprocess
import sys
import tarfile
import urllib.request

root = pathlib.Path(__file__).resolve().parents[2]
destination = pathlib.Path(sys.argv[1]).resolve()
destination.mkdir(parents=True, exist_ok=False)
pins = json.loads((root / "fixtures/observed-output/kafka/environment.json").read_text())
for name in ["broker", "producer"]:
    pin = pins[name]
    archive = destination / (name + ".tar.gz")
    request = urllib.request.Request(pin["archiveUrl"], headers={"User-Agent": "HuGR-Lean-native-qualification"})
    with urllib.request.urlopen(request, timeout=120) as response, archive.open("wb") as output:
        shutil.copyfileobj(response, output)
    digest = hashlib.file_digest(archive.open("rb"), "sha256").hexdigest()
    assert digest == pin["archiveSha256"], f"{name}: archive checksum differs"
    with tarfile.open(archive, "r:gz") as source:
        source.extractall(destination, filter="data")
binary = destination / "kafka-mcp"
assert hashlib.file_digest(binary.open("rb"), "sha256").hexdigest() == pins["producer"]["binarySha256"]
assert (destination / "kafka_2.13-4.1.2/bin/kafka-server-start.sh").is_file()
runtime = {"platform": platform.platform(), "python": sys.version,
           "java": subprocess.check_output(["java", "--version"], text=True),
           "node": subprocess.check_output(["node", "--version"], text=True).strip(),
           "pins": pins, "artifactsVerified": True}
(destination / "runtime.json").write_text(json.dumps(runtime, indent=2) + "\n")
print(json.dumps({"distribution": str(destination / "kafka_2.13-4.1.2"), "producer": str(binary)}))
