#!/usr/bin/env python3
"""Read-only public version and runner capability inventory, never publish."""
import argparse, json, pathlib, re, subprocess, urllib.error
from release_readback import API, REPO, anonymous_get, require
P=pathlib.Path
def get(url,host):
    return anonymous_get(url,{host},8*1024*1024,True)
def absent(url,host):
    try:get(url,host)
    except urllib.error.HTTPError as e:
        require(e.code==404,"Public read returned non-404 error")
        return True
    return False
def run(cmd):
    return subprocess.run(cmd,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=60)
def main():
    p=argparse.ArgumentParser();p.add_argument("--out",type=P,required=True);a=p.parse_args()
    repo=get(API,"api.github.com");require(repo["full_name"]==REPO and repo["private"] is False,"Repository must remain public")
    npm="https://registry.npmjs.org"
    latest=get(npm+"/hugr-lean/latest","registry.npmjs.org")
    version="0.16.3";require(latest["name"]=="hugr-lean","Package identity differs")
    npm_absent=absent(npm+"/hugr-lean/"+version,"registry.npmjs.org")
    release_absent=absent(API+"/releases/tags/v"+version,"api.github.com")
    rc=run(["git","ls-remote","--exit-code","--tags","https://github.com/"+REPO+".git","refs/tags/v"+version])
    require(rc.returncode in (0,2),"Read-only Git tag existence check failed")
    tag_absent=rc.returncode==2
    require(npm_absent and release_absent and tag_absent and latest["version"]=="0.16.2","Candidate version changed; stop for human review")
    cli=get(npm+"/npm/11.21.0","registry.npmjs.org")
    require(cli["version"]=="11.21.0" and cli["name"]=="npm" and cli["dist"]["integrity"].startswith("sha512-"),"Pinned npm CLI metadata differs")
    gver=run(["gh","--version"]);require(gver.returncode==0,"GitHub CLI unavailable")
    helpchecks={c:run(["gh","release",c,"--help"]).returncode==0 for c in ("verify","verify-asset")}
    # Repository policy GET only. Default Actions token has no Administration
    # grant here. A 404/403 does not establish disabled policy.
    status=run(["gh","api","--include","repos/"+REPO+"/immutable-releases"])
    raw=status.stdout.decode(errors="replace")
    m=re.search(r"^HTTP/\S+\s+(\d{3})",raw,re.M)
    code=int(m.group(1)) if m else None
    if status.returncode==0:
        require(code==200,"Unexpected immutable-policy response")
        body=json.loads(raw.split("\r\n\r\n",1)[-1] if "\r\n\r\n" in raw else raw.split("\n\n",1)[-1])
        require(type(body.get("enabled")) is bool,"Malformed immutable settings response")
        policy={"status":"verified-read-only","enabled":body["enabled"],"enforced_by_owner":body.get("enforced_by_owner")}
    else:
        if code is None:
            pcode=re.search(r"HTTP (\d{3})",status.stderr.decode(errors="replace"))
            code=int(pcode.group(1)) if pcode else None
        policy={"status":"unknown-no-verified-admin-read","http_status":code,"enabled":None}
    previous=get(API+"/releases/tags/v"+latest["version"],"api.github.com")
    result={"repo_public":True,"default_branch":repo["default_branch"],"current_version":latest["version"],
            "candidate_version":version,"candidate_npm_absent":npm_absent,"candidate_tag_absent":tag_absent,
            "candidate_github_release_absent":release_absent,"previous_release":{"tag":previous.get("tag_name"),
              "immutable_reported":previous.get("immutable"),"assets":len(previous.get("assets",[]))},
            "npm_cli":{"version":cli["version"],"integrity":cli["dist"]["integrity"]},
            "npm_previous_provenance_metadata_present":bool(latest["dist"].get("attestations")),
            "gh_version":gver.stdout.decode(errors="replace").splitlines()[0],"release_verification_cli":helpchecks,
            "immutable_policy":policy,"npm_trusted_publisher_binding_verified":False,
            "protected_environment_approvals_verified":False,"publication_blocked":True}
    require(not a.out.exists(),"Do not overwrite evidence")
    a.out.write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print("READ-ONLY RELEASE CAPABILITIES "+json.dumps(result,separators=(",",":")),flush=True)
if __name__=="__main__":main()
