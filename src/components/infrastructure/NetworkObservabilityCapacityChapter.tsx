import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { withInlineCode } from "../InlineCode";
import { useState } from "react";
import "./NetworkObservabilityCapacityChapter.css";
import {
  INFRASTRUCTURE_CURRICULUM_SLUG,
  infrastructureChaptersEn,
  infrastructureChaptersKo,
} from "../../data/curriculum";
import { canCompleteNetworkObservabilityChapter } from "../../features/infrastructure/network-observability-capacity";
import { useLocale } from "../../features/localization/localization";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { NetworkObservabilityCapacityConceptCheck } from "./NetworkObservabilityCapacityConceptCheck";
import { NetworkObservabilityCapacityIncidentLab } from "./NetworkObservabilityCapacityIncidentLab";
import { NetworkObservabilityCapacityLab } from "./NetworkObservabilityCapacityLab";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "coordinate", label: "packet path를 증거 좌표계로" },
    { id: "scope", label: "namespace 범위의 ip·ss" },
    { id: "capture", label: "capture point·flow·window" },
    { id: "counter", label: "counter 크기보다 delta" },
    { id: "capacity", label: "bandwidth·queue·connections" },
    { id: "observability-capacity-lab", label: "필수 증거·용량 lab" },
    { id: "incidents", label: "네 관측·용량 사례" },
    { id: "real-linux", label: "선택 Linux 관찰" },
    { id: "transfer", label: "platform capstone으로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "coordinate", label: "Packet path as evidence coordinates" },
    { id: "scope", label: "Namespace-scoped ip and ss" },
    { id: "capture", label: "Capture point, flow, and window" },
    { id: "counter", label: "Counter delta over magnitude" },
    { id: "capacity", label: "Bandwidth, queue, and connections" },
    { id: "observability-capacity-lab", label: "Required evidence and capacity lab" },
    { id: "incidents", label: "Four observability incidents" },
    { id: "real-linux", label: "Optional Linux observation" },
    { id: "transfer", label: "Transfer to the platform capstone" },
    { id: "check", label: "Concept check" },
  ],
} as const;

type LabCompletion = {
  evidence: boolean;
  bandwidth: boolean;
  queue: boolean;
  connections: boolean;
};

export function NetworkObservabilityCapacityChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? infrastructureChaptersKo : infrastructureChaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "network-observability-and-capacity");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [labCompletion, setLabCompletion] = useState<LabCompletion>({ evidence: false, bandwidth: false, queue: false, connections: false });
  const [incidentsComplete, setIncidentsComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteNetworkObservabilityChapter({
    evidenceAlignmentComplete: labCompletion.evidence,
    bandwidthScenarioComplete: labCompletion.bandwidth,
    queueScenarioComplete: labCompletion.queue,
    connectionScenarioComplete: labCompletion.connections,
    incidentsComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell infrastructure-chapter-shell network-observability-chapter-shell">
      <header className="chapter-topbar">
        <Link className="wordmark" to="/" search={isKo ? {} : { lang: "en" }} aria-label={t("Rootorial 홈", "Rootorial home")}>
          <RootorialMark className="wordmark-mark" />
          <span className="wordmark-name">Rootorial</span>
        </Link>
        <div className="chapter-header-actions">
          <span className="chapter-runtime-status"><span className="status-dot" aria-hidden="true" /> {chapter.runtime}</span>
          <div className="chapter-progress-label">
            <span>CHAPTER {String(chapterNumber).padStart(2, "0")}</span>
            <div className="mini-progress"><span style={{ width: `${(chapterNumber / chapters.length) * 100}%` }} /></div>
            <span>{chapterNumber} / {chapters.length}</span>
          </div>
          <LanguageSwitcher compact />
          <AuthControls compact />
        </div>
      </header>

      <div className="article-layout">
        <ChapterToc items={[...tocItems[locale]]} />
        <article className="lesson-article">
          <header className="lesson-hero infrastructure-lesson-hero network-observability-lesson-hero">
            <p className="eyebrow">{isKo ? "요청이 밀리기 시작하는 지점 찾기" : "Finding where requests start to queue"} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}</p>
            <div className="lesson-number">07</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterStartSlot />
            <p className="lesson-deck">{t(
              "요청이 느려졌습니다. 어느 장치에서 어떤 시간 구간을 봐야 원인을 찾을 수 있을까요? 같은 요청의 흔적을 모아 대역폭, 대기열, 동시 연결 중 먼저 한계에 닿는 자원을 찾습니다.",
              "Requests have slowed down. Which interface and time window should you inspect? Trace a single flow and find which resource reaches its limit first among bandwidth, queue space, and concurrent connections.",
            )}</p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("ip, ss, tcpdump, counter로 얻은 증거에 어느 namespace에서 실행했는지, interface, flow key, 시간 구간을 함께 적을 수 있다.", "Record the namespace a command ran in, the interface, flow key, and time window alongside ip, ss, tcpdump, and counter evidence.")}</li>
                <li>{t("빈 capture와 누적 counter가 직접 증명하는 범위를 넘겨 해석하지 않을 수 있다.", "Avoid reading more into an empty capture or a running counter than it directly shows.")}</li>
                <li>{t("초당 요청 수, 바이트, 처리 시간, burst에서 bandwidth, 동시 연결 수, queue가 늘어나는 속도를 계산할 수 있다.", "Calculate bandwidth, concurrent connections, and queue growth from request rate, bytes, duration, and bursts.")}</li>
                <li>{t("단위가 다른 resource를 demand/capacity ratio로 비교해 병목이 되는 resource를 찾을 수 있다.", "Compare resources with different units through demand-to-capacity ratios to find the limiting resource.")}</li>
                <li>{t("모든 resource에 30% headroom을 남기는 최소 capacity plan을 선택할 수 있다.", "Choose the smallest capacity plan that leaves 30% headroom on every resource.")}</li>
              </ul>
            </details>
          </header>
          <ChapterCompassSlot />

          <section className="article-section" id="coordinate">
            <div className="margin-label">01 — PACKET PATH AS COORDINATES</div>
            <h2>{t("증거는 명령 이름이 아니라 packet이 지나간 경계에 놓습니다", "Place evidence at packet boundaries, not under tool names")}</h2>
            <p>{withInlineCode(t(
              "client의 route lookup, edge egress의 queue와 capture, app의 socket table은 서로 다른 질문에 답합니다. 네 출력이 같은 요청에 대한 것이라고 말하려면, 출력마다 어느 flow인지, 어느 시간 구간인지, 어느 namespace에서 실행했는지가 적혀 있어야 합니다. `curl failed`라는 증상 하나만 보고 app이 실패했다고 단정하지 않습니다.",
              "A client route lookup, an edge-egress queue and capture, and an app socket table answer different questions. For several outputs to describe the same request, each must state the flow, the time window, and the namespace it was taken in. A symptom such as `curl failed` is not automatically an application failure.",
            ))}</p>
            <div className="network-observability-coordinate-strip"><span>client · route</span><span>edge · counter / capture</span><span>app · sockets</span><span>data · dependency</span></div>
          </section>

          <section className="article-section" id="scope">
            <div className="margin-label">02 — NAMESPACE-SCOPED IP · SS</div>
            <h2>{t("host output은 다른 namespace의 object 부재를 증명하지 않습니다", "Host output cannot show that an object is missing from another namespace")}</h2>
            <p>{withInlineCode(t(
              "`ip route`, `ip -s link`와 `ss`는 실행한 process의 현재 network namespace view를 읽습니다. host의 `ss -lnt`가 비어 있어도 app namespace의 listener는 정상일 수 있습니다. 기록마다 `observer=app`처럼 어디에서 관찰했는지를 적어야 다른 사람이 같은 관찰을 다시 할 수 있습니다.",
              "`ip route`, `ip -s link`, and `ss` read the current network-namespace view of the executing process. An empty host `ss -lnt` can coexist with a healthy app listener. A record can be reproduced only if it says where it was observed, for example `observer=app`.",
            ))}</p>
            <div className="network-invariant-table" role="table" aria-label={t("관측 명령과 직접 주장", "Observation commands and direct claims")}>
              <div role="row"><strong role="cell">ip route get</strong><span role="cell">egress · next hop · source address</span></div>
              <div role="row"><strong role="cell">ss -lnt</strong><span role="cell">{t("현재 namespace의 listener·queue", "listeners and queues in the current namespace")}</span></div>
              <div role="row"><strong role="cell">ip/tc counters</strong><span role="cell">{t("현재 interface의 time-window delta", "time-window deltas on the current interface")}</span></div>
            </div>
          </section>

          <section className="article-section" id="capture">
            <div className="margin-label">03 — CAPTURE POINT · FLOW · WINDOW</div>
            <h2>{t("빈 tcpdump도 capture point보다 넓은 부재를 증명하지 않습니다", "An empty tcpdump says nothing about packets beyond its capture point")}</h2>
            <p>{t(
              "edge egress에서 request-17 packet이 보이지 않았다면, 그 interface에서, 그 filter로, 12:00–12:01 사이에 보이지 않았다는 뜻일 뿐입니다. packet이 처음 사라진 곳을 찾으려면 client, edge ingress, edge egress, app ingress처럼 이웃한 지점에서 같은 flow를 capture해 비교해야 합니다.",
              "Not seeing request-17 at edge egress means it was not observed on that interface, under that filter, during 12:00–12:01. To find where the packet first disappears, capture the same flow at neighbouring points: client, edge ingress, edge egress, and app ingress.",
            )}</p>
          </section>

          <section className="article-section" id="counter">
            <div className="margin-label">04 — DELTA, NOT MAGNITUDE</div>
            <h2>{t("누적 counter 20,000보다 장애 구간의 100→132가 더 강한 증거입니다", "A 100-to-132 incident-window delta is stronger evidence than an accumulated counter of 20,000")}</h2>
            <p>{t(
              "counter에는 boot하거나 reset한 뒤로 일어난 일이 모두 더해져 있습니다. 같은 namespace, 같은 interface에서 시작 값과 끝 값을 읽고 그 차이 32를 구해야 지금의 장애와 연결할 수 있습니다. reset하면 그동안의 기록이 사라집니다. reset은 진단을 빨리 하려는 요령이 아니라 따로 결정해야 하는 운영 작업입니다.",
              "A counter aggregates history since boot or reset. Read start and end values from the same namespace and interface, then compute the delta of 32 to tie it to the current incident. Resetting a counter throws away its history. It is an operational decision, not a shortcut for diagnosis.",
            )}</p>
          </section>

          <section className="article-section" id="capacity">
            <div className="margin-label">05 — NORMALIZE THREE CAPACITY UNITS</div>
            <h2>{t("Mbps, packet, connection은 저마다의 용량으로 나눕니다", "Divide Mbps, packets, and connections each by its own capacity")}</h2>
            <div className="network-observability-formula-grid">
              <article><span>BANDWIDTH</span><code>rps × bytes/txn × 8 ÷ 1,000,000</code><p>{t("link Mbps와 비교", "compare with link Mbps")}</p></article>
              <article><span>CONNECTIONS</span><code>ceil(rps × duration ms ÷ 1000)</code><p>{t("socket limit와 비교", "compare with the socket limit")}</p></article>
              <article><span>QUEUE GROWTH</span><code>max(0, burst pps − drain pps) × seconds</code><p>{t("queue packet budget과 비교", "compare with the queue packet budget")}</p></article>
            </div>
            <p>{t(
              "단방향 payload만 세고 요청마다 연결 하나를 쓰는 정상 상태를 가정합니다. 평균 동시 연결 수를 올림하고, 빈 큐에 필요한 공간을 계산합니다. 128%는 수요가 한도를 28% 초과한다는 뜻입니다. 유한 큐가 차면 추가 패킷은 버려질 수 있습니다. 이 장의 capacity plan은 평소에 0.70 이하를 목표로 합니다. queue는 짧은 burst를 받아 낼 수 있습니다. 하지만 들어오는 양이 빠져나가는 양보다 계속 많으면, queue는 처리량을 늘려 주지 못하고 지연이나 손실을 늘릴 수 있습니다.",
              "Count one-way payload only and assume steady state with one connection per request. Round up mean concurrency and size an initially empty queue. A ratio of 128% means demand exceeds capacity by 28%. A full finite queue may drop additional packets. The capacity plans in this chapter aim for 0.70 or below in steady state. A queue absorbs a short burst, but when sustained offered load exceeds drain rate it cannot create throughput and may only add latency.",
            )}</p>
          </section>

          <section className="article-section" id="observability-capacity-lab">
            <div className="margin-label">06 — REQUIRED EVIDENCE · CAPACITY LAB</div>
            <h2>{t("네 기록을 정렬하고 세 병목이 되는 resource를 직접 계산하세요", "Align four records and calculate three limiting resources")}</h2>
            <p>{t(
              "먼저 probe마다 올바른 namespace를 고르고, 그 관찰로 말할 수 있는 만큼만 주장하도록 맞춥니다. 그런 다음 bandwidth, burst queue, connection 한도 예시에서 무엇이 병목이 될지 실행 전에 예측하고, plan을 적용한 뒤 사용률이 모두 70% 이하인지 확인합니다. 계산 결과와 병목이 되는 resource는 실행하기 전에는 보이지 않습니다.",
              "First place each probe in the right namespace and choose the claim it can actually support. Then predict the bottleneck in bandwidth, burst-queue, and connection-limit examples, and judge whether every utilization falls to 70% or below after the plan. Before execution, the visualization hides calculated ratios and the limiting resource.",
            )}</p>
            <NetworkObservabilityCapacityLab onCompletionChange={setLabCompletion} />
          </section>

          <section className="article-section" id="incidents">
            <div className="margin-label">07 — REPAIR FOUR OBSERVABILITY INCIDENTS</div>
            <h2>{t("더 많은 data가 아니라 더 좁고 같은 범위의 증거를 수집합니다", "Collect narrower evidence from matching scopes, not merely more data")}</h2>
            <p>{t(
              "네 사례를 같은 원칙으로 수리합니다. ss를 다른 namespace에서 실행한 경우, counter의 누적값을 읽은 경우, 한 지점에서만 capture한 경우, queue만 키운 경우입니다. 사례마다 관찰한 범위를 넘어선 주장 하나, 또는 포화된 resource 하나를 고쳐야 합니다. 두루뭉술한 우회책은 통과하지 못합니다.",
              "Repair wrong-namespace ss, an absolute counter, a single-point capture, and an oversized queue through the same principle. Each incident has one claim that goes beyond its observation, or one saturated resource; a broad workaround does not pass.",
            )}</p>
            <NetworkObservabilityCapacityIncidentLab onCompletionChange={setIncidentsComplete} />
          </section>

          <section className="article-section" id="real-linux">
            <div className="margin-label">08 — OPTIONAL REAL LINUX OBSERVATION</div>
            <h2>{t("실제 Linux에서는 출력마다 시각, namespace, interface를 함께 남깁니다", "On real Linux, record the time, namespace, and interface with every output")}</h2>
            <p>{t(
              "아래의 읽기 전용 명령은 마음대로 써도 되는 일회용 Linux 환경에서, 권한이 있을 때만 실행해 보세요. 캡처는 허가된 실습 트래픽에 한정하고 10초 후 끝냅니다. 일치하는 패킷이 없으면 0건일 수 있습니다. tc가 Not supported를 반환하면 통계는 미확인입니다. 실제 traffic이나 root shell은 완료 조건이 아닙니다. 필요한 계산은 모두 브라우저의 예시로 할 수 있습니다.",
              "Try the read-only observations below only in a disposable Linux environment with suitable permission. Capture only permitted lab traffic for ten seconds. No matching traffic can yield zero packets. If tc reports Not supported, its statistics are unknown. All required calculations work in the browser.",
            )}</p>
            <pre className="network-observation-command" aria-label={t("선택 Linux network observability 명령", "Optional Linux network-observability commands")}>{[
              "date -Ins",
              "ip netns exec client ip route get 10.40.0.20",
              "ip netns exec edge ip -s link show egress0",
              "ip netns exec edge tc -s qdisc show dev egress0",
              "ip netns exec edge timeout 10 tcpdump -pni egress0 'tcp port 8080'",
              "ip netns exec app ss -lnt '( sport = :8080 )'",
              "ip netns exec app ss -s",
            ].join("\n")}</pre>
          </section>

          <section className="article-section" id="transfer">
            <div className="margin-label">09 — TRANSFER TO THE PLATFORM CAPSTONE</div>
            <h2>{t("다음 장은 이전 lab을 반복하지 않고 versioned 증거 기록을 소비합니다", "The next chapter consumes versioned evidence records instead of repeating prior labs")}</h2>
            <div className="network-transfer-task">
              <strong>{t("전이 과제", "TRANSFER TASK")}</strong>
              <p>{withInlineCode(t(
                "이번 장의 기록에 `chapter=7`, `flow=request-17`, `window=12:00–12:01`, 세 utilization과 `verdict=passed`를 기록한다고 가정하세요. 이 기록은 용량이 충분하다는 것과 관찰을 올바른 곳에서 했다는 것을 보여 줍니다. namespace 격리, NAT, policy까지 보여 주지는 않습니다. capstone에서는 주장마다 어느 장의 관찰이 그것을 증명하는지 가려 두세요.",
                "Assume this chapter's record stores `chapter=7`, `flow=request-17`, `window=12:00–12:01`, all three utilizations, and `verdict=passed`. That record shows capacity and that the observations were made in the right places. It does not show namespace isolation, NAT, or policy. In the capstone, keep each claim with the observation that proves it.",
              ))}</p>
            </div>
          </section>

          <section className="article-section concept-check" id="check">
            <div className="margin-label">10 — CONCEPT CHECK</div>
            <NetworkObservabilityCapacityConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
            <div className="network-observability-completion-checklist" role="status" aria-live="polite">
              <span className={labCompletion.evidence ? "is-complete" : undefined}>{labCompletion.evidence ? "✓" : "○"} {t("증거 기록 4개 정렬", "Four evidence records aligned")}</span>
              <span className={labCompletion.bandwidth ? "is-complete" : undefined}>{labCompletion.bandwidth ? "✓" : "○"} bandwidth</span>
              <span className={labCompletion.queue ? "is-complete" : undefined}>{labCompletion.queue ? "✓" : "○"} burst queue</span>
              <span className={labCompletion.connections ? "is-complete" : undefined}>{labCompletion.connections ? "✓" : "○"} connections</span>
              <span className={incidentsComplete ? "is-complete" : undefined}>{incidentsComplete ? "✓" : "○"} {t("네 사례 수리", "Four incidents repaired")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("개념 확인", "Concept check")}</span>
            </div>
            <CompleteChapter
              steps={{ lab: Object.values(labCompletion).every(Boolean), followUp: incidentsComplete, quiz: conceptsMastered }}
              curriculumSlug={INFRASTRUCTURE_CURRICULUM_SLUG}
              slug="network-observability-and-capacity"
              canComplete={canComplete}
              lockedMessage={t(
                "증거 정렬, 세 capacity scenario, 네 사례와 다섯 개념 확인을 모두 완료하세요.",
                "Complete evidence alignment, all three capacity scenarios, four incidents, and five concept checks.",
              )}
            />
          </section>

          <CitationSection
            citations={[
              {
                title: "Site Reliability Engineering (Google SRE Book)",
                url: "https://sre.google/sre-book/table-of-contents/",
              },
              {
                title: "TCP/IP Illustrated (Stevens, Fall & Stevens)",
                url: "https://www.oreilly.com/library/view/tcpip-illustrated-volume/9780132808200/",
              },
            ]}
          />

          <noscript>{t(
            "증거·용량 활동에는 JavaScript가 필요합니다. 위의 scope, delta와 capacity 공식 및 선택 Linux 관찰 명령은 계속 읽을 수 있습니다.",
            "The evidence and capacity activities require JavaScript. The scope, delta, capacity formulas, and optional Linux observation commands remain readable.",
          )}</noscript>
        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#capacity",
      topic: ["응답 크기와 초당 전송량", "response size and throughput"],
      example: ["초당 100번씩 50 kB를 보내면 초당 5000 kB입니다. 1000 kB를 1 MB로 셀 때 초당 5 MB입니다. 곱한 뒤 단위를 바꾸세요.", "Sending 50 kB 100 times a second gives 5000 kB per second. At 1000 kB per MB that is 5 MB per second. Multiply first, then convert units."],
    },
    prompt: ["응답 하나는 20 kB입니다. 초당 응답 수가 200개에서 400개로 늘었습니다. 헤더를 제외하면 이제 초당 몇 MB가 필요한가요? 1000 kB는 1 MB입니다.", "Each response is 20 kB. The rate rises from 200 to 400 responses per second. Excluding headers, how many MB per second are needed now? Use 1000 kB per MB."],
    answer: 8,
    reasons: [
      ["현재 응답 수에 응답 하나의 크기를 곱한다.", "Multiply the current rate by the size of each response."],
      ["늘어난 응답 수에만 응답 하나의 크기를 곱한다.", "Multiply only the increase in rate by each response size."],
    ],
    correct: 0,
    hint: ["필요한 전체 전송량과 추가된 전송량을 구분하세요.", "Distinguish total throughput from the increase."],
    explanation: ["400 × 20 = 8000 kB입니다. 1000으로 나누면 초당 8 MB입니다.", "400 × 20 = 8000 kB. Dividing by 1000 gives 8 MB per second."],
  },
  title: ["응답 크기를 두 배로 늘리면?", "What if response size doubles?"],
  prompt: ["매초 응답 200개를 보냅니다. 헤더를 제외하고 초당 전송할 데이터양을 MB 단위로 적으세요. 1000 kB가 1 MB입니다.", "Send 200 responses per second. Enter the payload rate in MB per second, excluding headers. Use 1000 kB per MB."],
  scenarios: [
    { condition: "10 kB", answer: 2 },
    { condition: "20 kB", answer: 4 },
  ],
  example: {
    question: ["초당 응답 500개를 보내고 한 응답이 6 kB입니다. 1000 kB가 1 MB일 때 초당 몇 MB를 보낼까요?", "You send 500 responses per second at 6 kB each. With 1000 kB per MB, how many MB do you send per second?"],
    choices: ["3000", "3"],
    correct: 1,
    hint: ["500 × 6의 단위는 kB입니다. MB로 바꿀 때 1000으로 나누었나요?", "500 × 6 gives kB per second. Did you divide by 1000 to convert to MB per second?"],
    explanation: ["초당 3000 kB를 보내므로 3000 ÷ 1000 = 3 MB/s입니다.", "The total is 3000 kB per second. Dividing by 1000 gives 3 MB/s."],
  },
  commonMistake: {
    values: [2000, 4000],
    hint: ["초당 kB 단위로 계산한 값입니다. 이 문제에서 1 MB에 해당하는 kB 수를 확인하세요.", "This is the rate in kB per second. How many kB make one MB in this exercise?"],
  },
  hint: ["응답 하나의 크기를 초당 응답 수와 곱한 뒤 단위를 바꾸세요.", "Multiply each payload size by the response count per second, then convert units."],
  explanation: ["초당 2000 kB와 4000 kB입니다. 요청 빈도가 그대로여도 응답 크기가 두 배면 필요한 전송량도 두 배입니다.", "The rates are 2000 and 4000 kB per second. Doubling response size doubles the required throughput at this fixed rate."],
} satisfies PredictionTask;
