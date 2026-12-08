# First 0.174.0 rewrite fixture failure and repair

Run 47984056534/1 failed before any marker case completed. Downloaded
artifact 16133443049: 444 bytes, SHA-256
1fd999636865b5bd92795328c5c1dafeb243a09a956c3fc310805b7043453b0f,
valid CRC and sole receipt. The extracted native binary hash was
3ad531ae35b6619a9a6545d8d337aefb6efe9a63c7595da813a2c1e837944c1f.
The prior receipt recorded only "scripted native command conversation
incomplete", with zero cases. No evidence of a hook or trust failure yet.

New version-only fixture retains bounded per-case transport, protocol and
host event/error categories, never uploads raw output or request bodies.
It recognizes an exact advertised native function in a flat or namespaced
catalog, verifies the returned call namespace, and keeps the strict receiver
identity/byte oracle. The old 0.118.0 fixtures and qualification are unchanged.
Use inherit=all constrained by the same explicit tool environment allowlist
(rather than none, which cannot inherit PATH/HOME), never add real credentials.
Do not treat these plausible compatibility fixes as established root cause
until CI evidence confirms them. All original trust/byte predicates remain.
