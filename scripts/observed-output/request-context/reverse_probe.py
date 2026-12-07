#!/usr/bin/env python3
"""Independent reader for the LOCAL, expansive raw-body boundary probe.

Written from the frozen prefix grammar, before reading the proposed encoder.
No project parser/encoder imports, network, model, environment or header access.
The reader restores only fixture request bodies; it does not grade semantics.
"""
import argparse
from dataclasses import dataclass
import hashlib
import json
from pathlib import Path
import re
import sys

PREFIX = b'~hugr-boundary/1~'
MAX_BYTES = 4 * 1024 * 1024
MAX_NODES = 25_000
MAX_DEPTH = 64
MAX_PATCHES = 64
NUMBER = re.compile(rb'-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?')

class Refusal(ValueError):
    """A safe diagnostic without any source text or credentials."""

@dataclass
class Node:
    kind: str
    start: int
    end: int
    children: object = None

class Reader:
    def __init__(self, raw):
        if not isinstance(raw, bytes) or len(raw) > MAX_BYTES:
            raise Refusal('Input byte bound or unsupported input type')
        try:
            raw.decode('utf-8', 'strict')
        except UnicodeDecodeError:
            raise Refusal('Invalid UTF-8') from None
        self.raw, self.pos, self.nodes = raw, 0, 0

    def admit(self, depth):
        self.nodes += 1
        if depth > MAX_DEPTH or self.nodes > MAX_NODES:
            raise Refusal('JSON depth/node bound')

    def whitespace(self):
        while self.pos < len(self.raw) and self.raw[self.pos] in b' \t\r\n':
            self.pos += 1

    def string(self):
        start = self.pos
        if self.raw[self.pos:self.pos + 1] != b'"':
            raise Refusal('JSON string required')
        self.pos += 1
        while self.pos < len(self.raw):
            byte = self.raw[self.pos]
            self.pos += 1
            if byte == 34:
                return Node('string', start, self.pos)
            if byte < 32:
                raise Refusal('Unescaped JSON control')
            if byte != 92:
                continue
            if self.pos >= len(self.raw):
                raise Refusal('Incomplete JSON escape')
            escape = self.raw[self.pos]
            self.pos += 1
            if escape in b'"\\/bfnrt':
                continue
            if escape != 117:
                raise Refusal('Invalid JSON escape')
            digits = self.raw[self.pos:self.pos + 4]
            if len(digits) != 4 or any(c not in b'0123456789abcdefABCDEF' for c in digits):
                raise Refusal('Invalid Unicode escape')
            self.pos += 4
        raise Refusal('Incomplete JSON string')

    def decoded_string(self, node):
        # Only routing strings and member names are decoded. Evidence stays raw.
        return json.loads(self.raw[node.start:node.end].decode('utf-8'))

    def value(self, depth):
        self.admit(depth)
        self.whitespace()
        start = self.pos
        first = self.raw[start:start + 1]
        if first == b'"':
            return self.string()
        if first in (b'{', b'['):
            is_object = first == b'{'
            close = b'}' if is_object else b']'
            children = {} if is_object else []
            self.pos += 1
            self.whitespace()
            if self.raw[self.pos:self.pos + 1] == close:
                self.pos += 1
                return Node('object' if is_object else 'array', start, self.pos, children)
            while True:
                if is_object:
                    self.admit(depth + 1)
                    self.whitespace()
                    key = self.decoded_string(self.string())
                    if key in children:
                        raise Refusal('Duplicate decoded member name')
                    self.whitespace()
                    if self.raw[self.pos:self.pos + 1] != b':':
                        raise Refusal('Missing JSON colon')
                    self.pos += 1
                    children[key] = self.value(depth + 1)
                else:
                    children.append(self.value(depth + 1))
                self.whitespace()
                delimiter = self.raw[self.pos:self.pos + 1]
                self.pos += 1
                if delimiter == close:
                    return Node('object' if is_object else 'array', start, self.pos, children)
                if delimiter != b',':
                    raise Refusal('Missing JSON delimiter')
        for literal, kind in [(b'true', 'boolean'), (b'false', 'boolean'), (b'null', 'null')]:
            if self.raw.startswith(literal, self.pos):
                self.pos += len(literal)
                return Node(kind, start, self.pos)
        match = NUMBER.match(self.raw, self.pos)
        if match:
            self.pos = match.end()
            return Node('number', start, self.pos)
        raise Refusal('Invalid JSON value')

    def document(self):
        node = self.value(0)
        self.whitespace()
        if self.pos != len(self.raw):
            raise Refusal('Trailing data')
        return node

