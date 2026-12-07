"""Private-safe observations of rejected ps-PID writes, never a write oracle.

Collect both sides of execve: a PID's pre-exec writes need not come from ps.
Only fixed labels, counts, numeric identities and hashes leave the trace. Buffer
hashes below 32 bytes are omitted; longer hashes remain fingerprints, not a
confidentiality guarantee. Malformed records remain unqualified.
"""
import hashlib
import json
import re

from docker_ps_trace import HEX, decode
from gh_actions_admission_diagnostic import _descriptor

SHA = lambda value: hashlib.sha256(value).hexdigest()
MAX_RECORDS, MAX_BUFFER = 64, 1024 * 1024
MIN_HASHED_BUFFER = 32
ERRORS = {"EAGAIN", "EWOULDBLOCK", "EINTR", "ERESTARTSYS", "EBADF", "EPIPE", "EIO", "ENOSPC", "EINVAL", "EFAULT"}


def _sink_class(value):
    if re.fullmatch(rb"pipe:\[[0-9]+\]", value):
        return "pipe"
    if re.fullmatch(rb"socket:\[[0-9]+\]", value):
        return "socket"
    for prefix, name in ((b"UNIX-STREAM:[", "unix_stream_socket"), (b"UNIX-DGRAM:[", "unix_datagram_socket"),
                         (b"TCP:[", "tcp_socket"), (b"UDP:[", "udp_socket")):
        if value.startswith(prefix) and value.endswith(b"]"):
            return name
    if re.fullmatch(rb"/dev/pts/[0-9]+", value):
        return "pty_slave"
    return ("controlling_tty" if value == b"/dev/tty" else "dev_null" if value == b"/dev/null" else
            "anonymous_inode" if value.startswith(b"anon_inode:") else "proc_file" if value.startswith(b"/proc/") else
            "file_path" if value.startswith(b"/") else "other")


def _descriptor_and_body(body, row):
    start = re.match(r"(writev?)\(([0-9]{1,10})(?![0-9])", body)
    if start is None:
        row["descriptorStatus"] = "unparsed"
        return None
    row["fd"] = int(start[2])
    tail = body[start.end():]
    if tail.startswith(", "):
        row.update(descriptorStatus="absent", sinkClass="unattributed")
        return body
    # A descriptor can contain a peer arrow. Its closing delimiter is >, rather
    # than the first > alone. This decoder reports shapes; it authorizes none.
    descriptor = re.match(r"<(.*?)>, (.*)$", tail)
    if descriptor is None:
        row["descriptorStatus"] = "unparsed"
        return None
    rendered = descriptor[1]
    row["descriptorRenderingSHA256"] = SHA(rendered.encode())
    row["descriptorHasPeerArrow"] = "->" in rendered
    try:
        value = _descriptor(rendered)
        row.update(descriptorStatus="decoded", sinkClass=_sink_class(value), sinkSHA256=SHA(value), sinkBytes=len(value))
    except Exception:
        row["descriptorStatus"] = "undecodable"
    return start[0] + ", " + descriptor[2]


def _return(body):
    found = re.search(r"\)\s+= (-?[0-9]{1,20}|\?)(?: ([A-Z0-9_]+) \([^\n]*\))?$", body)
    if found is None:
        return {"status": "unparsed"}
    code = int(found[1]) if found[1] != "?" else None
    error = found[2]
    numeric = code is not None and ((code >= 0 and error is None) or (code == -1 and error is not None))
    return {"status": "numeric" if numeric else "contradictory" if code is not None else
                       "internal_restart" if error == "ERESTARTSYS" else "unknown",
            "value": code, "errorClass": error if error in ERRORS else "other" if error else None}


def _buffer(body, operation, result):
    simple = re.fullmatch(r'write\([0-9]+, "(' + HEX + r')", ([0-9]+)\)\s+= .*', body)
    vector = re.fullmatch(r"writev\([0-9]+, \[(.*)\], ([0-9]+)\)\s+= .*", body)
    payload, complete = None, False
    if simple:
        metadata = {"shape": "write_hex", "requestedBytes": int(simple[2])}
        if len(simple[1]) <= 4 * MAX_BUFFER:
            payload = decode(simple[1])
            complete = len(payload) == int(simple[2])
    elif vector:
        metadata = {"shape": "writev_iovecs", "declaredVectors": int(vector[2])}
        parts = list(re.finditer(r'\{iov_base="(' + HEX + r')", iov_len=([0-9]+)\}', vector[1]))
        metadata["capturedVectors"] = len(parts)
        if ", ".join(part[0] for part in parts) == vector[1]:
            metadata["requestedBytes"] = sum(int(part[2]) for part in parts)
            if sum(len(part[1]) for part in parts) <= 4 * MAX_BUFFER:
                buffers = [decode(part[1]) for part in parts]
                payload = b"".join(buffers)
                complete = len(parts) == int(vector[2]) and all(len(value) == int(part[2]) for value, part in zip(buffers, parts))
    else:
        prefix = re.match(r"writev?\([0-9]+, (0x[0-9a-f]+|NULL)", body)
        metadata = {"shape": operation + "_address" if prefix and prefix[1] != "NULL" else
                    operation + "_null" if prefix else "unparsed"}
    metadata["completeBufferFraming"] = complete
    if payload is not None:
        metadata["capturedBytes"] = len(payload)
        if len(payload) >= MIN_HASHED_BUFFER:
            metadata["capturedBufferSHA256"] = SHA(payload)
        else:
            metadata["capturedBufferHashOmitted"] = True
        accepted = result.get("value")
        if complete and result.get("status") == "numeric" and type(accepted) is int and 0 <= accepted <= len(payload):
            metadata["acceptedBytes"] = accepted
            if accepted >= MIN_HASHED_BUFFER:
                metadata["acceptedBufferSHA256"] = SHA(payload[:accepted])
            else:
                metadata["acceptedBufferHashOmitted"] = True
        elif type(accepted) is int and accepted > len(payload):
            metadata["returnExceedsCapturedBytes"] = True
    return metadata


