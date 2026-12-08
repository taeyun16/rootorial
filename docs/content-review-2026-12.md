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
- DNS, `traceroute` and `tcpdump` were checked against real tools in the follow-up (see below). Not checked: anything in the browser Linux runtime (v86), which another branch is rewriting.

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
- First pass kept `evidence`, `invariant`, `verdict`, 사건 and 판정; the follow-up below replaced them. "receipt" in the sense of receiving bytes was reworded ("the kernel received the bytes") rather than turned into "record".
  `API contract` in the planned system-architecture curriculum is a real term and stays.
- **English.** Roughly 140 existing English strings reworded (mostly networking chapters 1–6 and the chapter compass, whose English was jargon
  while the Korean was plain: "Build the boundary / Execute the state / Verify the resulting evidence" → "Connect the components / Apply the settings and run / Check the result in the output").
  Korean incident explanations in networking 3–6 were brought in line with the new English.
- The body text of Linux Systems, Infrastructure Design and Transformer was edited in the follow-up below.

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
| 3 Routes and packet paths | #5–#8, #22 fixed | The figure is a fixed six-step sequence; the learner never edits a route table. Source-address selection is named but not shown | ready with caveats |
| 4 Sockets, ports, TCP | #9 fixed | No connection teardown (FIN/RST/TIME_WAIT), no backlog or SYN queue, UDP absent | ready with caveats |
| 5 DNS and service reachability | #5, #22 fixed | Record types beyond A, search domains, negative caching and `/etc/hosts` precedence are only mentioned | ready with caveats |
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
| 6 Availability | #20 fixed | Explanation added (failure domains, serial and redundant availability, retry budget, request arithmetic); practice is still one lab with two modes | ready |
| 7 Observability and capacity | none | — | ready |
| 8 Namespace platform (capstone) | #16, #21 fixed | Section 02 now teaches claim-by-claim verification. The studio still shows the fingerprints of the re-run chapter checks (with the caveat that they are checksums, not signatures) | ready |

## Follow-up (same review, second pass)

The owner asked for everything the first pass left open. What changed:

**Verified against real tools** (three namespaces with veth pairs, dnsmasq as resolver, tcpdump, traceroute, getent, dig, nc, curl on Linux 6.18):

| # | Was | Real output | Status |
|---|---|---|---|
| 21 | Capstone `route tcp/8080` with a "wrong port" variant | A route matches on destination address only. Labels are `route 10.30.0.10`; the wrong variant points at `10.30.9.10`; the model no longer compares a port on a route | fixed |
| 22 | tcpdump `-e -v` drawn with ttl on the second line; `-nn` lines without `IP` and `Flags`; traceroute with one time per hop and no header; `getent ahostsv4` with one line; `nc` printing `[tcp/*]`; `curl: Could not resolve host` | ttl is on the Ethernet line (`…, ethertype IPv4 (0x0800), length 74: (tos 0x0, ttl 64, …)`), TCP line follows indented; `IP a.p > b.p: Flags [S], …`; traceroute prints a header and three probe times; getent prints STREAM, DGRAM and RAW rows; `port [tcp/http-alt]` for 8080; `curl: (6) Could not resolve host: <name>` | fixed |

Confirmed unchanged: `dig +noall +answer` line shape, NXDOMAIN status, `Connection refused` from nc on a closed port, timeout when `ip_forward` is 0, `ip neigh` line shape. dnsmasq serving its own record does not count the TTL down, so the "18 s remain" note in Networking 5 stays a note, not output.

**Wording, all curricula including the two public chapters**

