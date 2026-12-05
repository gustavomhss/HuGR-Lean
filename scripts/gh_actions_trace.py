"""Independent same-invocation oracle from unmodified native processes' syscalls.

Raw strace files must remain in a private temporary directory. A compact gh route
is checked against Ruby's reads from its PTY master, including stderr and pager
bytes. Passthrough is checked against the native gh process family's terminal
writes. Unknown, truncated, incomplete, or ambiguous trace shapes fail the proof.
"""
from pathlib import Path
import re

from docker_ps_trace import HEX, decode, events, executable, output_write


class NativeWriteTraceError(AssertionError):
    def __init__(self, diagnostic):
        super().__init__("unrecognized or truncated native terminal write")
        self.diagnostic = diagnostic


def _write_diagnostic(plain, error, pid):
    strings = re.compile(r'"((?:\\.|[^"\\])*)"')
    lengths = []
    def redacted(match):
        encoded = match[1]
        size = len(decode(encoded)) if re.fullmatch(HEX, encoded) else None
        lengths.append(size)
        return '"<hex:' + str(size) + 'bytes>"' if size is not None else '"<unverified:' + str(len(encoded)) + 'chars>"'
    shape = strings.sub(redacted, plain)
    result = re.search(r"\)\s+=\s+(\S+)", shape)
    simple = re.match(r'write\(\d+, "<[^>]+>", (\d+)\)', shape)
    vectors = re.findall(r"iov_len=(\d+)", shape)
    first = error.args[0] if error.args else None
    reason = first[0] if isinstance(first, tuple) and first else first
    return {"pid": pid, "shape": shape[:1024], "quotedDecodedLengths": lengths,
            "requestedBytes": int(simple[1]) if simple else sum(map(int, vectors)) if vectors else None,
            "writtenBytes": int(result[1]) if result and re.fullmatch(r"-?\d+", result[1]) else None,
            "returnToken": result[1] if result else None,
            "decoderReason": reason if isinstance(reason, str) and len(reason) < 100 else "native write framing rejected"}


def trace_diagnostics(prefix):
    """Counts only: never put a syscall payload or environment/configuration read in artifacts."""
    counts, pending, files, unfinished, resumed = {}, [], 0, 0, 0
    descriptor_classes, terminal_paths = {}, set()
    for file in prefix.parent.glob(prefix.name + ".[0-9]*"):
        files += 1
        outstanding = None
        with file.open() as lines:
            for line in lines:
                match = re.match(r"\d+\.\d+ ([a-z0-9_]+)\(", line)
                if match:
                    operation = match[1]
                    counts[operation] = counts.get(operation, 0) + 1
                    annotated = re.match(r"\d+\.\d+ (?:read|writev?)\(\d+<([^>]+)>", line)
                    if annotated:
                        rendered = annotated[1]
                        path = _descriptor_path(rendered)
                        encoding = "hex" if re.fullmatch(HEX, rendered) else "literal"
                        known = path in ("/dev/ptmx", "/dev/pts/ptmx", "/dev/tty") or bool(re.fullmatch(r"/dev/pts/\d+", path))
                        key = encoding + ("-terminal" if known else "-other")
                        descriptor_classes[key] = descriptor_classes.get(key, 0) + 1
                        if known:
                            terminal_paths.add(path)
                    if "<unfinished ...>" in line:
                        unfinished += 1
                        master = _fd(line.split(" ", 1)[1], "read")
                        fd_class = "PTY-master" if master and master[1] in ("/dev/ptmx", "/dev/pts/ptmx") else "other"
                        outstanding = {"pid": int(file.name.rsplit(".", 1)[1]), "operation": operation, "fdClass": fd_class}
                if re.match(r"\d+\.\d+ <\.\.\. [a-z0-9_]+ resumed>", line):
                    resumed += 1
                    outstanding = None
        if outstanding:
            pending.append(outstanding)
    return {"traceFiles": files, "operations": counts, "unfinishedCalls": unfinished,
            "resumedCalls": resumed, "pendingAtEOF": pending, "descriptorEncodingClasses": descriptor_classes,
            "qualifiedTerminalPaths": sorted(terminal_paths)}


