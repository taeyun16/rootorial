import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { withInlineCode } from "../InlineCode";
import { useState } from "react";
import "./NamespacePlatformChapter.css";
import {
  INFRASTRUCTURE_CURRICULUM_SLUG,
  infrastructureChaptersEn,
  infrastructureChaptersKo,
} from "../../data/curriculum";
import { canCompleteNamespacePlatformChapter } from "../../features/infrastructure/namespace-platform";
import { useLocale } from "../../features/localization/localization";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { NamespacePlatformConceptCheck } from "./NamespacePlatformConceptCheck";
import { NamespacePlatformIncidentLab } from "./NamespacePlatformIncidentLab";
import { NamespacePlatformLab, type NamespacePlatformLabCompletion } from "./NamespacePlatformLab";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "requirements", label: "요구사항을 executable 규칙으로" },
    { id: "evidence", label: "주장마다 관찰 하나" },
    { id: "boundaries", label: "client, edge, app, data 경계" },
    { id: "paths", label: "ingress·service·egress path" },
    { id: "failure-capacity", label: "zone 장애·900 rps" },
    { id: "namespace-platform-lab", label: "필수 platform studio" },
    { id: "incidents", label: "네 architecture 사례" },
    { id: "linux-transfer", label: "선택 Linux 실험" },
    { id: "decision-record", label: "architecture decision record" },
    { id: "check", label: "최종 이해 확인" },
  ],
  en: [
    { id: "requirements", label: "Requirements as runnable checks" },
    { id: "evidence", label: "One claim, one observation" },
    { id: "boundaries", label: "Client, edge, app, and data boundaries" },
    { id: "paths", label: "Ingress, service, and egress paths" },
    { id: "failure-capacity", label: "Zone failure and 900 rps" },
    { id: "namespace-platform-lab", label: "Required platform studio" },
    { id: "incidents", label: "Four architecture incidents" },
    { id: "linux-transfer", label: "Optional Linux experiment" },
    { id: "decision-record", label: "Architecture decision record" },
    { id: "check", label: "Final concept check" },
  ],
} as const;

const initialLabCompletion: NamespacePlatformLabCompletion = {
  evidence: false,
  normal: false,
  egress: false,
  failure: false,
  peak: false,
};

