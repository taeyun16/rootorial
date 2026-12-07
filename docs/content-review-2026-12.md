# Content review, December 2026

Scope: the 32 implemented chapters (Transformer 10, Linux Systems 8, Linux Networking 6, Infrastructure Design 8), Korean and English.
Reviewed before publishing more than the two chapters that are public today.

Regression tests for everything mechanical are in `tests/content-review.test.mjs` (14 tests; 13 fail on the tree before this review)
and in the widened vocabulary test in `tests/public-exposure.test.mjs`.

## How claims were checked

- **Linux, iproute2, nftables, conntrack**: reproduced in network namespaces on Linux 6.18 (iproute2, nftables 1.x, conntrack-tools 1.4.8):
  `unshare -n` for single-host cases; `ip netns` with veth pairs for client–router–server, NAT and firewall cases.
- **Arithmetic** (subnets, sequence numbers, MSS, page tables, block offsets, availability, capacity): recomputed by hand.
- **Python cells**: all 21 notebook cells in `src/data/*Notebook.ts` run with python3 + NumPy 2.5.
  13 exit cleanly (runnable cells and their support code); the 8 "repair" cells stop at their intended assertion until repaired.
- **Not checked against a real system**: DNS resolver behaviour (no resolver in the sandbox), `traceroute`, `tcpdump` line format
  (written from the tool's documented format), and anything in the browser Linux runtime (v86), which another branch is rewriting.

## Technical errors found

| # | Chapter | What was wrong | Correct | Status |
|---|---|---|---|---|
| 1 | Networking 1 | Incident evidence `lo  UP  UNKNOWN` (columns swapped) | `ip -br link` prints name, operstate, MAC, flags: `lo UNKNOWN 00:00:00:00:00:00 <LOOPBACK,UP,LOWER_UP>` | fixed |
| 2 | Networking 1 | Incident 3 showed `eth0 UP` together with `carrier 0`: operstate cannot be UP without carrier, and this contradicts the chapter's own lesson | `eth0 DOWN … <NO-CARRIER,BROADCAST,MULTICAST,UP>` | fixed |
| 3 | Networking 1 | Model printed `<BROADCAST,MULTICAST,UP>` for admin-up without carrier | iproute2 prepends `NO-CARRIER` | fixed |
| 4 | Networking 1 | `ip route get 127.0.0.1` printed `… linkdown` after `ip link set lo down` | On a real kernel the address and local route stay and the line is unchanged; a connect then times out. The step now also shows `ip -br link` (lo DOWN) and says so | fixed |
| 5 | Networking 2, 3, 5 | Lines no command prints were shown as command output (`derived network …`, `ARP: who has …`, `default route removed`, `remaining TTL 18s`, `local cache: no unexpired entry`, `ICMP time exceeded`) | Marked as `# notes`; `ip route del` prints nothing and the next lookup prints `RTNETLINK answers: Network is unreachable` | fixed |
| 6 | Networking 3 | `ip route get` output carried `metric 20` | `ip route get` never prints a metric; `ip route get fibmatch` prints the winning row with its metric. The step now runs both | fixed |
| 7 | Networking 3 | Router drawn as `10.20.0.1 / 10.30.0.1` while the remote host `203.0.113.20` sits directly on its second link | Router's second address is on that link: `203.0.113.1` | fixed |
| 8 | Networking 3, 6 | `tcpdump` output was a made-up summary (`eth dst … · ip dst … · ttl 64`); `ip neigh` line lacked `dev eth0` | tcpdump `-e -v` line shape; `10.20.0.1 dev eth0 lladdr … REACHABLE` | fixed |
| 9 | Networking 4, 6; Linux 8 | `ss -lntp` rows without the peer column | `LISTEN 0 128 10.30.0.8:8080 0.0.0.0:* users:(…)` | fixed |
| 10 | Infra 1 | `ip -br link show lo → lo UNKNOWN DOWN` | A new namespace shows `lo DOWN 00:00:00:00:00:00 <LOOPBACK>` | fixed |
| 11 | Infra 3 | Incident listed an `snat` rule inside a prerouting chain | The kernel refuses it (`Error: Could not process rule: Operation not supported`), so that state cannot exist. Evidence now shows the refusal; section 01 explains it | fixed |
| 12 | Infra 3 | Asymmetric-return evidence said `conntrack ESTABLISHED` on the gateway that never saw a reply | `SYN_SENT [UNREPLIED]` | fixed |
| 13 | Infra 3 | Translated tuple shows port 41000 → 61000 with no comment | Linux keeps the source port when free (verified: 41000 stays 41000). Kept the example, added the explanation | explained |
| 14 | Infra 4 | `chain input { type filter hook input; policy accept; }` | A base chain needs a priority; nft reports a syntax error without it | fixed |
| 15 | Infra 5 | Resolver card labelled `TTL 160s` (that is the expiry time; the TTL is 60 s) | `TTL 60s · expires t=160` | fixed |
| 16 | Infra 8 | Data namespace offered as `10.40.0.20`; the model and every route use `10.40.0.10` | `10.40.0.10` | fixed |
| 17 | Linux 8 | `Failed to execute /sbin/init: -2` | Kernel format is `Failed to execute /sbin/init (error -2)` | fixed |
| 18 | Linux 5 | `/proc/pagemap` | `/proc/self/pagemap` (per process) | fixed |
| 19 | Linux 5 | A not-present page showed `PTE rw-` | A not-present PTE has no permission bits: shown as `not present` | fixed |
| 20 | Infra 6 | Every concept answer was labelled "Answer: independent domains, bounded recovery, and degraded mode", also for the arithmetic question | Each question shows its own answer | fixed |

No concept-check **correct answer** was wrong. No question id, answer value or registry history was changed.

Verified and found correct (not exhaustive): longest-prefix and metric rules; off-link gateway rejection (`Nexthop has invalid gateway`);
ENETUNREACH on loopback in a fresh namespace; bind(127.0.0.1) and wildcard binds staying namespace-local; hook order
route → forward → postrouting; the chapter's nftables forward chain loads and behaves as described (NEW allowed, reply via `ct state established`,
port 22 dropped by the counter rule); a SYN without a return route leaves the flow `[UNREPLIED]`; MSS 1460 and the three sequence ranges;
cumulative-ACK examples; VPN/offset and extent arithmetic; 9,960/10,000 = 99.6%; capacity ratios 54% / 62.5% / 60%; LayerNorm mean 1.25, variance 0.1875;
MSE gradient [-6, -4]; the RNN trace 0.761594, 0.363399, −0.674144.

