"""Count exact tool streams independently of provider-reported task usage."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import subprocess
import sys
from shutil import which
import tiktoken

base = Path(__file__).resolve().parents[2] / "docs/benchmark/agent-tasks"
cli = Path(sys.argv[1]).resolve()
tokenizer = tiktoken.get_encoding("o200k_base")


def count(text):
    return len(tokenizer.encode_ordinary(text))


def measure(cohort, job, name, invoke):
    capture = base / ("repository" if cohort == "repository" else "") / "captures.json"
    item = json.loads(capture.read_text())["captures"][job]
    raw = item["original"]
    filtered = invoke("filter", "--command", item["command"], "--receipt",
                      "--exit-code", str(item["status"]), "--complete", data=raw)
    assert filtered.stdout == item["lean"]
    if item["status"]:
        assert not filtered.stderr and filtered.stdout == raw
        print(job, count(raw), count(filtered.stdout), "unchanged")
        return
    rid = json.loads(filtered.stderr)["id"]
    reply = invoke("recall", rid, "--test", name, "--context", "0").stdout
    result = json.loads(reply)
    assert not result["truncated"] and result["matchedLines"] == 1
    row, = result["ranges"]
    assert row["text"] == raw.splitlines(keepends=True)[row["startLine"] - 1]
    assert invoke("recall", rid).stdout == raw
    record = base / "selective" / (cohort + ".json")
    receipt = json.loads(record.read_text())["receipts"][job]["line"] if record.exists() else filtered.stderr
    print(job, count(raw), count(filtered.stdout), count(reply), count(receipt),
          "archived receipt" if record.exists() else "fresh receipt", repr(name))


with TemporaryDirectory() as directory:
    def run(*args, data=None):
        return subprocess.run([which('node'), str(cli), *args], env={"HOME": directory},
                              input=data, text=True, capture_output=True, check=True,
                              cwd=directory, timeout=30)

    assert run("--version").stdout.strip() == "0.15.0"
    print("job original stdout query receipt")
    for job, name in [("core", "source slices preserve"), ("boundaries", "CRLF"),
                      ("published", None), ("candidate", "preserve output on nonzero exit")]:
        measure("repository", job, name, run)
    measure("generated", "checkout", "GBP checkout converts 0 minor units", run)
    measure("generated", "refunds", None, run)