def _descriptor_path(rendered):
    """-xx also hex-encodes -y descriptor paths; decode only exact known terminal paths."""
    if rendered and re.fullmatch(HEX, rendered):
        data = decode(rendered)
        if data in (b"/dev/ptmx", b"/dev/pts/ptmx", b"/dev/tty") or re.fullmatch(rb"/dev/pts/\d+", data):
            return data.decode("ascii")
    return rendered


def _fd(body, operation):
    found = re.match(operation + r"\((\d+)<([^>]+)>,", body)
    return (int(found[1]), _descriptor_path(found[2])) if found else None


def _terminal_write(body):
    restart = re.fullmatch(r"(writev?\(.*\))\s+= \? ERESTARTSYS \(To be restarted if SA_RESTART is set\)", body)
    if restart:
        # Linux tty writes return a positive count if any byte was transferred.
        # This exact internal restart result contributes zero bytes; a later retry
        # is its own observed syscall. Validate the entire buffer/iovec framing.
        # https://man7.org/linux/man-pages/man2/write.2.html (NOTES, interrupted writes)
        return output_write(restart[1] + " = 0"), True
    return output_write(body), False


def inspect_trace(prefix, native, terminal_device):
    observed = events(prefix)
    launches = [(event, executable(event)) for event in observed if event["body"].startswith("execve(")]
    launches = [(event, launch) for event, launch in launches if launch is not None]
    native_launches = [(event, launch) for event, launch in launches if Path(launch[0].decode()).resolve() == native.resolve()]
    assert len(native_launches) == 1, ("native gh execution count", len(native_launches))
    begin, launch = native_launches[0]
    brokers = [(event, entry) for event, entry in launches
               if entry[0] == b"/usr/bin/ruby" and any(b"class LeanTerminalDocument" in arg and b"PTY.open" in arg for arg in entry[1])]
    assert len(brokers) <= 1, ("ambiguous document brokers", len(brokers))
    result = {"nativePid": begin["pid"], "nativeArgv": [arg.decode("utf-8") for arg in launch[1]],
              "nativeExecutions": 1, "brokerStream": None, "terminalSource": None}
    if brokers:
        broker, _ = brokers[0]
        chunks, master_fds, complete, restarted_reads = [], set(), False, 0
        for event in observed:
            if event["pid"] != broker["pid"] or event["time"] < broker["time"]:
                continue
            body = event["body"]
            fd = _fd(body, "read")
            if not fd or fd[1] not in ("/dev/ptmx", "/dev/pts/ptmx"):
                continue
            master_fds.add(fd)
            assert len(master_fds) == 1, "multiple PTY masters in document broker"
            match = re.fullmatch(r'read\(\d+<[^>]+>, "(' + HEX + r')", (\d+)\)\s+= (\d+)', body)
            if match:
                payload, requested, received = decode(match[1]), int(match[2]), int(match[3])
                assert len(payload) == received <= requested, "truncated broker master read"
                if requested == 0:
                    continue  # A zero-byte read does not establish EOF.
                assert not complete or received == 0, "PTY bytes arrived after EOF"
                chunks.append(payload)
                if received == 0:
                    complete = True
                continue
            if re.fullmatch(r"read\(\d+<[^>]+>, .*, \d+\)\s+= -1 EIO \(.*\)", body):
                complete = True
                continue
            if re.fullmatch(r'read\(\d+<[^>]+>, (?:0x[0-9a-f]+|NULL|"' + HEX + r'"), [1-9]\d*\)\s+= \? ERESTARTSYS \(To be restarted if SA_RESTART is set\)', body):
                restarted_reads += 1
                continue
            if re.fullmatch(r"read\(\d+<[^>]+>, .*, \d+\)\s+= -1 (?:EAGAIN|EINTR|ERESTARTSYS) \(.*\)", body):
                continue
            raise AssertionError("unrecognized broker PTY read framing")
        assert chunks and complete, ("incomplete broker PTY oracle", len(chunks), complete)
        result.update({"brokerStream": b"".join(chunks), "brokerPid": broker["pid"],
                       "brokerMaster": next(iter(master_fds))[1], "brokerReadCalls": len(chunks), "brokerEOF": complete,
                       "restartedMasterReads": restarted_reads})
        return result

    # Unsupported commands retain their native path. Attribute every terminal write
    # to gh or its actual descendants (Go threads and its pager), with exact exec/clone evidence.
    family, writes, terminal_fds, restarted_writes = {begin["pid"]}, [], set(), 0
    for event in observed:
        if event["pid"] not in family or event["time"] < begin["time"]:
            continue
        body = event["body"]
        if body.startswith(("clone(", "clone3(")):
            child = re.search(r"\)\s+= (\d+)$", body)
            if child:
                family.add(int(child[1]))
        fd = _fd(body, r"writev?")
        if not fd or not re.fullmatch(r"/dev/pts/\d+", fd[1]):
            continue
        if terminal_device is not None and fd[1] != terminal_device:
            continue
        terminal_fds.add(fd[1])
        assert len(terminal_fds) == 1, "multiple terminal sinks for native gh"
        plain = re.sub(r"^(writev?\(\d+)<[^>]+>", r"\1", body)
        try:
            write, restarted = _terminal_write(plain)
        except AssertionError as error:
            raise NativeWriteTraceError(_write_diagnostic(plain, error, event["pid"])) from None
        assert write is not None
        restarted_writes += int(restarted)
        if write[1]:
            writes.append(write[1])
    result.update({"terminalSource": b"".join(writes), "terminalWriteCalls": len(writes),
                   "nativeFamily": sorted(family), "terminalDevice": next(iter(terminal_fds), None),
                   "restartedTerminalWrites": restarted_writes})
    return result


