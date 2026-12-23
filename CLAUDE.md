# rootorial 작업 규칙

TanStack Start + React 19 를 Cloudflare Workers 에서 돌리는 인터랙티브 커리큘럼 플랫폼.
D1(drizzle 마이그레이션은 `drizzle/`), Queues, Durable Objects, Clerk. 개념과 로컬 개발은 README.md 에 있다.

이 저장소를 바꾸는 모든 에이전트가 따른다. 변경은 1절의 게이트 가운데 발동한 것을 전부 돌리고 그 결과를
숫자와 함께 보고했을 때 끝난 것이다. 돌리지 못한 게이트는 못 돌렸다고 적는다. 통과로 적지 않는다.

게이트 구성은 Sillok 저장소(taeyun16/sillok)의 것을 이 저장소의 꼴에 맞춰 옮겨 왔다. 옮기지 않은 것은 5절에,
데이터가 어디에 있고 어떻게 다루는지는 `docs/data-management.md` 에 있다.

## 1. 변경마다 거치는 게이트

기계가 읽는 꼴은 `baton.toml` 이다. `baton` 이 `accepted = [3]` 을 지원하므로 `baton` 으로 `baton.toml` 을 직접 돌릴 수 있고,
`baton` 이 없는 환경·CI 에서는 `node tools/gates.mjs` 를 쓴다. 한 번에 돌리려면:

    node tools/gates.mjs --base <기준> --plan     # 무엇이 왜 발동하는지
    node tools/gates.mjs --base <기준>            # 발동한 게이트를 돌리고 판정 (기준은 보통 origin/main)

판정에는 작업 폴더가 아니라 기준 커밋의 `baton.toml` 과 허용 목록을 쓴다. `baton.toml` 과 그 `protected` 의 경로
(게이트 도구 `tools/`, `biome.json`, tsconfig, 시험 바닥, 커리큘럼 검사기, `.github/`)를 바꾼 변경은 게이트가 모두
통과해도 초록이 아니고 사람이 따로 본다.

1. **타입**: `npx tsc --noEmit`(strict), 브라우저 시험의 타입 `npm run check:e2e`, 로컬 런타임 시험의 타입 `npm run check:runtime`.
2. **테스트**: `npm test`. llms.txt 견본(`check:llms`), 커리큘럼 품질(`check:curriculum-quality`), 빌드, 그리고 빌드한
   Worker 와 모델 코드를 불러 보는 `tests/*.test.mjs`(Node 내장 실행기) 가 한 줄에 묶여 있다. 이어서
   `npm run check:curriculum-interactions`. Python 자산(`public/python-runtime`, Git 밖)이 없으면 빌드를 못 하므로 BLOCKED 다:
   `npm run python:prepare -- --download` 를 한 번 한다.
   게이트 도구·정책·마이그레이션을 바꾸면 `node tools/test_gates.mjs` 도 돈다: 알려진 나쁜 변경을 하나씩 심어
   게이트가 기대한 까닭으로 거부하는지 본다(지금 나쁜 변경 22가지와, 심지 않으면 통과한다는 확인 6가지).
   브라우저 시험(Playwright)은 로컬 게이트에 없다. CI 가 돌린다(익명 학습·Python 실행은 늘, Clerk 가 필요한 것은 시크릿이 있을 때만).
3. **마이그레이션**: `node tools/migrations_gate.mjs --base-rev <기준>`. 기준에 있던 `drizzle/*.sql` 은 바이트까지 그대로,
   새 파일은 번호가 이어지고(0000 부터), drizzle 의 장부(`drizzle/meta/_journal.json`)와 맞고, 전체가 빈 DB 에 올라가고,
   `db/schema.ts` 와 같아야 한다(스키마만 고치고 마이그레이션을 빠뜨리면 실패). 스키마는 늘 새 파일로 바꾼다:
   `db/schema.ts` 를 고치고 `npm run db:generate`.
