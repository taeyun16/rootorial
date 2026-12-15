# Rootorial

Technology, understood from the root.

복잡한 기술을 바닥부터.

직접 움직이고 실행하며 어려운 기술을 이해하는 인터랙티브 커리큘럼 플랫폼입니다.
Transformer 시리즈는 Rootorial이 제공하는 첫 번째 커리큘럼이며, Linux 시스템과
Linux 네트워킹, 네트워크 인프라 설계, 시스템 아키텍처 등 독립적인 학습 여정을 같은 구조에서 제공합니다.
현재 앱은 TanStack Start 위에서 React로 렌더링되고 Cloudflare Workers에서
실행되도록 구성되어 있습니다.

## Stack

- TanStack Start + TanStack Router
- React 19 + Vite 8
- Cloudflare Workers + Cloudflare Vite plugin
- Clerk TanStack Start SDK (선택적 인증)
- CodeMirror 6 (Python 편집과 syntax highlighting)
- Pyodide + NumPy + Matplotlib (브라우저 안에서 코드 실행·차트 렌더링)
- Drizzle ORM + Cloudflare D1 (컴포넌트별 질문·답변·좋아요·차단)

## Local development

Python runtime setup and real execution E2E: [Local Python](docs/local-python.md).

Node.js `>=22.13.0`이 필요합니다.

```bash
npm install
npm run python:prepare -- --download
npm run db:migrate:local
npm run db:seed:local
npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000)을 엽니다.
로컬 D1 데이터는 `.wrangler/` 아래에 저장되며 Cloudflare 로그인이나 원격
데이터베이스 없이도 질문·답변 기능을 검증할 수 있습니다. 스키마가 변경되면
개발 서버를 시작하기 전에 `npm run db:migrate:local`을 다시 실행하세요.
`npm run db:seed:local`은 벡터 챕터에 질문 2개, 답변 3개, 좋아요와 세 명의
fallback 아바타를 idempotent하게 추가해 커뮤니티 UI를 바로 확인하게 합니다.
브라우저 E2E는 `rootorial-e2e-local` 데이터베이스를 별도로 사용하므로 개발 중인
로컬 질문 데이터를 수정하지 않습니다. 실행 중 Clerk 개발 인스턴스에 테스트
사용자와 임시 관리자를 만들지만 테스트 종료 시 계정과 D1 데이터를 모두
정리합니다. Python 실행, 익명·계정 진도 병합, 가입, 질문 수정·삭제, 두 사용자
답변·좋아요·차단, 관리자 숨김·복구를 Chromium에서 검증합니다.
Clerk 키가 없어도 모든 공개 학습 콘텐츠와 브라우저 Python 실습은 동작하며,
헤더에는 `로그인 준비 중`이 표시됩니다.

### 미발행 학습 콘텐츠 열기

`npm run dev`를 실행한 뒤 [로컬 홈](http://localhost:3000/)의 **로컬 학습 · 전체 커리큘럼**을
선택하거나 [전체 미리보기](http://localhost:3000/admin/preview/curricula/)를 엽니다.
일반 개발 서버의 공개 경로에서는 기존 발행 상태와 Clerk 로그인을 확인할 수 있습니다.
미리보기에서는 계정 없이 구현된 모든 장을 연습할 수 있습니다. 계획 단계의 장은 목록에만 표시합니다.
연습 진도는 `rootorial-progress:rehearsal:v1`에 분리되고 **연습 진도 초기화**는 이 공간만 지웁니다.
일반 개발 서버에서 로컬 미리보기를 끄려면 `ROOTORIAL_LOCAL_CONTENT_PREVIEW=0`을 설정합니다.

`npm run dev:content`는 로컬 전체를 연습 모드로 엽니다. Clerk와 서버 쓰기를 차단하고
토론·분석을 비활성화합니다. 두 개발 모드에서 로그인 없이 초안을 여는 기능은
localhost와 루프백 호스트에서만 작동합니다. 로컬에서도 관리자 콘솔이나 다른 계정의
데이터에 대한 권한은 별도로 검사합니다.

배포본에서는 공개된 장만 일반 주소로 열립니다. 기본 공개 장은 벡터와 Linux 셸 첫 장입니다.
미발행 장은 **관리자 콘솔 → 전체 커리큘럼 미리보기**에서 읽기 전용으로 엽니다.
`/admin`에 Cloudflare Access가 적용된 경우 그 인증을 통과한 뒤에도 Clerk 사용자 ID가 서버의
`ROOTORIAL_ADMIN_USER_IDS`에 포함돼야 합니다. 일반 계정과 비로그인 요청에 대해 앱은
목록·과정·장 미리보기에서 404를 반환합니다. 관리자도 공개 URL에서는 같은 발행 상태를 봅니다.
관리자 미리보기에는 공개 진도 저장·토론·분석이 없습니다. 테스트로 공개 상태를 바꿀 필요가 없습니다.

벡터 챕터의 코드 셀은 하나의 브라우저 Python 커널을 공유합니다. Jupyter처럼
셀을 직접 수정해 실행할 수 있고, 텍스트 출력과 Matplotlib 차트가 셀 바로 아래에
표시됩니다. 각 셀은 단독 실행도 가능하도록 기본 코드를 포함합니다.

## Clerk 연결

Clerk 대시보드의 `rootorial` 애플리케이션에서 Google, GitHub, 이메일 OTP를
활성화하고 API 키 두 개를 로컬 `.env.local`에 넣습니다.

```bash
cp .env.example .env
```

```dotenv
CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

