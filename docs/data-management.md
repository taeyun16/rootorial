# 데이터 관리

rootorial 의 데이터가 어디에 있고, 누가 주인이고, 얼마나 남고, 어떻게 되살리는지를 2026-12-07 의 코드(`3f8ac43`)에서
읽어 적었다. 코드에서 확인하지 못한 것은 "모른다"고 적었다(5절). 스키마나 저장 위치를 바꾸는 변경은 이 문서도 같이 고친다.

## 1. 무엇이 어디에 있는가

### 1.1 D1 (`DB`, 운영 데이터베이스 이름 `rootorial`)

스키마의 원본은 `db/schema.ts`다. `drizzle/0000…0012`의 13개 파일을 모두 적용하면 앱 표는 22개다. SQLite의 내부 표 `sqlite_sequence`를 포함하면 23개다. 운영 적용 여부는 별도로 확인한다.

| 표 | 담는 것 | 쓰는 곳 | 사람을 가리키는가 | 지워지는 때 |
|---|---|---|---|---|
| `content_publication_overrides` | 커리큘럼·챕터의 공개 상태(draft/published/archived), 목록 노출, 예약 발행 시각, `version`(낙관적 잠금), 고친 관리자 | `publication.server.ts`(관리자 화면, 2분마다 도는 cron 의 예약 발행) | 관리자 ID 만 | 관리자가 "기본값으로" 되돌릴 때 그 줄만 |
| `learning_completions` | 사용자가 끝낸 챕터 | `progress-repository.ts` | 예(Clerk userId) | 지우는 코드가 없다 |
| `learning_resume` | 사용자마다 이어 볼 자리 하나 | 같음 | 예 | 덮어쓴다. 지우는 코드는 없다 |
| `learning_progress_imports` | Clerk `privateMetadata` 의 옛 진도를 한 번 가져왔다는 표시 | 같음 | 예 | 없다 |
| `learning_review_books` | 계정별 장·문항 ID, 버전, 오답 횟수, 복습 여부, 변경 번호, 브라우저별 마지막 반영 순번 | `review-repository.server.ts` | 예(Clerk userId, 임의의 브라우저 식별자) | 학습자가 지운 장의 문항은 동기화 시 삭제한다. 재전송 중복을 막는 순번과 계정 행은 남는다 |
| `learning_sessions` | 학습 세션 하나의 머문 시간·활동 시간(초) | `LearningSession` Durable Object 가 세션이 끝나면 내보낸다 | 예 | 없다 |
| `learning_attempts` | 이해 확인 문제에 고른 답과 정오 | `learning-analytics.functions.ts` | 예 | 없다 |
| `course_visitors`, `content_visitors` | 로그인한 사용자가 커리큘럼·경로에 처음/마지막 온 때와 횟수 | 같음 | 예 | 없다 |
| `content_impressions` | 경로별 조회수 합계(전체, 로그인) | 같음 | 아니오(합계). 익명 방문은 여기에만 남는다 | 없다 |
| `discussion_profiles` | 토론에 보이는 이름·사진 주소·사진 공개 여부 | `discussion.functions.ts` | 예 | 없다 |
| `discussion_questions`, `discussion_answers` | 질문·답변 본문, 상태, 숨김 처리한 관리자 | 같음 | 예(작성자) | 줄은 지워지지 않는다. 작성자가 지우면 본문을 비우고 상태를 `deleted` 로 바꾼다(작성자 ID 는 남는다) |
| `discussion_answer_likes`, `discussion_user_blocks` | 좋아요, 사용자별 차단 | 같음 | 예 | 취소할 때 |
| `discussion_moderation_events` | 관리자의 숨김·복구 기록과 사유(감사 기록) | 같음 | 관리자 ID | 없다 |
| `discussion_rate_limits` | 글쓰기 횟수 제한의 창 | 같음 | 예 | 이틀 지난 창은 치운다(`cleanupPostingWindows`) |
| `content_feedback` | 내용 오류·혼란·제안 신고(본문 2,000자까지), 처리 상태, 관리자 메모 | `feedback.functions.ts` | 예(작성자) | 없다 |
| `system_events` | 알림으로 내보낼 사건(신고, 새 질문, 가입)과 전달 상태 | `system-events.ts`, `clerk-webhook.ts` | 행위자 ID | 없다 |
| `notification_deliveries` | 사건마다 Discord 로 보낸 시도와 결과 | `system-events.ts` | 아니오 | 사건을 따라 지워지게 돼 있지만 사건을 지우는 코드가 없다 |
| `fact_decisions` | 주장 장부에서 owner 가 정한 것(주장이 맞다·아니다, 발견이 실제 문제다·아니다), 정할 때의 digest, 메모, `version`(낙관적 잠금) | `facts-repository.server.ts`(`/admin/facts`) | 관리자 ID 만 | 되돌리기(U)로 처음 상태가 되면 그 줄만 |
| `fact_decision_events` | 위를 바꾼 기록(정함·되돌림). 감사 기록이자 되돌리기의 근거 | 같음 | 관리자 ID 만 | 없다 |