## Wording

- **Harness vocabulary.** Linux, networking and infrastructure chapters now use the same plain words as the Transformer chapters:
  contract → rule (Linux, networking) or requirement (infrastructure design), fixture → example, evaluator → checker, receipt → record, canonical → reference;
  계약 → 규칙, fixture → 예시, evaluator → 검사기, receipt → 기록, canonical → 기준. About 220 English and 210 Korean replacements in lesson prose,
  with Korean particles adjusted (기록은/을/이/과/으로). Code samples and identifiers keep their names.
  The Transformer chapters still had 53 such strings in lab states that are not in the first server render (feedback and aria labels); those are converted too.
  The test now covers every curriculum and also forbids `receipt` and `canonical`. The shared glossary no longer defines the removed words.
- **Kept on purpose:** `evidence`, `invariant`, `verdict`; Korean 사건 and 판정. They are used consistently in all four curricula, including the two public chapters,
  and read as ordinary words. "receipt" in the sense of receiving bytes was reworded ("the kernel received the bytes") rather than turned into "record".
  `API contract` in the planned system-architecture curriculum is a real term and stays.
- **English.** Roughly 140 existing English strings reworded (mostly networking chapters 1–6 and the chapter compass, whose English was jargon
  while the Korean was plain: "Build the boundary / Execute the state / Verify the resulting evidence" → "Connect the components / Apply the settings and run / Check the result in the output").
  Korean incident explanations in networking 3–6 were brought in line with the new English.
- **Not done:** a sentence-by-sentence English edit of Linux Systems, Infrastructure Design and Transformer body text. Those chapters were read in full for
  correctness; their English is dense but accurate, and only clear problems were changed.

## Pedagogy

- **Correct answer always first.** In 18 concept checks (all eight Linux Systems chapters, networking 1–6, and Transformer optimization, neural networks, training, embeddings)
  every correct option was option A; in veth routing four of five were. Option order is now varied (display order only; values unchanged). Vectors takes its order from the registry and was left alone.
- **Explanations that did not explain.** Networking 2–6, NAT and availability showed one generic sentence for all five questions. Each of those 35 questions now
  has its own explanation in both languages, shown for right and wrong answers. Networking 2 incident feedback also explains why the repair fits.
- **Missing steps.** Networking 2 now shows how to test /24 membership, what a /26 does to an octet, and why ARP is needed and cannot cross a router.
  Networking 3–6 each open with their prerequisite and add two to four paragraphs of mechanism (`src/features/linux-networking/advanced-networking-notes.ts`).

## Per chapter

Verdicts: **ready**, **ready with caveats**, **not ready**.

### Transformer from Zero

