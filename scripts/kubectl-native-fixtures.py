#!/usr/bin/env python3
"""Fetch immutable prior captures; never run a capture, benchmark, or model.

The inputs are the original Actions ZIPs from run 47840848045, not new
holdouts. Only the two approved PodList files are extracted. A local archive
can be used without credentials. The optional native client is separately
pinned to the binary hashes preserved in those original artifacts.
"""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import sys
import urllib.error
import urllib.parse
import urllib.request
import zipfile

sys.dont_write_bytecode = True
REPOSITORY = "gustavomhss/HuGR-Lean"
SOURCE = "a79d75608d3a4906b4dfadc7e620946e2541bbec"
RUN = 47840848045
PINS = {
    "v1.32.2": {
        "artifact": 16069476232, "bytes": 573637,
        "sha256": "b5dbddff183de61c1ba31be288f3117eb15c3096ab1cf6e378f2f7fe91652981",
        "kubectl": "4f6a959dcc5b702135f8354cc7109b542a2933c46b808b248a214c1f69f817ea",
        "cart": "118be04ef4ee60540689fb3966d34447076e4efc70fec9db89a7b5634e53090c",
        "dispatch": "8ed62b46d6ebe8ea6c4970065715bd7e3caec749648a9579c3bb0914525acae3",
    },
    "v1.37.0": {
        "artifact": 16068164557, "bytes": 580211,
        "sha256": "33ce92c87e64b142029eac0ae083f09fe381ef2ed67ba45e85231496b9134a46",
        "kubectl": "6129359f4e1f3848a5572ccb0b26cf28b8ca08cef38c95a765b2f64a2c961a2f",
        "cart": "88af5319f802f3e6e32cc8758ecd3ed515125f3da1f8073b88d7ff8dc86d19da",
        "dispatch": "d65e8d5ef99243031ce838269238f6b6d780798c7689164e9d9572e8e458f1cb",
    },
}


def digest(value):
    return hashlib.sha256(value).hexdigest()


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *_):
        return None


def request(url, headers=None, limit=100_000_000):
    opener = urllib.request.build_opener(NoRedirect())
    with opener.open(urllib.request.Request(url, headers=headers or {}), timeout=45) as result:
        body = result.read(limit + 1)
    assert len(body) <= limit, "download exceeds its bound"
    return body


def artifact(version, token):
    pin = PINS[version]
    url = f"https://api.github.com/repos/{REPOSITORY}/actions/artifacts/{pin['artifact']}"
    headers = {"Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"}
    if token:
        headers["Authorization"] = "Bearer " + token
    metadata = json.loads(request(url, headers, 50_000))
    expected_name = f"kubectl-pods-json-v2-k3-r2-{version}-{SOURCE}-{RUN}-1"
    assert metadata["id"] == pin["artifact"] and metadata["name"] == expected_name
    assert metadata["size_in_bytes"] == pin["bytes"] and not metadata["expired"]
    assert metadata["digest"] == "sha256:" + pin["sha256"]
    assert metadata["workflow_run"]["id"] == RUN
    assert metadata["workflow_run"]["head_sha"] == SOURCE
    try:
        body = request(url + "/zip", headers, pin["bytes"])
    except urllib.error.HTTPError as error:
        assert error.code == 302, f"unexpected artifact HTTP status {error.code}"
        location = error.headers.get("Location", "")
        target = urllib.parse.urlsplit(location)
        assert target.scheme == "https" and target.hostname and not target.username
        assert target.hostname != "api.github.com", "expected signed artifact download"
        # The signed URL gets no GitHub header and is never printed or persisted.
        body = request(location, limit=pin["bytes"])
    return body, metadata


def extract(version, raw, output):
    pin = PINS[version]
    assert len(raw) == pin["bytes"] and digest(raw) == pin["sha256"], "original ZIP identity differs"
    files = {}
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        names = archive.namelist()
        assert len(names) == len(set(names)), "duplicate ZIP entry"
        for case in ("cart", "dispatch"):
            name = f"kubectl-pods-json-v2-k3-r2-{version}/captures/{case}/pods.json"
            info = archive.getinfo(name)
            assert info.file_size < 1_000_000 and not info.is_dir()
            assert (info.external_attr >> 16) & 0o170000 != 0o120000, "symlink fixture"
            body = archive.read(info)
            assert digest(body) == pin[case], "original fixture identity differs"
            value = json.loads(body)
            assert value["kind"] in ("List", "PodList") and len(value["items"]) > 1
            (output / f"{case}.json").write_bytes(body)
            files[case] = {"path": f"{case}.json", "bytes": len(body), "sha256": pin[case],
                           "archiveEntry": name, "pods": len(value["items"])}
    return files


def verify(directory):
    manifest = json.loads((directory / "fixtures.json").read_text())
    assert manifest["schema"] == "hugr-lean/kubectl-native-fixtures/1"
    assert manifest["repository"] == REPOSITORY
    version = manifest["clientVersion"]
    assert manifest["source"] == SOURCE and manifest["run"] == RUN
    pin = PINS[version]
    assert manifest["archive"]["sha256"] == pin["sha256"]
    assert digest((directory / "original.zip").read_bytes()) == pin["sha256"]
    for case in ("cart", "dispatch"):
        assert manifest["files"][case]["path"] == f"{case}.json"
        body = (directory / f"{case}.json").read_bytes()
        assert digest(body) == manifest["files"][case]["sha256"] == pin[case]
        assert len(body) == manifest["files"][case]["bytes"]
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--client-version", choices=PINS, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--download-client", action="store_true")
    args = parser.parse_args()
    token = None if args.archive else os.environ.pop("GH_TOKEN", None)
    args.output.mkdir(parents=True, exist_ok=False)
    raw, metadata = (args.archive.read_bytes(), None) if args.archive else artifact(args.client_version, token)
    token = None
    files = extract(args.client_version, raw, args.output)
    (args.output / "original.zip").write_bytes(raw)
    if metadata:
        write_json(args.output / "artifact-metadata.json", metadata)
    manifest = {"schema": "hugr-lean/kubectl-native-fixtures/1", "repository": REPOSITORY,
                "source": SOURCE, "run": RUN, "clientVersion": args.client_version,
                "purpose": "immutable prior native captures used as deterministic inputs; no new holdout",
                "archive": {"id": PINS[args.client_version]["artifact"], "bytes": len(raw),
                            "sha256": digest(raw)}, "files": files}
    if args.download_client:
        url = f"https://dl.k8s.io/release/{args.client_version}/bin/linux/amd64/kubectl"
        # This download has no credentials. The official redirect, if any, is safe
        # to follow because identity is established by the literal binary hash.
        with urllib.request.urlopen(url, timeout=45) as response:
            client = response.read(100_000_001)
        assert len(client) <= 100_000_000 and digest(client) == PINS[args.client_version]["kubectl"]
        (args.output / "bin").mkdir()
        binary = args.output / "bin/kubectl"
        binary.write_bytes(client)
        binary.chmod(0o755)
        manifest["kubectl"] = {"path": "bin/kubectl", "url": url, "bytes": len(client), "sha256": digest(client)}
    write_json(args.output / "fixtures.json", manifest)
    verify(args.output)
    print(json.dumps({"clientVersion": args.client_version, "archiveSha256": digest(raw), "files": files}))


if __name__ == "__main__":
    main()