공개 상태의 기본값은 D1 이 아니라 코드에 있다(`src/data/curriculum.ts`, 챕터 등록부). D1 에는 관리자가 바꾼 것만
덮어쓰기로 있다. 그래서 `content_publication_overrides` 가 비어도 기본 공개 상태로 돌아갈 뿐 내용이 사라지지 않는다.
다만 그 표(또는 D1 자체)를 읽지 못하면 공개 사이트는 닫힌다(CLAUDE.md 2절).

### 1.2 Durable Objects (SQLite 저장소)

| 클래스 | 담는 것 | 남는 기간 |
|---|---|---|
| `LearningSession` (세션마다 하나) | 진행 중인 세션의 누적 시간. 90초 동안 신호가 없으면 닫고 `learning_sessions` 로 내보낸다 | 내보낸 뒤에도 객체의 저장소를 지우지 않는다(`deleteAll` 이 없다). 세션 수만큼 작은 객체가 쌓인다 |
| `LearningPresence` | 지금 배우는 사람 수를 세기 위한 userId 와 만료 시각 | 만료되면 알람이 지운다 |

D1 로 내보내기 전의 세션은 Durable Object 에만 있다. 내보내기가 실패하면 알람이 던진 오류로 다시 시도되는지는
플랫폼의 알람 재시도에 기대고 있다(코드에 따로 재시도는 없다).

### 1.3 Queues

`rootorial-system-events`(재시도 5번, 30초 간격) → 실패하면 `rootorial-system-events-dlq`. 메시지는 `{ eventId }` 뿐이고
내용은 D1 의 `system_events` 에 있다. 큐가 비어도 D1 에서 다시 만들 수 있다: cron 이 2분마다 `pending` 인 사건을 다시 넣는다.
큐는 전달 수단이지 보관소가 아니다.

### 1.4 브라우저 (localStorage)

| 키 | 담는 것 | 서버로 가는가 |
|---|---|---|
| `rootorial-progress`, `…:resume` | 익명 학습자의 끝낸 챕터, 이어 볼 자리 | 아니오. 로그인하면 계정 진도와 합친다 |
| `rootorial-progress:account:<userId>`, `…:resume`, `…:outbox:v1` | 로그인한 학습자의 진도 사본과 아직 서버에 못 보낸 변경 | 예. D1 의 `learning_*` 과 맞춘다(끝낸 챕터는 더하기만 한다) |
| `rootorial-progress:rehearsal:v1` | 로컬 학습 모드(`npm run dev:content`)의 연습 진도 | 아니오. 다른 진도와 합치지 않는다 |
| `<진도 키>:drafts:v1` | 실습 입력의 초안 | 아니오. 완료의 근거로 쓰지 않는다 |
| `<진도 키>:reviews:v1` | 익명 또는 로컬 연습의 오답 기록 | 익명·연습은 보내지 않는다. 기존 로그인 사용자 키의 v1만 그 계정의 v2로 옮긴다 |
| `rootorial-progress:account:<userId>:reviews:v2` | 로그인한 사용자의 오답 사본, 임의의 브라우저 식별자, 미전송 변경과 순번 | 예. 해당 계정의 오답 변경만 전송한다 |
| `rootorial.locale` | 고른 언어 | 아니오 |

