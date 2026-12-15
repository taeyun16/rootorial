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

## 2026-12-14 미발행 학습 콘텐츠 접근 범위

기준 `dd1b807`과 로컬 작업 트리를 Node 22.23.5에서 비교했다. 발행 상태와 운영 D1은 변경하지 않았다.

- `node tools/gates.mjs --base HEAD` 종료 0, GREEN. 타입 검사 3개, `npm test` 683개 통과(실패·건너뜀 0), 커리큘럼 상호작용 검사 통과. 구조 위반 0개, 린트 오류 0개와 기존 경고 533개. 마이그레이션과 D1 배포 순서 검사는 변경 대상이 없어 발동하지 않았다.
- Worker 크기는 gzip 2,296.17 → 2,295.87 KiB, 압축 전 10,100.44 → 10,096.39 KiB였다. Wrangler dry-run만 실행했다.
- `node --experimental-strip-types --test tests/server-permissions.test.mjs`에서 변경 전 관리자 전체 목록이 없어 4개 통과, 1개 실패를 재현했다. 변경 뒤 5개 모두 통과했다. 서버 함수 34개의 권한 분류 중 관리자 전용은 11개다. 익명·학습자·관리자의 공개 경로는 모두 기본 공개 장 2개만 허용했다. 미리보기에서는 관리자에게 구현된 32개 장을 허용하고 계획 단계 8개 장을 거부했다. Clerk와 D1 장애도 검사했다. 이 검사는 모의 신원과 마이그레이션을 적용한 메모리 SQLite를 사용한다.
- `npm run test:runtime` 종료 0. 로컬 workerd와 D1에서 진도 저장·읽기·재시작·사용자 분리, 연습 모드 쓰기 제한, 빌드된 앱의 테스트 신원 거부를 확인했다.
- `node_modules/.bin/playwright test -c outputs/review-20261214/access.config.ts` 종료 0. 브라우저 231개 중 최초 통과 229개, 재시도 통과 2개(`attention.spec.ts:62`의 실행 전 피드백, `chapter-hydration.spec.ts:11`의 Transformer 블록 이동 중단), 최종 실패·건너뜀 0개. 일반 개발 모드에서는 별도로 `node_modules/.bin/playwright test -c outputs/review-20261214/dev-check.config.ts` 종료 0, 과정 5개와 장 32개가 모두 200이었다.
- 별도 로컬 복사본과 새 D1에서 `node_modules/.bin/playwright test`로 모의 신원 5개 시나리오를 실행해 최종 5개 통과, 실패 0개를 확인했다. 실제 Clerk 가입·로그인은 개발 키가 없어 확인하지 못했다. 운영 URL의 익명 조회는 첫 장 2개가 200, 미발행 최적화 장이 404, 미리보기 목록과 상세가 Cloudflare Access 로그인 화면이었다. 운영 관리자 세션으로는 확인하지 않았다.

### 별도 Clerk 개발 앱 연동 후 재검사

`Rootorial E2E` 개발 인스턴스와 로컬 E2E D1에서 `node e2e/run-local-e2e.mjs --config outputs/review-20261214/auth.config.ts`를 실행했다. 첫 실행은 6/8, 두 번째는 7/8이었다. 테스트가 관리자 권한 확인, 토론 화면 초기화와 복구 반영, 인증 코드 발송 응답을 기다리도록 보완했다. 최종 실행은 종료 0, **8개 통과(재시도·실패·건너뜀 0개)**였다. `npm run check:e2e`, `npx --no-install tsc --noEmit`, `npm run check:runtime`도 각각 종료 0이었다.

실제 Clerk 개발용 계정과 테스트 이메일 인증 코드를 사용했다. 종료 후 Clerk MCP의 사용자 수와 로컬 D1 발행 변경 건수는 모두 0이었다. 외부 메일함 배달과 운영 로그인은 검사하지 않았다. 운영 배포는 수행하지 않았다.

## 2026-12-14 학습 콘텐츠와 실습 판정 개선

기준 커밋 `dd1b807`과 로컬 작업 트리를 Node 22.23.5에서 비교했다. 크기에는 앞서 작업한 접근 범위 변경도 포함된다. 퀴즈 비교의 기준은 같은 날 개선 전에 기록한 32장의 렌더링 결과다.

- `node tools/gates.mjs --base HEAD` 최종 종료 0, GREEN. 타입 검사 3개, `npm test` 685개 통과, 실패 0개. 커리큘럼 상호작용 검사 통과. 구조 위반 0개, 린트 오류 0개, 기존 경고 533개. 마이그레이션과 D1 배포 순서 검사는 해당 변경이 없어 발동하지 않았다. Worker dry-run은 gzip 2,296.17 → 2,319.05 KiB(+1.00%), 압축 전 10,100.44 → 10,164.34 KiB(+0.63%)였다.
- 첫 실행은 종료 1, 676/685였다. `tests/rendered-html.test.mjs`의 양언어 SSR 검사 중 Transformer Block, network namespace, veth and routing, egress NAT, service discovery, network policy, availability, network observability and capacity, namespace platform capstone의 이전 문구 기대값을 새 도입과 안내에 맞췄다. SSR 재검사 29/29. 이후 브라우저 검사를 추가할 때 린트가 경고 534개로 한 번 더 실패했다. 문항 ID의 존재를 명시적으로 검사해 경고를 없앴다.
- `npm run check:facts`가 수정한 파일의 소스 위치 차이를 보고했다. `npm run generate:facts`로 장부를 갱신한 뒤 재검사 종료 0. 관찰 396개, 출력 주장 62개 모두 근거 있음, 주장 14개, 발견 0개.
- 작업 중 `node_modules/.bin/playwright test -c outputs/learning-fixes/browser.config.ts`로 익명 Chromium 234개를 실행했다. 첫 시도 233개 통과, `attention.spec.ts:210` 영어 390px 화면은 페이지 로드 시간 초과 후 재시도 통과, 최종 실패·건너뜀 0개. 최초 실행용 zsh 스크립트는 Playwright 결과 저장 후 읽기 전용 변수에 대입해 종료 1이었다. 이후 종료 코드 전달을 수정했다. 이 실행의 로컬 미리보기에는 발행 목록 DB 오류 로그가 있어 발행 상태 검증 근거로 쓰지 않았다.
- 보기와 힌트를 다듬은 뒤 `node_modules/.bin/playwright test -c outputs/learning-fixes/final.config.ts` 종료 1, 71/72. `infrastructure-network-policy.spec.ts:164`의 한국어 검사에서 바뀐 INPUT 보기를 찾지 못해 선택자를 고쳤다. 별도의 마이그레이션된 로컬 D1에서 `/bin/zsh outputs/learning-fixes/regress.sh`로 `node_modules/.bin/playwright test -c outputs/learning-fixes/regress.config.ts --grep 'each wrong option|FORWARD, INPUT|English draft keyboard-usable'` 실행, 종료 0. 방화벽 2개와 과정·언어별 오답 피드백 8개가 재시도 없이 모두 통과했다. 검사 범위가 겹치므로 실행별 건수는 합산하지 않았다.
- 390×844에서 4개 과정 32장의 한국어와 영어 화면 64개를 확인했다. 가장 긴 보기만 골라 맞힌 수는 한국어 119 → 57개, 영어 104 → 53개(각 160문항)였다. 같은 길이면 앞의 보기를 골랐다. 이 방법만으로 만점인 장은 각각 8 → 0개, 6 → 0개였다. 양쪽 언어의 모든 문항에 두 오답별로 다른 힌트와 유효한 본문 복습 대상이 있었다. 답 하나를 바꾸면 나머지 네 문항의 피드백이 유지됐다. 퀴즈만으로 완료되는 장은 없었다.
- 네트워킹 3~6장 양쪽 언어에서 출력 해석 문항을 비우거나 틀리면 완료가 잠기고, 정답을 제출하면 열리고, 수정하면 다시 잠겼다. 실제 커널 실습은 예상 결과 표시와 명령 순서를 검사했다. 임의의 콘솔 출력이 성공인지 자동 판독하지 않는다. 계획 단계 8장과 실제 학습자의 이해도는 평가하지 않았다. 운영 배포나 발행 변경은 하지 않았다.

로컬 비교 화면과 원자료는 `outputs/learning-fixes/index.html`, `chapters.csv`, `compare.jsonl`에 있다. 임시 실행 설정과 결과는 Git에서 제외한다. 전 과정의 오답·힌트·복습 링크 검사는 `e2e/learning-audit-improvements.spec.ts`에 남겼다.

## 2026-12-14 두 조건을 비교하는 선택 실습

기준 `dd1b807`과 로컬 작업 트리 전체를 Node 22.23.5에서 비교했다. 4개 과정 32장의 이해 확인 뒤에 각 장에 맞는 직접 입력 문제를 추가했다. 기존 필수 실습, 완료 판정과 진도 저장에는 연결하지 않았다.