4. **층 구조**: `node tools/structure.mjs --allow <기준의 tools/structure.allow>`. 저장소(D1·Durable Object·Clerk 서버 API)는
   서버 모듈에서만 만진다. 서버 모듈은 `src/server.ts`, `src/start.ts`, `src/durable-objects/**`, 이름이 `*.functions.ts`·`*.server.ts`
   인 파일이다. 화면(`src/components`·`src/routes`)은 서버 함수를 불러 데이터를 얻는다. `db/` 와 `src/data` 는 화면·기능을
   들여오지 않는다. 기존 3개 파일 9건의 부채는 서버 모듈 분리·이름 정리로 해소해 현재 `tools/structure.allow` 는 0건이며, 건수가 늘면 실패한다.
   줄였으면 같은 변경에서 `--update-allow tools/structure.allow` 로 목록을 좁힌다. 목록을 늘리는 것은 사유와 함께 받아들일 때만 한다.
5. **린트**: `node tools/lint_gate.mjs --allow <기준의 tools/lint.allow>`(Biome, 규칙은 `biome.json`. `npm run lint`).
   린트 오류는 0 이어야 한다. 들일 때 이미 걸리던 규칙은 경고로 내렸고(처음 33개 규칙 809건에서 현재 19개 규칙 533건, 자동 생성 파일 `worker-configuration.d.ts` 제외, 대부분 접근성 규칙과 `!`·`useExhaustiveDependencies`),
   규칙마다 허용 목록(`tools/lint.allow`)의 건수를 넘으면 실패한다. 줄였으면 같은 변경에서 `--update-allow` 로 목록을 좁힌다.
   규칙을 끄거나 경고로 내리는 것, `biome-ignore` 는 까닭을 적어서만 한다. 포맷터는 켜지 않았다(5절).
   Biome 의 `--unsafe` 고침은 통째로 돌리지 않는다.
6. **번들 크기**: `node tools/bundle_gate.mjs --base-dir <기준 작업 트리>`. 두 트리를 `vite build` 한 뒤
   `wrangler deploy --dry-run` 이 적는 Worker 업로드 크기를 견준다. gzip 크기가 한 변경에서 +10% 를 넘으면 어디서 늘었는지
   적어 받아들인다. Cloudflare 의 한도는 압축 전 64 MiB 이고(2026-12-07 에 문서에서 읽은 값) 지금 약 9.9 MiB 를 쓴다.
7. **배포 순서 (D1 먼저)**: `node tools/d1_apply_gate.mjs --base-rev <기준>`. main 에 합치면 Cloudflare Workers Builds 가
   바로 배포하고, 그 길은 D1 마이그레이션을 적용하지 않는다. 새 마이그레이션이 든 변경은 합치기 전에 사람이 운영 D1 에
   적용하고 PR 본문이나 커밋 메시지에 `D1-Applied: <파일>` 을 적는다. 그 줄이 없으면 BLOCKED, 있으면 ACCEPTED 다
   (사람의 말이고 게이트가 검증하지 못한다). 절차는 `docs/data-management.md` 3절. 에이전트는 운영 D1 에 손대지 않는다:
   적용은 owner 가 한다.

판정의 뜻: `PASS`, `FAIL`, `BLOCKED`(돌리지 못함. 통과가 아니다), `ACCEPTED`(실패를 사유와 함께 받아들였거나 사람이 확인했다고 적음),
`NOT_TRIGGERED`. `--only` 로 건너뛴 게이트는 `SKIPPED` 로 적히고 통과가 아니다. 받아들일 수 있는 게이트는 4·5·6 뿐이다.
로컬에서는 `--accept <id>=<사유>`, CI 에서는 커밋 메시지나 PR 본문의 `Gate-Accept: <id>=<사유>` 줄로 넘긴다.

CI(`.github/workflows/ci.yml`)에서는 타입·빌드·테스트·커리큘럼 검사·브라우저 시험을 원래 있던 job 들이 보고,
`Gates` job 이 3·4·5·6·7 을 PR 마다 돌린다. 보호 경로를 바꾼 PR 은 게이트가 통과해도 그 job 이 빨갛다.

## 2. 설계 규칙

코드에서 이미 지켜지고 있는 것을 적었다. 새 기능도 지킨다.

- 저장소에 닿는 코드는 서버 모듈에 둔다(게이트 4). Clerk 의 `userId` 와 관리자 여부는 서버에서만 정한다
  (`auth()`, `ROOTORIAL_ADMIN_USER_IDS`). 클라이언트가 보낸 사용자 ID 를 믿지 않는다.