export function NamespacePlatformChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? infrastructureChaptersKo : infrastructureChaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "assemble-a-namespace-platform");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [labCompletion, setLabCompletion] = useState(initialLabCompletion);
  const [incidentsComplete, setIncidentsComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteNamespacePlatformChapter({
    evidenceComplete: labCompletion.evidence,
    normalRequestComplete: labCompletion.normal,
    privateEgressComplete: labCompletion.egress,
    zoneFailureComplete: labCompletion.failure,
    peakLoadComplete: labCompletion.peak,
    incidentsComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell infrastructure-chapter-shell namespace-platform-chapter-shell">
      <header className="chapter-topbar">
        <Link className="wordmark" to="/" search={isKo ? {} : { lang: "en" }} aria-label={t("Rootorial 홈", "Rootorial home")}>
          <RootorialMark className="wordmark-mark" />
          <span className="wordmark-name">Rootorial</span>
        </Link>
        <div className="chapter-header-actions">
          <span className="chapter-runtime-status"><span className="status-dot" aria-hidden="true" /> {chapter.runtime}</span>
          <div className="chapter-progress-label"><span>CHAPTER {String(chapterNumber).padStart(2, "0")}</span><div className="mini-progress"><span style={{ width: `${(chapterNumber / chapters.length) * 100}%` }} /></div><span>{chapterNumber} / {chapters.length}</span></div>
          <LanguageSwitcher compact />
          <AuthControls compact />
        </div>
      </header>

      <div className="article-layout">
        <ChapterToc items={[...tocItems[locale]]} />
        <article className="lesson-article">
          <header className="lesson-hero infrastructure-lesson-hero namespace-platform-lesson-hero">
            <p className="eyebrow">{isKo ? "서비스를 연결하고 접근 제한하기" : "Connecting services and limiting access"} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}</p>
            <div className="lesson-number">08</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterStartSlot />
            <p className="lesson-deck">{t(
              "외부 요청은 한 곳으로만 받고 내부 데이터는 지켜야 합니다. 한 구역이 멈추거나 요청이 몰려도 서비스가 유지될까요? 앞에서 만든 네트워크를 연결하고 정상·외부 접속·장애·최대 부하 조건에서 각각 검증합니다.",
              "Expose one public entry point while keeping the data service private. Can the platform survive a zone failure or a surge in traffic? Assemble the network and test normal operation, outbound access, zone loss, and peak load separately.",
            )}</p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary><ul>
              <li>{t("모호한 architecture 문장을 packet path와 observable 조건으로 바꿀 수 있다.", "Translate ambiguous architecture statements into packet paths and observable conditions.")}</li>
              <li>{t("public edge와 private app·data의 exposure 경계를 최소 허용으로 설계할 수 있다.", "Design least-allow exposure boundaries for a public edge and private app/data services.")}</li>
              <li>{t("ingress, 내부 service path와 stateful private egress를 서로 다른 규칙으로 검증할 수 있다.", "Verify ingress, internal service paths, and stateful private egress as separate requirements.")}</li>
              <li>{t("zone 장애와 peak capacity를 정상 요청 성공과 독립적으로 실행할 수 있다.", "Execute zone-failure and peak-capacity scenarios independently of happy-path success.")}</li>
              <li>{t("검사기가 바뀌어 더는 쓸 수 없는 기록(stale)을 찾아 새 버전으로 다시 검사한다.", "Reject stale or tampered evidence and re-run current reference checkers.")}</li>
            </ul></details>
          </header>
          <ChapterCompassSlot />

          <section className="article-section" id="requirements">
            <div className="margin-label">01 — REQUIREMENTS AS RUNNABLE CHECKS</div>
            <h2>{t("‘안전하고 가용한 플랫폼’을 아홉 개의 yes/no 조건으로 분해합니다", "Decompose a 'safe and available platform' into nine yes/no conditions")}</h2>
            <p>{t(
              "public ingress는 edge의 TCP 443 하나뿐이고 app과 data 주소는 private입니다. edge는 app:8080으로, app은 data:5432로만 연결합니다. app이 외부에서 update를 받아 올 때는 edge의 NAT와 conntrack을 거쳐야 합니다. zone A가 사라져도 zone B에 edge, app, data를 잇는 path가 남아야 합니다. 마지막으로 정확히 900 rps에서 bandwidth, burst queue, app connection 수가 각각 70% 이하여야 합니다.",
              "Public ingress consists of exactly one edge TCP 443 listener, while app and data addresses remain private. Edge reaches app on 8080 and app reaches data on 5432. When the app fetches updates from outside, its traffic passes through NAT and conntrack on edge. If Zone A is lost, a complete edge, app, and data path remains in Zone B. Finally, bandwidth, burst queue, and app connections must each remain at or below 70% at exactly 900 rps.",
            )}</p>
            <div className="namespace-platform-requirement-grid">
              <article><span>EXPOSURE</span><strong>edge:443 public</strong><p>app:8080 · data:5432 private</p></article>
              <article><span>EGRESS</span><strong>edge NAT + conntrack</strong><p>{t("private app으로 돌아갈 reply state 유지", "keep reply state for the private app")}</p></article>
              <article><span>FAILURE</span><strong>zone A → removed</strong><p>zone B request path survives</p></article>
              <article><span>CAPACITY</span><strong>900 rps</strong><p>each utilization ≤ 70%</p></article>
            </div>
          </section>

          <section className="article-section" id="evidence">
            <div className="margin-label">02 — ONE CLAIM, ONE OBSERVATION</div>
            <h2>{t("플랫폼은 주장 하나씩 확인하고, 바꿀 때마다 다시 확인합니다", "A platform is verified claim by claim, and again after every change")}</h2>
            <p>{t(
              "\"app은 private이다\" 같은 문장은 확인한 그 설정에 대해, 확인한 그 시점에만 참입니다. 지난주의 통과 결과는 오늘의 rule, route, listener에 대해 아무것도 말해 주지 않습니다. 그래서 아래 실습은 저장된 passed를 받아들이지 않고 1–7장의 확인을 지금 모델에 다시 실행하는 것으로 시작합니다. 배포한 뒤 어제의 dashboard를 읽지 않고 health probe를 다시 돌리는 것과 같은 습관입니다.",
              "A statement such as \"the app is private\" is true only for the configuration that was checked, at the time it was checked. Last week's pass says nothing about today's rules, routes, or listeners. That is why the studio below begins by running the checks of chapters 1–7 again against the current models instead of accepting a stored passed. It is the same habit as running a health probe again after a deploy rather than reading yesterday's dashboard.",
            )}</p>
            <p>{t(
              "이 플랫폼의 요구사항은 각각 한 곳에서 실행하는 관찰 하나와 짝을 이룹니다. 아래 목록은 주장, 명령, 그 명령을 실행해야 하는 namespace 순서로 읽습니다.",
              "Each requirement of this platform is paired with one observation made from one place. Read the list below as claim, command, and the namespace the command must run in.",
            )}</p>
            <pre className="namespace-platform-contract-code" aria-label={t("주장과 관찰의 짝", "Claims and their observations")}>{[
              "isolation     ss -lnt '( sport = :8080 )'        app      ch 1",
              "path          ip route get 10.30.0.10            edge     ch 2",
              "egress state  conntrack -L                       edge     ch 3",
              "policy        nft list ruleset                   edge     ch 4",
              "discovery     getent ahostsv4 app.internal       edge     ch 5",
              "zone failure  remove zone A, repeat the request  client   ch 6",
              "capacity      ip -s link; ss -s (one window)     edge/app ch 7",
            ].join("\n")}</pre>
            <p>{t(
              "각 명령은 검증의 출발점입니다. app의 ss는 그곳의 리스너를 보여 줍니다. 격리는 host와 다른 namespace에서도 비교하고, 금지한 경로로 접근할 수 없는지 확인해야 합니다. 경로 조회는 실제 왕복으로, 용량은 같은 구간의 부하와 한도로 교차 확인하세요. capacity 계산이 통과했다고 data가 private이라는 뜻은 아니고, firewall이 올바르다고 route가 생기지는 않습니다. 그래서 capstone은 일곱 가지를 모두 요구하고, 그다음에 조립한 플랫폼에서 네 가지 scenario를 따로 실행합니다.",
              "Each command is a starting point. In app, ss shows a local listener. To check isolation, compare the host and other namespaces and test that forbidden paths fail. Cross-check route lookups with round trips and capacity with load and limits over the same interval. A capacity calculation that passes does not show that data is private, and a correct firewall does not create a route. The capstone therefore asks for all seven, and then runs four scenarios on the assembled platform.",
            )}</p>
            <p>{t(
              "각 검사 기록을 짧은 값으로 요약한 것을 지문(fingerprint)이라고 합니다. 여기서 쓰는 FNV-1a는 실수로 바뀐 내용을 찾을 때 쓰는 비교 방법입니다. 이 값만으로는 누가 기록을 만들었는지, 누가 일부러 고쳤는지 알 수 없습니다.",
              "The studio shows a fingerprint beside each result it ran again. This FNV-1a fingerprint is a non-cryptographic checksum for noticing accidental change. It is not a signature, origin authentication, or security boundary.",
            )}</p>
          </section>

          <section className="article-section" id="boundaries">
            <div className="margin-label">03 — FOUR NETWORK VIEWS</div>
            <h2>{t("namespace를 상자가 아니라, 누가 무엇을 갖고 어디까지 드러내는지의 경계로 읽습니다", "Read a namespace as a boundary of ownership and exposure, not just a box")}</h2>
            <p>{withInlineCode(t(
              "client는 플랫폼 밖에서 요청을 보내는 쪽입니다. public 주소와 TCP 443 listener는 edge에만 있습니다. app의 8080과 data의 5432에는 private route와, 그 흐름만 정확히 허용하는 rule을 통해서만 닿을 수 있습니다. `0.0.0.0`에 bind한 listener도 자기 namespace의 모든 주소에서 받을 뿐, 다른 namespace에서 public으로 드러나지는 않습니다.",
              "Client is the requester outside the platform. Only edge owns a public address and TCP 443 listener. App 8080 and data 5432 remain inside private routes and exact allow rules. Even a `0.0.0.0` listener binds all addresses in its own namespace; it does not create public exposure in another namespace.",
            ))}</p>
            <div className="network-invariant-table" role="table" aria-label={t("namespace별 ownership과 listener", "Ownership and listeners by namespace") }>
              <div role="row"><strong role="cell">edge</strong><span role="cell">public tcp/443 · routing · firewall · NAT/conntrack</span></div>
              <div role="row"><strong role="cell">app</strong><span role="cell">private tcp/8080 · external update client</span></div>
              <div role="row"><strong role="cell">data</strong><span role="cell">private tcp/5432 · cross-zone standby</span></div>
            </div>
          </section>

          <section className="article-section" id="paths">
            <div className="margin-label">04 — THREE PATH REQUIREMENTS</div>
            <h2>{t("한 방향의 reachability를 전체 service 규칙으로 착각하지 않습니다", "Do not mistake one-way reachability for a complete service requirement")}</h2>
            <p>{t(
              "정상 ingress는 client → edge:443 → app:8080 → data:5432로 이어지고, reply는 맺어진 연결을 따라 돌아옵니다. private egress는 이와 별개의 흐름입니다. app의 private source가 edge에서 바뀌어 나가고, reply는 같은 conntrack 기록을 통해 돌아옵니다. policy가 accept라고 해서 route나 listener, 돌아오는 연결 상태가 생기지는 않으므로 단계마다 따로 확인합니다.",
              "Normal ingress includes client to edge 443, app 8080, data 5432, and the stateful reply. Private egress is a separate flow where edge translates the app's private source and returns through the same conntrack state. A policy that accepts a packet creates no route, no listener, and no return state, so each stage is checked on its own.",
            )}</p>
            <div className="namespace-platform-path-table">
              <div><span>INGRESS</span><code>client → edge:443 → app:8080 → data:5432</code></div>
              <div><span>EGRESS</span><code>app → edge POSTROUTING → external → conntrack reply</code></div>
              <div><span>POLICY</span><code>exact NEW allow + ESTABLISHED reply + default drop</code></div>
            </div>
          </section>

          <section className="article-section" id="failure-capacity">
            <div className="margin-label">05 — FAILURE AND CAPACITY ARE FIRST-CLASS SCENARIOS</div>
            <h2>{t("정상 요청 성공 뒤에 zone 상관관계와 포화를 숨기지 않습니다", "Do not hide zone correlation and saturation behind happy-path success")}</h2>
            <p>{withInlineCode(t(
              "zone A 장애 scenario는 zone A의 node를 모두 한꺼번에 없애고, zone B에 edge, app, data standby가 다 있는지 확인합니다. peak-load scenario는 7장과 같은 용량 계산을 씁니다. 초당 900건, 요청당 12 KB, 연결 유지 200 ms일 때 대역폭, 순간 대기열, 동시 연결 중 어느 자원에 여유가 가장 적을까요? 실행 후 각 사용률을 70%와 비교하세요.",
              "The Zone A failure scenario removes every Zone A node at once and checks for edge, app, and data standby capacity in Zone B. The peak-load scenario uses the same capacity calculation as Chapter 7. At 900 rps, 12 KB per transaction, and 200-ms connections, which has the least headroom among bandwidth, burst queue, and app connections? Run the scenario and compare each utilization with 70%.",
            ))}</p>
          </section>

          <section className="article-section" id="namespace-platform-lab">
            <div className="margin-label">06 — REQUIRED NAMESPACE PLATFORM STUDIO</div>
            <h2>{t("일곱 기록과 네 scenario를 한 작업 공간에서 실행하세요", "Execute seven records and four scenarios in one workspace")}</h2>
            <p>{t(
              "1–7장의 확인을 다시 실행하면 앞에서 만든 부품이 지금도 성립하는지 알 수 있습니다. 네 가지 platform scenario는 이와 별도로, 지금의 설계가 이 장의 요구사항을 충족하는지 보여 줍니다. 둘 다 통과해야 이 장을 완료할 수 있습니다. 결과와 용량 비율은 실행하기 전에는 보이지 않습니다.",
              "Running the chapter 1–7 checks again shows that the earlier building blocks still hold. The four platform scenarios then show, separately, whether your design meets this chapter's requirements. Both must pass before the chapter can be completed. Results and capacity ratios stay hidden until you run them.",
            )}</p>
            <NamespacePlatformLab onCompletionChange={setLabCompletion} />
          </section>

          <section className="article-section" id="incidents">
            <div className="margin-label">07 — REPAIR FOUR ARCHITECTURE INCIDENTS</div>
            <h2>{t("우회가 아니라 최초로 깨진 경계를 최소 변경으로 복구합니다", "Fix the first broken rule with a minimal change rather than a workaround")}</h2>
            <p>{t(
              "네 가지 사례를 다룹니다. app이 public으로 드러난 경우, data로 가는 route가 빠진 경우, 연결 상태 없이 private egress를 한 경우, 플랫폼 전체가 한 zone에 있는 경우입니다. public IP를 더 주거나 같은 zone에 replica를 늘리는 식의 우회책은 통과하지 못합니다. 사례마다, 플랫폼 전체를 다시 확인했을 때 통과하는 수리는 하나뿐입니다.",
              "The four incidents are an app exposed to the public network, a missing route to data, private egress without connection state, and a platform that lives entirely in one zone. Broad workarounds such as adding public IPs or more replicas in the same zone fail. For each incident exactly one repair passes when the whole platform is checked again.",
            )}</p>
            <NamespacePlatformIncidentLab onCompletionChange={setIncidentsComplete} />
          </section>

          <section className="article-section" id="linux-transfer">
            <div className="margin-label">08 — OPTIONAL REAL LINUX EXPERIMENT</div>
            <h2>{t("실제 Linux는 설계 규칙의 선택적 관찰 대상이지 필수 runtime이 아닙니다", "Real Linux is optional here: something to observe, not a required runtime")}</h2>
            <p>{t(
              "namespace와 nftables rule은 마음대로 써도 되는 일회용 환경에서, 권한이 있을 때만 만드세요. 필요한 것은 모두 브라우저의 studio로 할 수 있으므로 root shell, container runtime, 외부 network는 완료 조건이 아닙니다. 실제 환경에서는 명령을 실행할 때마다 namespace, interface, flow, 시각을 함께 기록해 두세요.",
              "Create namespaces and nftables rules only in an authorized disposable environment. Everything required can be done in the browser studio; you do not need a root shell, a container runtime, or an external network. In a real environment, record the namespace, interface, flow, and time with every command you run.",
            )}</p>
            <pre className="namespace-platform-contract-code" aria-label={t("선택 Linux platform 관찰 명령", "Optional Linux platform observation commands")}>{[
              "ip netns exec edge ss -lnt '( sport = :443 )'",
              "ip netns exec app ss -lnt '( sport = :8080 )'",
              "ip netns exec data ss -lnt '( sport = :5432 )'",
              "ip netns exec edge nft list ruleset",
              "ip netns exec edge conntrack -L",
              "ip netns exec app ip route get 198.51.100.20",
            ].join("\n")}</pre>
          </section>

          <section className="article-section" id="decision-record">
            <div className="margin-label">09 — ARCHITECTURE DECISION RECORD</div>
            <h2>{t("최종 산출물은 topology 그림이 아니라 요구사항·결정·증거의 연결입니다", "The final artifact is a link between requirements, decisions, and evidence—not a topology picture")}</h2>
            <div className="namespace-platform-decision-record">
              <div><strong>CONTEXT</strong><p>{t("public client, private services, zone 장애, 900 rps peak", "Public clients, private services, zone failure, and a 900-rps peak")}</p></div>
              <div><strong>DECISION</strong><p>{t("edge-only ingress, exact internal ports, stateful edge egress, cross-zone path", "Edge-only ingress, exact internal ports, stateful edge egress, and a cross-zone path")}</p></div>
              <div><strong>EVIDENCE</strong><p>{t("Ch1–7 현재 검사기 기록 + 네 capstone scenario", "Current Chapter 1–7 checker records plus four capstone scenarios")}</p></div>
              <div><strong>TRADE-OFF</strong><p>{t("더 많은 구성 요소와 failover 비용을 감수해 exposure와 동시 실패를 줄임", "Accept more components and failover cost to reduce exposure and correlated failure")}</p></div>
            </div>
          </section>

          <section className="article-section concept-check" id="check">
            <div className="margin-label">10 — FINAL CONCEPT CHECK</div>
            <NamespacePlatformConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
            <div className="namespace-platform-completion-checklist" role="status" aria-live="polite" data-completion-ready={canComplete ? "true" : "false"}>
              <span className={labCompletion.evidence ? "is-complete" : undefined}>{labCompletion.evidence ? "✓" : "○"} {t("Ch1–7 evidence", "Chapter 1–7 evidence")}</span>
              <span className={labCompletion.normal ? "is-complete" : undefined}>{labCompletion.normal ? "✓" : "○"} {t("정상 요청", "Normal request")}</span>
              <span className={labCompletion.egress ? "is-complete" : undefined}>{labCompletion.egress ? "✓" : "○"} {t("private egress", "Private egress")}</span>
              <span className={labCompletion.failure ? "is-complete" : undefined}>{labCompletion.failure ? "✓" : "○"} {t("zone A 장애", "Zone A failure")}</span>
              <span className={labCompletion.peak ? "is-complete" : undefined}>{labCompletion.peak ? "✓" : "○"} 900 rps</span>
              <span className={incidentsComplete ? "is-complete" : undefined}>{incidentsComplete ? "✓" : "○"} {t("네 사례", "Four incidents")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("다섯 개념", "Five concepts")}</span>
            </div>
            <CompleteChapter steps={{ lab: Object.values(labCompletion).every(Boolean), followUp: incidentsComplete, quiz: conceptsMastered }} curriculumSlug={INFRASTRUCTURE_CURRICULUM_SLUG} slug="assemble-a-namespace-platform" canComplete={canComplete} lockedMessage={t("1–7장 증거 모으기, scenario 네 개, 사례 네 개, 개념 확인 다섯 문제를 모두 마치세요.", "Finish collecting the chapter 1–7 evidence, the four scenarios, the four incidents, and the five concept checks.")} />
          </section>

          <CitationSection
            citations={[
              {
                title: "Designing Data-Intensive Applications (Kleppmann, 2017)",
                url: "https://dataintensive.net/",
              },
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

          <noscript>{t("Platform studio에는 JavaScript가 필요합니다. 위의 요구사항, 경계, path와 선택 Linux 명령은 계속 읽을 수 있습니다.", "The platform studio requires JavaScript. The requirements, boundaries, paths, and optional Linux commands remain readable.")}</noscript>
        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#failure-capacity",
      topic: ["장애 후 처리 한도", "capacity after a failure"],
      example: ["서버 두 대가 각각 초당 60건을 처리해도 공유 링크가 초당 100건만 보낼 수 있다면 전체 한도는 100건입니다. 한 대가 멈추면 서버가 먼저 한계에 닿아 60건만 처리합니다.", "Two servers can each handle 60 requests per second, but their shared link caps the total at 100. If one server stops, the remaining server limits the total to 60."],
    },
    prompt: ["서버 4대 중 1대가 멈췄습니다. 남은 서버는 각각 초당 300건, 공유 링크는 초당 1100건을 처리합니다. 균등하게 나누고 다른 제한이 없다면 초당 최대 몇 건을 처리하나요?", "One of four servers fails. Each remaining server handles 300 requests per second and their shared link handles 1100. With even load and no other limits, how many requests per second can be served?"],
    answer: 900,
    reasons: [
      ["처음 서버 수로 계산한 합계와 링크 한도를 비교한다.", "Compare the original server capacity with the link limit."],
      ["현재 동작하는 서버의 합계와 링크 한도를 비교한다.", "Compare the remaining server capacity with the link limit."],
    ],
    correct: 1,
    hint: ["장애 뒤에도 처리할 수 있는 서버가 몇 대인지 먼저 세세요.", "First count the servers still able to serve traffic."],
    explanation: ["3 × 300 = 900건으로 링크 한도 1100건보다 작습니다. 서버가 먼저 한계에 닿습니다.", "3 × 300 = 900, below the link limit of 1100. The servers reach capacity first."],
  },
  title: ["서버 한 대가 멈추면 무엇이 먼저 한계에 닿을까요?", "Which limit comes first after losing one server?"],
  prompt: ["서버 한 대는 초당 400건, 공유 링크는 초당 1000건을 처리합니다. 부하는 균등합니다. 다른 제약이 없다면 전체가 초당 처리할 수 있는 최대 요청 수를 적으세요.", "Each server handles 400 requests per second. The shared link handles 1000 per second. Load is balanced evenly. With no other limits, enter the maximum requests per second for the whole system."],
  scenarios: [
    { condition: ["정상 서버 3대", "3 healthy servers"], answer: 1000 },
    { condition: ["정상 서버 2대", "2 healthy servers"], answer: 800 },
  ],
  example: {
    question: ["모든 요청이 공유 링크와 서버를 모두 거칩니다. 초당 링크는 600건, 서버 전체는 900건을 처리할 수 있다면 어디가 먼저 한계에 닿을까요?", "All requests cross a shared link and reach the servers. The link handles 600 requests per second and the servers handle 900 together. Which saturates first?"],
    choices: [["공유 링크", "Shared link"], ["서버 전체", "Server pool"]],
    correct: 0,
    hint: ["초당 700건을 보내려 할 때 처리할 수 없는 쪽을 찾아보세요.", "Which part cannot keep up with 700 requests per second?"],
    explanation: ["링크가 초당 600건에서 먼저 포화됩니다. 모든 요청이 두 곳을 거치므로 더 작은 용량이 전체 한계를 정합니다.", "The link saturates first at 600 requests per second. Since each request uses both resources, the lower capacity sets the limit."],
  },
  commonMistake: {
    values: [1200, 1000],
    hint: ["서버 합계와 공유 링크 중 더 큰 용량을 고른 값입니다. 모든 요청이 두 곳을 모두 통과한다면 어느 쪽이 먼저 포화될까요?", "This is the larger of the server and link capacities. If every request needs both, which one fills up first?"],
  },
  hint: ["서버 전체의 처리량을 먼저 합산하세요. 모든 응답이 같은 링크를 지나야 합니다.", "Add up server capacity first. Every reply also needs to cross the same link."],
  explanation: ["A는 서버가 1200건까지 처리해도 링크가 1000건으로 제한합니다. B는 서버 합계가 800건이어서 서버가 먼저 한계에 닿습니다.", "In A the servers can handle 1200 but the link caps the rate at 1000. In B server capacity falls to 800 and becomes the limiting factor."],
} satisfies PredictionTask;