- `node tools/gates.mjs --base HEAD` 최초 종료 1, 684/685. Self-Attention 도입 문구 변경으로 `tests/rendered-html.test.mjs`의 양언어 SSR 검사에서 이전 문장을 찾지 못했다. 양쪽 기대 문구를 새 질문에 맞춘 뒤 최종 종료 0, GREEN. 타입 검사 3개와 `npm test` 685개 통과, 실패 0개. 커리큘럼 상호작용 검사 통과, 구조 위반 0개, 린트 오류 0개와 기존 경고 533개. 마이그레이션과 D1 배포 순서 검사는 해당 변경이 없어 발동하지 않았다.
- Worker dry-run은 gzip 2,296.17 → 2,331.59 KiB(+1.54%), 압축 전 10,100.44 → 10,204.79 KiB(+1.03%)다. 직전 작업 트리의 gzip 2,319.05 KiB와 비교하면 12.54 KiB 늘었다. `npm run generate:facts`로 소스 위치를 갱신했다. `npm run check:facts` 종료 0. 관찰 396개, 출력 주장 62개 전부 근거 있음, 주장 14개, 발견 0개.
- `/bin/zsh outputs/paired-practice/pairs.sh` 첫 실행은 6/8이었다. 인프라 한국어의 가용성 장과 영어의 네트워크 정책 장에서 클릭 대상이 안정되기를 기다리다 시간 초과됐다. 별도 화면 검사 5개에서 셸 실습의 긴 경로가 입력칸에서 잘리는 현상을 발견했다. `/bin/zsh outputs/paired-practice/repro.sh`는 기존 Vite 실행 중 중복 실행 제한으로 시작되지 않아 종료 후 재검사했다. `compare two cases · linux-systems · ko`의 첫 장에서 입력칸 너비 검사가 실패했다. 문제의 작업 디렉터리를 /work와 /work/lab으로 짧게 하고 풀이의 두 경로가 자연스럽게 줄바꿈되도록 했다.
- 빌드와 분리해 `/bin/zsh outputs/paired-practice/final.sh`로 `node_modules/.bin/playwright test -c outputs/paired-practice/final.config.ts` 실행. 종료 0, 13개 통과, 실패·재시도·건너뜀 0개. 360px Chromium에서 32장 × 2개 언어의 빈 답 제한, 일부 오답, 힌트와 풀이, 수정 후 재채점, 입력칸과 문서 너비, 완료 제한, 초기화와 포커스 이동을 확인했다. 별도 5개 장의 화면을 360·390·1280px 중 한 너비에서 확인했다. 로컬 화면 기록은 `outputs/paired-practice/index.html`에 남겼다. 실제 학습자의 이해도 변화는 측정하지 않았고 배포하지 않았다.

## 2026-12-14 오답 복습과 재도전

기준 커밋 `dd1b807`과 로컬 작업 트리를 Node 22.23.5에서 비교했다. 익명 Chromium과 마이그레이션한 로컬 D1을 사용했다. 실행 설정과 캡처는 `outputs/retry-practice`에 두고, 반복 검사 코드는 `e2e/learning-audit-improvements.spec.ts`에 추가했다.

- `/bin/zsh outputs/retry-practice/before.sh` 종료 1, 0/4. 한국어 360px와 영어 1440px에서 `review loop returns to the missed question`은 오답 링크가 2개여야 하는데 0개였다. `review loop retries just the incorrect prediction`은 오답만 다시 푸는 버튼이 없었다. 구현 후 `/bin/zsh outputs/retry-practice/focus.sh` 종료 0, 4/4.
- `/bin/zsh outputs/retry-practice/all.sh`로 `node_modules/.bin/playwright test -c outputs/retry-practice/all.config.ts` 실행. 종료 0, 19개 통과, 재시도·실패·건너뜀 0개. 32장 × 두 언어 × 5문항의 각 보기 세 개를 제출하고, 채점 결과에서 오답 목록의 대상과 순서를 대조했다. 320문항에서 오답별 힌트 두 개와 복습 대상이 존재했다. 문항마다 한 번씩 본문에 갔다가 해당 문항으로 돌아와 포커스와 임시 링크 제거를 확인했다. 이 반복 검사에는 DOM 클릭을 사용했다. 별도로 벡터 장에서 키보드와 포인터로 오답 목록에서 복습, 복귀, 다음 오답 이동, 재채점과 이어보기 위치를 확인했다. 기존 세 전이 문제의 키보드·이어보기 검사는 360·390·1440px에서 통과했다.
- 전체 초기화를 ‘두 답 모두 지우기’로 명확히 구분하고 힌트를 해당 입력칸의 접근성 설명으로 연결했다. `/bin/zsh outputs/retry-practice/final.sh`로 `node_modules/.bin/playwright test -c outputs/retry-practice/final.config.ts` 실행. 종료 0, 13개 통과, 재시도·실패·건너뜀 0개. 전체 64개 화면에서 비교 과제의 채점과 초기화를 검사했다. 한국어 모바일과 영어 데스크톱의 벡터 장에서 오답만 다시 풀 때 정답 유지, 오답 칸으로 포커스 이동, 힌트의 접근성 설명, 두 오답과 전체 초기화도 확인했다. 앞선 검사와 중복이 있어 통과 개수를 합산하지 않았다. 390px 화면 기록은 로컬 `outputs/retry-practice/index.html`에 있다.
- `node tools/gates.mjs --base HEAD` 최초 종료 1. `ConceptCheckRenderer.tsx`에서 DOM의 prepend와 Worker의 동명 메서드가 충돌해 TS2345가 발생했다. 같은 오류로 `npm test`도 빌드 단계에서 멈췄다. 복귀 링크를 넣을 때 `insertBefore`를 쓰도록 변경했다. 이후 `/bin/zsh outputs/retry-practice/confirm.sh`로 한국어·영어 복습과 복귀를 재검사해 종료 0, 2/2를 확인했다.
- 두 번째 전체 검사는 종료 1, 684/685. `tests/foundation-path.test.mjs`의 `an unsubmitted concept check includes choices but no answer, explanation, or review hint`에서 단일 컴포넌트를 변환하던 테스트 로더가 ChapterStartLink를 읽지 못했다. 실제 링크 컴포넌트도 변환하고 정적 HTML 검사에서는 스타일시트를 제외했다. 제출 전 오답 이동 링크가 없는지도 검사한다. `node --experimental-strip-types --test tests/foundation-path.test.mjs` 종료 0, 3/3.
- 최종 `node tools/gates.mjs --base HEAD` 종료 0, GREEN. 타입 검사 3개, `npm test` 685개 통과, 실패 0개. 커리큘럼 상호작용 검사 통과. 구조 위반과 린트 오류는 각각 0개, 기존 경고 533개. 마이그레이션과 D1 배포 순서 검사는 해당 변경이 없어 발동하지 않았다. Worker dry-run은 gzip 2,296.17 → 2,332.84 KiB(+1.60%), 압축 전 10,100.44 → 10,210.33 KiB(+1.09%)다. 앞선 선택 실습 작업 트리보다 gzip 1.25 KiB 늘었다. `npm run check:facts`에서 관찰 396개, 출력 주장 62개 전부 근거 있음, 주장 14개, 발견 0개를 확인했다.
- 사용자 답안을 새로 저장하지 않는다. 이어보기는 현재 시도의 문항·채점 버튼 대신 퀴즈가 있는 절을 기억한다. 실제 보조기기 사용과 학습자의 이해도는 확인하지 않았다. 운영 배포와 발행 변경은 하지 않았다.

## 2026-12-14 비교 실습의 입력 형식과 오답별 힌트

기준 커밋 `dd1b807`과 로컬 작업 트리를 Node 22.23.5에서 비교했다. 브라우저 검사는 마이그레이션한 로컬 D1과 익명 Chromium으로 진행했다. 확인한 화면 네 장과 과정별 예시를 `outputs/prediction-feedback/index.html`에 모았다.

- `node --experimental-strip-types --test tests/prediction-input.test.mjs`는 구현 전 종료 1로 `ERR_MODULE_NOT_FOUND`가 발생했다. 구현 후 종료 0, 4개 통과, 실패 0개. 정수의 전각 숫자와 천 단위 쉼표, 숫자로 해석할 수 없는 입력, IPv4 범위, 절대 경로 형식과 대소문자를 검사했다.
- `/bin/zsh outputs/prediction-feedback/before.sh` 종료 1, 0/2. `prediction input distinguishes format, reasoning and a corrected answer`에서 한국어와 영어 모두 입력값 ８과 6x에 정수 입력 안내 대신 두 칸의 개념 힌트를 표시했다.
- 구현 후 `/bin/zsh outputs/prediction-feedback/final.sh`로 `node_modules/.bin/playwright test -c outputs/prediction-feedback/final.config.ts` 실행. 종료 0, 13개 통과, 실패·재시도·건너뜀 0개. 360px에서 32장 × 2개 언어의 입력 형식 오류와 포커스, 각 조건의 예시 오답, 그 외 오답, 풀이, 정답 수정, 초기화와 가로 넘침을 확인했다. 벡터 장에서는 한국어 360px와 영어 1280·1440px에서 오답 재도전 시 정답과 힌트가 유지되는지도 확인했다. 390px에서 두 종류의 힌트가 동시에 나오는 경우 각 칸의 접근성 설명을 검사했다.
- `node tools/gates.mjs --base HEAD` 종료 0, GREEN. 타입 검사 3개, `npm test` 689개 통과, 실패 0개. `npm run check:curriculum-interactions` 통과, `npm run check:facts` 관찰 396개, 출력 주장 62개 모두 근거 있음, 주장 14개, 발견 0개. 구조 위반 0개, 린트 오류 0개, 기존 경고 533개. 마이그레이션과 D1 배포 순서는 해당 변경이 없어 검사 대상에서 제외됐다.
- Worker dry-run은 gzip 2,296.17 → 2,338.08 KiB(+1.83%), 압축 전 10,100.44 → 10,221.64 KiB(+1.20%)다. 직전 오답 복습 작업 트리와 비교하면 gzip 2,332.84 → 2,338.08 KiB(+5.24 KiB)다.
- 두 오답의 개별 힌트와 공유 힌트가 각 입력칸의 접근성 설명에 정확히 연결되는지 회귀 검사에 추가했다. `npm run check:e2e` 종료 0. `/bin/zsh outputs/prediction-feedback/combined.sh`로 `node_modules/.bin/playwright test -c outputs/prediction-feedback/combined.config.ts --grep 'prediction input'` 실행. 종료 0, 한국어와 영어 2개 통과, 실패·재시도·건너뜀 0개.
- 64개 예시 오답은 수업 내용에 맞춰 선정했다. 사용자 답안을 추가로 저장하지 않는다. 실제 오답 빈도, 학습 효과와 보조기기 사용은 확인하지 않았다. 운영 배포와 콘텐츠 발행은 변경하지 않았다.

