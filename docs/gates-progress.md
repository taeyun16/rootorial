# 게이트 기록

변경마다 잰 것을 커밋·명령과 함께 적는다(CLAUDE.md 4절). 새 기록은 아래에 덧붙인다.

## 2026-12-07 게이트를 처음 들임

기준 `3f8ac43`(main), Node v22.23.5, 클라우드 세션(Linux). 이 변경은 게이트 도구·정책·문서·CI 만 더하고 제품 코드
(`src/`, `db/`, `drizzle/`)는 바꾸지 않는다.

명령: `node tools/gates.mjs --base origin/main` (종료 코드 1: 게이트는 통과, 보호 경로가 바뀌어 사람이 본다).
발동하지 않은 3·4·7 은 `node tools/gates.mjs --base origin/main --all --only 3,4,7` 로 따로 돌려 기준값을 쟀다.

| 게이트 | 판정 | 근거 |
|---|---|---|
| 1 타입 | PASS | `tsc --noEmit` 종료 코드 0(25.7초), `-p tsconfig.e2e.json` 0(4.9초), `-p tsconfig.runtime.json` 0(3.0초) |
| 2 테스트 | PASS | `npm test`: `# tests 599`, `# pass 599`, `# fail 0`(58.5초, 빌드 포함). `check:curriculum-interactions` 종료 코드 0. `tools/test_gates.mjs`: `test result: ok. 28 passed; 0 failed`(50.4초) |
| 3 마이그레이션 | NOT_TRIGGERED | 따로 돌림: `migrations: 11 files (11 from base, 0 new), 19 tables on a fresh database, schema in sync`, PASS |
| 4 층 구조 | NOT_TRIGGERED | 따로 돌림: `structure: 0 new, 3 known entries (9 diagnostics covered by the allow-list)`, PASS. 알려진 부채는 서버에서만 도는데 이름이 서버 모듈의 꼴이 아닌 파일 셋: `system-events.ts` 5건, `clerk-webhook.ts` 2건, `progress-repository.ts` 2건 |
| 5 린트 | PASS | `lint: 오류 0, 경고 809 (허용 809), 파일 513개`. 기준에 허용 목록이 없어 이 변경의 것으로 판정했다(처음 들이는 변경) |
| 6 번들 크기 | PASS | Worker 업로드 gzip 2306.09 KiB → 2306.03 KiB(−0.00%), 압축 전 10140.56 KiB → 10141.08 KiB(+0.01%), 모듈 124개. Cloudflare 한도(압축 전 64 MiB)의 15.5% |
| 7 배포 순서 | NOT_TRIGGERED | 따로 돌림: `d1-apply: no new migrations, nothing to apply before merging`, PASS |

보호 경로가 바뀌었다(이 변경이 게이트 도구 자체를 들인다): `.github/workflows/ci.yml`, `baton.toml`, `biome.json`, `tools/*`.
그래서 판정은 GREEN 이 아니고 사람이 본다.

### 기준값

