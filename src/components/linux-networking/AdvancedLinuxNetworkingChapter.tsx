import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { LINUX_NETWORKING_CURRICULUM_SLUG, linuxNetworkingChaptersEn, linuxNetworkingChaptersKo } from "../../data/curriculum";
import { canCompleteAdvancedChapter, getAdvancedLinuxNetworkingConfig, type AdvancedLinuxNetworkingSlug } from "../../features/linux-networking/advanced-networking";
import { advancedChapterNotes } from "../../features/linux-networking/advanced-networking-notes";
import { useLocale } from "../../features/localization/localization";
import { kernelLabs } from "../../features/linux-runtime/kernel-labs";
import { RealLinuxTerminal } from "../linux/RealLinuxTerminal";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { usePublicationPreview } from "../PublicationPreview";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { AdvancedNetworkConceptCheck } from "./AdvancedNetworkConceptCheck";
import { AdvancedNetworkIncidentLab } from "./AdvancedNetworkIncidentLab";
import { AdvancedNetworkJourneyFigure } from "./AdvancedNetworkJourneyFigure";
import { LinuxNetworkingHandoff } from "./LinuxNetworkingHandoff";
import "./advanced-networking-chapter.css";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

export function AdvancedLinuxNetworkingChapter({ slug, learnerCount = 0, continuationAvailable = false }: { slug: AdvancedLinuxNetworkingSlug; learnerCount?: number; continuationAvailable?: boolean }) {
  const { locale } = useLocale();
  const preview = usePublicationPreview();
  const isKo = locale === "ko";
  const text = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? linuxNetworkingChaptersKo : linuxNetworkingChaptersEn;
  const config = getAdvancedLinuxNetworkingConfig(slug);
  const notes = advancedChapterNotes[slug];
  const chapter = chapters[config.number - 1];
  const [figureComplete, setFigureComplete] = useState(false);
  const [incidentsComplete, setIncidentsComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteAdvancedChapter({ figureComplete, incidentsComplete, conceptsMastered });
  const activityCopy = {
    "routes-and-packet-paths": {
      figure: text("경로 선택부터 두 링크의 전달 증거를 순서대로 추적하세요", "Trace route selection and forwarding evidence across two links"),
      incident: text("첫 forwarding 실패 경계만 복구하세요", "Repair only the first failed forwarding boundary"),
    },
    "sockets-ports-and-tcp": {
      figure: text("listener에서 recv까지 연결 하나를 조립하세요", "Build one connection from listener to recv"),
      incident: text("조립된 socket 경계에서 어긋난 상태만 교체하세요", "Replace only the mismatched state in the assembled socket path"),
    },
    "dns-and-service-reachability": {
      figure: text("cache가 비었을 때와 차 있을 때 각 명령이 무엇을 보여 주는지 비교하세요", "Compare what each command shows with a cold cache and with a warm one"),
      incident: text("이름 해석과 서비스 도달 실패를 같은 기준으로 비교하세요", "Compare name-resolution and service-reachability failures on one basis"),
    },
    "diagnose-a-linux-network": {
      figure: text("첫 실패 경계까지 진단 증거 사다리를 쌓으세요", "Build the diagnostic evidence ladder to the first failed boundary"),
      incident: text("증거가 가리키는 최소 복구만 실행하세요", "Execute only the minimal repair supported by evidence"),
    },
  }[slug];
  const toc = [
    { id: "foundation", label: text("핵심 원리", "Core principle") },
    { id: "boundary", label: text("증거 경계", "Evidence boundary") },
    { id: "required-figure", label: text("필수 실행 그림", "Required executable figure") },
    { id: "incidents", label: text("장애 복구", "Incident repair") },
    { id: "real-linux", label: text("실제 커널 실습", "Real kernel lab") },
    { id: "transfer", label: text("다음 경계로 전이", "Transfer forward") },
    { id: "check", label: text("이해 확인", "Concept check") },
  ];

  return <main className={`chapter-shell linux-chapter-shell linux-network-foundations-chapter-shell advanced-networking-chapter-shell advanced-${slug}-chapter`}>
    <header className="chapter-topbar">
      <Link className="wordmark" to="/" search={isKo ? {} : { lang: "en" }} aria-label={text("Rootorial 홈", "Rootorial home")}><RootorialMark className="wordmark-mark" /><span className="wordmark-name">Rootorial</span></Link>
      <div className="chapter-header-actions"><span className="chapter-runtime-status"><span className="status-dot" aria-hidden="true" /> {chapter.runtime}</span><div className="chapter-progress-label"><span>CHAPTER {String(config.number).padStart(2, "0")}</span><div className="mini-progress"><span style={{ width: `${config.number * 100 / chapters.length}%` }} /></div><span>{config.number} / {chapters.length}</span></div><LanguageSwitcher compact /><AuthControls compact /></div>
    </header>
    <div className="article-layout"><ChapterToc items={toc} /><article className="lesson-article">
      <header className="lesson-hero linux-lesson-hero linux-network-foundations-hero advanced-networking-hero"><p className="eyebrow">{config.eyebrow[locale]} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}</p><div className="lesson-number">{String(config.number).padStart(2, "0")}</div><h1><BreakableTitle text={chapter.title} /></h1><ChapterStartSlot /><p className="lesson-deck">{config.deck[locale]}</p><PublicLearningProof count={learnerCount} locale={locale} scope="chapter" /><details className="lesson-objectives"><summary>{text("학습 목표", "LEARNING OBJECTIVES")}</summary><ul>{config.objectives.map((objective) => <li key={objective.en}>{objective[locale]}</li>)}</ul></details></header>
          <ChapterCompassSlot />

      <section className="article-section" id="foundation"><div className="margin-label">01 — CORE MECHANISM</div><h2>{config.foundation.title[locale]}</h2><p>{notes.prerequisite[locale]}</p><p>{config.foundation.body[locale]}</p>{notes.foundation.map((paragraph) => <p key={paragraph.en}>{paragraph[locale]}</p>)}</section>
      <section className="article-section" id="boundary"><div className="margin-label">02 — EVIDENCE BOUNDARY</div><h2>{config.boundary.title[locale]}</h2><p>{config.boundary.body[locale]}</p>{notes.boundary.map((paragraph) => <p key={paragraph.en}>{paragraph[locale]}</p>)}<div className="concept-callout misconception-callout"><span className="callout-mark">!</span><div><strong>{text("증거 범위를 넘지 마세요", "Stay inside the evidence boundary")}</strong><p>{config.boundary.warning[locale]}</p></div></div></section>
      <section className="article-section" id="required-figure"><h2 className="sr-only">{activityCopy.figure}</h2><AdvancedNetworkJourneyFigure key={slug} config={config} onMasteryChange={setFigureComplete} /></section>
      <section className="article-section" id="incidents"><div className="margin-label">04 — EVIDENCE-BOUND REPAIR</div><h2>{activityCopy.incident}</h2><p>{text("사례마다 출력이 직접 증명하는 첫 실패 경계를 찾고, 전체 초기화 없이 해당 상태만 복구합니다.", "For each incident, find the first boundary that the output shows has failed, and repair only that state. Do not reset everything.")}</p><AdvancedNetworkIncidentLab config={config} onCompletionChange={setIncidentsComplete} /></section>
      <section className="article-section" id="real-linux"><div className="margin-label">05 — OPTIONAL REAL KERNEL LAB</div><h2>{text("실제 커널에서 같은 증거 순서를 확인하세요", "Check the same evidence order on a real kernel")}</h2><p>{text("아래 실습은 이 브라우저에서 실제 Linux 커널을 부팅하고, 위 그림과 같은 주소의 네트워크를 namespace로 만들어 둡니다. 각 출력이 직접 증명하는 사실과 아직 증명하지 못한 사실을 구분하세요. 챕터 완료 조건에는 들어가지 않습니다.", "The lab below boots a real Linux kernel in this browser and builds the network from the figure above, with the same addresses, out of namespaces. Separate what each output directly proves from what it leaves unproven. It is not required for chapter completion.")}</p><div className="linux-kernel-section network-kernel-lab"><RealLinuxTerminal locale={locale} lab={kernelLabs[slug]} fallbackHref="#incidents" /></div></section>
      <section className="article-section" id="transfer"><div className="margin-label">06 — TRANSFER THE EVIDENCE</div><h2>{config.transfer.title[locale]}</h2><p>{config.transfer.body[locale]}</p><LinuxNetworkingHandoff targetChapter={config.transfer.infrastructureChapter} preview={preview} continuationAvailable={continuationAvailable} /></section>
      <section className="article-section concept-check" id="check"><div className="margin-label">07 — CONCEPT CHECK</div><AdvancedNetworkConceptCheck config={config} onMasteryChange={setConceptsMastered} />
        <PredictionPair key={slug} task={predictionTasks[slug]} />
        <div className="network-view-completion-checklist" role="status" aria-live="polite"><span className={figureComplete ? "is-complete" : undefined}>{figureComplete ? "✓" : "○"} {text("모든 단계 실행 및 출력 해석", "All executable states and output interpretation")}</span><span className={incidentsComplete ? "is-complete" : undefined}>{incidentsComplete ? "✓" : "○"} {text("모든 장애 복구", "All incident repairs")}</span><span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {text("다섯 개념 확인", "Five concept checks")}</span></div><CompleteChapter steps={{ lab: figureComplete, followUp: incidentsComplete, quiz: conceptsMastered }} curriculumSlug={LINUX_NETWORKING_CURRICULUM_SLUG} slug={slug} canComplete={canComplete} lockedMessage={text("실행 그림에서 여섯 단계와 출력 해석을 마치고 장애 복구와 다섯 개념 확인을 완료하세요.", "Run all six steps, interpret the output, repair the incidents and finish the five checks.")} />      </section>
      <CitationSection citations={[{title:"TCP/IP Illustrated (Stevens, Fall & Stevens)",url:"https://www.oreilly.com/library/view/tcpip-illustrated-volume/9780132808200/"}]} />
    </article></div>
  </main>;
}

