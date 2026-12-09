# 주장 장부 (fact ledger)

콘텐츠가 계속 늘면 같은 사실을 여러 곳이 말하게 된다. 명령의 출력, 주소, 계산한 값, 상수 같은 것들이다.
그러다 한 곳만 고치면 서로 어긋난다. 내용 검수(`docs/content-review-2026-12.md`)에서 찾은 오류 22건은 대부분 이런 종류였다.
하나는 실제 도구가 출력하지 않는 낱말이었고, 다른 하나는 같은 장면을 그림과 실습이 다르게 그린 것이었다.

장부는 이것을 기계가 늘 보게 한다. 방식은 Sillok 이 데이터를 쌓는 "확정의 사다리"를 옮겼다.

| 층 | 무엇 | 어디 | 누가 바꾸나 |
|---|---|---|---|
| 1. 관찰(원문) | 실제 도구를 돌린 출력. 실습 이미지의 커널, 이 Linux 의 네트워크 namespace, Python | `facts/observations/<환경>/<id>.json` | 스크립트만. 한 번 적으면 고치지 않는다 |
| 2. 추출 | 소스가 말하는 명령 출력(`{ command, output }`, 사례의 `$ 명령` 줄), 문자열 리터럴, 파일마다 어느 챕터가 쓰는지 | 만들 때마다 새로(`scripts/facts/extract.mjs`) | 기계. 언제든 다시 만들 수 있다 |
| 3. 제안 | 주장(`subject · predicate · value · scope`)과 까닭, 근거 관찰, 본문에서 그 주장을 찾는 규칙. 그리고 기계가 찾은 발견 | 주장은 `facts/claims/*.json`, 발견은 `src/features/facts/ledger.generated.json` | 에이전트·사람(주장), 기계(발견) |
| 4. 확정 | 주장이 맞다·아니다, 발견이 실제 문제다·아니다 | D1 `fact_decisions`(기록은 `fact_decision_events`) | owner 만. `/admin/facts` |

Sillok 에서 그대로 가져온 원칙은 넷이다.

- **위층은 아래를 가리키기만 한다.** 주장은 관찰을 id 로 가리키고 출력을 복사하지 않는다. 발견은 소스의 자리와 관찰을 가리킨다.
- **제안과 확정은 따로 둔다.** 그래서 제안이 얼마나 맞았는지 잴 수 있다. 관리자 화면에서 주장은 제안한 쪽마다,
  발견은 종류마다 맞음·아님을 센다. 묶어서 받아들이는 단추는 두지 않았다. 하나씩 정해야 이 숫자가 뜻을 가진다.
- **동사는 목록에서만 고른다.** 주장의 predicate 는 `has-value`·`computes`·`at-most`·`has-address`·`supersedes`·`contradicts` 가운데 하나다.
  같은 subject·predicate·scope 에 값이 다른 주장이 둘이면 상충이다. 한쪽을 `supersedes` 로 대신했으면 상충이 아니다.
- **조용히 버리지 않는다.** 관찰이 없는 명령은 "덮이지 않음"으로 보인다. 통과로도 실패로도 세지 않는다.
  D1 을 못 읽으면 화면이 그렇다고 알린다.

## 1. 관찰

    npm run facts:observe -- --host            # root. 네트워크 namespace 다섯 개를 만들어 탐침 명령을 돌린다
    /opt/node24/bin/node --experimental-strip-types scripts/facts/observe.mjs --kernel   # Node 24+. 8개 실습의 모든 단계
    npm run facts:observe -- --python          # 주장의 python 검사
    ... --dry-run                              # 적지 않고, 새로 생길 관찰만 센다

- 파일 이름(id)은 환경·준비·명령·출력·종료 코드의 해시다. 같은 출력은 같은 파일이 되고, 출력이 달라지면 새 파일이 생긴다.
  관찰은 지우지도 고치지도 않는다. 주장이 옛 관찰을 가리키고 있을 수 있다. `npm run check:facts` 는 이름이 내용과 맞는지 본다.