익명 진도의 주인은 그 브라우저다. 브라우저 자료를 지우면 사라지고 되살릴 길이 없다(계정으로 옮기는 것이 유일한 보존 수단).

오답 노트는 로그인, 창에 다시 초점이 올 때, 네트워크 재연결, 채점·삭제 또는 수동 재시도 때 동기화한다.
장별 삭제는 오답 노트의 기록에만 적용된다. 원래 퀴즈의 학습 분석 기록(`learning_attempts`)과 완료 진도는 그대로 유지된다.
서버는 로그인한 본인의 기록만 읽고, 공개 상태에 따라 열 수 있는 장만 반환한다. 관리자 미리보기에서는 오답 동기화를 사용하지 않는다.
로그아웃하면 계정 사본은 브라우저에 남고, 화면에는 익명 기록만 표시된다. 공용 기기에서 사이트 데이터를 지우면 전송하지 못한 변경도 지워진다.

### 1.5 저장소 밖에 있는 것

| 무엇 | 어디 | 비고 |
|---|---|---|
| 계정(이메일, 로그인 수단, 프로필 사진) | Clerk | rootorial 의 D1 에는 Clerk userId 와 토론용 이름·사진 주소만 있다. 옛 진도가 `privateMetadata` 에 남아 있고 읽기만 한다 |
| 알림 | Discord 채널의 스레드 3개(웹훅) | 신고·질문의 내용이 Discord 로 나간다. 거기서의 보관은 Discord 의 것이다 |
| 시크릿 | Cloudflare Worker secret (`CLERK_*`, `ROOTORIAL_ADMIN_USER_IDS`, `DISCORD_WEBHOOK_URL`, `CLERK_WEBHOOK_SIGNING_SECRET`) | Git 에 없다. `.dev.vars*`·`.env*` 는 무시된다 |
| Worker 로그 | Cloudflare Observability(`observability.enabled`) | 보관 기간은 플랜을 따른다 |
| Linux 실험의 v86·BIOS·Buildroot 이미지 | 공식 upstream(unpkg, GitHub, copy.sh)에서 Worker 가 받아 넘긴다 | 저장하지 않는다. 버전·커밋은 `linux-assets.ts` 에 고정 |

R2, KV, Vectorize 는 쓰지 않는다.

### 1.6 Git 에 있는 데이터

- 커리큘럼의 내용과 공개 기본값: `src/data/`, `src/features/*`, `src/components/*`. 내용의 원본은 Git 이다.
- `public/llms.txt`: 코드에서 만든 견본. 손으로 고치지 않는다.
- `facts/`: 주장 장부의 원문과 제안(`docs/fact-ledger.md`). `facts/observations/` 는 실제 도구의 출력이라 고치지도 지우지도 않는다.
  `facts/claims/` 는 에이전트·사람이 쓰는 주장이고, `facts/known-findings.json` 은 사람이 본 발견이다.
  `src/features/facts/ledger.generated.json` 은 이것들과 소스에서 만든 것이라 손으로 고치지 않는다(`npm run check:facts`).
- `drizzle/`: 마이그레이션과 drizzle 의 장부·스냅샷. 운영 스키마의 이력이다.
- `scripts/seed.local.sql`: 로컬 확인용 데모 자료. 운영에 넣지 않는다.
- Git 밖: `public/python-runtime/`(고정 버전 Pyodide 자산, 받아서 만든다), `.wrangler/`(로컬 D1 상태. 브라우저 시험은
  `.wrangler/e2e-state`, 로컬 학습 모드는 `.wrangler/rehearsal-state` 로 따로 쓴다).

## 2. 스키마를 바꾸는 법

1. `db/schema.ts` 를 고친다.
2. `npm run db:generate` 로 `drizzle/NNNN_*.sql` 과 장부를 만든다. 이미 있는 파일은 고치지 않는다.
   손으로 쓴 마이그레이션(`0002` 가 그렇다)은 장부(`drizzle/meta/_journal.json`)에도 올린다.