서버를 다시 시작하면 헤더가 로그인·가입 버튼 또는 사용자 메뉴로 전환됩니다.
`clerkMiddleware()`는 인증 상태만 주입하며 페이지를 자동으로 잠그지 않습니다.
따라서 읽기는 계속 공개합니다. 로그아웃 상태의 챕터 진도는 브라우저에 저장되고,
로그인하면 기존 브라우저 진도와 Clerk 계정의 진도를 병합합니다. 계정 진도는
서버 함수가 `auth()`로 사용자 ID를 확정한 뒤 D1의 완료·이어보기 저장소에 씁니다. 기존 Clerk `privateMetadata`는 첫 동기화 때 한 번만 가져오고 수정하거나 삭제하지 않습니다.
질문 작성·관리자 답변처럼 별도 데이터가 필요한 쓰기 작업도 같은 서버 인증
경계를 사용합니다.

관리자 답변과 숨김·복구 권한은 서버 전용 allowlist로 부여합니다. Clerk
Dashboard의 사용자 ID를 쉼표로 구분해 추가하세요. 값이 비어 있으면 누구에게도
관리자 권한을 주지 않습니다.

```dotenv
ROOTORIAL_ADMIN_USER_IDS=user_abc123,user_def456
```

운영 환경에서는 실제 값을 Git에 넣지 말고 Cloudflare secret으로 등록합니다.

첫 Worker 배포 전에는 아직 `wrangler secret put`을 사용할 대상이 없으므로 아래
템플릿을 복사하고 Clerk production instance의 `pk_live_...`, `sk_live_...`와
프로덕션 관리자 사용자 ID를 입력합니다. `.dev.vars.production`은 Git에서
제외됩니다.

```bash
cp .dev.vars.production.example .dev.vars.production
npm run deploy -- --secrets-file .dev.vars.production
```

첫 배포 이후 키를 교체하거나 추가할 때는 다음 명령을 사용합니다.

```bash
npx wrangler secret put CLERK_PUBLISHABLE_KEY
npx wrangler secret put CLERK_SECRET_KEY
npx wrangler secret put ROOTORIAL_ADMIN_USER_IDS
```

## Cloudflare deploy

현재 [`wrangler.jsonc`](./wrangler.jsonc)가 Workers 설정의 단일 원본입니다.