- **바꿔 적는 값.** host 탐침은 시각, 걸린 시간, 임시 포트, pid, DNS 질의 id, conntrack 흐름의 순서처럼 돌릴 때마다 바뀌는 값을
  0 으로 바꾸거나 정렬해서 적는다(`scripts/facts/observe.mjs` 의 `HOST_PROBES` 아래). 모두 값의 자리라 출력의 꼴을 보는 데는 상관이 없다.
  다만 실제 캡처는 그래도 조금씩 달라서(tcpdump 가 잡는 패킷, ss 의 열 간격), 다시 돌리면 관찰이 한두 개 더 생길 수 있다.
- 환경 이름: `unkernel · Linux 7.3.4 · iproute2-7.0.0 · linux-image-81fb14687192`(학습자가 브라우저에서 쓰는 커널),
  `host · Linux 6.18.44 · iproute2-6.1.0`(이 저장소를 만든 기계), `python · Python 3.13 · NumPy 2.5`.

## 2. 추출과 검사

`npm run generate:facts` 가 장부를 다시 쓰고, `npm run check:facts` 가 본다(`npm test` 에 들어 있다).

검사하는 것은 다섯 가지다.

1. **명령 출력 ↔ 관찰.** 콘텐츠가 보여 주는 출력 줄을 같은 종류의 실제 출력과 견준다. 종류는 `commandClass` 가 정한다
   (`sudo ip netns exec app ip -br link show lo` → `ip -br link show`). 값(주소·수·장치 이름)은 장면마다 달라서 보지 않는다.
   보는 것은 낱말(키워드, 깃발, 상태)이다.
   - 실제로 한 번도 출력하지 않은 낱말이 있으면 `output-word-not-observed` 다. 예: `ip route get` 의 `metric`.
   - 낱말의 순서가 어느 실제 줄과도 맞지 않으면 `output-order` 다. 예: `UP` 다음에 `NO-CARRIER`.
   - 표 꼴 출력(`ip -br link`, `ss`)의 열 수가 다르면 `output-columns` 다.
   - `# …` 설명 줄, 화면이 채우는 줄(`${…}`), 출력의 낱말을 하나도 쓰지 않는 화살표 풀이(`ss -lnt → no listener`)는 견주지 않는다.
2. **실습 ↔ 본문**(`lab-vs-content`). 실습이 있는 챕터에서 본문과 실습이 같은 명령을 쓰면, 본문 출력의 주소가 실습의 실제 출력에도 있어야 한다.
3. **본문 ↔ 주장**(`mention-vs-claim`). 주장의 `mentions.pattern` 으로 그 주장을 말하는 곳을 찾고, 거기 적힌 값을 주장의 값과 견준다.
   본문이 적은 소수 자릿수만큼의 반올림은 같은 값으로 본다. `at-most` 에 `measure: "length"` 를 쓰면 길이를 잰다(인터페이스 이름 15바이트).
4. **주장 ↔ 관찰**(`claim-vs-observation`). python 검사가 출력한 값, 또는 가리킨 관찰에서 뽑은 값이 주장과 같아야 한다.
5. **주장 ↔ 주장**(`claim-vs-claim`). 위의 상충이다.

`check:facts` 가 실패하는 경우는 넷이다.

- 장부가 소스와 다르다: `npm run generate:facts` 를 잊었다.
- `facts/known-findings.json` 에 없는 발견이 생겼다: 고치거나, 사람이 보고 까닭과 함께 목록에 적는다.
- 목록에 있는데 더는 생기지 않는 발견이 있다: 목록에서 지운다. 고쳐진 것을 남겨 두면 다음 회귀를 가린다.
- 관찰 파일이 바뀌었거나, 주장이 없는 관찰을 가리킨다.

## 3. 주장 쓰기

`facts/claims/<커리큘럼>.json` 에 더한다. 필드는 다음과 같다.