3. `npm run db:migrate:local` 로 로컬에 올려 본다.
4. `node tools/migrations_gate.mjs --base-rev origin/main`(`npm run check:migrations`)이 통과하는지 본다.
5. 마이그레이션은 **옛 코드가 그대로 돌 수 있게** 쓴다. 운영 D1 에 먼저 적용되고 코드는 나중에 배포되기 때문이다(3절).
   열·표·색인을 더하는 것은 된다. 열을 지우거나 이름을 바꾸거나 `NOT NULL` 을 기본값 없이 더하는 것은 두 번에 나눈다:
   먼저 그것을 쓰지 않는 코드를 배포하고, 다음 변경에서 스키마를 줄인다.
6. D1 에는 되돌리는 마이그레이션이 없다. 잘못 적용했으면 고치는 마이그레이션을 새로 더한다.

## 3. 배포 순서: D1 먼저, 확인, 그 다음에 합친다

main 에 합치면 Cloudflare Workers Builds 가 `npm run build` → `npx wrangler deploy` 로 바로 배포한다(Cloudflare 쪽 설정이라
저장소에는 적혀 있지 않다). 이 길은 D1 마이그레이션을 **적용하지 않는다**. `npm run deploy`(build → 원격 D1 migration → deploy)는
손으로 배포할 때의 길이고 자동 배포는 그것을 거치지 않는다. PR #53 에서 `0010_learning_progress.sql` 을 합치기 전에
손으로 적용해야 했던 것이 이 때문이다.

새 `drizzle/*.sql` 이 든 PR 은 게이트 7 이 BLOCKED 로 세운다. owner 가 합치기 전에:

    git fetch origin && git checkout <PR 브랜치>      # 적용할 파일이 있는 트리에서
    npm run db:status:remote                         # 1. 적용할 것이 이 PR 의 파일뿐인지 본다
    npm run db:migrate:remote                        # 2. 운영 D1 에 적용한다
    npm run db:status:remote                         # 3. 남은 것이 없는지 본다 ("No migrations to apply")

4. PR 본문에 `D1-Applied: 0011_이름.sql` 한 줄을 적고 CI 의 `Gates` job 을 다시 돌린다(본문은 실행할 때 다시 읽는다).
   판정은 ACCEPTED 가 된다: 사람이 적용했다고 적은 것이고 게이트가 운영 D1 을 들여다본 것은 아니다.
   Cloudflare 에 로그인한 곳에서는 `node tools/d1_apply_gate.mjs --base-rev origin/main --check remote` 가
   `wrangler d1 migrations list` 로 직접 본다(이 경로는 로컬 D1 로만 시험했다. 6절).
5. 합친다. Workers Builds 가 배포한다.
6. 배포 뒤 확인(시험은 Clerk·운영 D1·Discord 를 가짜로 바꿔 끼우므로 실제 환경에서 본다):
   - `https://rootorial.com/` 에 커리큘럼 목록이 나오고 `https://rootorial.com/llms.txt` 가 503 이 아니라 200 인가(공개 상태가 읽힌다).
   - 새 스키마를 쓰는 기능 하나(예: 진도라면 로그인해서 챕터 하나를 끝내고 새로고침).
   - 본 것과 배포 버전을 `docs/gates-progress.md` 에 적는다. 못 봤으면 못 봤다고 적는다.

순서를 거꾸로 하면(합치고 나서 적용) 그 사이의 요청은 없는 표·열을 읽다 실패한다. 공개 상태 조회는 닫힌 쪽으로
실패하므로 공개 사이트 전체가 비어 보일 수 있다.

되돌리기: 코드는 Cloudflare 대시보드나 `wrangler rollback` 으로 앞 버전으로 돌린다. 마이그레이션이 더하기만 했다면
옛 코드는 새 스키마 위에서 그대로 돈다(2절의 5가 이것을 위한 것이다). 자료를 되돌려야 하면 4절.

검토할 것(owner 의 결정): Workers Builds 의 배포 명령을 `npx wrangler d1 migrations apply DB --remote && npx wrangler deploy`
로 바꾸면 이 손 단계가 없어진다. 빌드 토큰에 D1 쓰기 권한이 있어야 하고, 마이그레이션이 사람의 눈을 거치지 않고
운영에 적용된다. 지금은 사람이 적용하는 쪽을 규칙으로 적었다.

## 4. 백업과 되살리기