- 사건 → 문제, 판정 → 확인 (verb) or 결과 (noun), invariant → condition / 조건, verdict → result / 결과, English `evidence` inside Korean sentences → 증거: about 600 strings. `verdict` stays in the network-policy chapter, where it is the nftables term; English `evidence` and `incident` stay as ordinary English words. The vocabulary test now forbids 사건, 판정, invariant and (outside the policy chapter) verdict on every page. The shared glossary keeps one entry.
- Korean prose: non-technical English adjectives and nouns inside Korean sentences are now Korean (missing → 빠진, disabled → 꺼진, wrong → 잘못된, shared → 함께 쓰는, repair → 수리, prediction → 예측, candidate → 후보, boundary → 경계, placement → 배치 and about 35 more; roughly 220 strings), with particles adjusted. Technical terms (namespace, route, conntrack, listener, …) stay in English.
- Lists of three or more items joined with a middle dot (`route·forwarding·NAT·conntrack으로`) now use commas so they can wrap on a phone (about 160 strings, including four Korean chapter titles).
- Backticks that were shown literally in infrastructure prose are drawn as code in paragraphs and headings and removed from labels (test added).
- English body text of Linux Systems, Infrastructure Design and Transformer: read paragraph by paragraph from a fresh dump of all 64 pages; about 170 sentences rewritten.

**Teaching**

