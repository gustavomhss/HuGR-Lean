"""Observe libuv's child-local signal-lock seed before the bound ps exec.

Source inspected, not copied: nodejs/node 1073ab06c8f80b6d7c995a1362502767cf498c0b
(v22.17.1, libuv 1.51.0), deps/uv/src/unix/{signal,pipe,process}.c.
pthread_atfork registers signal reinit in the child: close its old lock pipe,
pipe2(O_CLOEXEC), write the one-byte source sentinel, then prepare/exec ps.
There is no required parent reader or parent handshake for this fresh lock.
The proof concerns the declared captured process tree, not every host process.
"""
import re

from docker_ps_trace import HEX, decode
from gh_actions_admission_diagnostic import _descriptor
from gh_actions_codex_proof import SHA, ProofError, check, clone_pid_mapping

PS_SETUP_SYSCALLS = ("pipe", "pipe2", "fcntl", "dup", "dup2", "dup3", "close", "close_range", "ioctl",
                     "open", "openat", "openat2", "creat", "sendmsg", "sendmmsg")
FD_METADATA = tuple(name + "(" for name in PS_SETUP_SYSCALLS if name not in ("sendmsg", "sendmmsg"))
FD = r"([0-9]+)(?:<[^>]*>)?"
ERROR = r"-1 [A-Z][A-Z0-9_]* \([^\n]*\)"


def original_auxiliary_events(observed):
    """Keep the earlier auxiliary proof's explicit syscall subset.

    Extra FD observations qualify the ps setup only. Original exec/read/write/
    clone/exit records are never removed. Newly captured sendmsg/sendmmsg are
    data operations, so the auxiliary proof still sees and rejects them.
    """
    return [event for event in observed if not event["body"].startswith(FD_METADATA)]


def _pipe_references(body):
    pipes = set()
    for rendered in re.findall(r"[0-9]+<([^>]+)>", body):
        try:
            value = _descriptor(rendered)
        except Exception:
            continue
        if re.fullmatch(rb"pipe:\[[0-9]+\]", value):
            pipes.add(value)
    return pipes


def _first_fd(body, operation):
    match = re.match(operation + r"\(" + FD + r"(?:,|\))", body)
    check(match is not None, "foreground runtime setup has an undecodable FD operation")
    return int(match[1])


def _return_fd(result):
    match = re.fullmatch(r"([0-9]+)(?:<[^>]*>)?", result)
    if match:
        return int(match[1])
    check(re.fullmatch(ERROR, result), "foreground runtime FD result is unknown or contradictory")
    return None


def _seed_candidate(event):
    match = re.fullmatch(r'write\(([0-9]+)<([^>]+)>, "\\x[0-9a-fA-F]{2}", 1\)\s+= 1', event["body"])
    return bool(match and int(match[1]) > 2 and _pipe_references(event["body"]))


def _fcntl(body, protected):
    call = re.fullmatch(r"fcntl\(" + FD + r", (F_[A-Z0-9_]+)(?:, ([^\n)]*))?\)\s+= ([^\n]+)", body)
    check(call is not None, "foreground runtime fcntl framing is unknown")
    source, command, argument, result = int(call[1]), call[2], call[3], call[4]
    if command in ("F_DUPFD", "F_DUPFD_CLOEXEC"):
        check(argument is not None and re.fullmatch(r"[0-9]+", argument), "foreground runtime duplication bound is unknown")
        returned = _return_fd(result)
        check(returned not in protected and (returned is None or returned >= int(argument) and returned != source),
              "foreground runtime alias replaced a pipe endpoint or contradicts its bound")
        return
    if command == "F_GETFD":
        valid_arguments, success = argument is None, r"(?:0|1 \(flags FD_CLOEXEC\))"
    elif command == "F_GETFL":
        valid_arguments, success = argument is None, r"0x[0-9a-f]+ \(flags O_[A-Z0-9_]+(?:\|O_[A-Z0-9_]+)*\)"
    elif command == "F_SETFD":
        valid_arguments, success = argument in ("0", "FD_CLOEXEC"), "0"
    elif command == "F_SETFL":
        valid_arguments = argument is not None and re.fullmatch(r"(?:0|O_[A-Z0-9_]+)(?:\|O_[A-Z0-9_]+)*", argument)
        success = "0"
    else:
        raise ProofError("foreground runtime fcntl operation is unsupported")
    check(valid_arguments and re.fullmatch("(?:" + success + "|" + ERROR + ")", result),
          "foreground runtime fcntl result is unknown or contradictory")