- **매일 백업**: Worker 의 cron(`17 18 * * *`, 03:17 KST)이 운영 D1 을 덤프해 gzip 한 뒤 **비공개 R2 버킷** `rootorial-backups` 의
  `d1/rootorial/<UTC 날짜>.sql.gz` 에 둔다(`src/features/backup/`). 같은 날 다시 돌면 덮어쓴다. `d1/rootorial/latest.json` 에는
  가장 새 백업의 이름·sha256·표마다의 줄 수가 있다. D1 과 R2 모두 Worker 의 binding 으로 닿으므로 API 토큰도 GitHub 시크릿도 없다.
  - 덤프는 Worker 가 직접 만든다(공식 `wrangler d1 export` 의 형식이 아니다): 표의 스키마와 줄, AUTOINCREMENT 자리, 색인.
    표마다의 SELECT 를 batch 하나로 읽어 표 사이가 어긋나지 않는다. D1 이 안에서 쓰는 표(`_cf_%`)는 넣지 않는다.
  - 한 번에 다 읽는 방식이라 DB 가 작을 때만 맞다(2026-12-09 에 0.3 MB). 수십 MB 가 되면 D1 의 export API 를 쓰는 쪽으로 옮긴다.
  - 실패하면 cron 이 오류로 끝나 Workers 의 로그에 남는다(`[backup]`). 알림은 아직 없다: 가끔 `latest.json` 의 날짜를 본다.
  - 버킷과 보관 규칙(`d1/` 35일 뒤 삭제)은 2026-12-08 에 만들었다(APAC, 공개 주소 없음).
  - 전에는 GitHub Actions 의 `d1-backup.yml` 이 이 일을 하게 돼 있었지만 시크릿이 없어 한 번도 백업하지 못했다. 그 workflow 는 지웠다.
- **Time Travel**: D1 의 시점 복구도 있다(늘 켜져 있다). `npx wrangler d1 time-travel info rootorial`,
  `npx wrangler d1 time-travel restore rootorial --timestamp <시각>`. 되돌릴 수 있는 기간은 Workers Paid 30일, Free 7일이다
  (2026-12-09 에 문서에서 읽은 값. 이 계정의 플랜은 확인하지 못했다).
  잘못된 마이그레이션처럼 "몇 분 전으로" 돌아가야 할 때는 이쪽이 빠르다. 매일 백업은 DB 자체를 잃었을 때와 다른 DB 로 옮길 때 쓴다.
- **되살리기 확인**: 백업 파일을 메모리 SQLite 에 올려 표·줄 수·무결성을 본다. 운영에 손대지 않는다.

      npx wrangler r2 object get rootorial-backups/d1/rootorial/<날짜>.sql.gz --file backup.sql.gz --remote
      npx wrangler r2 object get rootorial-backups/d1/rootorial/latest.json --file latest.json --remote
      node scripts/verify-d1-backup.mjs backup.sql.gz latest.json

  같은 왕복(덤프 → 빈 DB → 내용이 같은가)을 `tests/d1-backup.test.mjs` 가 실제 마이그레이션 위에서 늘 본다.
  2026-12-09: 로컬 Workers 런타임에서 cron 을 돌려 만든 백업을 이 스크립트로 확인했다(22 표, 무결성 ok). 운영의 백업으로는 아직 해 보지 않았다.
  운영에 되돌리는 것은 새 D1 을 만들어 넣고(`gunzip` 한 뒤 `npx wrangler d1 execute <새 DB> --remote --file backup.sql`)
  `wrangler.jsonc` 의 `database_id` 를 바꾸는 쪽이 안전하다(덮어쓰지 않는다).
- 위험한 마이그레이션(자료를 옮기거나 지우는 것) 앞에서는 손으로도 떠 둔다:
  `npx wrangler d1 export rootorial --remote --output backup-<날짜>.sql`. 파일에는 사용자 자료가 들어 있으므로 Git 에 넣지 않는다.
- Durable Object 의 저장소와 큐의 메시지는 따로 떠 둘 길이 없다. 둘 다 D1 로 흘러가는 중간 상태다(1.2, 1.3).
- 커리큘럼 내용은 Git 이 백업이다.

### 4.1 보관 기간 (제안, 결정 필요)