- 공개 상태는 닫힌 쪽으로 실패한다. D1 이나 공개 상태 마이그레이션이 없으면 공개 카탈로그는 비고 상세 주소는 404,
  `/llms.txt` 는 503 이다. 초안·숨김·보관 상태가 장애 중에 새어 나가지 않게 한 것이니 "안 보일 바에는 보여 주자"로 고치지 않는다.
- 공개 상태를 고칠 때는 `version` 을 견준다(낙관적 잠금: `content_publication_overrides.version`).
- 스키마 변경은 `drizzle/` 의 새 파일로만. 이미 있는 마이그레이션은 고치지 않는다. 마이그레이션은 옛 코드가 그대로 돌 수 있게
  더하기만 한다(열·표·색인을 더한다). 지우거나 이름을 바꾸는 것은 그것을 쓰지 않는 코드가 배포된 뒤의 다른 변경에서 한다.
- 스키마가 바뀌는 배포는 운영 D1 에 마이그레이션을 먼저 적용하고, 끝난 것을 보고, 그 다음에 합친다(게이트 7).
- `public/llms.txt` 는 손으로 고치지 않는다. `npm run generate:llms` 가 만들고 `check:llms` 가 본다.
- 콘텐츠의 사실(명령 출력, 계산한 값, 상수, 장면의 주소)은 주장 장부와 맞아야 한다(`docs/fact-ledger.md`, `npm run check:facts`).
  관찰(`facts/observations/`)은 고치지 않는다. 에이전트는 주장을 제안까지만 하고(`facts/claims/`), 확정은 owner 가 `/admin/facts` 에서 한다.
  새 발견을 `facts/known-findings.json` 에 적어 넘기는 것은 까닭이 있을 때만 한다. 고칠 수 있으면 고친다.
- 조용히 버리지 않는다. 시스템 이벤트는 상태(`pending → queued → delivered | dead`)와 시도 횟수, 오류 코드로 남는다.
  학습 진도의 저장 실패는 화면의 상태(`error`)로 드러난다.
- 익명 학습이 기본이다. 읽기와 실습은 로그인 없이 되고, 그때 진도는 브라우저에만 있다. 서버에 사람을 가리키는 기록을
  남기는 것은 로그인한 사용자뿐이다(익명은 합계만).
- 사용자 대상 문구는 한국어와 영어 둘 다(`localization`). 코드 식별자는 영어.
- 새 실행 의존성은 상의하고 넣는다. Worker 번들에 들어가는 것은 게이트 6 이 잰다.

## 3. 테스트 정책

- **공개된 표면으로 시험한다.** 새 동작은 빌드한 Worker 에 HTTP 요청을 보내거나(`tests/rendered-html.test.mjs`,
  `tests/public-exposure.test.mjs` 의 꼴), 저장소 함수를 실제 마이그레이션을 올린 메모리 SQLite 로 부르거나(`tests/progress-repository.test.mjs` 의 꼴), 브라우저 시험(`e2e/`)으로 본다.
  내부 함수를 직접 부르는 시험은 순수 함수(모델 계산, 정규화, 진도 병합)에만 쓴다.
- **실패는 회귀 테스트가 된다.** 버그를 찾으면 먼저 그것을 재현해 실패하는 시험을 넣고 고친다.
- **테스트는 자기만 잡는 결함이 있어야 한다.** 불변식을 지키는 시험을 넣을 때 그것을 깨는 변경에서 그 시험이 실패하는지 본다.
  게이트 도구에 대해서는 그 변경을 `tools/test_gates.mjs` 의 `CASES` 에 적는다.
- 기대값은 설계에서 손으로 정한다. 후보가 낸 출력으로 기대값을 다시 만들어 통과시키지 않는다
  (`public/llms.txt` 는 만드는 견본이라 예외다. 다시 만들었으면 무엇이 왜 바뀌는지 적는다).
- 시험은 결정적이어야 한다. 네트워크, 실제 Clerk, 벽시계 시간에 기대지 않는다. 그런 확인은 CI 의 브라우저 시험과
  배포 뒤 확인(`docs/data-management.md` 3절)으로 따로 한다.