- Infrastructure 6 gained four explanatory paragraphs; Infrastructure 8 section 02 was rewritten from "versioned evidence records" (the site's own record format) to "one claim, one observation" (which command, in which namespace, proves which requirement).

## Third pass: reading the scripted changes, Korean rewrite by hand

**Reading coverage.** Against main, 2,040 string literals are changed or new (1,070 Korean, 934 English; 542 of them newly written).

| What | Total | Read by eye |
|---|---|---|
| Korean strings changed by the scripted passes | 891 strings, 1,065 change windows | 1,065 windows (all), each as the changed word with about 30 characters of context, not the whole string |
| Middle dot to comma edits | 387 | checked as one class, not one by one |
| English windows where verdict/invariant were replaced | 137 | 137 (all) |
| English windows from the first vocabulary pass (contract, fixture, evaluator, receipt, canonical) | about 220 | read once in the first pass; not read again |
| Labs driven in the browser (wrong answers, right answers, repairs) | 32 chapters | 8 chapters, two per curriculum, Korean locale, 0 page errors |

**Found by reading and fixed**

- 사건 → 문제 collided with 문제 as "question" ("메모리 문제 네 개와 이해 확인 다섯 문제"). Incident labs are now 사례 (271 strings); in the observability chapter an incident window is 장애 구간. 문제 remains for questions and ordinary problems.
- 판정 → 결과 was wrong where 판정 meant a judgement or a check ("healthy로 결과", "접근 결과 순서"). Those are 판단 or 확인 now (44 + 17 strings); 결과 stays where it means the outcome of a run.
- "absolute sinusoidal position" had become 누적된 (accumulated) in 8 strings, including the Transformer block description in the catalog. Restored.
- "shared mapping" and weight-shared cells had become 함께 쓰는; "duplicate ACK" had become 중복된 ACK. Restored as terms.
- An event ("입력이나 사건 대기") had become an incident in the process chapter. Fixed (이벤트).
- English: `invariant` used as an adjective had become the noun `condition` in five sentences ("its score must be condition to a positive candidate scale"). Rewritten. `verdict` in the policy chapter's summary line restored.
- 불변식 → 조건 (20 strings); "선택 dependency", "병목 resource", "한도를 둔 …", "판정기 → 결과기" and similar stiff results rewritten.
- No particle error was found among the replaced nouns (now a test).

**Korean rewritten by hand (Infrastructure Design).** All 86 body paragraphs of the eight chapters were read; 69 passages were rewritten as sentences (not word swaps), plus 43 short lab strings (feedback, objectives, hints). Example: "SNAT target은 gateway가 실제 소유하고 upstream이 reply할 수 있는 고정 address여야 합니다" → "SNAT rule에 적는 주소는 gateway가 실제로 가지고 있고, upstream이 그 주소로 reply를 보낼 수 있는 고정 주소여야 합니다."

**Titles.** Every title and subtitle in the catalog that joined three or more items with a middle dot uses commas (12 in all, for example "인터페이스, 주소, 루프백", "egress, NAT, conntrack"). No old form remains in source, tests, e2e or `llms.txt` (test added).

**Tests added** (`tests/content-review.test.mjs`): particle agreement after the replaced nouns; a list of the stiff or wrong hybrids found above; incident labs not sharing a word with questions; titles without three-item dot chains.

## Open items

1. **English short strings (not done).** Labels, button text, option text, feedback and aria labels in Linux Systems (about 1,400 distinct strings), Infrastructure Design (about 1,200) and Transformer (about 2,500) were not edited sentence by sentence. Only the strings the scripted passes had changed were read, plus the two lead sentences with inline markup, which were rewritten.
2. **Korean sentence-level rewrite outside Infrastructure Design body text (not done).** About 870 Korean strings are still dominated by English words: Infrastructure Design labs and checks (about 150 left of 263), Linux Systems (about 200), Transformer chapters 4–10 (about 360), Linux Networking data (about 20). Many of those words are terms (token, gradient, namespace), but the sentences have not been read aloud and reworked the way the infrastructure body text was.
3. **Playwright specs outside CI.** CI runs 19 of 49 spec files. The other 30 were updated for every string this review changed (static check), but were not run. Not run by CI: attention, embeddings, infrastructure-* (8), linux-assembly, linux-boot, linux-experiment, linux-memory, linux-networking, linux-networking-chapter-routes, linux-networking-interfaces, linux-permissions, linux-processes, linux-storage, local-auth-discussion, mini-transformer, moderation, neural-networks, optimization, self-attention, sequences, social-discussion, training, transformer-block.
4. Sections that mention the browser Linux runtime were not edited.

## Fourth pass: the two open items, by hand

Open items 1 and 2 above, worked curriculum by curriculum (Transformer, Linux Systems, Infrastructure Design, Linux Networking),
one commit each. Every replacement was written by hand and applied with an exact-match edit; scripts were used only to list
candidate strings, to count coverage, and to find tests and browser specs that pin a changed string.

**How strings were picked.** A Korean literal counts as "stacked English" when at least two Latin words make up 35% or more
of its words (the list is generated from `origin/main`). Main learner path first: headings, objectives, lab prompts and
feedback, concept-check questions, options and feedback; then debuggers and practice decks. English short strings were read
from a per-file dump of the second argument of `t(ko, en)` and of `en:` fields.

**Rules followed.**

- Keep the term a learner types or sees in output (gradient, softmax, logits, token, embedding, LayerNorm, residual, mask,
  namespace, veth, route, conntrack, NAT, ...); turn the rest into Korean; restructure the sentence instead of swapping words.
- In Korean prose a lab is 실습; "lab" stays only in all-caps kickers (`REQUIRED LAB · …`).
- Harness words that leaked into short strings were replaced in both languages: completion gate → 챕터 완료,
  boundary (as a noun for "the part you got wrong") → the concrete thing, evidence produced → challenges completed,
  deterministic check → check, recover safely → return to, local runtime failure → what failed, didactic → teaching, fresh → new,
  원장 (ledger) → 흐름 or 단계별 값.

### Transformer from Zero (chapters 1–10)

| | In scope (on `origin/main`) | Rewritten |
|---|---|---|
| Korean literals | 3,168 (1,135 stacked by the rule above) | 993 (744 of the stacked ones) |
| English literals, multi-word, ≤ 220 chars | 3,110 | 306 |

Counted with a literal-level diff over the ten chapter folders, the attention explorer, the chapter models' repair labels,
`transformerLearningGuide.ts` and the catalog. "Rewritten" means the exact base literal no longer occurs in the file.

Examples:

- "BCE에서 시작한 output signal δ²=p−y는 … sigmoid의 local derivative H⊙(1−H)을 만나 δ¹이 됩니다" →
  "BCE에서 시작한 출력 신호 δ²=p−y는 … sigmoid의 국소 미분 H⊙(1−H)를 만나 δ¹이 됩니다"
- "Softmax·CE output gradient를 한 행에서 재현하고, batch 복제에 대한 mean-gradient 불변성을 진단한 뒤, fresh gradient와
  persistent Adam state의 수명 규칙을 새 숫자에 전이합니다" → "한 행에서 Softmax·CE의 출력 gradient를 재현하고, batch를 복제해도
  평균 gradient가 그대로인지 진단한 뒤, 매번 새로 계산하는 gradient와 계속 남는 Adam state의 수명 규칙을 새 숫자에 적용합니다"
- "로컬 Self-Attention runtime 실패" → "브라우저에서 Self-Attention을 계산하지 못했습니다"; "Local … runtime failure" →
  "Self-Attention failed to compute in the browser"
- "Finish all five questions and the required mini-batch lab to unlock the chapter gate." → "… to complete the chapter."
- Practice levels "단일 경계 / 복합 경계" ("Single boundary / Multi-boundary") → "한 단계 / 여러 단계" ("One step / Several steps").

Not changed on purpose: concept-question ids and answer values; registry keys; ALL-CAPS kickers; code identifiers and
command text; the chapter-1 (public) body text, which the third pass had already settled; terms such as causal prefix,
teacher forcing, scatter-add, recurrent gain, which a learner meets in papers and library docs.

### Linux Systems (chapters 1–8)

| | In scope (on `origin/main`) | Rewritten |
|---|---|---|
| Korean literals | 1,816 (562 stacked by the rule above) | 488 (292 of the stacked ones) |
| English literals, multi-word, ≤ 220 chars | 1,674 | 349 |

Counted over `src/components/linux` (39 files). `RealLinuxTerminal.tsx` was left alone. Most of the work is in the main
path of chapters 5–8 (memory, storage, networking, tiny Linux): objectives, body text, concept checks, the required labs'
feedback and the four-incident debuggers.

Examples:

- "수리 완료. 최종 파일과 같은 부모의 temp data를 먼저 fsync하고 rename 뒤 그 parent directory를 fsync해 old-or-new crash 보장을
  만들었습니다." → "바로잡았습니다. 같은 directory의 임시 파일을 먼저 fsync하고, rename 뒤 그 directory를 fsync했습니다. 이제 crash가
  나도 온전한 이전 파일이나 온전한 새 파일 중 하나가 남습니다." ("Repair complete. You fsynced same-parent temporary data … establishing
  the old-or-new crash guarantee." → "Fixed. … A crash now leaves either the complete old file or the complete new one.")
- "PID 73에 local socket fd 4가 생겼습니다. fd 자체는 wire를 건너지 않습니다." → "PID 73에 socket을 가리키는 fd 4가 생겼습니다. fd 번호는
  이 프로세스 안에서만 쓰이고 network로 나가지 않습니다."
- "mount, credentials, file read trace, ip address·route, ss listener/connection, send event와 peer recv를 경계별로 확인" →
  "mount·credentials·파일 읽기 기록, ip address와 route, ss의 listener와 연결, send 기록과 상대의 recv를 단계마다 따로 확인한다"
- "TLB miss를 fault로 오진" / "TLB miss misdiagnosed as a fault" → "TLB miss를 fault로 본 오진" / "TLB miss mistaken for a fault"
- English: "Linux boot is a sequence of boundaries, not one program" → "Linux boot is a chain of handoffs, not one program";
  "Grading computes mount lookup, capacity values, …—not an answer preset name." → "Grading works out the mount lookup,
  remaining capacity, … there is no preset answer to pick."; reset messages lose "without a network runtime".

`tests/content-review.test.mjs` gains "Linux Systems lessons keep the fourth-pass wording" (eight patterns; each matches
`origin/main` and none matches the branch).

Not changed on purpose: stop codes and option values; labels that are command output or field names (`prefix length`,
`Ethernet dst`, `touch outcome`, `ACK after gap`); the word 경계 / boundary where it names a real kernel boundary
(kernel/userspace, mount point). Pinned browser-spec strings were updated where the source changed (`linux-*.spec.ts`,
`linux-result-provenance.spec.ts`); `linux-assembly.spec.ts` had a stale regex (`/mount·credentials/`) that now matches.

### Infrastructure Design (chapters 1–8)

| | In scope (on `origin/main`) | Rewritten |
|---|---|---|
| Korean literals | 1,492 (815 stacked by the rule above) | 155 (120 of the stacked ones) |
| English literals, multi-word, ≤ 220 chars | 1,640 | 140 |

Counted over `src/components/infrastructure` (42 files). The third pass had already rewritten the body text, so this pass
went to the labs, incident debuggers and concept checks, picking strings where at least half the words were English or
where the Korean was a calque ("부재를 증명", "입증", "상관 배치", "번역", "scaffold"). Many strings that the loose rule counts as
stacked are lists of terms a learner types (`ip netns exec`, `nft`, `conntrack`, hook names) and were left alone.

Examples:

- "다섯 문제와 두 필수 활동을 모두 마쳐야 챕터 완료 조건이 열립니다." / "… to unlock chapter completion." →
  "다섯 문제와 필수 활동 두 개를 모두 마치면 챕터를 완료할 수 있습니다." / "… to complete the chapter." (six concept checks)
- "host socket table은 app listener의 부재를 증명하지 않습니다." / "The host socket table does not prove absence of the app
  listener." → "host의 socket table에 없다고 app listener가 없는 것은 아닙니다." / "An empty host socket table does not mean the
  app listener is missing."
- "edge·app·data가 모두 zone A에 상관 배치" / "Edge, app, and data are all correlated in Zone A" → "edge·app·data가 모두 zone A에
  몰려 있음" / "Edge, app, and data all sit in Zone A"
- "reply tuple이 conntrack의 original flow에 매핑" → "reply의 tuple이 conntrack에 기록된 원래 flow와 짝지어진다"
- "Repair the resolver scaffold's TTL policy and VIP drain window, then predict both boundary results." → "Fix how the resolver
  follows the TTL and how long the old VIP stays up, then predict the results at t=159 and t=160."

`tests/content-review.test.mjs` gains "Infrastructure Design lessons keep the fourth-pass wording" (six patterns; each
matches `origin/main` and none matches the branch).

Not changed on purpose: control ids and option values that the browser specs select by (`nat-hook`, `postrouting`, …);
hook, chain and target names; the nav label "… 으로 전이" and "전이 과제", which name the transfer step in every chapter of
this curriculum; "evidence" in English where it names the observability idea the curriculum teaches (evidence scoped to a
namespace and a time window).

### Linux Networking (chapters 1–6)

| | In scope (on `origin/main`) | Rewritten |
|---|---|---|
| Korean literals | 672 (110 stacked by the rule above) | 8 (8 of the stacked ones) |
| English literals, multi-word, ≤ 220 chars | 733 | 4 |

Counted over `src/components/linux-networking` and `src/features/linux-networking`. This curriculum was written most
recently and already reads well; most of the 110 "stacked" strings are command lines, column names and output
(`ip -br link`, `operstate`, `NO-CARRIER`) that must stay as the learner sees them. The eight rewrites:

- "행은 존재, DOWN은 operstate, UP flag 부재는 admin down" → "행이 있으니 존재, DOWN 열은 operstate, flag 목록에 UP이 없으니
  admin down" ("The row proves existence, … the absent UP flag means admin down" → "The row shows it exists, … the missing UP
  flag means admin down")
- "ping 성공을 DNS, TCP listener 또는 application 정상의 증거로 확장하지 마세요." → "ping이 성공했다고 DNS, TCP listener,
  application까지 정상이라고 보지 마세요."
- "cold cache와 warm cache의 증거 범위를 비교하세요" / "Compare the evidence boundaries of cold and warm caches" → "cache가
  비었을 때와 차 있을 때 각 명령이 무엇을 보여 주는지 비교하세요" / "Compare what each command shows with a cold cache and with
  a warm one"

"boundary" stays in English where it is the networking term (a prefix defines a network boundary).
`tests/content-review.test.mjs` gains "Linux Networking lessons keep the fourth-pass wording".

### What remains after the fourth pass

- English short strings were read and rewritten where they used harness words or calques; the remaining ones in
  Transformer (about 2,800 unchanged), Linux Systems (about 1,300) and Infrastructure Design (about 1,500) were scanned for
  those words but not each read aloud.
- Infrastructure Design labs: strings that are mostly hook, chain and command names were left as they are.
- The browser specs outside CI were updated statically for every pinned string this pass changed but were not run locally.

## Fifth pass: on the fact ledger (December 8)

The fact ledger (`docs/fact-ledger.md`) compared every command output in the source with real output from the lab kernel
and Linux network namespaces, and checked twelve seeded claims. Everything it found is fixed here.

| What | Where | Fix |
|---|---|---|
| Interface names of 16 bytes (`veth-client-host`, and `veth-client-rtr` renamed for symmetry). The kernel refuses them: `Error: Attribute failed policy validation.` | Infrastructure 2 (text, incident, model) | `veth-cli-host`, `veth-cli-rtr` (13 and 12 bytes) |
| A literal `ip route get` line ending in `metric 20` (overwritten before it reaches the screen, but still in the source) | Networking 3 model | metric removed |
| `(no rule)` drawn as nft output | Infrastructure 3 incident | the real output of an empty chain, then a `#` note |
| `bridge link → …; no veth-app-host` | Infrastructure 2 incident | a real `bridge link` row, then a `#` note |
| The figure's route table had two `198.51.100.0/24` routes; the real-kernel lab of the same chapter had neither, and compared metrics on a different prefix | Networking 3 | the lab starts from the figure's table (default metric 100, `203.0.113.0/24` metric 20) and the learner adds the two `198.51.100.0/24` routes and watches metric 20 win |

Remaining weaknesses from the per-chapter tables that this pass addressed:

- **Networking 2**: the lab now changes the host to a /26 and has the learner predict `.44` (inside), `.63` (the broadcast
  address: `ip route get` prints `broadcast 10.20.0.63`) and `.64` (next block, via the gateway). Removing the /24 address also
  removes the default route that stood on it; the lab shows that.
- **Networking 3**: the learner edits the route table (above).
- **Networking 4**: teardown and UDP. After the echo connection closes, `ss -tano` shows the client in `TIME-WAIT` with its
  timer and the server without one; `ss -lun` shows `UNCONN`; a datagram to a closed UDP port returns exit status 0 and nothing.
  Two explanatory paragraphs added (FIN/TIME-WAIT/RST, UDP).
- **Networking 5**: one name with two addresses. On this musl guest `getent ahostsv4` returns both in file order, `getent hosts`
  the first, and `wget` succeeds on the first while the second is dead. One paragraph added.
- **Linux 5**: the maps example now splits `[heap]` (0x4000–0x5000) from an anonymous mapping with no pathname (0x5000–0x6000),
  matching the lab's page 0x5, and the legend says what an empty pathname means.
- **Linux 6**: `df -h` is quoted with a size (`Avail 512K`, 128 free 4 KiB blocks), not a block count. Claim `storage/free-space-of-128-blocks`.
- **Linux 7**: the figure's same-link peer is `10.0.0.42`, as in the lab. Claim `networking/same-link-peer-address` keeps them together.

All eight labs pass on the real image (`scripts/linux-image/verify-labs.mjs`): 107 steps (was 88).

Added later the same day (132 lab steps, all verified on the real image):

- **Networking 6**: two more faults after the forwarding one, started by `incident 2` and `incident 3` without saying what changed.
  A firewall that drops one port (ping works, port 9 is refused at once, port 8080 times out after the full 2 seconds), and an MTU
  black hole (health works, the 20,000-byte report returns 0 bytes, the gateway's LAN MTU is 1000 and the server drops ICMP
  destination-unreachable; after the fix `ip route get` on the server shows `mtu 1000`). The notes ask the learner to choose the
  command before reading on; one paragraph on both signatures added.
- **Networking 3**: source-address selection. A second address on eth0, `src` unchanged until the route names one.
- **Infrastructure 3**: the learner tries `snat` in prerouting and the kernel refuses (`Could not process rule: Not supported`).

**Networking 5** now has a real DNS server (the image gained dnsmasq and drill in #69, pinned in #71). Ten more steps: the
record line and its TTL, CNAME, TXT, NXDOMAIN, a query to an address with no server ("no servers could be reached", which is not
NXDOMAIN), and the hosts file winning for applications while drill still shows the DNS answer. One paragraph added. 142 steps in all.

Still open: negative caching and a TTL counting down (dnsmasq answers its own records with the configured TTL every time, so
there is nothing to watch expire without an upstream resolver).

Networking 6 now asks instead of telling at three points (`choose` on a lab step): the learner picks the next command from
three; a weaker pick shows why it tells less at this point and runs nothing; the right pick runs. Checked in Chrome
(`e2e/kernel-labs.spec.ts`, diagnose lab).