def restore_probe_body(raw):
    """Return (original bytes, removed spans); one raw prefix per tool/content.

    Scope: JSON object, messages array of objects with string role; every role
    tool has string content. Other members are opaque, retained exactly. This
    reader does not establish API-valid role combinations or tool-call pairing.
    """
    reader = Reader(raw)
    root = reader.document()
    if root.kind != 'object':
        raise Refusal('Request object required')
    messages = root.children.get('messages')
    if messages is None or messages.kind != 'array':
        raise Refusal('Messages array required')
    patches = []
    for index, message in enumerate(messages.children):
        if message.kind != 'object':
            raise Refusal('Message object required')
        role = message.children.get('role')
        if role is None or role.kind != 'string':
            raise Refusal('Message role string required')
        if reader.decoded_string(role) != 'tool':
            continue
        content = message.children.get('content')
        if content is None or content.kind != 'string':
            raise Refusal('Tool content string required')
        start, end = content.start + 1, content.start + 1 + len(PREFIX)
        if end >= content.end or raw[start:end] != PREFIX:
            raise Refusal('Exact raw probe prefix missing')
        if len(patches) >= MAX_PATCHES:
            raise Refusal('Patch count bound')
        patches.append({'messageIndex': index, 'startByte': start, 'endByte': end})
    chunks, previous = [], 0
    for patch in patches:
        assert previous <= patch['startByte'] < patch['endByte'] <= len(raw)
        chunks.append(raw[previous:patch['startByte']])
        previous = patch['endByte']
    chunks.append(raw[previous:])
    restored = b''.join(chunks)
    assert len(restored) == len(raw) - len(PREFIX) * len(patches)
    return restored, patches

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def bounded_file(path):
    with Path(path).open('rb') as source:
        raw = source.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise Refusal('Input byte bound')
    return raw

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--encoded', required=True)
    parser.add_argument('--encoded-sha256', required=True)
    parser.add_argument('--encoded-bytes', required=True, type=int)
    parser.add_argument('--original-sha256', required=True)
    parser.add_argument('--original-bytes', required=True, type=int)
    parser.add_argument('--expect-prefixes', required=True, type=int)
    parser.add_argument('--out', required=True)
    parser.add_argument('--receipt', required=True)
    args = parser.parse_args()
    if not all(re.fullmatch('[0-9a-f]{64}', v) for v in [args.encoded_sha256, args.original_sha256]):
        raise Refusal('Explicit SHA-256 pins required')
    if not all(0 <= n <= MAX_BYTES for n in [args.encoded_bytes, args.original_bytes]) or not 0 <= args.expect_prefixes <= MAX_PATCHES:
        raise Refusal('Expected count/size bound')
    raw = bounded_file(args.encoded)
    if digest(raw) != args.encoded_sha256 or len(raw) != args.encoded_bytes:
        raise Refusal('Encoded body pin mismatch')
    restored, patches = restore_probe_body(raw)
    if len(patches) != args.expect_prefixes:
        raise Refusal('Prefix count mismatch')
    if digest(restored) != args.original_sha256 or len(restored) != args.original_bytes:
        raise Refusal('Original body pin mismatch')
    receipt = {'schema': 'independent-local-boundary-prefix-reversal-1', 'pass': True,
        'encodedSHA256': digest(raw), 'encodedBytes': len(raw), 'originalSHA256': digest(restored),
        'originalBytes': len(restored), 'prefixesRemoved': len(patches), 'patches': patches,
        'oracleSHA256': digest(Path(__file__).read_bytes()), 'rawBodyByteExact': True,
        'newModelCalls': 0, 'networkCalls': 0, 'semanticAcceptance': None, 'savingsAcceptance': None,
        'scope': 'Owned local fixture bodies; original/wire pin provenance is the caller obligation.'}
    if Path(args.out).exists() or Path(args.receipt).exists():
        raise Refusal('Output already exists')
    with Path(args.out).open('xb') as target:
        target.write(restored)
    with Path(args.receipt).open('x') as target:
        target.write(json.dumps(receipt, indent=2) + '\n')
    print(json.dumps({'pass': True, 'prefixesRemoved': len(patches), 'rawBodyByteExact': True}))

if __name__ == '__main__':
    try:
        main()
    except (Refusal, OSError) as error:
        print(type(error).__name__ + ': ' + str(error), file=sys.stderr)
        raise SystemExit(1)