## 2026-12-14 비교 실습에서 다른 예제로 연습하기

기준 커밋 `dd1b807`과 로컬 작업 트리를 Node 22.23.5에서 비교했다. 기존 마이그레이션을 적용한 로컬 D1과 익명 Chromium을 사용했다. 반복 검사는 `e2e/learning-audit-improvements.spec.ts`에 두고, 예제 미리보기와 실제 화면은 `outputs/practice-scaffold/index.html`에 모았다.

- `/bin/zsh outputs/practice-scaffold/before.sh` 종료 1, 0/2. `practice example returns to the missed answer without revealing the solution`은 한국어·영어 모두 오답 뒤 다른 예제를 펼칠 요소가 없어 실패했다. 구현 후 `/bin/zsh outputs/practice-scaffold/focus.sh` 종료 0, 6/6. 한국어 360px와 영어 1280px에서 키보드 선택, 오답 힌트와 정답 해설, 원래 답안 유지, 틀린 입력칸으로 복귀, 재도전과 초기화를 검사했다. 네 과정에서 한 장씩 예제 화면을 확인했다.
- `node tools/lint_gate.mjs --allow tools/lint.allow` 처음 종료 1, 기존 경고 533개에서 535개로 증가했다. `useSemanticElements`와 `noArrayIndexKey`가 각각 1건 늘어 예제에 fieldset과 legend를 적용하고 보기 문구를 키로 사용했다. 재검사 종료 0, 533개. `npm run check:e2e` 종료 0.
- 모바일 화면을 검토한 뒤 오답을 고른 보기의 배경을 오답 안내와 같은 색으로 구분했다. `/bin/zsh outputs/practice-scaffold/header.sh` 종료 1, 0/1. `chapter header keeps its name and progress on one line on small screens`에서 360px의 Rootorial 이름이 2줄로 갈라졌다. 좁은 화면에서는 장 번호를 남기고 작은 진도 막대를 숨겼다. 로그인 등으로 공간이 더 좁아지면 홈 아이콘을 유지하고 이름을 숨긴다.
- `/bin/zsh outputs/practice-scaffold/final.sh`로 `node_modules/.bin/playwright test -c outputs/practice-scaffold/final.config.ts` 실행. 종료 0, 19개 통과, 실패·재시도·건너뜀 0개. 32장 × 한국어·영어 × 두 보기를 검사했다. 입력 형식 오류와 개념 오답을 구분하고, 오답 힌트와 정답 해설, 원래 입력값 유지, 정답 미리 노출 방지, 키보드 복귀와 재채점, 완료 조건 유지와 가로 넘침을 검사했다. 익명 벡터 장 상단은 320·360·390·430·480px에서 이름과 장 번호가 각각 한 줄에 표시됐다.
- `python3 outputs/practice-scaffold/report.py`와 `python3 outputs/practice-scaffold/verify.py` 종료 0. 별도 HTML 미리보기의 32개 장에 대해 원본과 문구 및 정답을 대조하고 64개 문항 묶음, 128개 선택지, 5개 내부 링크 대상, 5개 화면 캡처를 확인했다. 브라우저 동작 검사는 앱에서 진행했다.
- `node tools/gates.mjs --base HEAD` 종료 0, GREEN. 타입 검사 3개와 `npm run check:curriculum-interactions` 통과. `npm test` 689개 통과, 실패 0개. 구조 위반 0개, 린트 오류 0개, 기존 경고 533개. 마이그레이션과 D1 배포 순서는 관련 변경이 없어 검사 대상에서 제외됐다. Worker dry-run은 gzip 2,296.17 → 2,348.06 KiB(+2.26%), 압축 전 10,100.44 → 10,246.80 KiB(+1.45%)다. 직전 작업 트리의 gzip 2,338.08 KiB에서 9.98 KiB 늘었다.
- 예제의 선택은 화면에서만 유지하며 기존 장 완료 판정에 반영하지 않는다. 실제 학습 효과와 보조기기 사용, 로그인한 상태의 상단 레이아웃은 확인하지 않았다. 운영 배포나 발행은 변경하지 않았다.

## 2026-12-15 모바일 계정 메뉴와 오답 재도전

기준 커밋 `dd1b807`과 로컬 작업 트리를 Node 22.23.5에서 비교했다. `Rootorial E2E` Clerk 개발 인스턴스, 로컬 E2E D1과 Chromium의 터치 입력을 사용했다. 상단 메뉴를 수정하기 전과 후의 측정치와 화면을 `outputs/mobile-practice/index.html`에 정리했다.

- `/bin/zsh outputs/mobile-practice/auth.sh before`에서 `node e2e/run-local-e2e.mjs --config outputs/mobile-practice/auth.config.ts` 실행. 종료 1, Clerk 설정 1개 통과, `headers guest`, `headers learner`, `headers admin` 3개 실패. 760px 이하 장 상단에서 로그인과 가입을 모두 숨기고, 홈과 과정에서는 관리자 링크도 숨겼다. 320px 영문 벡터 장에서는 관리자 링크가 한국어 세 줄로 갈라졌다. 프로필 버튼은 28 × 28px였다.
- `npm run check:e2e` 종료 0. `node tools/lint_gate.mjs --allow tools/lint.allow` 최초 종료 1, `noNonNullAssertion` 경고가 1건 늘었다. `e2e/mobile-account.spec.ts`가 빠진 요소 이름을 명시해 실패하도록 변경했다. 재검사 종료 0, 기존 경고 533개.
- `/bin/zsh outputs/mobile-practice/auth.sh after` 종료 0, 8개 통과, 실패·재시도·건너뜀 0개. Clerk 설정 1개, 상태별 화면 측정 3개, `e2e/mobile-account.spec.ts` 3개, `e2e/preview-access.spec.ts` 1개다. 320px에서 로그인·가입 창 열기와 관리자 미리보기 진입, 360px에서 학습자 메뉴 열기, 비교 실습 중 언어 전환과 오답 재도전을 확인했다. 일반 계정은 미발행 장과 미리보기에 접근하지 못했다. 허용된 관리자 계정에서 구현한 32장이 미리보기에 표시됐다.
- `python3 outputs/mobile-practice/summary.py` 종료 0. 홈, Transformer 과정, 벡터와 셸 장 × 한국어·영어 × 320~1280px의 13개 너비 × 비로그인·학습자·관리자, 총 312개 조건을 변경 전후에 비교했다. 역할별 104건에서 로그인 숨김은 72 → 0건, 가입 숨김은 36 → 0건, 관리자 링크 숨김은 36 → 0건이다. 프로필의 터치 영역이 가로나 세로로 44px 미만인 경우는 학습자·관리자 합계 208 → 0건이다. 변경 후 문서 가로 넘침은 0건이었다.
- Clerk 플러그인에서 개발 인스턴스 사용자는 실행 전후 각각 0명이고 임시 Worker 설정 파일은 제거됐다. 로컬 E2E D1 발행 변경은 0건이다. 실기기와 운영 환경의 동작은 확인하지 않았다. 운영 배포와 발행 변경은 하지 않았다.
- `node tools/gates.mjs --base HEAD` 종료 0, GREEN. 타입 검사 3개와 커리큘럼 상호작용 검사 통과. `npm test` 689개 통과, 실패 0개. 구조 위반 0개, 린트 오류 0개, 기존 경고 533개. 마이그레이션과 D1 배포 순서는 관련 변경이 없어 검사 대상에서 제외됐다. Worker dry-run은 gzip 2,296.17 → 2,347.94 KiB(+2.25%), 압축 전 10,100.44 → 10,246.86 KiB(+1.45%)다. 직전 작업 트리의 gzip 2,348.06 KiB보다 0.12 KiB 작다.

## 2026-12-15 학습자 검토 후 8개 장 수정과 32개 장 용어 풀이

기준 커밋 `dd1b807`, Node 22.23.5. 기존 로컬 작업을 포함한 작업 트리에서 측정했다. 수정 전 관찰은 `outputs/learner-review-20261215/index.html`, 수정 전후 화면은 `outputs/learner-fixes/index.html`에 정리했다.