def _other_fd_operation(event, protected):
    """Only non-output setup operations, never touching the fresh lock ends."""
    body = event["body"]
    operation = body.split("(", 1)[0]
    if operation == "close":
        check(_first_fd(body, "close") not in protected, "foreground runtime pipe endpoint was closed before exec")
        check(re.fullmatch(r"close\(" + FD + r"\)\s+= (?:0|-1 [A-Z0-9_]+ \([^\n]*\))", body),
              "foreground runtime close result is unrecognized")
        return
    if operation in ("dup", "dup2", "dup3", "fcntl"):
        source = _first_fd(body, operation)
        check(source not in protected, "foreground runtime pipe endpoint was aliased or modified")
        if operation == "fcntl":
            _fcntl(body, protected)
            return
        tail = "" if operation == "dup" else r", " + FD + (r", (?:0|O_CLOEXEC)" if operation == "dup3" else "")
        call = re.fullmatch(operation + r"\(" + FD + tail + r"\)\s+= ([^\n]+)", body)
        check(call is not None, "foreground runtime duplication framing is unknown")
        target = int(call[2]) if operation != "dup" else None
        check(target not in protected, "foreground runtime pipe endpoint was replaced")
        returned = _return_fd(call[2] if operation == "dup" else call[3])
        check(returned not in protected and (returned is None or
              (returned == target if target is not None else returned != source)),
              "foreground runtime alias replaced a pipe endpoint or contradicts its destination")
        return
    if operation in ("open", "openat"):
        prefix = r"open\(" if operation == "open" else r"openat\(AT_FDCWD, "
        opened = re.fullmatch(prefix + r'"(' + HEX + r')", (O_RDONLY|O_RDWR)\)\s+= ([012])<([^>]+)>', body)
        check(opened is not None and decode(opened[1]) == b"/dev/null" and _descriptor(opened[4]) == b"/dev/null",
              "foreground runtime setup opened an unsupported file or descriptor")
        return
    # No reads, extra writes, socket FD passing, ioctl, close_range, further pipe
    # creation, child creation, signals or failed exec attempts fit this protocol.
    raise ProofError("foreground runtime setup has an unsupported operation before ps exec")


def foreground_pipe_setup_proof(observed, ps, birth, collector):
    """Return only individually validated pre-exec write records to the caller."""
    writes = [event for event in observed if event["pid"] == ps["pid"] and event["time"] < ps["time"] and
              event["body"].startswith(("write(", "writev("))]
    # This additional proof applies only to a narrow one-byte pipe candidate.
    # Every other write still reaches the original ps output guard unchanged.
    candidates = [event for event in writes if _seed_candidate(event)]
    if not candidates:
        return [], {"preExecWrites": len(writes), "sourceProtocolObserved": False}
    check(len(writes) == 1, "foreground runtime setup has additional pre-exec writes")
    mapping = clone_pid_mapping(birth["body"])
    check(mapping is not None and mapping[1] == ps["pid"] and birth["pid"] == collector["pid"] and
          collector["time"] < birth["time"] < ps["time"] and
          not any(flag in birth["body"] for flag in ("CLONE_THREAD", "CLONE_NEWPID", "CLONE_VM", "CLONE_FILES")),
          "foreground runtime setup is not the bound Node fork child")
    before = [event for event in observed if event["pid"] == ps["pid"] and event["time"] < ps["time"]]
    check(before and all(event["time"] >= birth["time"] for event in before),
          "foreground runtime setup predates the bound child birth")
    pipes = [event for event in before if event["body"].startswith("pipe2(")]
    check(len(pipes) == 1, "foreground runtime setup lacks exactly one fresh pipe2")
    created = pipes[0]
    frame = re.fullmatch(r"pipe2\(\[([0-9]+)<([^>]+)>, ([0-9]+)<([^>]+)>\], O_CLOEXEC\)\s+= 0", created["body"])
    check(frame is not None, "foreground runtime pipe lacks complete O_CLOEXEC creation evidence")
    read_fd, write_fd = int(frame[1]), int(frame[3])
    sink, other = _descriptor(frame[2]), _descriptor(frame[4])
    check(read_fd > 2 and write_fd > 2 and read_fd != write_fd and sink == other and
          re.fullmatch(rb"pipe:\[[0-9]+\]", sink), "foreground runtime pipe endpoints are not one private pipe")
    wrote = writes[0]
    call = re.fullmatch(r'write\(([0-9]+)<([^>]+)>, "(' + HEX + r')", 1\)\s+= 1', wrote["body"])
    check(call is not None and int(call[1]) == write_fd and _descriptor(call[2]) == sink and decode(call[3]) == bytes([42]),
          "foreground runtime pipe seed differs from the pinned source protocol")
    order = lambda event: (event["time"], event["index"])
    check(order(created) < order(wrote) < order(ps), "foreground runtime pipe lifecycle is out of order")
    for event in observed:
        if event in (created, wrote):
            continue
        check(sink not in _pipe_references(event["body"]),
              "foreground runtime pipe has another observed user or reused identity")
    for event in before:
        if event in (created, wrote):
            continue
        protected = {read_fd, write_fd} if order(event) > order(created) else set()
        _other_fd_operation(event, protected)
    return [wrote], {"preExecWrites": 1, "sourceProtocolObserved": True,
        "source": "nodejs/node@1073ab06c8f80b6d7c995a1362502767cf498c0b:libuv_signal_child_reinit",
        "pipe2CloseOnExec": True, "closeOnExecPreservedUntilPsExec": True, "sourceSentinelMatchedPrivately": True,
        "readEndFd": read_fd, "writeEndFd": write_fd, "pipeIdentitySHA256": SHA(sink),
        "parentHandshakeClaimed": False, "parentReaderRequired": False,
        "scope": "complete_declared_syscalls_in_captured_process_tree_not_global_host_FD_exclusivity"}
