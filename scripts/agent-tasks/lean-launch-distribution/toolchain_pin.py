#!/usr/bin/env python3
"""Install exactly frozen authentic Ubuntu native build inputs on disposable Actions VM."""
import argparse, hashlib, json, os, pathlib, re, subprocess, tempfile

P = pathlib.Path
LOCK = P(__file__).with_name("toolchain-lock.json")
KEY = P("/usr/share/keyrings/ubuntu-archive-keyring.gpg")
ARCH = {
    "x64": ("amd64", "x86-64-linux-gnu", "https://archive.ubuntu.com/ubuntu"),
    "arm64": ("arm64", "aarch64-linux-gnu", "https://ports.ubuntu.com/ubuntu-ports"),
}
ENV = dict(os.environ, LC_ALL="C", LANG="C")
def require(ok, msg):
    if not ok:
        raise ValueError(msg)

def execute(args, env=ENV, timeout=120, capture=True):
    return subprocess.run([str(x) for x in args], env=env, check=True, timeout=timeout,
                          stdout=subprocess.PIPE if capture else None, text=True).stdout

def version_set(lock, arch):
    _, triplet, _ = ARCH[arch]
    packages = {
        "glibc": ("libc6", "libc6-dev", "libc-bin", "libc-dev-bin"),
        "gcc-13": ("gcc-13", "gcc-13-base", "cpp-13", "libgcc-13-dev",
                   "gcc-13-"+triplet, "cpp-13-"+triplet),
        "binutils": ("binutils", "binutils-common", "binutils-"+triplet),
    }
    result={p:(s,lock["revisions"][s]) for s,ps in packages.items() for p in ps}
    # x64 hosted images include Clang packages depending on the exact GCC
    # Objective-C development revision. It belongs to official Universe.
    # Keep those installed, rather than relaxing the no-removal constraint.
    result.update({p:(s,lock["revisions"][s]) for p,s in lock["solver_dependencies"][arch].items()})
    return result

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def installed(package):
    return execute(["dpkg-query","-W","-f=${Version}\t${source:Package}\t${source:Version}\t${db:Status-Status}",package]).strip().split("\t")

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--arch", choices=ARCH, required=True)
    p.add_argument("--out",type=P,required=True)
    a=p.parse_args()
    require(os.environ.get("GITHUB_ACTIONS")=="true" and os.environ.get("RUNNER_ENVIRONMENT")=="github-hosted",
            "Toolchain installation is permitted only on a fresh hosted Actions VM")
    lock=json.loads(LOCK.read_bytes())
    require(lock["schema"]==1 and lock["release"]=="noble" and lock["libc"]=="glibc 2.39","Unexpected lock")
    dpkg_arch,triplet,uri=ARCH[a.arch]
    require(execute(["dpkg","--print-architecture"]).strip()==dpkg_arch,"Wrong native architecture")
    require(execute(["getconf","GNU_LIBC_VERSION"]).strip()==lock["libc"],"Wrong native libc")
    require(KEY.is_file(),"Missing Ubuntu archive signing keyring")
    wanted=version_set(lock,a.arch)
    with tempfile.TemporaryDirectory(prefix="lean-native-apt-",dir="/tmp") as td:
        root=P(td)
        root.chmod(0o755)  # permit _apt's normal sandbox, not unsandboxed root downloads
        (root/"lists"/"partial").mkdir(parents=True)
        (root/"archives"/"partial").mkdir(parents=True)
        (root/"ubuntu.sources").write_text(
            "Types: deb\n"+f"URIs: {uri}\nSuites: noble noble-updates noble-security\n"
            f"Components: {' '.join(lock['components'][a.arch])}\nArchitectures: {dpkg_arch}\nSigned-By: {KEY}\n")
        conf=root/"apt.conf"
        conf.write_text('Dir::Etc::Parts "-";\nDir::Etc::Main "-";\n'
            f'Dir::Etc::SourceList "{root/"ubuntu.sources"}";\nDir::Etc::SourceParts "-";\n'
            f'Dir::State::Lists "{root/"lists"}";\nDir::Cache::Archives "{root/"archives"}";\n'
            'Acquire::Retries "1";\nAcquire::https::Timeout "60";\n'
            'Acquire::AllowInsecureRepositories "false";\nAcquire::AllowDowngradeToInsecureRepositories "false";\n'
            'Acquire::Check-Valid-Until "true";\nAPT::Get::AllowUnauthenticated "false";\n'
            'APT::Get::allow-Downgrades "false";\nAPT::Get::allow-Remove-Essential "false";\n')
        # The system's stock trust keyring authenticates the new isolated Noble indexes.
        root_cmd=["sudo","-n","env","APT_CONFIG="+str(conf),"DEBIAN_FRONTEND=noninteractive","LC_ALL=C","LANG=C","apt-get"]
        env=dict(ENV,APT_CONFIG=str(conf))
        try:
            execute(root_cmd+["--error-on=any","update"],capture=False)
            indexes={f.name:sha(f) for f in sorted((root/"lists").glob("*InRelease"))}
            require(len(indexes)==3,"Expected the three authenticated Noble indexes")
            require(all(any(n.endswith("_dists_"+suite+"_InRelease") for n in indexes) for suite in ("noble","noble-updates","noble-security")),"Missing suite index")
            rows=[]
            for pkg,(src,ver) in wanted.items():
                policy=execute(["apt-cache","policy",pkg],env=env)
                candidate=re.search(r"^\s*Candidate: (\S+)$",policy,re.M)
                require(candidate and candidate[1]==ver,"Pinned candidate not current for "+pkg+": "+policy)
                require(uri in policy,"No official index entry: "+pkg)
                old=installed(pkg)
                require(len(old)==4 and old[3]=="installed","Expected named native builder tool installed: "+pkg)
                require(subprocess.run(["dpkg","--compare-versions",old[0],"le",ver]).returncode==0,"Refuse downgrade "+pkg)
                rows.append({"package":pkg,"source":src,"version":ver,"previous_version":old[0]})
            # APT verifies the binary package downloads against the freshly authenticated
            # index. Reinstall even already-current direct packages, refuse removals or
            # downgrades and never change the runner's configured repository list.
            execute(root_cmd+["-y","--no-remove","--no-install-recommends","--reinstall","install"]+
                    [r["package"]+"="+r["version"] for r in rows],timeout=360,capture=False)
            for r in rows:
                actual=installed(r["package"])
                require(actual==[r["version"],r["source"],r["version"],"installed"],"Installed package identity differs "+r["package"])
            require(execute(["getconf","GNU_LIBC_VERSION"]).strip()==lock["libc"],"Libc version family changed")
            require(execute(["/usr/bin/cc","-dumpmachine"]).strip().replace("_","-")==triplet,"Compiler target differs")
            result={"schema":1,"arch":a.arch,"dpkg_arch":dpkg_arch,"official_uri":uri,"release":lock["release"],
                    "lock_sha256":sha(LOCK),"source_revisions":lock["revisions"],"components":lock["components"][a.arch],"signed_indexes":indexes,
                    "keyring_sha256":sha(KEY),"packages":rows,"apt_authenticated":True,"reinstalled":True}
            a.out.write_text(json.dumps(result,sort_keys=True,indent=2)+"\n")
            print("NATIVE SECURITY PIN "+json.dumps(result,separators=(",",":")),flush=True)
        finally:
            # APT owns its partial/index/cache files. Delete only this isolated,
            # generated directory's children before TemporaryDirectory cleanup.
            execute(["sudo","-n","chown","-R",str(os.getuid())+":"+str(os.getgid()),root],capture=False)
if __name__=="__main__":main()