- **Worker 번들**: `wrangler deploy --dry-run` 의 `Total Upload: 10141.08 KiB / gzip: 2306.03 KiB`, 124 모듈. 같은 트리를 두 번
  빌드하면 같은 값이 나온다. 다른 폴더에 복사해 빌드하면 gzip 이 2307.34 KiB 로 0.06% 달랐다(경로가 번들에 섞이는 만큼의 잡음).
  가장 큰 서버 청크: `PracticeDeck` 1,501 kB, `three.module` 1,220 kB, `router` 904 kB, `DiscussionMarkdown` 733 kB, `libv86` 433 kB.
  Cloudflare 의 한도는 압축 전 64 MiB 로 Free·Paid 가 같고 압축한 크기에는 한도가 없다
  (https://developers.cloudflare.com/workers/platform/limits/ 2026-12-07 에 읽음).
- **린트**(Biome 2.6.10, recommended): 규칙을 내리기 전에는 오류 495, 경고 314, 알림 69. 이미 걸리던 오류 규칙 20개를 경고로
  내려 오류 0, 경고 809(33개 규칙)에서 시작한다. 많은 순서: `a11y/useSemanticElements` 195, `suspicious/noExplicitAny` 154,
  `a11y/useAriaPropsSupportedByRole` 128, `style/noNonNullAssertion` 108, `correctness/useExhaustiveDependencies` 42,
  `suspicious/useIterableCallbackReturn` 36, `a11y/useFocusableInteractive` 33, `suspicious/noArrayIndexKey` 28. 전체는 `tools/lint.allow`.
- **층 구조**: import 그래프(2026-12-07): components → features 386, features → components 40(파일 2개), routes → components 21,
  routes → features 22, features → db 8(파일 4개), components·routes → db 0, data → 다른 층 0.
- **마이그레이션**: 11개 파일, 빈 DB 에 표 19개. `drizzle-kit generate` 는 "No schema changes".
  `wrangler d1 migrations apply DB --local --persist-to <임시 폴더>` 로도 11개가 차례로 올라갔다.
- **시험**: `tests/*.test.mjs` 599개.

### 게이트 자신의 시험 (`node tools/test_gates.mjs`, 28 passed; 0 failed)

심지 않은 그대로 통과하는 것 6가지(마이그레이션, 배포 순서, 층 구조, 린트, 실행기 GREEN, 바르게 더한 마이그레이션)와,
심은 나쁜 변경 22가지를 기대한 종료 코드와 글귀로 거부하는 것:

- 마이그레이션(7): 적용된 파일을 고침 → `changed since`. 지움 → `removed`. 번호를 건너뜀 → `expected the name to start with 0011_`.
  쓴 번호를 다시 씀. 장부에 없음 → `is not in drizzle/meta/_journal.json`. 빈 DB 에 안 올라감 → `does not apply to a fresh database`.
  스키마만 고침 → `schema drift`.
- 배포 순서(5): 확인 없음 → BLOCKED(종료 코드 2). 다른 번호만 확인 → BLOCKED. 확인을 적음 → PASS 가 아니라 ACCEPTED(3).
  실행기에서 `NOT GREEN (7=BLOCKED)`. 마이그레이션 실패는 `--accept` 로 받아들여지지 않음(`NOT GREEN (3=FAIL)`).
- 층 구조(5): 화면이 `db/` 를 들여옴, 서버 모듈 밖에서 `D1Database`·`.prepare(`, `src/data` 가 화면을 들여옴, 허용된 부채가 늘어남
  (`6 found, 5 allowed`), 후보가 허용 목록을 늘려도 기준의 목록으로 판정.
- 린트(2): 새 종류의 오류(`noDebugger`), 경고가 허용 건수를 넘음(`noExplicitAny` 155 > 154).
- 실행기(2): `tools/` 나 `.github/` 를 바꾸면 게이트가 통과해도 초록이 아님.
- 번들(1): 압축되지 않는 글 약 400 KiB 를 `src/server.ts` 에 심음 → gzip +10% 를 넘어 FAIL.

### CI 의 첫 실행 (PR #58, 커밋 `4a7d02a`)

| job | 결과 | 걸린 시간 |
|---|---|---|
| Typecheck and Build | success | 1분 23초 |
| Unit Tests | success | 51초 |
| Curriculum Quality and Interaction Checks | success | 25초 |
| Anonymous learning and local rehearsal | success | 13분 59초 |
| E2E Tests (Citations) | success 로 표시되지만 돌지 않았다 | 6초. `Skipping E2E tests: CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY secrets are not set` |
| Gates (migrations, structure, lint, bundle) | failure(뜻한 대로: 보호 경로가 바뀌었다) | 59초 |
| Workers Builds: rootorial | success | Cloudflare 가 PR 브랜치도 빌드한다 |

`Gates` job 의 출력(Node v22.13.0): 3·4·7 NOT_TRIGGERED, 5 PASS(`오류 0, 경고 809 (허용 809)`), 6 PASS(gzip 2306.09 → 2306.04 KiB,
압축 전 10140.69 → 10141.2 KiB), 판정 "게이트는 통과, 보호 경로가 바뀌어 사람이 본다". 같은 job 의 `tools/test_gates.mjs`:
`test result: ok. 28 passed; 0 failed`. 가장 긴 job 이 14분이라 `Gates` 가 CI 전체 시간을 늘리지 않는다.

### 확인하지 못한 것

- baton 자체로는 돌려 보지 않았다. `baton.toml` 이 `baton plan` 으로 읽히는지 모른다.
- 운영 D1 에는 닿지 않았다. `d1_apply_gate.mjs --check remote` 는 `--check local` 로만 돌려 봤다.
- 로컬 Playwright 브라우저 시험은 돌리지 않았다(CI 가 돌린다).
- Workers Builds 의 실제 빌드·배포 명령은 Cloudflare 대시보드에 있어 저장소에서 확인하지 못했다.

## 2026-12-07 · main 751d89b 위로 다시 맞춤 (#57 unkernel, #59 컨텐츠 검수, #60 시각디자인 병합 뒤)

- `git merge origin/main` 충돌 없음. 세 PR 이 린트 경고를 3건 늘렸다(`noArrayIndexKey` 2건: `src/components/InlineCode.tsx`,
  `noUnusedFunctionParameters` 1건: `src/features/infrastructure/namespace-platform.ts`). 허용 목록을 늘리지 않고 고쳤다.
- `node tools/lint_gate.mjs --allow tools/lint.allow`: `오류 0, 경고 809 (허용 809), 파일 515개`.
- `node tools/gates.mjs --base origin/main --only 5,6`: 5 PASS, 6 PASS(Worker 업로드 gzip 2229.76 → 2229.73 KiB).
  기준값이 2306 KiB 에서 2230 KiB 로 내려갔다(v86 프록시와 SDK 가 서버 번들에서 빠졌다).
- `npx tsc --noEmit` 종료 0. `npm test`: 635개 통과, 실패 0.

## 2026-12-08 · #61–#66 의 빠진 기록

#61–#66 은 게이트를 돌리고 PR 에 결과를 적었지만 이 파일에는 남기지 않았다(4절을 어겼다). 지금 확인할 수 있는 것만 적는다.

- main 의 CI(`CI` workflow)는 여섯 커밋 모두 success: `2e02149`(#61, Linux lab image workflow 도 success), `b13ce65`(#62), `801b625`(#63),
  `33c70ae`(#64), `e4998e6`(#65), `9e16f97`(#66). 운영 배포는 #66 뒤 `3577e968`.
- 각 PR 의 게이트별 숫자(번들 크기, 린트 건수)는 PR 본문에만 있다. 여기에 옮겨 적지 않았다.
- 린트 허용 목록은 #65 에서 809 → 807 로 좁혔다(`useAriaPropsSupportedByRole` 128 → 126).

## 2026-12-08 · 주장 장부 (feat/fact-ledger, 기준 main `9e16f97`)

`node tools/gates.mjs --base origin/main` (종료 1: 7 이 BLOCKED. 나머지는 PASS)

| 게이트 | 판정 | 기준 → 후보 |
|---|---|---|
| 1 타입 | PASS | `tsc --noEmit`, e2e, runtime 모두 종료 0 |
| 2 테스트 | PASS | `npm test` 649 → 667 통과, 실패 0(기준은 `outputs/base/9e16f977c43d` 에서 같은 명령). `check:curriculum-interactions` PASS. `node tools/test_gates.mjs` 28 passed |
| 3 마이그레이션 | PASS | 11 → 12 파일, 빈 DB 에 22 표, 스키마 일치. 새 파일 `0011_fact_ledger.sql`(표 2개를 더하기만 한다) |
| 4 층 구조 | PASS | 새 진단 0(D1 에 닿는 것은 `facts-repository.server.ts`, `facts.functions.ts` 뿐) |
| 5 린트 | PASS | 경고 807 → 807. 새 파일에서 난 4건(`useOptionalChain`, `noUnusedImports`, `noTemplateCurlyInString`, `useSemanticElements`)은 고쳤다 |
| 6 번들 | PASS | Worker 업로드 gzip 2249.19 → 2275.93 KiB(+1.19%), 압축 전 9829.14 → 9977.77 KiB. 늘어난 것의 대부분은 서버 번들의 장부 JSON(119 KB, gzip 16 KB). 클라이언트 번들에는 들어가지 않는다(`dist/client` 에 장부 문자열 없음) |
| 7 D1 먼저 | BLOCKED | `0011_fact_ledger.sql` 을 owner 가 운영 D1 에 적용하고 `D1-Applied:` 를 적어야 한다 |

장부 자체(`npm run check:facts`): 관찰 152(실습 이미지 커널 88, host namespace 55, Python 9), 출력 주장 62(모두 관찰로 덮임),
주장 12, 발견 10(모두 `facts/known-findings.json` 에 까닭과 함께).

검사가 자기 결함을 잡는가:
- 내용 검수에서 사람이 찾은 출력 오류 다섯 꼴(#1, #2, #4, #6, #9)을 실제 관찰과 견주면 모두 잡고, 고친 꼴은 통과한다(`tests/facts.test.mjs`).
- 소스에 결함을 심어 `npm run check:facts` 를 돌렸다. `ip route get` 출력에 `metric 7` 을 넣으면 종료 1(새 발견 `output-word-not-observed`).
  `veth-app-host` 를 `veth-application-host` 로 바꾸면 새 발견 `mention-vs-claim`(21 > 15). 되돌리면 종료 0.

관리자 화면: 로컬에서 관리자 확인을 임시로 우회해(커밋하지 않음) Chrome 으로 `/admin/facts` 를 눌러 봤다. 볼 것 21 → 정하면 20,
되돌리기(U)로 제안으로 돌아감, 1280px·390px 에서 가로 넘침 0, 콘솔 오류 0(처음 돌렸을 때 같은 자리의 같은 값에서 React key 가 겹쳐 고쳤다).

확인하지 못한 것: 운영의 `/admin/facts`(마이그레이션 적용 전), 실제 Clerk 관리자 로그인으로 들어가는 길, CI 에서 다시 관찰하기(5절).

## 2026-12-08 · 장부 위의 보강 (content/strengthen-on-ledger, 기준 feat/fact-ledger `5621a09`)

- `npm run check:facts`: 발견 10 → 0(알려진 것 10 → 0). 주장 12 → 14, 관찰 152 → 204(새로 바뀐 실습 단계의 출력. 옛 관찰은 지우지 않았다).
- `scripts/linux-image/verify-labs.mjs`(실습 이미지, Node 24): 8개 실습 모두 통과, 88 → 107 단계.
- `npx tsc --noEmit` 종료 0. 린트 경고 807 → 807. `node --test tests/*.test.mjs` 667 통과, 실패 0.
- 같은 날 이어서(`ff4a33a` 뒤): 실습 107 → 132 단계, `verify-labs.mjs` 8개 실습 통과. 관찰 204 → 254, 발견 0.
  진단 실습에 "다음 명령 고르기" 세 곳. 로컬 Chrome 으로 `e2e/kernel-labs.spec.ts` 의 routes·NAT·diagnose 3개 통과(1.3분).
  린트 경고 807 → 807, `tsc --noEmit`·`check:e2e` 종료 0. GitHub Actions 가 한 시간 넘게 queued 라 CI 결과는 아직 없다.

## 2026-12-08 · workers.dev 주소와 미리보기 URL 닫기 (chore/close-workers-dev, 기준 main `9e16f97`)

Cloudflare 커넥터로 배포된 설정을 읽어 찾은 것: `rootorial.teilen.workers.dev` 가 운영 Worker 를 그대로 내보낸다(`/` 200, `/admin` 200).
보안 헤더는 `rootorial.com` 호스트에만 거는 zone 규칙이라 그 주소에는 붙지 않는다. 미리보기 URL 은 합치지 않은 브랜치를 운영 D1·시크릿에 이어 공개 주소로 낸다.

- `wrangler.jsonc`: `workers_dev` true → false, `preview_urls` true → false. 시험 하나(`tests/public-exposure.test.mjs`). `workers_dev` 를 true 로 되돌리면 그 시험이 실패한다(12 통과, 1 실패).
- `node tools/gates.mjs --base origin/main`: 종료 0, GREEN. 1·2·5·6 PASS(3·4·7 은 발동하지 않음). 린트 경고 807 → 807. Worker gzip 2249.19 → 2249.04 KiB.
- 같은 날 커넥터로 바꾼 것(owner 가 진행하라고 함. Git 밖의 설정이다):
  zone 최소 TLS 1.0 → 1.2, DNSSEC 켬(상태 pending, 등록기관이 Cloudflare 라 DS 는 자동), R2 버킷 `rootorial-backups`(APAC, 공개 주소 없음)와 `d1/` 35일 삭제 규칙.
- 확인하지 못한 것: 배포 뒤 workers.dev 주소가 닫히는지(합친 뒤 본다), `rootorial.com` 의 응답 헤더(여기서 접속이 막힘).
- 하지 않은 것: 루트 도메인의 SPF·DMARC(Clerk 메일에 미칠 영향을 확인하지 못함), rate limiting 규칙(문턱을 정할 자료가 없음).

## 2026-12-08 · 실습 이미지 고정을 dnsmasq·drill 이 든 것으로 (chore/pin-dns-image, 기준 main `d4902af`)

- #70·#69 를 합친 뒤: `https://rootorial.teilen.workers.dev/` 200 → 404(닫힘). 새 릴리스 `linux-image-8d262a6bb85e`(18,518,016 바이트).
- 릴리스에서 받은 파일의 sha256 이 이름과 같다(`8d262a6b…3498`). `network-image.json` 을 그것으로 바꿨다.
- `scripts/linux-image/verify-labs.mjs`(새 이미지, Node 24): 8개 실습 모두 통과. 로컬 Chrome 으로 routes 실습 통과(42.4s, 조각 18개).
- 새 이미지에서 직접 본 것(실습 커널): dnsmasq 가 gw 에서 뜨고, drill 이 A(TTL 30)·CNAME·TXT 를 받고, 없는 이름은 NXDOMAIN, `/etc/hosts` 에 적으면 getent 는 그것을 따르고 drill 은 DNS 의 답을 그대로 준다.
- `node tools/gates.mjs --base origin/main`: 종료 0, GREEN. 1·2·4·5·6 PASS. `npm test` 650 통과. 린트 807 → 807. Worker gzip 2249.19 → 2248.99 KiB.

## 2026-12-08 · DNS 실습 (content/strengthen-on-ledger, main `b533881` 을 합친 뒤)

- `feat/fact-ledger` 와 이 브랜치에 main 을 합쳤다(충돌은 이 파일뿐, 양쪽 기록을 모두 남김).
- DNS 실습 11 → 21 단계(전체 132 → 142). `verify-labs.mjs`(새 이미지 `linux-image-8d262a6bb85e`): 8개 실습 모두 통과.
  서버가 없는 주소에 묻는 단계는 처음에 `drill @10.30.0.8` 로 썼다가 15초가 걸려 `nslookup`(즉시 "no servers could be reached")으로 바꿨다.
- 관찰 254 → 396(새 이미지의 환경 이름으로 142 단계를 다시 관찰. 옛 관찰은 남긴다). `check:facts` 발견 0.
- 로컬 Chrome: `e2e/kernel-labs.spec.ts` 의 DNS lab 통과(39.0s). `tsc`·`check:e2e` 종료 0, 린트 807 → 807.
- `node tools/gates.mjs --base origin/main`(#67 포함): 종료 1. 1–6 PASS(`npm test` 669 통과, 실패 0. Worker gzip 2249.31 → 2293.61 KiB, +1.97%), 7 BLOCKED(`0011_fact_ledger.sql` 을 owner 가 적용해야 함).

## 2026-12-08 · 운영 D1 에 `0011_fact_ledger.sql` 적용

owner 가 Cloudflare MCP 로 진행하라고 해서 에이전트가 적용했다(2026-12-08 14:27 UTC). 이 저장소의 규칙(1절 7)은 owner 가 적용하는 것이고,
이번은 owner 의 지시에 따른 예외다.

- 적용 전: `d1_migrations` 는 `0010_learning_progress.sql` 까지 11줄, `fact_%` 표 없음. 남은 것은 이 파일 하나.
- 적용: 파일의 세 문장(표 2개, 색인 1개)과 `d1_migrations` 기록 한 줄을 D1 query API 한 번에 보냈다. 네 문장 모두 success.
- 적용 뒤: `d1_migrations` 12번째 줄 `0011_fact_ledger.sql`, `fact_decisions`·`fact_decision_events`·`fact_decision_events_item_idx` 가 있고 두 표는 0줄. 표 20 → 22.
- `wrangler d1 migrations list --remote` 로는 보지 않았다(같은 표를 직접 읽었다).

## 2026-12-09 · Worker 가 D1 을 매일 백업 (feat/worker-d1-backup, 기준 main `2f01e25`)

배경: GitHub Actions 의 `d1-backup.yml` 은 시크릿이 없어 한 번도 백업하지 못했다. Cloudflare MCP 로 해 보니 내보내기 요청과 R2 올리기는 되지만
내보낸 파일을 받는 주소가 그 실행 환경에서 403 이었고(시도하다 58바이트짜리 `d1/rootorial-2026-12-09-mcp-test.sql` 이 버킷에 남았다. 35일 규칙으로 지워진다),
MCP 는 세션이 있을 때만 돈다. 그래서 Worker 의 binding 으로 한다: 토큰이 없다.

- `src/features/backup/`: 덤프(스키마·줄·AUTOINCREMENT 자리·색인, 표마다의 SELECT 를 batch 하나로) → gzip → R2 `d1/rootorial/<날짜>.sql.gz` + `latest.json`.
  cron `17 18 * * *`(03:17 KST). `wrangler.jsonc` 에 R2 binding `BACKUPS` 와 cron. `.github/workflows/d1-backup.yml` 삭제(보호 경로).
- `tests/d1-backup.test.mjs` 5개: 실제 마이그레이션 12개를 올린 DB 를 덤프해 빈 DB 에 올리면 스키마·줄·sqlite_sequence 가 같다, 저장한 gzip 의 sha256 이 맞다 등.
  결함을 심어 봤다: 따옴표 이스케이프를 빼면 2 통과·3 실패, sqlite_sequence 를 빼면 3 통과·2 실패, 되돌리면 5 통과.
- 로컬 Workers 런타임(`vite dev`, `/cdn-cgi/handler/scheduled?cron=17+18+*+*+*`): `[backup] stored d1/rootorial/2026-12-09.sql.gz (3432 bytes, … 22 tables, 20 rows)`.
  그 파일을 `node scripts/verify-d1-backup.mjs` 로 올려 봄: 22 표, integrity ok, 외래 키 위반 0, latest.json 과 일치(종료 0).
- `node tools/gates.mjs --base origin/main`: 1·2·4·5·6 PASS, 판정은 "게이트는 통과, 보호 경로가 바뀌어 사람이 본다"(종료 1).
  `npm test` 674 통과·실패 0. 린트 807 → 807. Worker gzip 2293.89 → 2295.48 KiB(+0.07%).
  처음 돌렸을 때 실패 둘: 4(덤프 모듈이 서버 모듈 이름이 아니었다 → `d1-dump.server.ts`), 2(`check:facts`: 장부가 소스 문자열 개수를 적고 있어 무관한 변경에도 낡았다고 나왔다 → 그 개수를 장부에서 뺐다).
- `wrangler deploy --dry-run`: `env.BACKUPS (rootorial-backups) R2 Bucket` 이 붙는다.
- 확인하지 못한 것: 운영에서의 첫 백업(합친 뒤 다음 03:17 KST), 운영 백업으로의 되살리기 확인.

## 2026-12-09 · 챕터 브라우저 시험을 로그인 없이 (test/chapter-specs-without-login, 기준 main `2ce4002`)

배경: `e2e/` 의 51개 파일 가운데 26개(61 시험)는 Clerk 관리자 로그인이 있어야 돌게 돼 있었고, CI 에는 Clerk 시크릿이 없어 **한 번도 돌지 않았다**
(조용히 건너뜀). 이 시험들이 보는 것은 관리자 미리보기의 챕터 화면이고, 같은 화면을 content-preview 서버(3101)가 로그인 없이 낸다.

- `e2e/helpers.ts`: `previewAddress`·`publicAddress`·`signInAsAdminIfConfigured`·`previewBanner`·`completionButton`·
  `expectCompletionClosedInPreview`·`withoutClosedPageNotice`. `E2E_ADMIN_EMAIL` 이 있으면 예전처럼 실제 로그인으로 돈다.
- 처음 돌렸을 때 61 가운데 57 실패. 나눠 보면: 실행 방식의 차이 35(배너 문구, 완료 단추. helper 로 흡수), 낡은 기대값, 그리고 실제 결함.
- **시험이 찾은 실제 결함(고침)**:
  - 실습 터미널 아래 두 링크(unkernel 소스, 라이선스)의 높이가 18px 였다 → 44px(`.linux-runtime-notes a`). 3개 챕터 시험이 잡았다.
  - Infrastructure 6(영어, 390px): probe 줄이 4–5px 넘쳤다 → 좁은 화면에서 두 줄로.
  - Infrastructure 8(영어, 390px): `data.internal:3306` 같은 긴 값이 카드보다 넓어 11–14px 넘쳤다 → 카드 안에서 줄바꿈.
- **낡은 기대값(시험을 고침)**: 내용 검수에서 바뀐 문구(사례 제목, 복구 단추, TCP 타임라인의 상태 이름, JSPI 안내), 초기화 뒤 초점이 가는 곳(예측으로 돌아간다),
  영어 화면에서 한국어 배너를 기대하던 것, 닫힌 공개 주소를 열 때 Chrome 이 남기는 404 콘솔 오류 한 줄.
- 지금: Infrastructure 8개 파일 16/16, Linux 9개 파일 19/19 통과. `playwright.anonymous.config.ts` 의 목록에 이 17개를 더했다(19 → 36 파일).
  **Transformer 9개 파일(26 시험)은 아직 넣지 않았다: 23개가 실패한다**(활동의 구조가 바뀜). 다음에 고친다.
- 로컬 Chrome, 전체 목록(153 시험): 3 workers 로 게이트와 함께 돌렸을 때 147 통과·6 실패("Target crashed", hydration 대기). 그 6개 파일을 1 worker 로 다시 돌리면 39/39 통과: 부하 때문으로 본다. CI 는 1 worker 다.
- `node tools/gates.mjs --base origin/main`: 1·2·4·6 PASS(`npm test` 674 통과, Worker gzip −0.01%), 5 는 경고가 807 → 782 로 줄어 허용 목록을 좁히라고 실패
  → `tools/lint.allow` 를 좁혔다(`noNonNullAssertion` 의 `process.env.E2E_ADMIN_EMAIL!` 25건이 없어짐). `tools/` 는 보호 경로라 Gates job 은 사람이 보라고 빨갛게 나온다.

## 2026-12-09 · Transformer 챕터 브라우저 시험 9개 (test/transformer-chapter-specs, 기준 main `2ce4002` + #74)

#74 에서 미뤄 둔 9개 파일(26 시험)을 고쳐 `playwright.anonymous.config.ts` 의 목록에 넣었다(36 → 45 파일).
처음에는 26 가운데 23 실패. 챕터가 "핵심 경로 + 선택 심화"로 나뉜 뒤(#53) 시험이 따라오지 못한 것이 대부분이다.

- **낡은 기대값(시험을 고침)**:
  - 디버거·NumPy 재현·독립 연습이 접힌 `선택 심화` 안으로 들어갔다 → `e2e/optional-depth.ts` 의 `openAllOptionalDepth` 로 독자처럼 요약을 눌러 편다.
  - 이해 확인이 라디오에서 단추(`aria-pressed`)로 바뀌었다 → `[data-question-id] [data-option-value]` 로 고른다.
  - 단계 고르기가 `role="tab"`·`aria-selected` 로 바뀌었다(행렬의 칸은 그대로 단추·`aria-pressed`).
  - 바뀐 문구: 이해 확인을 마친 뒤의 안내(디버거는 완료 조건이 아니다), 실습 머리말(`CORE LAB · 핵심 3 + 선택 2 · …`), 초기화 단추의 이름, gradient 추적의 이름.
  - 같은 글이 두 곳에 나와 strict 위반이 된 곳(연습의 탭과 바닥줄, EXPECTED/ACTUAL)은 어느 쪽인지 적었다.
  - Self-Attention 의 head·query 고르기는 "고급 검사 설정" 안에 있다 → 펴고 고른다.
  - 클릭이 hydration 보다 먼저 가면 사라진다 → 미리보기를 연 뒤 `data-hydrated` 를 기다린다(`linux-networking-chapter-routes` 도 같은 까닭으로 한 번 실패해 고쳤다).
- **시험이 찾은 것(제품을 고침)**:
  - 고르기 묶음(`DirectChoiceGroup` 의 fieldset 꼴)이 같은 이름의 group 을 두 겹으로 냈다(fieldset + 안쪽 `role="group"`). 화면 낭독기가 두 번 읽는다 → 이름을 따로 주지 않으면 안쪽 group 을 두지 않는다.
  - Self-Attention·Transformer block·Mini Transformer 실습: 실행한 뒤 초점이 예측 묶음의 **첫** 선택지로 갔다. 고른 선택지로 간다(고른 것이 없으면 첫 선택지). `focusChoiceGroup`.
  - 이해 확인의 선택지에 `data-option-value` 를 달았다(시험이 답을 글이 아니라 값으로 고른다. 보이는 것은 그대로).
- **고치지 않고 적어 두는 것**: Transformer block 미리보기는 hydration 순간에 서버가 그린 `.chapter-frame` 을 통째로 갈아 끼운다(MutationObserver 로 봄: 제거와 `data-hydrated` 가 같은 틱).
  Vectors·Shell 에서는 일어나지 않는다. 그 사이에 편 `선택 심화` 는 다시 접힌다. 나머지 챕터는 재지 않았다.
- 로컬 Chrome: Transformer 9개 파일 26/26. `e2e/` 전체를 한 번에(204 시험, 2 workers) 돌리면 178 통과·25 실패·1 건너뜀. 실패 25 가운데 24 는 이 목록 밖의 파일이다
  (`python-runtime` 11·`cross-browser` 9·`citations` 2: 다른 설정으로 도는 시험, `local-auth-discussion`·`social-discussion` 2: Clerk 필요). 목록 안의 1(`linux-networking-chapter-routes`)은 위에서 고쳐 2회 연속 통과.
  고친 뒤 목록 전체를 CI 설정(1 worker)으로 다시 돌리지는 않았다: CI 가 돌린다.
- `node tools/gates.mjs --base origin/main`: 1·2·4·5·6 PASS(`npm test` 674 통과, `test_gates` 28 통과, Worker gzip 2295.74 → 2295.66 KiB −0.00%), 3·7 NOT_TRIGGERED.
  린트 경고 782 → 780(`tools/lint.allow` 좁힘: `noUnusedVariables` 3 → 2 는 `linux-boot.spec.ts` 의 안 쓰는 변수, `useSemanticElements` 195 → 194 는 fieldset 안쪽의 `role="group"`). 판정은 "게이트는 통과, 보호 경로가 바뀌어 사람이 본다".
- CI 의 첫 실행(`cd51d11` 뒤 `b49fdf5`, Linux Chrome): 179 가운데 177 통과·2 실패. 실패를 check 의 주석으로 읽을 수 있게 CI 에서 Playwright 의 `github` reporter 를 켰다(로그·artifact 없이 읽힌다).
  - `transformer-block` 영어 390px: `.transformer-block-python-bridge` 가 9px 넘침. CI 의 글꼴(DejaVu Sans)에서만 난다: 문단의 `y=[3.438475,0.113746,1.676509,0.039093],` 이 끊기지 않았다.
    로컬에서 글꼴을 DejaVu Sans 로 바꿔 9px 를 재현 → `.article-section > p` 에 `overflow-wrap: break-word` → 0px. **제품 결함**(글꼴이 넓은 기기에서 본문이 옆으로 밀린다).
  - `linux-processes` 영어 390px: `.lesson-article` 안의 누를 것이 0개로 세어졌다. #74 의 CI 실패도 이 자리로 보인다(그때는 주석이 없어 읽지 못했다). hydration 순간의 틀 교체와 겹친 것으로 보고,
    Infrastructure·Linux 16개 파일의 미리보기 이동 33곳에도 `data-hydrated` 대기를 넣었다. 원인을 따로 확인하지는 못했다: 로컬에서는 재현되지 않는다.
  - 고친 뒤 로컬: 손댄 18개 파일 41/41. 게이트 다시: 1·2·4·5·6 PASS(`npm test` 674, gzip 2295.74 → 2295.66 KiB).

## 2026-12-11 · hydration 때 서버가 그린 챕터를 버리던 것 (fix/chapter-hydration-swap, 기준 main `d400b44` + #74 + #75)

#75 에서 적어 둔 "hydration 순간 챕터 틀이 갈린다"의 원인을 찾아 고쳤다. 미리보기만의 일이 아니라 **운영 번들의 공개 챕터**에서도 난다.

- 잰 방법: 문서가 뜨기 전에 MutationObserver 를 심고 `.lesson-article` 을 품은 노드가 지워지는지, `Loading chapter…`(`.chapter-loading-shell`)가 붙는지 적는다.
- 고치기 전(`vite build --mode e2e-anonymous` + `vite preview`, 공개 Shell 챕터 2회·Vectors 1회): 세 번 다 hydration 과 같은 틱에 챕터 틀이 지워지고 fallback 이 붙었다가 70–170ms 뒤 다시 그려졌다.
  개발 서버의 미리보기 8개 챕터 가운데 6개에서 같았다(나머지 2개는 chunk 가 먼저 와서 안 났다). 서버 쪽도 첫 응답에서 fallback 을 먼저 흘려보냈다.
- 원인: 챕터 본문은 `React.lazy` 다. 브라우저에서 loader 는 hydration 때 다시 돌지 않으므로 chunk 가 아직 없다. 그 사이 root 가 `data-hydrated` 를 켜며 다시 그리면,
  아직 chunk 를 기다리던 Suspense 경계가 갱신을 받아 React 가 서버 DOM 을 버리고 fallback 부터 다시 그린다. 독자는 스크롤·초점·펴 둔 섹션을 잃는다.
- 고침(`src/features/chapters/chapter-pages.tsx`, 두 챕터 route): 받아 둔 본문은 lazy 를 거치지 않고 바로 그린다. loader 가 서버와 클라이언트 이동에서 미리 받고,
  hydration 때는 route component 의 `preload()`(TanStack 이 hydration 전에 기다린다)가 주소의 챕터를 먼저 받는다. 미리보기 route 는 공개 route 처럼 나누지 않는다(`codeSplitGroupings: []`).
- 고친 뒤: 같은 운영 번들 3회 모두 지워진 노드 0·fallback 0. 개발 서버 미리보기 5개 챕터도 0.
- 회귀 시험 `e2e/chapter-hydration.spec.ts`(Shell·Transformer block, 익명 목록에 넣음: 46 파일). 고침을 빼면 실패한다(`fallback shown`, `removed div.continuous-chapter-frame` …), 넣으면 2/2.
- 처음 고친 꼴은 `chapterPage("id", …)` 로 등록부의 모양을 바꿨고 주장 장부가 그 모양을 읽고 있어 `check:facts` 가 실패했다(챕터 연결이 전부 빠짐). 등록부의 모양을 그대로 두는 쪽으로 다시 고쳤다.
- 로컬 Chrome 으로 익명 목록 46개 파일 전부: 181/181(2 workers, 14.5분).
- `node tools/gates.mjs --base origin/main`: 1·2·4·5·6 PASS(`npm test` 674, `test_gates` 28, Worker gzip 2295.5 → 2295.87 KiB +0.02%), 3·7 NOT_TRIGGERED. 판정은 "게이트는 통과, 보호 경로가 바뀌어 사람이 본다"(#74·#75 의 `tools/lint.allow`).
- 못 본 것: 실제 운영(rootorial.com)에서의 전후. 배포 뒤 같은 관찰로 볼 수 있다.

## 2026-12-12 · baton 호환성, 부채 정리(`dee1a1b`), 서버 권한 표·상태 전이 전수 시험 (기준 `dd47fdd` → `dee1a1b`)

- **`baton` 직접 실행과 구조·린트 부채 정리(`dee1a1b`)**:
  - `.node-version`·`mise.toml`(Node 22, `v22.23.5`) 추가, `baton.toml` 게이트 6 `evidence` 추가.
  - 층 구조 부채 9건 → 0건(`progress-repository.server.ts` 분리, `clerk-webhook.server.ts`·`system-events.server.ts` 이름 정리, `tools/structure.allow` 0건).
  - Biome `worker-configuration.d.ts` 제외(180건) 및 `noComponentHookFactories`·`noImplicitAnyLet`·`useOptionalChain`·`useIterableCallbackReturn`·미사용 심벌 정리로 린트 경고 780 → 533건(33 → 19규칙).
  - `baton gate --base dd47fdd --force-gate 1..7`: 1–7 모두 `PASS`(`npm test` 674/674, `tools/test_gates.mjs` 28/28, `lint` 0오류/533경고, Worker gzip 2295.94 KiB). 보호 경로(`baton.toml`, `biome.json`, `tools/*`, `scripts/report-curriculum-interactions.ts`) 변경으로 `NOT_GREEN`(종료 3).
- **서버 함수 권한 표·상태 전이 전수 시험(기준 `dee1a1b`)**:
  - `tests/server-fn-loader.mjs` + `tests/server-fn-harness.mjs`: 12개 마이그레이션을 올린 `node:sqlite` D1 어댑터·가짜 Clerk/DO/Queue 위에서 `src/features/*/*.functions.ts` 를 직접 실행.
  - `tests/server-permissions.test.mjs`(4 시험): `src/features/` 의 `createServerFn` 34개 전부를 `PERMISSION_MATRIX`(`admin` 10·`authenticated` 14·`public` 10)로 고정하고, 익명·일반 학습자·타인·관리자 경계, 소유권·세션 격리·익명 프라이버시(PII 미기록)·`content-preview` 운영 차단을 검증.
  - `tests/state-transitions.test.mjs`(4 시험): 게시(`draft`·`published`·`archived` 3×3 행렬·예약·낙관적 잠금), 토론(`visible`↔`hidden`→`deleted`·차단·게시 연동), 주장 장부(`undecided`↔`confirmed`↔`rejected`↔`cleared`·undo·충돌), 피드백/시스템 이벤트(`pending`→`queued`→`delivered`/`dead`) 전수 검증.
  - `baton gate --base dee1a1b --force-gate 1..7`: **종료 0(`판정: 초록`)**. 1 타입 `PASS`, 2 테스트 `PASS`(`# tests 682`, `# pass 682`, `# fail 0`), 3 마이그레이션 `PASS`(12 파일, 22 표), 4 층 구조 `PASS`(0건), 5 린트 `PASS`(`오류 0, 경고 533 (허용 533), 파일 548개`), 6 번들 `PASS`(gzip 2295.94 KiB, 15.4%), 7 배포 순서 `PASS`.