- `npm run check:curriculum-quality` 첫 실행에서 Mini Transformer 용어 수와 다른 세 과정의 22개 장 용어 제공 기준이 맞지 않았다. 인과 블록 추가에 따라 Mini Transformer를 5개에서 6개로 갱신했다. Linux 시스템, 네트워킹, 인프라 설계 22장은 용어 3개를 바로 보여 주고 2개를 펼쳐 본다. 한국어와 영어 정의를 모두 검사하는 회귀 테스트를 추가했다. 재검사 종료 0, 32장 유효.
- `node tools/gates.mjs --base HEAD` 첫 실행 종료 1. 사실 장부의 본문 위치와 예시가 달라 `npm run generate:facts`로 갱신했다. 재실행에서 685건 통과, 5건 실패. Mini Transformer 용어 수와 보고서 검증 두 건, RFC 8767 설명, 학습 용어 검사, 루프백 프록시의 포트 열기 제한이었다. 용어 수 기댓값과 세 문구를 수정하고 로컬 포트가 허용된 환경에서 최종 실행했다.
- 같은 명령 최종 종료 0, GREEN. `npm test` 690건 통과, 실패 0건. 타입 검사 3개, 상호작용 검사 통과. 출력 주장 62개 모두 관찰에 대응하고 발견 0건. 구조 위반 0건, 린트 오류 0건과 기존 경고 533건. Worker dry-run은 gzip 2,296.17 → 2,355.71 KiB(+2.59%), 압축 전 10,100.44 → 10,269.95 KiB(+1.68%)다. 마이그레이션과 D1 배포 순서는 검사 대상 변경이 없었다.
- `/bin/zsh outputs/learner-fixes/browser.sh browser` 첫 실행은 80건 통과, 13건 실패. 공개 페이지 주소가 기본 3100 포트를 가리켜 연결되지 않았다. 공개 3358, 미리보기 3359로 맞춘 뒤 `/bin/zsh outputs/learner-fixes/browser.sh after` 종료 0. Chromium 실습과 학습 흐름 29건, 360px에서 32장 한영 용어와 가로 넘침 64건, 총 93건 통과. 첫 필수 과제와 초기화, 미리 보이던 상태와 결과, 서브넷 오답 힌트와 진행률을 확인했다.
- `/bin/zsh outputs/learner-fixes/browser.sh verify --grep 'verify local review|networking-from-a-packet|network-policy-and-firewalls|service-discovery'` 종료 0. 최종 문구를 바꾼 3개 장의 한영 화면 6건, 서비스 탐색 실습 2건, 보고서 360px와 1280px 너비 및 이미지 14개 검사 1건 통과. 운영 배포, 발행, 로그인 계정은 변경하지 않았다. 실제 기기와 화면 낭독기 음성, 초보자 대상 학습 효과는 확인하지 않았다.

## 2026-12-15 학습자 검토 후 두 번째 수정 15개 장

`dd1b807f6479` 대비 기존 로컬 작업을 포함한 작업 트리에서 Node 22.23.5로 측정했다. Transformer, Linux 시스템, 인프라 설계에서 각 5장씩 한국어와 영어 안내·실습을 수정했다. 장별 관찰과 화면은 `outputs/p2-learning/index.html`에 있다.

- `npm run check` 최초 실패. 종합 실습의 용량 피드백이 선행 증거 평가에도 들어가 타입이 맞지 않아 시나리오 실행에만 남겼다. `npm run check && npm run check:e2e` 재검사 종료 0. `npm run generate:facts` 종료 0, 관찰 396건, 출력 주장 62건 모두 대응, 발견 0건. `npm run check:curriculum-quality` 종료 0, 32장 통과.
- `node tools/gates.mjs --base HEAD` 첫 실행 종료 1. 689건 통과, 1건 실패. `SSR-renders the bilingual network namespace chapter with test-only publication overrides`가 변경 전 영어 제목을 확인해 새 제목으로 수정했다. 같은 명령 최종 종료 0, GREEN. 타입 검사 3개, Python 자산과 커리큘럼 상호작용 검사 통과. `npm test` 690건 통과, 실패 0건. 구조 위반 0건, 린트 오류 0건, 기존 경고 533건. Worker dry-run은 gzip 2,296.17 → 2,359.33 KiB(+2.75%), 압축 전 10,100.44 → 10,280.28 KiB(+1.78%). 마이그레이션과 D1 배포 순서 검사 대상 변경은 없었다.
- `/bin/zsh outputs/p2-learning/browser.sh after` 종료 1. 76건 통과, 8건 실패. `infrastructure-namespace-platform` 한영 2건과 `linux-result-provenance` 저장장치 3건(360·390·1440px)이 이전 버튼·피드백을 확인했다. `optimization-trace` 2건(390·1440px)은 3101 포트로 접속해 미리보기 3359로 맞췄다. `linux-assembly` 한국어 1건은 화면 초기화 시간 초과였다.
- `/bin/zsh outputs/p2-learning/browser.sh verify --workers=2` 종료 0. 재시도 없이 Chromium 84건 통과, 실패와 건너뜀 0건. 실습과 학습 흐름 54건, 360px 한영 30건에서 용어와 가로 넘침을 확인했다. 영문 390px 종합 실습은 예시로 4/5, 대기열 100/128개 초과 사용, 설계 변경 후 1/5, 다른 안에서 동시 연결 180/240개 초과 사용, 적정 용량 선택과 네 상황 재실행 후 5/5를 확인했다. 각 자원은 한도의 70%까지 사용하도록 설정돼 있다.
- `python3 outputs/p2-learning/report.py`와 `/bin/zsh outputs/p2-learning/confirm.sh` 종료 0. 한영 종합 실습 화면 2건을 다시 촬영하고 360·1280px에서 보고서 15개 장과 이미지 14개, 가로 넘침 0px를 확인했다. 로컬 미리보기와 공개 경로로 검증했다. 실제 초보자 이해도 측정, 운영 배포와 발행 변경은 하지 않았다.

## 2026-12-15 학습 콘텐츠 배포와 첫 실습 점검