아직 아무것도 저절로 지워지지 않는다(5절). 아래는 표의 쓰임에 맞춘 제안이고, 정하면 코드(크론)로 옮긴다.

| 자료 | 제안 | 까닭 |
|---|---|---|
| 학습 진도·완료·이어보기 | 계정이 있는 동안 | 사용자가 돌아와 이어서 하는 자료다 |
| 학습 세션·시도(분석) | 13개월 뒤 지우고 월별 집계만 남김 | 연간 비교에 필요한 만큼만 |
| 익명 노출 집계 | 집계라 그대로 | 개인을 가리키지 않는다 |
| 토론 본문 | 지운 글은 30일 뒤 줄 자체를 지움 | 지금은 본문만 비우고 줄이 남는다 |
| 신고·관리 기록 | 2년 | 반복 신고 판단에 필요 |
| 시스템 사건·알림 전달 | 보낸 뒤 90일 | 재전송·장애 추적 기간 |
| 탈퇴한 사용자 | 웹훅 `user.deleted` 를 받아 진도·세션은 지우고, 토론 글은 작성자를 익명으로 | 지금은 받지 않는다 |
| 매일 백업 | 35일 | 한 달 전 상태까지 되돌릴 수 있게 |

## 5. 모르는 것, 정해지지 않은 것

코드에서 답을 찾지 못한 것들이다. 정해지면 위의 표로 옮긴다.

- **보관 기간이 없다.** 이틀 지난 글쓰기 제한 창과 만료된 presence 말고는 아무것도 저절로 지워지지 않는다. 학습 세션·시도·
  방문 기록·시스템 이벤트는 계속 쌓인다. 제안은 4.1 에 있고 아직 정해지지 않았다.
- **탈퇴한 사용자의 자료.** Clerk 웹훅은 `user.created` 만 받는다. `user.deleted` 를 받아 그 사용자의 진도·세션·토론·신고를
  지우거나 익명으로 바꾸는 길이 없다. 사용자가 제 자료를 내려받거나 지워 달라고 할 때의 절차도 없다.
- **D1 의 플랜과 Time Travel 기간, 운영 D1 의 크기.** 이 세션에서는 운영 D1 에 닿지 않았다.
- **Workers Builds 의 설정**(빌드·배포 명령, 빌드 토큰의 권한). Cloudflare 대시보드에 있고 저장소에 없다. 3절의 설명은
  PR #53 의 경험에서 온 것이다.
- **끝난 `LearningSession` 객체의 정리.** 내보낸 뒤에도 저장소가 남는다. 쌓이는 양과 비용을 재지 않았다.
- **DLQ 로 간 사건.** `dead` 가 된 사건을 다시 보내는 절차가 코드에 없다(관리자 화면에 보이기는 한다).
- **Discord 로 나간 내용의 보관.** 신고 본문이 스레드에 남는다. 지우는 것은 Discord 에서 손으로 한다.
- **Observability 로그의 보관 기간과 그 안의 개인 정보.** 코드의 로그는 사용자 ID 를 피하려는 흔적이 있지만
  (`reportDatabaseFailure`) 전부 확인하지는 않았다.

## 6. 이 문서를 쓰며 확인한 것과 못 한 것

확인한 것: `db/schema.ts` 와 `drizzle/` 가 같다(`drizzle-kit generate` 가 새 파일을 내지 않는다). 11개 마이그레이션이
빈 SQLite(node:sqlite)와 로컬 D1(`wrangler d1 migrations apply DB --local`)에 차례로 올라가고 표가 19개 생긴다.
표를 쓰는 곳과 지우는 곳은 `src/` 를 `prepare(`·`.delete(`·`DELETE FROM` 으로 찾아 읽었다.

못 한 것: 운영 D1 의 실제 상태(적용된 마이그레이션, 줄 수), Workers Builds 의 설정, Clerk·Discord 쪽의 보관,
`d1_apply_gate.mjs --check remote`(운영에 닿으므로 돌리지 않았다. 같은 코드를 `--check local` 로 돌려, 새 마이그레이션을
적용하기 전에는 BLOCKED(종료 코드 2), 로컬 D1 에 적용한 뒤에는 통과(0)하는 것만 봤다).