const predictionTasks = {
  "routes-and-packet-paths": {
    application: {
      review: {
        href: "#foundation",
        topic: ["경로의 범위와 비용", "route specificity and metrics"],
        example: ["같은 표에 일치하는 /16 경로 하나와 /24 경로 둘이 있다면 /24 둘을 남깁니다. 둘의 비용이 30과 60이라면 비용이 30인 경로로 갑니다.", "If one /16 and two /24 routes match in the same table, keep the two /24 routes. With metrics 30 and 60, the route with metric 30 wins."],
      },
      prompt: ["같은 표에 경로 1은 10.0.0.0/16, 비용 5입니다. 경로 2와 3은 모두 10.0.8.0/24이고 비용은 각각 90과 40입니다. 10.0.8.7로 갈 때 고르는 경로 번호는?", "In one table, route 1 is 10.0.0.0/16 with metric 5. Routes 2 and 3 are both 10.0.8.0/24 with metrics 90 and 40 respectively. Which route number wins for 10.0.8.7?"],
      answer: 3,
      reasons: [
        ["일치하는 모든 경로 중 비용이 가장 작은 것을 고른다.", "Use the lowest metric across all matching routes."],
        ["가장 길게 일치한 경로끼리 비용을 비교한다.", "Compare metrics among the longest matches."],
      ],
      correct: 1,
      hint: ["먼저 길이로 후보를 좁힌 뒤 비용을 읽으세요.", "Narrow the candidates by prefix length before reading the metrics."],
      explanation: ["/24인 2번과 3번이 남습니다. 40이 90보다 작아 3번을 고릅니다.", "Routes 2 and 3 both match 24 bits. Metric 40 beats 90, so route 3 wins."],
    },
    title: ["비용이 더 큰 경로가 선택될까요?", "Can a higher metric still win?"],
    prompt: ["같은 표에 경로 1은 10.0.0.0/16, 비용 10이고 경로 2는 10.0.8.0/24, 비용 90입니다. 목적지마다 선택할 경로 번호를 적으세요.", "In one table, route 1 is 10.0.0.0/16 with metric 10. Route 2 is 10.0.8.0/24 with metric 90. Enter the selected route number for each destination."],
    scenarios: [
      { condition: "10.0.8.7", answer: 2 },
      { condition: "10.0.9.7", answer: 1 },
    ],
    example: {
      question: ["목적지 10.2.3.7에 두 경로가 모두 맞습니다. 한 라우팅 표에서 어떤 경로가 우선일까요?", "Two routes in the same table match 10.2.3.7. Which takes priority?"],
      choices: ["10.2.0.0/16 · metric 5", "10.2.3.0/24 · metric 50"],
      correct: 1,
      hint: ["비용부터 비교하기 전에, 목적지의 앞부분과 더 길게 일치하는 경로를 찾으세요.", "Before comparing costs, find the route matching more leading bits of the destination."],
      explanation: ["24비트가 일치하는 경로가 16비트만 일치하는 경로보다 구체적이므로 우선합니다.", "The 24-bit match is more specific than the 16-bit match and takes priority."],
    },
    commonMistake: {
      values: [1, 2],
      hint: ["10.0.8.0/24가 포함하는 주소는 세 번째 숫자가 8인 주소뿐입니다. 지금 목적지가 이 범위에 들어가나요?", "The 10.0.8.0/24 route only covers addresses whose third number is 8. Is this destination in that range?"],
    },
    hint: ["먼저 일치하는 경로 중 가장 긴 프리픽스를 찾으세요.", "Find the longest matching prefix first."],
    explanation: ["A에는 두 경로가 모두 맞지만 /24가 더 구체적입니다. B에는 /16만 맞습니다.", "Both routes match A and the /24 is more specific. Only the /16 matches B."],
  },
  "sockets-ports-and-tcp": {
    application: {
      review: {
        href: "#boundary",
        topic: ["수신 큐와 실제 읽은 양", "the receive queue and bytes read"],
        example: ["수신 큐에 15바이트가 있을 때 recv(10)이 4를 반환했다면 4바이트를 읽은 것입니다. 11바이트가 남고 그 뒤 2바이트가 도착하면 13바이트가 됩니다.", "With 15 bytes queued, a recv(10) result of 4 means four bytes were read. That leaves 11 bytes. Two new arrivals of one byte each bring the total to 13."],
      },
      prompt: ["수신 큐에 10바이트가 있습니다. 일반 recv(8)이 3을 반환한 뒤 4바이트가 더 도착하고, 다음 recv(8)이 5를 반환합니다. 지금 남은 바이트 수는?", "The receive queue starts with 10 bytes. A normal recv(8) returns 3, another 4 bytes arrive, then recv(8) returns 5. How many bytes remain?"],
      answer: 6,
      reasons: [
        ["도착한 양을 더하고 두 반환값을 뺀다.", "Add arrivals and subtract both returned counts."],
        ["도착한 양을 더하고 두 요청 크기를 뺀다.", "Add arrivals and subtract both requested sizes."],
      ],
      correct: 0,
      hint: ["첫 호출 직후 남은 양과 두 번째 호출 직전의 양을 차례대로 적어 보세요.", "Write down the queue size just after the first call and just before the second."],
      explanation: ["10 − 3 = 7바이트가 남고 4바이트가 들어와 11바이트가 됩니다. 5바이트를 읽으면 6바이트가 남습니다.", "10 − 3 leaves 7 bytes. The next 4 raise the queue to 11. Reading 5 leaves 6 bytes."],
    },
    title: ["프로그램이 읽고 나서 몇 바이트가 남을까요?", "How many bytes remain after a read?"],
    prompt: ["수신 큐에 9바이트가 있고 새 데이터는 오지 않습니다. 일반 recv 호출이 아래 값을 반환한 뒤 큐에 남는 바이트 수를 적으세요.", "The receive queue holds 9 bytes and no new data arrives. How many bytes remain after a normal recv call returns the value shown?"],
    scenarios: [
      { condition: "recv(8) → 4", answer: 5 },
      { condition: "recv(8) → 8", answer: 1 },
    ],
    example: {
      question: ["수신 큐에 12바이트가 있습니다. 일반 recv(10) → 3으로 큐에서 꺼낸 양은 몇 바이트일까요?", "A receive queue holds 12 bytes. With a normal recv(10) → 3, how many bytes were taken out?"],
      choices: ["3", "10"],
      correct: 0,
      hint: ["괄호 안은 요청한 최대 크기입니다. 실제 읽은 크기는 어디에 표시되나요?", "The argument gives the maximum requested size. Where do you see the actual number read?"],
      explanation: ["반환값 3만큼 꺼냈습니다. 남은 양은 처음 큐에 있던 양에서 실제로 읽은 양을 빼면 됩니다.", "The return value shows that 3 bytes were read. Subtract the actual read count from the starting queue size."],
    },
    commonMistake: {
      values: [4, 8],
      hint: ["이 값은 프로그램이 읽어 간 바이트 수입니다. 읽기 전 큐에 있던 양에서 어느 값을 빼야 할까요?", "This is the amount the program read. What should you subtract from the original queue size to find what remains?"],
    },
    hint: ["요청한 최대 크기와 실제로 읽은 크기를 구분하세요.", "Distinguish the requested limit from the number actually read."],
    explanation: ["A는 9 − 4, B는 9 − 8입니다. 같은 크기를 요청해도 실제 반환값에 따라 큐에 남는 양이 달라집니다.", "A leaves 9 − 4 and B leaves 9 − 8. The requested limit is the same, while the returned counts differ."],
  },
  "dns-and-service-reachability": {
    application: {
      review: {
        href: "#boundary",
        topic: ["이름 확인과 연결, 응답 단계", "DNS, connections and responses"],
        example: ["주소를 알아내는 일, 서버와 연결하는 일, 답을 받는 일을 따로 표시하세요. HTTP 404를 읽었다면 원하는 자료를 못 찾았어도 서버의 답은 도착했습니다.", "Mark address lookup, connection and receipt of a reply separately. If you read an HTTP 404, a response arrived even though the requested resource was missing."],
      },
      prompt: ["기록은 DNS OK → TCP connected → HTTP 요청 전송 → 응답 대기 시간 초과입니다. 1은 DNS 응답, 2는 TCP 연결, 3은 HTTP 응답 수신입니다. 마지막으로 확인된 단계 번호는?", "The log shows DNS OK → TCP connected → HTTP request sent → response timeout. Stage 1 is a DNS answer, 2 a TCP connection and 3 a received HTTP response. What is the last confirmed stage number?"],
      answer: 2,
      reasons: [
        ["요청을 보낸 기록만으로는 응답 수신을 확인할 수 없다.", "Sending the request leaves receipt of the response unconfirmed."],
        ["요청을 보냈으므로 HTTP 응답 수신까지 확인됐다.", "Sending the request confirms receipt of the HTTP response."],
      ],
      correct: 0,
      hint: ["서버가 보낸 상태 코드가 기록에 있나요?", "Does the log include a status code from the server?"],
      explanation: ["연결은 성공했지만 응답은 확인되지 않았습니다. 503 같은 응답 코드가 도착한 경우와 구분하세요.", "TCP connected, but no response was confirmed. Receiving a status code such as 503 would confirm stage 3."],
    },
    title: ["이름이 풀린 뒤 어디까지 성공했을까요?", "How far did the request get after DNS?"],
    prompt: ["성공한 마지막 단계 번호를 적으세요. 1은 DNS 응답, 2는 TCP 연결, 3은 HTTP 응답 수신입니다. HTTP 오류 응답도 수신한 것으로 셉니다.", "Enter the last completed stage. Stage 1 gets a DNS answer, 2 connects TCP, and 3 receives an HTTP response. An HTTP error response counts as received."],
    scenarios: [
      { condition: "DNS OK → connection refused", answer: 1 },
      { condition: "DNS OK → connected → HTTP 503", answer: 3 },
    ],
    example: {
      question: ["서버에서 HTTP 404를 받았습니다. 마지막으로 확인된 일은 무엇일까요?", "The server returned HTTP 404. What is the last confirmed event?"],
      choices: [["HTTP 응답 수신", "HTTP response received"], ["TCP 연결만 성공", "Only TCP connected"]],
      correct: 0,
      hint: ["404라는 상태 코드는 어떤 프로토콜의 응답에 담겨 올까요?", "Which protocol carries the 404 status code in its response?"],
      explanation: ["찾는 자원이 없어도 HTTP 응답은 도착했습니다. 응답 수신 여부와 요청이 성공했는지를 따로 확인하세요.", "An HTTP response arrived even though the resource was missing. Check response delivery separately from request success."],
    },
    commonMistake: {
      values: [2, 2],
      hint: ["연결을 시도한 것과 연결된 것을 구분하세요. 응답 코드까지 보인 경우에는 그다음 단계도 확인됐습니다.", "Distinguish a connection attempt from a successful connection. Receiving a status code also confirms the next stage."],
    },
    hint: ["서버의 오류 코드를 읽을 수 있었다면 어떤 단계들을 이미 지나왔을까요?", "Which steps must have worked for you to read an HTTP status code?"],
    explanation: ["A는 연결이 거절됐습니다. B는 서비스가 요청을 처리하지 못했지만 HTTP 응답까지 받았습니다.", "A was refused at connection time. B received an HTTP response even though the service could not handle the request."],
  },
  "diagnose-a-linux-network": {
    application: {
      review: {
        href: "#foundation",
        topic: ["검사 순서와 실패 지점", "the order of diagnostic checks"],
        example: ["경로 조회는 성공했고 이웃 확인은 시간 초과였으며 연결은 시도하지 않았습니다. 이 경우 이웃 확인이 첫 실패입니다. 시도하지 않은 연결의 결과는 알 수 없습니다.", "Suppose route lookup succeeded, neighbor lookup timed out and a connection was never attempted. Neighbor lookup failed first. The connection outcome remains unknown."],
      },
      prompt: ["1번 경로 조회는 Network is unreachable, 2번 이웃 확인과 3번 TCP 연결은 건너뜀으로 기록됐습니다. 가장 먼저 실패한 검사 번호는?", "Check 1, route lookup, returned Network is unreachable. Check 2, neighbor lookup, and check 3, TCP connection, were skipped. Which check number failed first?"],
      answer: 1,
      reasons: [
        ["마지막에 연결되지 않은 TCP가 첫 실패다.", "The missing TCP connection is the first failure."],
        ["실제로 실행해 오류를 받은 검사를 찾는다.", "Find the executed check that returned an error."],
      ],
      correct: 1,
      hint: ["건너뛴 검사에서 실패 응답을 받을 수 있을까요?", "Can a skipped check return a failure?"],
      explanation: ["1번에서 경로를 찾지 못했습니다. 2번과 3번은 실행하지 않아 성공 여부를 알 수 없습니다.", "Check 1 found no route. Checks 2 and 3 never ran, so their outcomes are unknown."],
    },
    title: ["증거가 처음 끊기는 곳은 어디일까요?", "Where does the evidence first break?"],
    prompt: ["1번은 경로 조회, 2번은 이웃 주소 확인, 3번은 TCP 연결입니다. 가장 먼저 실패한 검사 번호를 적으세요.", "Check 1 looks up a route, 2 resolves a neighbor, and 3 connects TCP. Enter the first failed check."],
    scenarios: [
      { condition: "route OK → neighbor FAILED", answer: 2 },
      { condition: "route OK → neighbor OK → TCP timeout", answer: 3 },
    ],
    example: {
      question: ["기록이 'route OK → neighbor timeout → TCP skipped'입니다. 먼저 실패한 검사는 무엇일까요?", "The log reads ‘route OK → neighbor timeout → TCP skipped’. Which check failed first?"],
      choices: [["TCP 연결", "TCP connection"], ["이웃 주소 확인", "Neighbor lookup"]],
      correct: 1,
      hint: ["TCP는 아직 시도하지 않았습니다. 어느 검사에서 기다리던 응답을 받지 못했나요?", "TCP was never attempted. Which check timed out waiting for a reply?"],
      explanation: ["이웃 주소를 확인하지 못해 다음 검사를 건너뛰었습니다. 마지막 줄보다 먼저 나온 실패를 찾으세요.", "The neighbor lookup timed out, so the next check was skipped. Find the first failure even if later checks appear in the log."],
    },
    commonMistake: {
      values: [1, 2],
      hint: ["이 검사는 OK로 끝났습니다. 바로 뒤에서 실패한 검사가 확인하려던 것은 무엇인가요?", "This check ended in OK. What was the very next check trying to establish?"],
    },
    hint: ["마지막으로 성공한 항목의 다음 줄부터 보세요.", "Read the line immediately after the last successful check."],
    explanation: ["A는 다음 홉의 링크 주소를 얻지 못했습니다. B는 이웃 확인을 통과했습니다. 시간 초과만으로 서버 장애까지 단정할 수는 없습니다.", "A could not resolve the next hop's link address. B passed that check. The timeout alone cannot identify the root cause."],
  },
} satisfies Record<AdvancedLinuxNetworkingSlug, PredictionTask>;
