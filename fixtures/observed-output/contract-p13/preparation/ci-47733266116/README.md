# First P13 qualification: retained preparation failure

GitHub Actions run `47733266116`, attempt 1, tested published source
`756a31acc59dd102f13332149b1ab4994ba685ea` and ended in failure. The original
artifact ZIP, complete job log (`job.zip`, member `job.txt`) and retrieved Actions
records are retained here. The log is compressed without changing its bytes,
including the original blank lines, whitespace and terminal escape sequences.
`verification.json` binds their bytes and records the archive inventory check.

The focused tests, typecheck, structure check, build, pinned installation and
launcher binding check passed. The synthetic fixture driver then rejected the
current-process interface list before reserving its fixture output or launching a
native workflow. The bootstrap receipt reports a fresh network namespace, only
`lo`, the original mount namespace, UID/GID 1001, no supplementary groups, zero
capabilities and `no_new_privs=1`. The driver compared that with
`readdir('/sys/class/net')`, which returned the host interface names. That view is
inconsistent with this network-only isolation mechanism. The subsequent verifier
failed because `qualification.json` had never been created; it is a secondary
failure, not a separate native result.

The kernel's [sysfs tagging documentation](https://docs.kernel.org/networking/sysfs-tagging.html)
explains that a mount retains its namespace tag and can expose another namespace's
devices. The [proc_pid_net manual](https://man7.org/linux/man-pages/man5/proc_pid_net.5.html)
documents that `/proc/self/net` exposes the network namespace of the calling
process. These support the diagnosis; the raw receipts above remain the evidence
for this specific failed run.

This is failed preparation evidence. It does not qualify the P13 source and is
not a completed or attempted real campaign. No native workflow or real-provider
inference started, no real credential was supplied, and live admission/execution
steps were skipped. No reported usage from P11 or P12 changes.

A prospective source correction must inspect the current process's network
namespace, retain the loopback-only and identity checks, and receive new
exact-source qualification and two independent reviews before real admission.
The failed source, ZIP, log and receipts above remain unchanged.