빌드는 `npm run python:ensure`로 시작합니다. 고정 버전 Python 자산(`public/python-runtime/`,
Git 제외)이 준비되어 있으면 그대로 진행하고, 없으면 로컬에서는 안내와 함께 멈춥니다.
새 clone에서는 한 번만 공식 릴리스를 받아 준비합니다(약 389MB 다운로드, 결과물 약 27MB,
1분 내외). 이후에는 `work/pyodide/` 캐시로 네트워크 없이 다시 준비할 수 있습니다.

- **Cloudflare Workers Builds**(`WORKERS_CI=1`): 자산이 없으면 빌드가 자동으로 받아 준비합니다.
  Workers Builds 캐시는 `work/pyodide/`를 보존하지 않으므로 매 빌드 약 1분이 추가됩니다.
- **GitHub Actions**: `.github/actions/python-assets`가 검증된 패키지 캐시로 미리 준비합니다.
- 다른 환경에서 자동 다운로드가 필요하면 `ROOTORIAL_PYTHON_AUTO_DOWNLOAD=1`을 설정합니다.

```bash
npm run python:prepare -- --download   # 새 clone에서 한 번
npm run deploy:check
npm run db:status:remote
npm run deploy
```

배포가 만들어지면 `wrangler.jsonc`에 선언된 `rootorial.com` custom domain이
Worker에 연결됩니다.

D1은 커리큘럼·챕터 공개 상태와 예약 발행, 질문·답변, 좋아요, 사용자별 차단,
관리자 감사 기록을 저장합니다. 현재 저장소에는 이 상태를 구성하는 Drizzle
migration이 포함되어 있습니다. 로컬용 `DB` binding은 이미 구성되어 있습니다. 배포 전에는
Cloudflare에서 데이터베이스를 만든 뒤 출력된 `database_id`를 기존 binding에
추가하고 이름을 운영 데이터베이스에 맞게 바꿔야 합니다.

```json
"d1_databases": [
  {
    "binding": "DB",
    "database_name": "rootorial",
    "database_id": "<wrangler d1 create가 출력한 ID>",
    "migrations_dir": "drizzle"
  }
]
```

```bash
npx wrangler d1 create rootorial
npm run db:migrate:remote
```

`npm run deploy:check`는 코드를 업로드하지 않고 Worker 번들, 정적 자산과 binding을
검증합니다. 실제 배포는 원격 설정 충돌을 덮어쓰지 않도록 Wrangler strict mode로
실행되며, `build -> 원격 D1 migration -> Worker deploy` 순서를 자동으로 강제합니다.
공개 상태 조회는 fail-closed이므로 `DB` binding이나 최신 publication migration이
없으면 공개 카탈로그는 비고 커리큘럼·챕터 상세 URL은 404가 됩니다. 따라서
`wrangler deploy`를 직접 실행해 migration 단계를 건너뛰지 마세요. 원격 D1과
secret 상태를 확인하려면 먼저 `npx wrangler login`으로 Cloudflare 인증을 갱신한
뒤 아래 명령을 실행하세요.

```bash
npm run db:status:remote
```

`DB` binding이나 publication migration이 없으면 비공개 상태가 장애 중 다시
노출되지 않도록 공개 학습 접근도 차단됩니다. 토론 패널과 학습 분석 역시 D1이
필요합니다. 로컬 개발에서도 서버를 시작하기 전에 migration을 적용하세요. Clerk
`userId`와 관리자 여부는 항상 서버에서만 확정합니다. Durable Objects는 실시간
presence나 질문방 WebSocket이 실제로 필요해질 때 추가합니다.

## Commands

