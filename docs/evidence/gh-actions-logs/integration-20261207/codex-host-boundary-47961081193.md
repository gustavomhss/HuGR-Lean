# Retained host boundary diagnostic — 47961081193/1

The original local scripted native run reached the direct case and completed the
scripted conversation before the observer rejected the private syscall capture
bound. No sink identity or compact qualification was established. The receipt
was independently downloaded: artifact 16123861028, 1,461 bytes, SHA-256
1f16c47e22a7876380306658d6a3e7acffe8c09c3e55552a57b6e7fa8f632ddb, valid ZIP
CRC and three unique members. The package was unchanged; 27/27 original
interactive tests passed. Source baseline 5,079,086 bytes.

The correction keeps the 256 MiB and 4,096-file limits. It reduces traced string
payloads from 4096 to 256 bytes, separately decodes only relevant exact native
invocations, retains read/write return counts and descriptor identities, and
includes readv. Truncated unrelated argv is not used to establish native
command identity. The new receipt retains trace size, count and the completed
scripted result metadata even if a later check fails. These are diagnostic
changes, not a new admission rule or product fix. No model, raw log, credential,
or trace is uploaded. The earlier failure remains negative.