로컬 작업 커밋 `e7c25ee`와 테스트 호환성 수정 `4a79594`를 기준으로 삼았다. 원격 `dd47fdd`에서 분기해 기존 로컬의 게이트 정책 수정과 별도 상태 전이 테스트를 제외했다. 권한 검사와 필요한 도우미 3개 파일을 포함한 [PR #79](https://github.com/taeyun16/rootorial/pull/79)의 최종 후보는 `b9fe6c4`다. 병합 커밋 `b8f9d19`와 후보의 Git 트리 `20b8e0fa`가 같다. 발행 데이터와 D1 스키마에는 변경이 없다.

- 최초 배포 후보 `d4cab71`에서 `node tools/gates.mjs --base dd47fdd` 종료 0. 타입 검사 3개와 상호작용 검사 통과. 단위 검사 686건 통과, 구조 신규 0건, 기존 3건, 린트 오류 0건, 경고 780건. Worker dry-run은 gzip 2,296.18 → 2,359.30 KiB(+2.75%), 압축 전 10,100.62 → 10,280.46 KiB(+1.78%). 마이그레이션과 배포 순서 검사는 대상 변경이 없었다.
- [첫 CI](https://github.com/taeyun16/rootorial/actions/runs/49441481464)는 Node 22.13에서 권한 검사 3건(admin-only, authenticated, public and role-aware) 실패. `node --import ./outputs/older-sqlite.mjs --experimental-strip-types --test tests/server-permissions.test.mjs`로 로컬에서 SQLite의 setReturnArrays가 없는 조건을 재현했다. 수정 전 종료 1, 2건 통과, 3건 실패. 호환 처리 후 같은 명령과 기본 API 경로 모두 종료 0, 각각 5건 통과.
- [최종 PR CI](https://github.com/taeyun16/rootorial/actions/runs/49442005749)는 단위 686건, 비로그인 210건, Python 실행 11건, 교차 브라우저 36건 통과. Clerk 키가 없어 CI에서 생략한 출처 검사는 별도로 `/bin/zsh outputs/launch-review/citations.sh citations --project=practice citations.spec.ts --workers=1`로 로컬 미리보기에서 2건 통과, 종료 0.
- 배포 작업 트리에서 `/bin/zsh outputs/launch-review/launch.sh review --project=terms --workers=2` 종료 0. Chromium 390×844에서 32장 한영 64건 통과. `/bin/zsh outputs/launch-review/novice.sh novice --project=terms --workers=2` 종료 0. 셸의 말줄임표 입력과 과제 미완료, NAT 선택 실습의 일정한 포트 차이, 한국어 10장의 진입 화면 좌표를 검사한 3건 통과. `python3 outputs/launch-review/render.py`, `node outputs/launch-review/verify-report.mjs` 종료 0. 360·390·1280px에서 보고서 32개 장, 이미지 4개, 가로 넘침 0px를 확인했다. 안내 제안은 보고서에만 작성했다. 실제 초보자 대상 이해도 측정은 하지 않았다.
- 운영 도메인에서 2026-12-15 11:39 KST에 확인했다. Cloudflare Workers Builds의 `rootorial` 검사가 성공했다. `node outputs/launch-review/smoke.mjs` 종료 0. 홈과 llms.txt 200, 공개 벡터·셸 장의 한국어·영어 4개 응답 200, 미발행 30개 일반 주소 404, 미리보기 목록과 최적화 미리보기는 Cloudflare Access로 302 이동했다. 운영에서는 익명 Chromium으로 두 언어에서 벡터 오답 후 재선택과 셸 pwd 실행을 확인했다. 운영 관리자 로그인 뒤의 동작은 확인하지 않았다. 상세 기록은 `outputs/launch-review/index.html`과 `outputs/launch-review/smoke.json`에 있다.

## 2026-12-15 초보자의 첫 실습 진입과 셸·NAT 재도전

기준은 로컬 `92c4b60`이다. 발행 상태와 관리자 권한, 스키마는 그대로다. 로컬 미리보기에서 32장에 한영 시작 링크를 연결하고 Linux와 인프라 22장의 출력 안내를 해당 실습의 확인 질문으로 바꿨다. 셸은 예문과 채점 문장을 공유한다. NAT의 두 변환 쌍은 이제 포트 차이가 다르다.

- `npm run generate:facts` 종료 0. 관찰 396개, 관찰로 확인한 출력 주장 62/62개, 새 발견 0개. `node --experimental-strip-types --test tests/content-review.test.mjs` 종료 0, 28건 통과. `npm run check:curriculum-quality` 종료 0, 32개 장, 미해결 대상 0개.
- 첫 `node tools/gates.mjs --base HEAD`에서 단위 690/691 통과. 셸 본문에서 리다이렉션 설명이 빠져 `renders the interactive Linux shell and filesystem chapter`가 실패했다. 브라우저 검사 2곳에서 innerText를 사용해 린트 경고가 533건에서 535건으로 늘었다. 리다이렉션의 뜻을 예문과 함께 복원하고 textContent로 확인했다.
- 같은 명령 재실행 결과 종료 0, GREEN. 타입 3종, 빌드, 단위 691건, 상호작용 검사 통과. 구조 위반 0건, 린트 오류 0건, 경고 533건으로 기준과 동일하다. Worker dry-run은 gzip 2,359.78 → 2,365.91 KiB(+0.26%), 압축 전 10,284.93 → 10,296.43 KiB(+0.11%). 마이그레이션과 배포 순서 검사는 대상 변경이 없었다. 로그는 `outputs/gates/2026-12-15T04-26-42-883Z`에 있다.
- `/bin/zsh outputs/first-steps/check.sh run --workers=2` 종료 1, Chromium 109건 통과. `linux-networking-interfaces.spec.ts`의 한국어 완료 및 영어 키보드 검사 2건은 변경 전 접근성 설명을 기대해 실패했다. 새 설명을 정확히 대조하도록 수정하고 `/bin/zsh outputs/first-steps/final.sh final --workers=2`로 두 건을 포함한 85건 통과, 종료 0. 이때 NAT 스위치 글자 대비와 세로 화살표의 글자 겹침을 발견해 수정했다. 별도 서버를 겹쳐 띄운 첫 재검사는 Vite가 기존 실행을 감지해 시작 전 종료 1, 기존 검사가 끝난 뒤 재실행했다.
- 최종 `/bin/zsh outputs/first-steps/retest.sh verified --workers=4 --grep 'read.spec.ts|infrastructure-.*\.spec.ts|linux-.*\.spec.ts|first action reaches|each wrong option.*(linux-networking|infrastructure-design)|compare two cases.*infrastructure-design'` 종료 0. Chromium 94건 통과, 실패 0건. 한국어·영어 32장씩 64건에서 390×844 키보드 이동, 초점, 가로 넘침과 첫 조작을 확인했다. 나머지 30건은 360·390·1440px 진입, 오답 복습, 두 사례 비교, Linux와 인프라 실습 등을 다룬다. 셸 오입력 3/5 → 예문으로 수정 4/5 → 권한 오류 확인 5/5. NAT 두 응답에 같은 차이를 적용하면 1/2, 연결 기록을 적용하면 2/2다.
- 한국어 390×844에서 루프백 첫 보기 하단은 기존 884px → 532px, 마지막 보기는 945px → 592px다. 이번 작업 중 처음 측정한 네트워크 진단 마지막 보기는 909px → 634px, 관측 위치 첫 버튼은 2,672px → 291px다. `node --experimental-strip-types outputs/first-steps/report.mjs`와 `python3 outputs/first-steps/verify.py` 종료 0. 로컬 `outputs/first-steps/index.html`에 32장과 이미지 6개를 담았다. 실제 초보자 대상 이해도 측정이나 운영 배포는 하지 않았다.

## 2026-12-15 초보자를 위한 수식 예시와 용어 풀이

기준은 로컬 `92c4b60`이다. 앞선 첫 실습 진입 변경을 포함한 작업 트리에서 확인했다. 트랜스포머 과정의 선수 개념 안내를 3장에서 10장으로 늘리고 현재 장의 예시로 연결하는 링크 12개를 펼침 영역 밖에 배치했다. 시퀀스에서 입력 번호는 0부터 세고 기억 번호는 읽은 입력 개수로 통일했다. Linux와 인프라 22장의 용어 설명 23개에 한영 예를 넣었다.

- `node --experimental-strip-types --test tests/foundation-path.test.mjs tests/sequences.test.mjs tests/content-review.test.mjs` 종료 0, 50건 통과. `npm run generate:facts` 종료 0, 관찰 396건, 출력 주장 62/62개 확인, 새 발견 0개. `npm run check:curriculum-quality` 종료 0, 32장, 미해결 대상 0개.
- `/bin/zsh outputs/beginner-notes/retest.sh browser --workers=3` 종료 0, Chromium 100건 통과. 캡처에서 세로로 회전한 연산 이름과 이전 절을 가리키는 목차를 발견했다. 휴대폰에서 연산 이름은 가로로 읽고 화살표만 아래를 가리키게 했다. 목차의 판정 위치를 본문 이동 여백에 맞추고 가로 목록 안의 현재 항목이 화면에 들어오도록 했다.
- 수정 뒤 `/bin/zsh outputs/beginner-notes/retest.sh final --workers=3` 종료 0, 100건 통과, 실패 0건. 390×844 한영 64개 화면에서 첫 용어와 펼친 용어, 가로 넘침, 예시 이동을 확인했다. 나머지 36건은 각 장의 실습과 360px 키보드 이동 등을 검사했다. 트랜스포머 10장에서는 예시 링크의 초점과 목차를 한영으로 대조하고 시퀀스에서 첫 입력과 끝 입력 선택 뒤 기억 번호를 확인했다.
- `node tools/gates.mjs --base HEAD` 최종 종료 0, GREEN. 타입 3종, 빌드, 단위 693건, 상호작용 검사 통과. 구조 위반 0건, 린트 오류 0건, 경고 533건으로 기준과 동일하다. Worker dry-run은 gzip 2,359.78 → 2,371.39 KiB(+0.49%), 압축 전 10,284.93 → 10,307.49 KiB(+0.22%). 마이그레이션과 배포 순서 검사는 대상 변경이 없었다. 로그는 `outputs/gates/2026-12-15T04-57-11-431Z`에 있다.
- `node --experimental-strip-types outputs/beginner-notes/report.mjs` 종료 0. 로컬 `outputs/beginner-notes/index.html`에 장별 용어 162개, 예시 링크 위치 12개, 화면 6개를 담았다. 미발행 자료를 포함한다. 실제 초보자의 이해도는 측정하지 않았고 운영 배포나 발행 변경은 하지 않았다.

## 2026-12-15 같은 보기 반복 선택과 네트워크 실습 결과 해석

기준은 로컬 `92c4b60`이다. 앞선 첫 실습과 용어 설명 개선이 들어 있는 작업 트리에서 검사했다. 개념 확인 160문항 중 38문항의 보기 위치를 바꿨다. 루프백과 서브넷은 여섯 단계를 실행한 뒤 두 결과를 비교해야 실습이 완료된다. 기존 선택 실습과 미발행 자료의 접근 정책은 유지했다.

- `/bin/zsh outputs/reasoning-check/retest.sh before --workers=3` 한영 64개 화면을 측정했다. 같은 위치를 반복해 3문제 이상 맞힌 장은 4개, 최고 점수는 4/5였다.
- `/bin/zsh outputs/reasoning-check/retest.sh after --workers=3`에서 전체 보기 검사와 네트워크 실습, 오답 복습을 골라 Chromium 87건 통과. 각 위치를 반복 제출한 뒤 정답 전체를 제출했다. 한영 모두 장별 최고 반복 점수 2/5, 서로 다른 정답 순서 12개에서 32개, A/B/C 분포 39/69/52에서 53/54/53으로 바뀌었다.
- 바로가기를 추가한 뒤 같은 스크립트의 `mobile` 검사 23건, `capture` 검사 8건 통과. 320px와 390px 한영으로 명령 실행, 비교 영역 초점과 제목 노출, 오답 힌트와 보충 예제, 재입력, 답 변경 시 완료 해제, 가로 넘침을 확인했다. `node --experimental-strip-types outputs/reasoning-check/report.mjs`로 전후 질문과 보기 문구, 정답 값이 같은지 확인했다. 미발행 자료가 담긴 로컬 보고서는 `outputs/reasoning-check/index.html`이다. 학습자 이해도 실험은 포함하지 않았다.
- `npm run generate:facts` 관찰 396건, 출력 주장 62/62개, 새 발견 0개. `npm run check:curriculum-quality` 32장, 미해결 대상 0개. `git diff --check` 통과.
- `node tools/gates.mjs --base HEAD` 최종 종료 0, GREEN. 타입 3종, 빌드, 단위 검사 693건과 상호작용 검사 통과. 구조 위반 및 린트 오류 0건, 기존 린트 경고 533건. Worker dry-run gzip 2,359.78 → 2,373.79 KiB(+0.59%), 압축 전 10,284.93 → 10,314.17 KiB(+0.28%). 마이그레이션과 배포 순서 검사는 대상 변경이 없었다. 로그는 `outputs/gates/2026-12-15T05-31-35-231Z`에 있다.

## 2026-12-15 두 조건 비교 뒤 결과와 근거를 함께 확인하는 응용 실습

기준은 로컬 `92c4b60`이다. 앞선 초보자 안내와 실습 개선이 포함된 작업 트리에서 확인했다. 4개 과정 32장에 선택형 응용 실습을 한영으로 넣었다. 두 비교 문제를 풀면 새 조건에서 결과를 직접 입력하고 근거 한 개를 고른다. 기존 장 완료 판정, 진도 저장, 공개 범위는 그대로다.

- `/bin/zsh outputs/apply-check/retest.sh baseline --workers=1 --grep 'apply a changed condition · linux-networking · ko'` 종료 1, 실패 1건. 변경 전에는 두 답을 맞힌 뒤 응용 실습을 열 수 없어 첫 장에서 새 검사가 실패했다.
- `npm run generate:facts` 관찰 396건, 출력 주장 62/62개 확인, 발견 0개. `npm run check:curriculum-quality` 32장, 개선 대상 0개. `node --experimental-strip-types --test tests/content-review.test.mjs` 28건 통과. `git diff --check` 종료 0.
- `node tools/gates.mjs --base HEAD` 종료 0, GREEN. 타입 검사 3종, 빌드, 단위 테스트 693건, 상호작용 검사 통과. 구조 위반 0건, 린트 오류 0건, 경고 533건으로 기존과 같다. Worker dry-run gzip 2,359.78 → 2,382.76 KiB(+0.97%), 압축 전 10,284.93 → 10,349.83 KiB(+0.63%). 마이그레이션과 배포 순서 검사는 변경 대상이 없다. 로그는 `outputs/gates/2026-12-15T05-52-46-817Z`에 있다.
- 지정한 기존 Rex 세션의 일회성 탭에서 `/bin/zsh outputs/apply-check/retest.sh flows --workers=3 --grep 'apply a changed condition|compare two cases|review loop|prediction input|practice example|linux-networking-interfaces|linux-networking-chapter-routes'` 종료 0, Chromium 29건 통과. 360px에서 기존 비교 실습을 풀고 앞서 제출한 두 값을 하나씩 다시 입력했다. 32장 한영 64개 화면 모두 이 값으로 통과한 경우는 0건이다. 답과 근거 중 하나씩만 맞은 경우, 두 항목 정답, 수정과 초기화, 완료 조건 독립성도 확인했다.
- `/bin/zsh outputs/apply-check/retest.sh screens --project=terms --workers=3 --max-failures=3` 종료 0, 한영 64건 통과. 320px에서 키보드 이동, 형식 오류, 두 항목 오답, 접힌 풀이, 입력 영역과 선택 영역 높이, 가로 넘침을 확인했다. 캡처에서 정답 IP와 풀이의 첫 숫자가 붙어 보여 줄을 분리했다. 응용 실습이 열리는 조건도 앞 문제에 표시했다.
- 최종 `/bin/zsh outputs/apply-check/retest.sh final --workers=3 --grep 'inspect.spec.ts|apply a changed condition'` 종료 0, 72건 통과, 실패 0건. 360px 과정별 한영 8건과 320px 장별 한영 64건이다. `node --experimental-strip-types outputs/apply-check/report.mjs`로 두 언어의 정답과 근거 위치를 대조했다. 로컬 `outputs/apply-check/index.html`은 미발행 자료를 포함한다. 실제 학습자의 이해도는 측정하지 않았다.

## 2026-12-15 실습 오답에서 본문 복습 후 입력 위치 복귀

기준은 로컬 `92c4b60`이다. 앞선 학습 경로와 응용 문제 개선이 포함된 작업 트리를 검사했다. 32개 장의 두 조건 비교와 응용 실습에 한영 복습 예시를 연결했다. 개념 퀴즈와 본문 이동을 공유하고 복귀할 때 답 또는 선택한 근거로 초점을 옮긴다. 장 완료 조건과 공개 범위는 유지했다.

- `/bin/zsh outputs/return-check/retest.sh red --workers=1 --grep 'apply a changed condition · transformer-from-zero · ko'` 종료 1, 변경 전 벡터의 비교 문제에서 복습 링크를 찾지 못했다.
- `/bin/zsh outputs/return-check/retest.sh roundtrip --workers=3 --grep 'apply a changed condition|review loop|practice example|prediction input|incorrect guesses' --max-failures=3` 종료 1, 8건 통과, 3건 실패, 2건 중단, 4건 미실행. 벡터 한영과 Linux 권한 한국어에서 복습 예시를 제거한 뒤 초점이 있는 입력칸 일부 또는 전부가 화면 밖에 남았다. 임시 예시를 먼저 제거하고 복귀 위치를 다시 맞췄다. 고정 메뉴가 입력칸을 가리지 않는지도 검사한다.
- `node tools/gates.mjs --base HEAD` 첫 실행은 브라우저와 Worker의 DOM 타입 충돌로 타입과 빌드가 실패했다. appendChild와 insertBefore로 바꿨다. 두 번째 실행은 단위 검사 692건 통과, 1건 실패. `an unsubmitted concept check includes choices but no answer, explanation, or review hint`에서 새 공통 모듈을 찾지 못해 해당 테스트가 실제 컴포넌트를 읽도록 연결했다. `node --experimental-strip-types --test tests/foundation-path.test.mjs tests/content-review.test.mjs` 종료 0, 32건 통과.
- `/bin/zsh outputs/return-check/retest.sh fixed --workers=3 --grep 'inspect.spec.ts|apply a changed condition|review loop|practice example|prediction input|incorrect guesses' --max-failures=5` 종료 0, Chromium 81건 통과. 32장 한영 64개 화면에서 360px 키보드와 320px 터치로 각각 세 번씩 복습 및 복귀를 점검했다. 답과 선택 유지, 풀이 숨김, 입력칸 가림, 링크 제거를 확인했다. `node --experimental-strip-types outputs/return-check/report.mjs` 종료 0. 미발행 자료를 포함한 로컬 `outputs/return-check/index.html`에 32장 예시와 캡처 20장을 모았다. 실제 학습자의 이해도는 측정하지 않았다.
- `npm run generate:facts` 관찰 396건, 출력 주장 62/62건, 발견 0개. `git diff --check` 종료 0. `node tools/gates.mjs --base HEAD` 최종 종료 0, GREEN. 타입 3종, 빌드, 단위 검사 693건, 상호작용 검사 통과. 구조 위반 0건, 린트 오류 0건, 기존 경고 533건. Worker dry-run gzip 2,359.78 → 2,387.50 KiB(+1.17%), 압축 전 10,284.93 → 10,366.60 KiB(+0.79%). 마이그레이션과 배포 순서 검사는 대상 변경이 없었다. 로그는 `outputs/gates/2026-12-15T06-22-41-236Z`에 있다.

## 2026-12-15 과정별 오답 노트와 한 문항 재도전

- 기준 `92c4b60ceba8` (HEAD). 기존 작업 트리 변경을 포함한다. 기본 이해 확인에서 수정 후 재제출한 문항만 집계한다. 선택 실습의 두 조건 비교와 응용은 각각 한 항목으로 추적한다. 입력 형식 오류, 필수 실습, 전이 문제는 집계에서 제외했다. 복습은 원래 채점이나 완료 증거를 바꾸지 않는다.
- 브라우저 기록은 익명, 로그인 사용자별, 로컬 연습으로 분리했다. 문항 식별자와 버전, 오답 횟수, 복습 여부만 저장한다. 서버 동기화와 운영 관리자 미리보기의 기록 저장은 지원하지 않는다. 과정 화면은 현재 열 수 있는 장만 집계한다. 실제 Clerk 로그인, 운영 배포, 사람을 대상으로 한 이해도 평가는 이번 범위에 없다.
- `node --experimental-strip-types --test tests/review-book.test.mjs` 최초 종료 1, 구현 전 모듈을 찾지 못했다. 이후 `node --experimental-strip-types --test tests/foundation-path.test.mjs tests/review-book.test.mjs` 종료 0, 10건 통과. 익명·계정 두 개·연습 키 분리, 탭 간 순차 갱신, 저장 실패, 장별 삭제, 이전 버전 제외를 확인했다.
- `node tools/gates.mjs --base HEAD` 최초 종료 1. 699건 통과 후 린트에서 `useIterableCallbackReturn` 두 건과 `noUnusedVariables` 한 건이 발생했다. 반복문으로 변경하고 중복된 공개 판정을 제거했다. `node tools/lint_gate.mjs --update-allow` 종료 0. 보호 경로인 `tools/lint.allow`의 `noNonNullAssertion` 허용 수를 82건에서 81건으로 낮췄다. `node tools/lint_gate.mjs --allow tools/lint.allow` 오류 0건, 경고 532건. `npm run check:curriculum-quality` 종료 0, 32장, 등록된 개선 대상 0건.
- 지정된 기존 Rex 세션에서 `/bin/zsh outputs/review-book/retest.sh flows --workers=3 --grep 'review notebook|apply a changed condition|each wrong option|review loop|rehearses completion|restores a saved section|public routes keep' --max-failures=4` 종료 1. 24건 통과, 3건 실패. `review notebook keeps only changed attempts and retries independently` 한국어·영어와 `review notebook opens the prerequisite after refresh and ignores formatting errors`에서 토론 그리드가 원래 퀴즈로 노트를 덮었다. 두 폼을 한 칸 안에서 위아래로 배치했다.
- `/bin/zsh outputs/review-book/retest.sh fixed --workers=3 --grep 'review notebook|review loop|restores a saved section|rehearses completion|public routes keep|unavailable browser storage' --max-failures=5` 종료 1. 12건 통과, 위 한 문항 재도전 검사 한국어·영어 2건이 새로고침 단계에서 실패했다. 본문에서 복귀한 일회성 주소 `#review-retry`는 재방문 시 노트를 열도록 하고, 이어보기에는 원래 이해 확인 절을 저장했다.
- `/bin/zsh outputs/review-book/retest.sh final --workers=4 --grep 'review notebook|apply a changed condition|each wrong option|review loop|rehearses completion|restores a saved section|public routes keep|unavailable browser storage' --max-failures=4` 종료 0, Chromium 30건 통과. 32장 한국어·영어에서 5문항의 세 선택지를 각각 제출해 오답 목록과 비교하고 두 조건 비교와 응용의 기록 생성·해소를 확인했다. 벡터 장에서 320px 터치와 360px 키보드·포인터로 본문 복귀와 재도전, 원래 채점 유지, 저장과 삭제를 확인했다. 익명 과정에서 미발행 장과 다른 과정의 오답은 노출되지 않았다. 30건 중 2건은 로컬 화면 확인용 `outputs/review-book/inspect.spec.ts`다.
- `node tools/gates.mjs --base HEAD` 최종 종료 1. 발동한 자동 검사 모두 통과, 보호 경로 `tools/lint.allow` 변경에 대한 사람의 검토가 남았다. 타입 3종, 빌드, `npm test` 699건, 상호작용 검사, 게이트 자체 시험 28건 통과. 구조 위반 0건, 린트 오류 0건, 경고 533 → 532건. Worker dry-run gzip 2,359.78 → 2,391.03 KiB(+1.32%), 압축 전 10,284.93 → 10,381.29 KiB(+0.94%). 마이그레이션과 배포 순서 검사 대상 변경 없음. 로그는 `outputs/gates/2026-12-15T07-12-47-912Z`에 있다. `git diff --check` 종료 0.

## 2026-12-15 로그인 계정의 오답 노트 동기화

- 기준 `92c4b60ceba8` (HEAD). 기존 변경을 포함한 작업 트리에서 검사했다. `npm run db:generate -- --name learning_review_books` 종료 0. 추가 마이그레이션은 `0012_learning_review_books.sql` 하나다. 운영 DB와 배포는 변경하지 않았다.
- `node --experimental-strip-types --test tests/review-sync.test.mjs` 최초 종료 1, 구현 전 저장소 모듈 부재. 저장 공간이 꽉 찬 뒤 복구하는 회귀 시험 추가 시 6건 통과, 1건 실패. `temporarily full storage must not reuse an already acknowledged sequence after reload`에서 횟수 2가 1로 남았다. 브라우저에 저장하지 못한 변경은 기존 전송 대기분을 반영한 뒤 별도 식별자로 보내도록 수정했다. `node --experimental-strip-types --test tests/review-sync.test.mjs tests/review-book.test.mjs tests/foundation-path.test.mjs` 종료 0, 17건 통과.
- Clerk 플러그인으로 로컬 개발 키가 Rootorial E2E 개발 앱과 일치함을 확인했다. 지정된 기존 Rex 세션에서 `/bin/zsh outputs/review-sync/auth.sh first` 종료 0, 설정과 브라우저 검사 2건 통과. `/bin/zsh outputs/review-sync/verify.sh` 종료 0. `npm run test:e2e -- e2e/review-sync.spec.ts --workers=1 --trace off --output outputs/review-sync/results`에서 설정과 브라우저 검사 2건 통과. 두 브라우저 컨텍스트, 로그인·로그아웃과 임시 관리자 계정 전환, 오프라인 재연결, 한영 복습 및 삭제를 확인했다. 임시 사용자 정리와 임시 인증 파일 제거도 완료했다. `/bin/zsh outputs/review-book/retest.sh sync --workers=3 --grep 'review notebook|rehearses completion|public routes keep|unavailable browser storage|restores a saved section'` 종료 0, 익명·로컬 10건 통과.
- `node tools/gates.mjs --base HEAD` 첫 실행 종료 1. 705건 통과, `every createServerFn export in src/ is registered in PERMISSION_MATRIX` 실패(등록 34, 실제 36). 두 함수를 로그인 필수로 등록하고 익명, 타 사용자, 관리자, 본인, 미발행 전환과 비공개 캐시 헤더를 검증했다. `node --experimental-strip-types --test tests/server-permissions.test.mjs` 종료 0, 5건 통과. `node_modules/.bin/tsc --noEmit -p tsconfig.e2e.json` 종료 0. `node tools/lint_gate.mjs --allow tools/lint.allow` 종료 0, 오류 0건, 경고 532건.
- `node tools/gates.mjs --base HEAD` 재실행 종료 1, 1~6 통과, 7 BLOCKED. 타입 3종, 빌드, 테스트 706/706, 상호작용 검사 및 게이트 자체 시험 28/28 통과. 빈 DB에 마이그레이션 12 → 13개 적용, 내부 표를 포함해 23개, 스키마 일치. 구조 위반 0건. 린트 경고 533 → 532건. Worker dry-run gzip 2,359.78 → 2,393.92 KiB(+1.45%), 압축 전 10,284.93 → 10,393.95 KiB(+1.06%). 로그 `outputs/gates/2026-12-15T07-55-16-816Z`. 운영 반영 전 owner의 `0012_learning_review_books.sql` 적용 확인과 기존 보호 경로 `tools/lint.allow` 검토가 필요하다.
- `npm run test:runtime` 최초 종료 1. 홈 조회가 없는 환경에서 Wrangler가 시작 중 `uv_os_homedir ENOENT`로 중단됐다. `node --test tests/local-runtime.test.mjs` 1건 통과, `local runtime excludes inherited identity/cloud secrets and explicit environment-file overrides` 1건 실패를 확인했다. 로컬 테스트 자식 프로세스의 HOME도 격리된 설정 디렉터리로 지정했다. 재검사 2/2 통과. `npm run test:runtime` 재실행 종료 0, 로컬 workerd와 D1에서 저장·재시작·사용자 분리와 미발행 접근 제한을 확인했다. 운영용 빌드의 진도·오답 GET과 POST는 테스트 신원을 거부했고 오답 행은 0건이었다.
- 런타임 설정 수정 후 `node --experimental-strip-types --test tests/local-runtime.test.mjs tests/review-sync.test.mjs tests/review-book.test.mjs tests/server-permissions.test.mjs` 종료 0, 20건 통과. `node tools/lint_gate.mjs --allow tools/lint.allow`, `git diff --check` 종료 0.

## 2026-12-15 · 초보자 실습과 오답 노트 배포 · PR #80

- 원격 기준 `b8f9d198d356`, 첫 후보 `70dbfde`, 수정 후보 `16cd857`. 로컬 `f98a303`에서 기존 정책·테스트 변경과 보호 경로 `tools/lint.allow`를 분리했다. 로컬의 서버 모듈 분리와 권한 검사 변경은 보존했다.
- 이번 배포에 한해 소유자가 운영 D1 적용과 검증 뒤 병합·배포를 위임했다. `/bin/zsh outputs/ship-review/remote.sh`에서 `npm run db:status:remote` 대기 1개 확인 후 `npm run db:migrate:remote`로 `0012_learning_review_books.sql`만 적용했다. 재조회 대기 0개, 운영 표에 user_id 기본 키, revision, reviews, cursors 확인. `node tools/d1_apply_gate.mjs --base-rev origin/main --check remote` 종료 0. PR에 D1-Applied 기록.
- 첫 후보에서 `node tools/gates.mjs --base b8f9d19`는 Linux 이미지 다운로드 시 DNS 실패로 중단됐다. 기존 이미지 조각을 사용하고 `node scripts/ensure-linux-image.mjs --check` 종료 0, 게이트 재실행 종료 0. `/bin/zsh outputs/ship-review/check.sh` 17건, `/bin/zsh outputs/ship-review/full.sh` 67건 통과. [첫 CI](https://github.com/taeyun16/rootorial/actions/runs/49502967154) 익명 학습 222건 통과, 4건 실패. 영어 veth 시작 버튼의 첫 화면 노출, 높이 0일 때 최적화 장의 목차 감지 오류, 한영 Self-Attention 정답 선택 검사 2건을 수정했다.
- 수정 후보에서 `/bin/zsh outputs/ship-review/repair.sh` 회귀 11건, `/bin/zsh outputs/ship-review/recheck.sh` 69건 통과. 390px에서 32개 장 한영 64개 경로의 시작 버튼, 용어 정의, 수식 이동과 목차, 가로 넘침을 확인했다. 영문 인프라 8개 장은 넓은 대체 글꼴에서도 시작 버튼 전체가 보였다. `node --experimental-strip-types outputs/ship-review/report.mjs`로 장별 검토표 작성, 용어 162개, 우선 과제 5개. 실제 초보자 대상 이해도는 미측정. 미발행 자료가 포함된 검토표는 로컬에만 보관한다.
- `node tools/gates.mjs --base b8f9d19` 최종 종료 0, GREEN. 타입 3종, 빌드, 단위 702/702 통과. 마이그레이션 12 → 13개, 빈 DB 표 23개와 스키마 일치. 구조 기존 3건, 신규 0건. 린트 오류 0건, 경고 780 → 774건. Worker gzip 2361.08 → 2395.59 KiB(+1.46%), 압축 전 10302.84 → 10413.86 KiB(+1.08%). 게이트 7 ACCEPTED. 배포 작업 트리 로그 `outputs/gates/2026-12-15T09-57-26-185Z`.
- GitHub에서 Clerk 키가 없어 출처 E2E가 생략됐다. 수정 후보에서 `/bin/zsh outputs/ship-review/authrelease.sh` 종료 0. 개발용 Clerk와 로컬 D1을 사용한 설정·출처·모바일 계정·미발행 접근·두 브라우저 오답 동기화 8건 통과. 오프라인 복구 중 Clerk 환경 요청 재시도 경고가 있었고 최종 동기화와 계정 분리 검사를 통과했다.
- [최종 PR 검사](https://github.com/taeyun16/rootorial/actions/runs/49511717941) 7개 작업 성공. 단위 702건, WebKit·Firefox·모바일 Chrome 36건, 익명 학습 226건, 실제 브라우저 Python 실행 11건 통과. [PR #80](https://github.com/taeyun16/rootorial/pull/80)은 후보 커밋을 지정해 squash 병합했다. 원격 main `a81833b`와 후보의 Git 트리는 `685d13a5`로 동일하다.
- 2026-12-15 19:37 KST `/bin/zsh outputs/ship-review/buildstatus.sh`에서 Cloudflare Workers Builds의 rootorial 성공 확인. `/bin/zsh outputs/ship-review/production.sh` 종료 0. https://rootorial.com 의 홈 목록과 llms.txt 200, 공개 벡터·셸 첫 장 한영 4개 응답 200, 미발행 30개 일반 주소 404, 미리보기 목록과 최적화 장은 Cloudflare Access로 302 이동했다. 공개 상태는 바꾸지 않았다. 새 자산 index-7Q7JbB7N.js를 확인하고 390px 익명 Chromium에서 한영 벡터 예측 오답과 정답, 오답 한 문제만 재도전 후 원래 채점 유지, 셸 pwd → cd /etc → pwd → cd ~ → pwd를 확인했다. 운영 Clerk 로그인과 운영 D1에 사용자 오답을 직접 저장하는 시험은 하지 않았다.

## 2026-12-15 · 초보자 우선 과제 다섯 장

- 기준 `1f9fd5702bad` (로컬 main). 분류와 신경망, Self-Attention, Transformer 블록, 메모리와 가상 주소, 네임스페이스 플랫폼의 한영 실습을 수정했다. 발행 설정, 운영 DB와 배포는 바꾸지 않았다.
- `/bin/zsh outputs/first-five/red.sh` 종료 1. `copy on write follows the actual writer and preserves the other byte` 및 `seven checker records show their fingerprints alongside versions` 한영 각 2건 실패. 부모가 써도 자식 프레임으로 안내하고 일곱 검사 기록에 비교값이 없었다. 실제 쓰기 주체, 실행 전후의 0x4018 프레임·값, 검사기별 버전과 지문을 표시했다.
- `/bin/zsh outputs/first-five/suite.sh first` 종료 0, 38건 통과. `/bin/zsh outputs/first-five/test.sh mobile --project=terms --workers=2`로 화면 검증을 추가했다. `records stay inside the evidence section` 최초 실패(세로 237px 넘침, 다른 2건 통과). 제목과 비교값을 목록으로 나눴다. `mobile walk-through ko/en`에 숫자 줄바꿈 검사를 추가했을 때 두 언어 모두 실패(다른 1건 통과). 1.883 등이 두 줄로 갈라져 버튼 안쪽 여백과 너비를 조정했다.
- 지정된 기존 Rex 세션에서 `/bin/zsh outputs/first-five/verify.sh` 최종 종료 0. 한영 Chromium 회귀 38/38, 390px 실습과 기록 영역 검사 3/3 통과. 320px XOR 선택/취소와 초기화, 필수 과제 1→3 이동, 블록 덧셈 켜기·끄기 및 셀 변경, 부모·자식 쓰기와 사용자 입력값, 설계 변경 후 기본 검사 유지와 네 상황 초기화를 확인했다. `node outputs/first-five/report.mjs`로 로컬 화면 14장 정리. 실제 학습자 대상 이해도는 미측정.
- `node tools/gates.mjs --base 1f9fd57` 첫 실행 종료 1. 단위 705건 통과, `real proxy strips credentials and forwarded hosts, denies upgrades, and does not forward blocked requests` 실패(127.0.0.1 listen EPERM), 기준 worktree 생성도 차단됨. 권한을 갖춘 일반 셸에서 재실행해 706건 통과. 기록 목록과 안내 문구 변경 뒤 `SSR-renders the bilingual namespace platform capstone with test-only publication overrides` 1건 실패(이전 제목을 기대, 705건 통과). 변경한 제목과 두 실행 버튼을 확인하도록 갱신했다.
- `node tools/lint_gate.mjs --update-allow tools/lint.allow` 종료 0. 접근성 경고 한 건을 해결해 useAriaPropsSupportedByRole 126 → 125. `npm run check:facts` 종료 0, 관찰 396개, 출력 주장 62/62, 새 발견 0. `git diff --check` 종료 0.
- `node tools/gates.mjs --base 1f9fd57` 최종 실행의 개별 검사 1·2·4·5·6 통과, 3·7 미발동. 타입 3종, 빌드, 단위 706/706, 상호작용 검사, 게이트 자체 시험 28/28 통과. 구조 신규 0, 린트 오류 0, 경고 532 → 531. Worker gzip 2394.54 → 2396.64 KiB(+0.09%), 압축 전 10400.52 → 10403.69 KiB(+0.03%). 보호 경로 `tools/lint.allow` 변경은 별도 검토 대상이므로 전체 명령 종료 1. 로그 `outputs/gates/2026-12-15T11-20-10-681Z`.

## 2026-12-15 · 초보자 다섯 장 개선 배포 · PR #81

- 원격 기준 `a81833b`, 후보 `a80ff45`. 소유자가 이번 변경의 검증 후 병합과 배포를 위임했다. 원격 main에서 분기해 실습과 테스트 16개 파일만 올렸다. 기존 로컬 작업, 접근성 경고 한 건 감축을 반영한 로컬 `tools/lint.allow`, 검증 기록은 별도 보존했다. DB와 발행 설정은 변경하지 않았다.
- 배포 후보 작업 트리에서 `/bin/zsh outputs/first-five/check-release.sh` 종료 0. `npm run check:facts` 관찰 396개, 출력 주장 62/62, 발견 0건. `node tools/gates.mjs --base a81833b` GREEN, 타입 3종·빌드·단위 702/702·상호작용 통과. 3·7은 미발동, 구조 기존 3건·신규 0건, 린트 오류 0건·경고 780 → 773건. Worker gzip 2395.84 → 2397.91 KiB(+0.09%), 압축 전 10418.55 → 10421.72 KiB(+0.03%). 로그 `outputs/gates/2026-12-15T12-01-51-247Z`.
- 지정된 기존 Rex 세션에서 후보 `/bin/zsh outputs/first-five/verify-candidate.sh` 종료 0. 한영 Chromium 회귀 38/38, 390px 화면 3/3 통과. GitHub에서 Clerk 키가 없어 생략한 출처 E2E는 개발용 Clerk와 로컬 DB로 확인했다. `npm run test:e2e -- e2e/preview-access.spec.ts e2e/citations.spec.ts --workers=1 --trace off --output outputs/first-five/auth-results` 설정 포함 4/4 통과. 익명과 일반 계정의 미발행 접근 차단, 허용된 관리자 계정의 32개 장 목록과 미리보기 진입을 확인했다.
- [PR #81 검사](https://github.com/taeyun16/rootorial/actions/runs/49530888018) 성공. 단위 702건, WebKit·Firefox·모바일 Chrome 36건, 익명 학습 232건, 실제 브라우저 Python 실행 11건 통과. PR의 기준·후보와 파일 16개를 확인하고 후보 커밋을 지정해 squash 병합했다. [병합 커밋 962f015](https://github.com/taeyun16/rootorial/commit/962f015e4bdca32636cec10c1fff2a384dc06b25)의 Git 트리 `bdb13a95`가 검사한 후보와 일치한다.
- `/bin/zsh outputs/first-five/production.sh 962f015e4bdca32636cec10c1fff2a384dc06b25` 첫 조회는 Workers Builds 검사 등록 전이라 종료 1. 대기 시간을 늘린 뒤 재조회 종료 0. 2026-12-15 21:33 KST Cloudflare Workers Builds 성공. 21:39 KST 운영 https://rootorial.com 에서 새 자산 index-CJVCGv3J.js와 신규 스타일 확인. 홈·llms.txt와 두 공개 장의 한영 응답 6건 200, 미발행 30개 장의 한영 응답 60건 404, 미리보기 목록과 개선한 다섯 장의 미리보기 6건이 Cloudflare Access로 302 이동했다. 예상과 다른 응답 0/72. 390px Chromium에서 한영 벡터 오답별 안내·재도전과 셸 폴더 이동을 확인했다. 운영 관리자 로그인 후 미발행 장 조작은 수행하지 않았다.