```bash
npm run dev        # Workers 로컬 런타임 + Vite HMR
npm run generate:llms # 코드 기본 게시 상태에서 public/llms.txt 스냅샷 생성
npm run check:llms # 커밋된 llms.txt 스냅샷이 최신인지 검사
npm run check      # TypeScript 검사
npm run build      # 프로덕션 client/SSR Worker 빌드
npm test           # 빌드 후 홈·챕터 SSR 계약 테스트
npm run deploy:check # 업로드 없이 Worker 배포 번들과 binding 검증
npm run test:e2e -- e2e/preview-access.spec.ts e2e/local-auth-discussion.spec.ts e2e/social-discussion.spec.ts e2e/moderation.spec.ts e2e/citations.spec.ts
npm run db:migrate:local # 로컬 D1 migration 적용
npm run db:seed:local    # 커뮤니티 UI 확인용 로컬 데모 데이터 적용
npm run db:migrate:e2e   # 격리된 E2E D1 migration 적용
npm run db:status:local  # 로컬 D1 migration 상태 확인
npm run db:migrate:remote # 프로덕션 D1 migration 적용
npm run db:status:remote # 프로덕션 D1 migration 상태 확인
npm run deploy     # 빌드 + 원격 D1 migration + strict Workers 배포
npm run cf-typegen # wrangler binding 타입 생성
```

## Linux systems sample curriculum

`/curricula/linux-systems`는 “Linux 시스템을 바닥부터”의 8개 챕터 로드맵과
완성된 첫 샘플 챕터를 제공합니다. `/curricula/linux-systems/chapters/shell-and-filesystem`의
완료 조건은 다음 두 가지입니다.

- 교육용 셸에서 현재 위치, 배포판 정보, 디렉터리·메모 생성과 보호된 파일의
  권한 오류까지 다섯 과제를 실제 상태로 확인
- 절대·상대 경로와 쓰기 권한에 관한 이해 확인 세 문제 통과

필수 경로는 외부 VM 자산을 내려받지 않습니다. 실제 커널 부팅은 샘플 챕터의
선택 심화 링크에서 `/experiments/linux#real-linux`로 분리했습니다.

```bash
npx playwright test e2e/linux-curriculum.spec.ts --project=chromium --no-deps
```

## Linux browser runtime experiment

`/experiments/linux`는 Linux 시스템 커리큘럼을 정식 챕터로 승격하기 전에 실행
환경을 검증하는 실험 페이지입니다. 두 런타임을 의도적으로 구분합니다.

- 교육용 셸: 인메모리 파일시스템 위에서 `pwd`, `ls`, `cd`, `cat`, `mkdir`,
  `touch`, `echo >`, `rm`, `tree`를 즉시 실행하고 파일 트리와 과제 상태를 함께
  보여줍니다. 실제 Linux 커널은 아닙니다.