def self_test():
    import tempfile
    def quoted(value):
        return '"' + "".join("\\x%02x" % byte for byte in value) + '"'
    gh = Path("/controlled/gh")
    native_exec = f'execve({quoted(str(gh).encode())}, [{quoted(b"gh")}, {quoted(b"run")}], 0x0 /* 3 vars */) = 0'
    ruby_exec = f'execve({quoted(b"/usr/bin/ruby")}, [{quoted(b"ruby")}, {quoted(b"class LeanTerminalDocument; PTY.open")}], 0x0 /* 3 vars */) = 0'
    prefix_bytes, body_bytes = b"\x1b[?25l\r", "job\tUNKNOWN STEP\tcafé\n".encode()
    with tempfile.TemporaryDirectory(prefix="lean-gh-trace-oracle-") as temporary:
        prefix = Path(temporary) / "trace"
        native_file, ruby_file = Path(str(prefix) + ".201"), Path(str(prefix) + ".200")
        native_file.write_text("1.000002 " + native_exec + "\n")
        ruby_file.write_text("1.000001 " + ruby_exec + "\n" +
                            f'1.000003 read(6</dev/pts/ptmx>, {quoted(prefix_bytes)}, 16384) = {len(prefix_bytes)}\n' +
                            f'1.000004 read(6</dev/pts/ptmx>, {quoted(body_bytes)}, 16384) = {len(body_bytes)}\n' +
                            '1.000005 read(6</dev/pts/ptmx>, 0x1234, 16384) = -1 EIO (Input/output error)\n')
        proof = inspect_trace(prefix, gh, "/dev/pts/3")
        assert proof["brokerStream"] == prefix_bytes + body_bytes and proof["brokerReadCalls"] == 2
        correct = ruby_file.read_text()
        ruby_file.write_text(correct.replace('read(6</dev/pts/ptmx>, 0x1234, 16384) = -1 EIO (Input/output error)',
                                            'read(6</dev/pts/ptmx>, "", 0) = 0'))
        try:
            inspect_trace(prefix, gh, "/dev/pts/3")
            raise AssertionError("zero-length read authorized EOF")
        except AssertionError as error:
            assert error.args[0][0] == "incomplete broker PTY oracle"
        ruby_file.write_text(correct.replace("/dev/pts/ptmx", quoted(b"/dev/pts/ptmx")[1:-1]))
        proof = inspect_trace(prefix, gh, "/dev/pts/3")
        assert proof["brokerStream"] == prefix_bytes + body_bytes and proof["brokerMaster"] == "/dev/pts/ptmx"
        ruby_file.write_text(correct.replace("= 7\n", "= 8\n"))
        try:
            inspect_trace(prefix, gh, "/dev/pts/3")
            raise AssertionError("truncated master read was accepted")
        except AssertionError as error:
            assert str(error) == "truncated broker master read"
        ruby_file.unlink()
        native_file.write_text("1.000002 " + native_exec + "\n" +
                              '1.000003 clone(child_stack=NULL, flags=CLONE_THREAD) = 202\n' +
                              f'1.000004 write(2</dev/pts/3>, {quoted(prefix_bytes)}, {len(prefix_bytes)}) = {len(prefix_bytes)}\n')
        Path(str(prefix) + ".202").write_text(f'1.000005 write(1</dev/pts/3>, {quoted(body_bytes)}, {len(body_bytes)}) = {len(body_bytes)}\n')
        proof = inspect_trace(prefix, gh, "/dev/pts/3")
        assert proof["terminalSource"] == prefix_bytes + body_bytes and proof["nativeFamily"] == [201, 202]
        for file in prefix.parent.glob(prefix.name + ".[0-9]*"):
            file.write_text(file.read_text().replace("/dev/pts/3", quoted(b"/dev/pts/3")[1:-1]))
        proof = inspect_trace(prefix, gh, "/dev/pts/3")
        assert proof["terminalSource"] == prefix_bytes + body_bytes and proof["nativeFamily"] == [201, 202]
        assert trace_diagnostics(prefix)["descriptorEncodingClasses"] == {"hex-terminal": 2}
        assert _descriptor_path(r"\x2fdev/pts/3") != "/dev/pts/3"
        restarted = f'write(2, {quoted(prefix_bytes)}, {len(prefix_bytes)}) = ? ERESTARTSYS (To be restarted if SA_RESTART is set)'
        write, was_restarted = _terminal_write(restarted)
        assert write == (2, b"") and was_restarted
        partial = f'write(2, {quoted(prefix_bytes)}, {len(prefix_bytes)}) = 3'
        assert _terminal_write(partial) == ((2, prefix_bytes[:3]), False)
        for unknown in ("EINTR", "ERESTARTNOHAND", "UNKNOWN"):
            try:
                _terminal_write(restarted.replace("ERESTARTSYS", unknown))
                raise AssertionError("unknown restart result was accepted")
            except AssertionError as error:
                assert error.args[0][0] == "Unknown or truncated native write"
        native_file.write_text(native_file.read_text().replace('1.000004 write(',
            '1.0000035 ' + restarted.replace('write(2,', 'write(2<' + quoted(b"/dev/pts/3")[1:-1] + '>,') + '\n1.000004 write('))
        proof = inspect_trace(prefix, gh, "/dev/pts/3")
        assert proof["terminalSource"] == prefix_bytes + body_bytes and proof["restartedTerminalWrites"] == 1
        try:
            output_write(restarted)
            raise AssertionError("unknown write return was accepted")
        except AssertionError as error:
            diagnostic = _write_diagnostic(restarted, error, 201)
            assert diagnostic["returnToken"] == "?" and diagnostic["quotedDecodedLengths"] == [len(prefix_bytes)]
            assert "\\x" not in diagnostic["shape"]
    print("same-invocation PTY oracle: literal/hex descriptors, exact bytes, restart+retry once, positive partial counts, unknown/truncated rejection PASS")


if __name__ == "__main__":
    self_test()