| 필드 | 뜻 |
|---|---|
| `id` | 바뀌지 않는 이름(`<챕터>/<무엇>`) |
| `subject` | 무엇에 대한 주장인가. 같은 대상은 같은 subject 로 적는다(Sillok 의 대표 slug) |
| `predicate`, `value`, `scope` | 위의 목록, 값, `global` 또는 커리큘럼·챕터 |
| `statement` | `{ ko, en }` 한 문장 |
| `reason` | 왜 이 주장이 필요한가(어디와 어디가 같은 값을 말하는가) |
| `proposedBy` | `agent:<모델>` 또는 사람 |
| `evidence` | 관찰 id 목록 |
| `check` | `{ kind: "python", code }`(마지막에 값 하나를 출력) 또는 `{ kind: "observation", observation, pattern }` |
| `mentions` | `{ pattern, files?, flags?, measure? }`. 첫 묶음이 본문이 말하는 값이다. 규칙이 너무 넓으면 오답 선택지까지 잡는다. 문장의 꼴을 넣어 좁힌다 |

python 검사는 `npm run facts:observe -- --python` 으로 관찰을 만든 뒤 `generate:facts` 를 돌린다.

확정(맞다·아니다)은 owner 가 `/admin/facts` 에서 한다. 주장의 뜻(subject·predicate·value·scope·statement·object)이 바뀌면
digest 가 바뀌어 확정이 "바뀐 뒤 다시 볼 것"으로 돌아간다. 까닭만 고친 것은 확정을 흔들지 않는다.

## 4. 관리자 화면 (`/admin/facts`)

- **하나씩 보기.** 기본은 볼 것(제안·바뀐 것)만 보여 준다. 글쇠는 `Y` 맞다(발견이면 실제 문제다), `N` 아니다,
  `S` 건너뛰기, `U` 되돌리기다. 글쇠를 쓰지 않는 사람을 위해 같은 단추도 있다(44px). 메모는 1,000자까지 남는다.
- **낙관적 잠금.** 화면이 읽은 version 과 D1 의 version 이 다르면 적지 않고 지금 상태를 보여 준다.
  장부에 없는 id 나 지금과 다른 digest 는 받지 않는다(지난 배포의 화면, 지어낸 요청).
- 장부(JSON)는 서버 번들에만 있다. 로그인하지 않은 사람과 관리자가 아닌 사람에게는 아무것도 보이지 않는다(`tests/facts-admin.test.mjs`).
- 에이전트는 운영 D1 을 읽지 않는다. owner 가 정한 것을 에이전트에게 넘길 때는 화면의 발견 목록을 그대로 전한다.

## 5. 아직 하지 않은 것

- **CI 에서 다시 관찰하기.** 실습 이미지가 바뀌면 `--kernel` 관찰도 다시 해야 한다. 지금은 사람이 돌린다.
  `.github/workflows/linux-image.yml` 의 labs job 에 `--kernel --dry-run` 을 붙이면 같은 출력이 나오는지 볼 수 있다(보호 경로라 따로 한다).
- **주소와 장면.** `has-address` 는 자리만 있다. 지금 장면의 차이는 2번(실습 ↔ 본문)으로만 본다.
- **Transformer 의 수치.** 주장 네 개로 시작했다. 노트북 셀의 출력을 관찰로 삼아 본문과 견주는 것은 다음 일이다.
- **이름**(Sillok 의 이름 실험실). 같은 대상을 다르게 적은 것(예: `conntrack`·`connection tracking`·`연결 추적`)을 모아 대표 이름을 정하는 일은 아직 없다.

장부에는 소스 문자열의 개수를 적지 않는다(2026-12-09 에 뺐다): 사실과 상관없는 글자 하나만 바뀌어도 장부가 낡은 것으로 나와
`check:facts` 가 실패했다. 장부는 출력 주장·주장·발견·관찰이 바뀔 때만 달라진다.