- 실제 커널: 사용자가 시작 버튼을 누를 때만
  [`unkernel`](https://github.com/pithings/unkernel)을 동적 로드합니다. Linux
  커널 자체를 WebAssembly로 컴파일한 것이라 PC를 에뮬레이션하지 않고, 펌웨어
  단계 없이 커널 초기화 → initramfs → `/init` → BusyBox 셸로 부팅합니다. 커널
  안에서 network namespace, veth, bridge를 실제로 만들 수 있습니다.

커널 파일(`unkernel.wasm`, 12MB, 전송 시 약 5MB)은 npm 패키지에서 빌드 산출물로
복사되어 같은 출처의 정적 자산으로 제공됩니다. 외부 서버에서 받는 것은 없습니다.
버전은 `package.json`에 정확히 고정합니다(프로젝트가 초기 단계라 자주 바뀝니다).
커널은 GPL-2.0, SDK는 MIT이며 고지는 `public/licenses/unkernel/`에 함께 배포합니다.
버전을 올릴 때는 이 폴더의 파일도 패키지의 것으로 다시 복사합니다.

JSPI(`WebAssembly.Suspending`)가 필요합니다: Chrome·Edge 137+, Firefox 153+,
Safari 27+(iOS 27). 지원하지 않는 브라우저에서는 안내와 함께 결정론적 대체
활동으로 돌아갑니다. 게스트에는 바깥 네트워크를 연결하지 않았습니다.

네트워킹 2~6장과 인프라의 NAT 장에는 같은 커널로 도는 선택 실습이 있습니다. 이 실습은 iproute2·nftables를 넣은
별도 Alpine 이미지를 쓰고, 학습자의 셸을 그 장의 호스트(또는 라우터)로 둔 채 다른 컴퓨터를 network namespace로 만듭니다.
이미지와 실습의 검증은 `scripts/linux-image/README.md`에 있습니다. 빌드(`npm run build`)는 고정한 이미지를 GitHub
릴리스에서 받아 `public/linux/`에 조각으로 둡니다(`npm run linux:ensure`).

실제 부팅 E2E는 외부 자산이 필요 없으므로 익명 스위트에서 항상 돕니다. 커널을
부팅해 두 network namespace를 veth로 잇고 ping이 통하는지 확인합니다.

```bash
npx playwright test --config playwright.anonymous.config.ts linux-experiment
```

## `llms.txt` maintenance

Production requests to `/llms.txt` run through the Worker first. The Worker
loads the live D1 publication catalog and includes a curriculum or chapter link
only when that resource is both publicly accessible and listed. Hidden,
unlisted, draft, archived, and renderer-incomplete content is never emitted as
current public content. If the publication store is unavailable, the endpoint
fails closed with a `503` response and no curriculum or chapter links.

Do not edit `public/llms.txt` directly. It is the deterministic build snapshot
generated from `src/data/curriculum.ts`, the chapter registry, and the
code-defined publication defaults. `npm run build` regenerates it, while
`npm run check:llms` fails when the committed snapshot is stale.

When curriculum metadata, renderer registration, publication defaults, the
canonical URL, creator contact, attribution policy, or the output structure
changes, update the corresponding source and commit the regenerated
`public/llms.txt` in the same change.

## Fact ledger

Many chapters state the same facts: what a command prints, a computed value, a
constant, the addresses of a scene. `npm run check:facts` (part of `npm test`)
compares them with real observations instead of trusting each copy:

- `facts/observations/`: real output from the lab image's kernel, Linux network
  namespaces and Python, written by `npm run facts:observe`. Never edited.
- `facts/claims/`: claims proposed by agents or people, each with a reason, the
  observations that back it and a pattern that finds where the text states it.
- `src/features/facts/ledger.generated.json`: what the checker extracted from
  the source and the findings (`npm run generate:facts`).
- D1 `fact_decisions`: the owner's verdicts, made one at a time at
  `/admin/facts`.

See `docs/fact-ledger.md` for the layers, the checks and how to add a claim.

## Source layout

- `src/routes/`: TanStack file-based routes
- `src/components/`: 학습 UI, 인증 셸, 노트북 셀, 컴포넌트별 토론 패널
- `src/data/curriculum.ts`: 플랫폼 커리큘럼 registry와 챕터 메타데이터
- `src/data/`: 커리큘럼 카탈로그와 챕터별 실행 코드
- `src/styles/`: 전역 디자인 시스템
- `public/pyodide-worker.js`: 브라우저 Python worker
- `db/`, `drizzle/`: 토론 스키마와 D1 migration
- `tests/`: Workers SSR 렌더링 테스트

## Anonymous learning checks

`npm run test:e2e:anonymous` runs the public vector/Linux flows and isolated local rehearsal in Chromium without Clerk keys or remote users. It migrates only `.wrangler/e2e-state`. Install the browser once with `npx playwright install chromium`. Rehearsal uses `.wrangler/rehearsal-state` and never changes publication defaults.

## Progress storage and recovery

Apply the new `0010_learning_progress.sql` migration locally before testing. Deployment still requires the normal migration-first process; this change does not apply a production migration. Clerk supplies identity; `progress-repository.ts` owns additive completion inserts, last-section resume, and atomic legacy import markers. Existing metadata is retained for rollback, but new completions are written only to D1.

The browser keeps an account-scoped cache and a persistent `:outbox:v1` retry record. Failed syncs retry on reconnect, every 15 seconds while online, and via the explicit retry button. Responses merge with newer local work; switching accounts disposes the old client and server requests verify the expected account. Storage failures are shown as session-only progress rather than a saved claim.

Following an in-chapter contents link remembers that section. The next visit offers **Continue from your saved section**; lab answers are deliberately rechecked. Local rehearsal uses its own keys and never imports into an account.