| Chapter | Errors found | Remaining weaknesses | Verdict |
|---|---|---|---|
| 1 Vectors (public) | none | Long; many optional parts | ready |
| 2 Learning and Optimization | none; answer order fixed | — | ready |
| 3 Neural Networks | none; answer order fixed | — | ready |
| 4 Training | none; answer order fixed | Dropout and generalization are told, not practised | ready |
| 5 Embeddings | none; answer order fixed | — | ready |
| 6 Sequences | none | LSTM gates use preset values; stated in the text | ready |
| 7 Attention | none | — | ready |
| 8 Self-Attention | none; hidden-state wording converted | — | ready |
| 9 Transformer Block | none; hidden-state wording converted | — | ready |
| 10 Mini Transformer | none; hidden-state wording converted | Says clearly that nothing is trained end to end | ready |

All ten: Korean prose mixes many English words that are not technical terms; see "Open items".

### Linux Systems

| Chapter | Errors found | Remaining weaknesses | Verdict |
|---|---|---|---|
| 1 Shell and filesystem (public) | none; answer order fixed | — | ready |
| 2 Boot to shell | none; answer order fixed | Optional runtime text is owned by the runtime branch and was not edited | ready with caveats (runtime text pending) |
| 3 Processes and signals | none; answer order fixed | — | ready |
| 4 Users and permissions | none; answer order fixed | — | ready |
| 5 Memory | #18, #19 fixed; answer order fixed | maps example labels 0x4000–0x6000 `[heap]` while the lab calls page 0x5 "anonymous" | ready |
| 6 Storage | none; answer order fixed | `df -h` is quoted with block counts (it prints sizes) | ready |
| 7 Packets to sockets | none; answer order fixed | Examples use 10.0.0.44 in the text and 10.0.0.42 in the lab | ready |
| 8 Assemble a tiny Linux | #9, #17 fixed; answer order fixed | Runtime text pending as in chapter 2; one concept question is about the v86 guest and must be revisited when the runtime changes | ready with caveats |

### Linux Networking

| Chapter | Errors found | Remaining weaknesses | Verdict |
|---|---|---|---|
| 1 Interfaces, addresses, loopback | #1–#4 fixed | — | ready |
| 2 Subnets, neighbors, gateways | #5 fixed | No exercise where the learner computes a network address; only /24 is practised | ready with caveats |
| 3 Routes and packet paths | #5–#8 fixed | The figure is a fixed six-step sequence; the learner never edits a route table. Source-address selection is named but not shown | ready with caveats |
| 4 Sockets, ports, TCP | #9 fixed | No connection teardown (FIN/RST/TIME_WAIT), no backlog or SYN queue, UDP absent | ready with caveats |
| 5 DNS and service reachability | #5 fixed | Record types beyond A, search domains, negative caching and `/etc/hosts` precedence are only mentioned; DNS behaviour not verified on a real resolver | ready with caveats |
| 6 Diagnose a Linux network | #8, #9 fixed | Diagnosis is multiple choice; the learner never chooses which command to run next. MTU and firewall faults absent | ready with caveats |

Chapters 2–6 are now explained end to end, but their practice is still a click-through figure plus multiple choice. The in-browser kernel
planned on another branch is what these chapters need most; publish them with that understood, or after it lands.

### Infrastructure Design

| Chapter | Errors found | Remaining weaknesses | Verdict |
|---|---|---|---|
| 1 Network namespaces | #10 fixed | — | ready |
| 2 veth, bridges, routing | none; answer order fixed | — | ready |
| 3 Egress, NAT, conntrack | #11–#13 fixed | The lab still lets the learner place source NAT on prerouting (explained as impossible on a real kernel) | ready |
| 4 Network policy | #14 fixed | Chain priority and `related` state are out of scope by design | ready |
| 5 Service discovery | #15 fixed | — | ready |
| 6 Availability | #20 fixed | Short (about 1,350 English words); one worked number | ready with caveats |
| 7 Observability and capacity | none | — | ready |
| 8 Namespace platform (capstone) | #16 fixed | A "route" is modelled with a TCP port (`route tcp/8080`), which contradicts Networking 3 where routes match on destination address only. Section 02 teaches this site's own checking machinery (records, fingerprints) rather than infrastructure | ready with caveats |

## Open items

1. **Korean prose in Infrastructure Design and parts of Transformer** carries English words that are not terms of art
   ("missing route나 disabled forwarding을 수리하지 않습니다", "unrelated translation", "one-way external 도착"). It is understandable to the intended reader
   but reads as half-translated. A Korean rewrite of those eight chapters is the largest remaining wording job.
2. **Capstone route model** (port on a route) should become a "service path" or be split into route + policy.
3. **Local Playwright specs outside CI** were already out of step with the app before this review (for example they expected "run rule" where the app said
   "run contract"). Strings touched here were updated in the specs, but only the specs CI runs are known to pass.
4. Sections that mention the browser Linux runtime were not edited.