## 4. 근거와 함께 보고한다

"했다", "통과한다"는 결과가 아니다. 정확한 명령과 해당 출력(종료 코드, 통과·실패 건수, 실패한 시험 이름),
기준값과 후보값을 나란히 적은 숫자, 확인한 것과 못 한 것의 구분을 붙인다. 측정 기록은 `docs/gates-progress.md` 에
커밋·명령과 함께 남긴다.

합치는 것은 owner 가 한다. main 에 합치면 운영에 바로 배포되므로 에이전트는 PR 까지만 만든다.

## 5. Sillok 에서 옮기지 않은 것

| Sillok 의 것 | 옮기지 않은 이유 |
|---|---|
| components ↔ features 사이의 층 | 층이 없다. 2026-12-07 에 잰 import: components → features 386건, features → components 40건(챕터 등록부 두 파일). 서로 들여오는 것이 이 저장소의 꼴이라 방향을 강제하면 허용 목록이 전부가 된다. 실제로 지켜지는 경계(저장소는 서버 모듈에서만)만 게이트 4 로 들였다 |
| 800줄 한도 | `src` 에 800줄을 넘는 파일이 11개고 대부분 챕터의 모델·자료다(가장 긴 것은 `chapter-registry.ts` 2,174줄). 한도를 두면 목록이 곧 규칙이 된다. 쪼갤 기준이 생기면 그때 든다 |
| 포맷터 | Sillok 과 같다. 한 번에 모든 파일이 바뀌어 이력이 묻힌다. 켤 때는 그 변경 하나만 따로 한다 |
| 린트 경고 0 | Sillok 은 허용 건수가 0 이다. 여기는 809건에서 시작해 현재 533건(19개 규칙, `worker-configuration.d.ts` 제외)이다(대부분 실습 UI 의 접근성 규칙). 고치는 것은 화면을 가진 변경에서 하고, 게이트는 늘지 않게만 막는다. 그래서 5번은 사유와 함께 받아들일 수 있게 두었다 |
| MCP 계약 | MCP 표면이 없다. 견본으로 지키는 계약은 `public/llms.txt` 하나고 이미 `check:llms` 가 본다 |
| 로딩 예산(처음 그려질 때까지 500ms) | 셈할 모델(`tools/load_model.ts`)이 Sillok 의 정적 구조에 맞춰져 있다. 여기는 SSR + 하이드레이션이고 챕터마다 받는 것이 달라 같은 셈이 맞지 않는다. Worker 번들 크기만 본다. 클라이언트 쪽 예산은 브라우저에서 잰 값을 기준으로 따로 만든다 |
| 배포 뒤 확인을 게이트로 | 배포가 합친 뒤에 저절로 일어나서 PR 의 게이트가 기다릴 수 없다. 합치기 전에 막을 수 있는 것(D1 적용)만 게이트 7 로 들이고, 배포 뒤 확인은 절차로 적었다(`docs/data-management.md` 3절) |
| 권한 표·상태 전이 전수 시험 | `tests/server-permissions.test.mjs` 가 `src/features/*/*.functions.ts` 의 34개 서버 함수 전부를 권한 표(`admin` 10·`authenticated` 14·`public` 10)와 소유권·공개 경계로, `tests/state-transitions.test.mjs` 가 게시(3×3)·토론 중재·주장 장부·피드백/시스템 이벤트 상태 기계를 12개 마이그레이션을 올린 SQLite 위에서 전수 검증한다 |
| baton 으로 돌리기 | 이제 `baton` 도 `accepted = [3]` 을 지원하므로 `baton.toml` 을 `baton` 으로 직접 돌릴 수 있다. `baton` 이 없는 환경·CI 에서는 `node tools/gates.mjs` 도 함께 유지한다 |
| `compare_base` | Sillok 과 같다. 실패를 기준과 견주지 않고 그대로 FAIL 로 둔다(더 엄하다) |
| 결과 동일성, 성능, 프로파일링, 상태 기계 모델 | Sillok 도 옮기지 않았다. 재현할 작업 부하가 없다 |
