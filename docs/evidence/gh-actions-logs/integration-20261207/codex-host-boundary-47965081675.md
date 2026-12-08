# Retained native host diagnostic — 47965081675/1

Exact artifact 16124189576, 2,086 bytes, SHA-256
e7c87e1351d2830037a425e9456b1fd402ee2f92d11aaf1f8aa3bc2424af24cf:
independent download, matching length/digest, valid ZIP CRC and three unique
members. Candidate 3f6517c7f66711eb747ef706bdb99951ea59efa2, unchanged installed
package SHA-256 d0d35466dc42d7a4a992a8c4ce863010a0a1c9a33fd7b7fa0cb32a27ea7886d5.
Original 27 tests and four observer tests passed.

Direct: one exact native gh and installed activation, no document broker;
native accepted stdout writes 5,079,086 bytes; the exact same pipe was read by
Codex for 5,079,086 bytes. Scripted native tool result exposed 11,835 bytes,
no compact marker; not a full output or answer qualification. The script's
truncated flag was false, not a proof of completeness. This is a byte-count
and sink-identity observation, not byte-order equivalence.

Pipeline: scripted receiver completed, 11,829 output bytes, exit zero, trace
41,306,744 bytes and 327 files within limits. The combined oracle rejected
"pipeline sink not distinct from host"; no narrower cause is established.
Redirect was not reached. The repair separates these cases, traces common
kernel-assisted data transfers (splice, copy_file_range and sendfile) as well
as ordinary IO, records the separate predicates, and runs redirect even if the
pipeline diagnostic rejects. These syscall additions are a hypothesis to test,
not a finding that cat actually used one of them. Preserve failure, no
production rule, no additional model inference, no merge.