def _write_record(event, ps, birth, end, rejected):
    body = event["body"]
    operation = "writev" if body.startswith("writev(") else "write"
    row = {"pid": event["pid"], "recordIndex": event["index"], "operation": operation,
           "afterPsExecNs": event["time"] - ps["time"], "afterBirthNs": event["time"] - birth["time"],
           "imagePhase": "before_ps_exec" if event["time"] < ps["time"] else "at_or_after_ps_exec",
           "afterPsExit": end is not None and event["time"] > end["time"], "rejectedRecord": event == rejected,
           "syscallRecordBytes": len(body.encode())}
    try:
        plain = _descriptor_and_body(body, row)
        row["return"] = _return(body)
        row["buffer"] = _buffer(plain, operation, row["return"]) if plain is not None else {"shape": "unparsed"}
    except Exception:
        row["decodingStatus"] = "partial"
    # Hashing the enclosing syscall would expose the same short payload through
    # a known wrapper. Require a decoded buffer above the threshold here too.
    if row.get("buffer", {}).get("capturedBytes", 0) >= MIN_HASHED_BUFFER:
        row["syscallRecordSHA256"] = SHA(body.encode())
    else:
        row["syscallRecordHashOmitted"] = True
    return row


def _auxiliary_observations(auxiliary):
    result = {"qualification": False, "scope": "auxiliary_subproof_completed_before_later_ps_write_rejection"}
    for key in ("dispatcherZeroIoChildren", "nativeZeroIoVforkChildren"):
        if type(auxiliary.get(key)) is int and 0 <= auxiliary[key] <= 1:
            result[key] = auxiliary[key]
    source = auxiliary.get("infocmp")
    if source is None:
        result["infocmp"] = None
        return result
    public = {"qualification": False}
    if isinstance(source, dict):
        for key in ("pid", "exitCode", "stdoutBytes", "terminalWrites", "stderrWrites"):
            if type(source.get(key)) is int and 0 <= source[key] < 2**32:
                public[key] = source[key]
        for key in ("pipeIdentitySHA256", "executableSHA256"):
            if isinstance(source.get(key), str) and re.fullmatch(r"[a-f0-9]{64}", source[key]):
                public[key] = source[key]
        if isinstance(source.get("stdoutSHA256"), str) and re.fullmatch(r"[a-f0-9]{64}", source["stdoutSHA256"]):
            if public.get("stdoutBytes", 0) >= MIN_HASHED_BUFFER:
                public["stdoutSHA256"] = source["stdoutSHA256"]
            else:
                public["stdoutHashOmitted"] = True
        for key in ("nativeReadByteExact", "nativeReadEOF", "executableBeforeAfterEqual"):
            if type(source.get(key)) is bool:
                public[key] = source[key]
        readers = source.get("nativeReaders")
        if isinstance(readers, list) and len(readers) <= 64 and all(type(pid) is int and 0 < pid < 2**32 for pid in readers):
            public["nativeReaders"] = readers
    result["infocmp"] = public
    return result


def foreground_probe_write_diagnostic(observed, ps, birth, end, auxiliary, rejected):
    result = {"version": 1, "kind": "foreground_probe_write_rejection", "qualification": False,
              "compact": False, "modelVisible": False, "rawUploaded": False, "status": "partial",
              "payloadHashMinimumBytes": MIN_HASHED_BUFFER,
              "scope": "all_write_and_writev_records_for_the_ps_PID_in_the_complete_supplied_trace",
              "ordering": "strace_syscall_entry_records_not_physical_delivery", "writes": []}
    try:
        writes = [event for event in observed if event["pid"] == ps["pid"] and event["body"].startswith(("write(", "writev("))]
        result.update(psPid=ps["pid"], totalWrites=len(writes),
                      beforePsExecWrites=sum(event["time"] < ps["time"] for event in writes),
                      atOrAfterPsExecWrites=sum(event["time"] >= ps["time"] for event in writes),
                      afterPsExitWrites=sum(end is not None and event["time"] > end["time"] for event in writes))
        selected = writes[:MAX_RECORDS]
        if rejected in writes and rejected not in selected:
            selected[-1] = rejected
        result["writes"] = [_write_record(event, ps, birth, end, rejected) for event in selected]
        result["omittedWriteRecords"] = len(writes) - len(selected)
        result["verifiedAuxiliaryObservations"] = _auxiliary_observations(auxiliary)
        result["status"] = "observed" if not result["omittedWriteRecords"] else "bounded_partial"
    except Exception:
        pass
    if len(json.dumps(result).encode()) > 128 * 1024:
        return {"version": 1, "kind": "foreground_probe_write_rejection", "qualification": False,
                "compact": False, "modelVisible": False, "rawUploaded": False, "status": "over_bound"}
    return result
