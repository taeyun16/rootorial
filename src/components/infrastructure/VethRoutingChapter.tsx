import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { withInlineCode } from "../InlineCode";
import { useState } from "react";
import {
  INFRASTRUCTURE_CURRICULUM_SLUG,
  infrastructureChaptersEn,
  infrastructureChaptersKo,
} from "../../data/curriculum";
import { canCompleteVethRoutingChapter } from "../../features/infrastructure/veth-routing";
import { useLocale } from "../../features/localization/localization";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { VethRoutingConceptCheck } from "./VethRoutingConceptCheck";
import { VethRoutingIncidentLab } from "./VethRoutingIncidentLab";
import { VethTopologyLab } from "./VethTopologyLab";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "veth-pair", label: "veth pair와 소유권" },
    { id: "bridge", label: "bridge의 L2 경계" },
    { id: "router", label: "router namespace와 L3" },
    { id: "round-trip", label: "forward·return path" },
    { id: "topology-lab", label: "필수 topology builder" },
    { id: "incidents", label: "네 topology 사례" },
    { id: "real-linux", label: "선택 iproute2 관찰" },
    { id: "transfer", label: "NAT·conntrack으로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "veth-pair", label: "veth pairs and ownership" },
    { id: "bridge", label: "The bridge Layer 2 boundary" },
    { id: "router", label: "Router namespace and Layer 3" },
    { id: "round-trip", label: "Forward and return paths" },
    { id: "topology-lab", label: "Required topology builder" },
    { id: "incidents", label: "Four topology incidents" },
    { id: "real-linux", label: "Optional iproute2 observation" },
    { id: "transfer", label: "Transfer to NAT and conntrack" },
    { id: "check", label: "Concept check" },
  ],
} as const;

export function VethRoutingChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? infrastructureChaptersKo : infrastructureChaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "veth-bridges-and-routing");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [topologyCompletion, setTopologyCompletion] = useState({ bridge: false, router: false });
  const [incidentsComplete, setIncidentsComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteVethRoutingChapter({
    bridgeTopologyComplete: topologyCompletion.bridge,
    routedTopologyComplete: topologyCompletion.router,
    incidentsComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell infrastructure-chapter-shell veth-routing-chapter-shell">
      <header className="chapter-topbar">
        <Link
          className="wordmark"
          to="/"
          search={isKo ? {} : { lang: "en" }}
          aria-label={t("Rootorial 홈", "Rootorial home")}
        >
          <RootorialMark className="wordmark-mark" />
          <span className="wordmark-name">Rootorial</span>
        </Link>
        <div className="chapter-header-actions">
          <span className="chapter-runtime-status">
            <span className="status-dot" aria-hidden="true" /> {chapter.runtime}
          </span>
          <div className="chapter-progress-label">
            <span>CHAPTER {String(chapterNumber).padStart(2, "0")}</span>
            <div className="mini-progress">
              <span style={{ width: `${(chapterNumber / chapters.length) * 100}%` }} />
            </div>
            <span>{chapterNumber} / {chapters.length}</span>
          </div>
          <LanguageSwitcher compact />
          <AuthControls compact />
        </div>
      </header>

      <div className="article-layout">
        <ChapterToc items={[...tocItems[locale]]} />
        <article className="lesson-article">
          <header className="lesson-hero infrastructure-lesson-hero veth-routing-lesson-hero">
            <p className="eyebrow">
              {isKo ? "가상 케이블로 두 공간 연결하기" : "Linking two networks with a virtual cable"} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">02</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterStartSlot />
            <p className="lesson-deck">{t(
              "요청은 도착했는데 응답이 돌아오지 않습니다. 가상 케이블(veth)로 두 네임스페이스를 잇고, 브리지로 연결할 때와 라우터를 거칠 때의 왕복 경로를 비교합니다.",
              "A request arrives but the reply never returns. Connect two namespaces with a virtual Ethernet pair and compare the round trip over a bridge with the trip through a router.",
            )}</p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("veth pair의 두 endpoint를 서로 다른 namespace에 단일 소유권으로 배치하고 양쪽 link state를 확인할 수 있다.", "Give each endpoint of a veth pair one owning namespace, and check the link state of both.")}</li>
                <li>{t("bridge port 연결과 같은-subnet address plan을 통해 L2 path를 조립할 수 있다.", "Assemble a Layer 2 path through explicit bridge ports and a same-subnet address plan.")}</li>
                <li>{t("서로 겹치지 않는 두 CIDR, on-link gateway와 IP forwarding으로 router namespace를 구성할 수 있다.", "Configure a router namespace with two non-overlapping CIDRs, on-link gateways, and IP forwarding.")}</li>
                <li>{t("forward route와 return route를 분리해 한 방향 packet 도착을 왕복 연결로 오해하지 않을 수 있다.", "Separate forward and return routes so one-way packet arrival is not mistaken for a round-trip connection.")}</li>
                <li>{t("ip link·bridge link·ip route·ss 증거를 올바른 namespace에서 수집할 수 있다.", "Collect ip link, bridge link, ip route, and ss evidence from the correct namespace.")}</li>
              </ul>
            </details>
          </header>
          <ChapterCompassSlot />

          <section className="article-section" id="veth-pair">
            <div className="margin-label">01 — TWO ENDPOINTS, TWO OWNERS</div>
            <h2>{t("veth는 한 interface를 복제하지 않고 두 interface object를 연결합니다", "veth connects two interface objects; it does not copy one interface")}</h2>
            <p>{withInlineCode(t(
              "`ip link add ... type veth peer ...`는 항상 endpoint 두 개를 만듭니다. 각 endpoint는 한 번에 정확히 하나의 network namespace에 속하고, 한쪽으로 들어간 Ethernet frame은 peer에서 나옵니다. 따라서 이름, owner namespace와 admin UP 상태를 endpoint마다 따로 추적해야 합니다.",
              "`ip link add ... type veth peer ...` always creates two endpoints. Each endpoint belongs to exactly one network namespace at a time, and an Ethernet frame entering one endpoint emerges from its peer. Track the name, owner namespace, and administrative UP state of each endpoint separately.",
            ))}</p>
            <div className="veth-contract-grid">
              <article><span>client netns</span><strong>eth0</strong><p>10.20.0.2/24 · endpoint A</p></article>
              <div aria-hidden="true">⇄</div>
              <article><span>host / router netns</span><strong>veth-client</strong><p>endpoint B · distinct owner</p></article>
            </div>
          </section>

          <section className="article-section" id="bridge">
            <div className="margin-label">02 — BRIDGE MODE · ONE L2 DOMAIN</div>
            <h2>{t("br0는 명시적으로 연결한 port 사이에서 frame을 전달합니다", "br0 forwards frames only among explicitly attached ports")}</h2>
            <p>{t(
              "bridge mode에서는 client와 app의 host 쪽 veth peer를 둘 다 br0에 붙입니다(master를 br0로 지정). 양쪽 endpoint와 br0가 모두 UP이어야 하고, client와 app의 주소는 같은 subnet 안에서 서로 달라야 합니다. 그래야 connected route와 ARP가 하나의 L2 domain 안에서 동작합니다. bridge는 다른 CIDR 사이의 route나 gateway를 자동으로 만들지 않습니다.",
              "In bridge mode, attach both host-side veth peers to br0 by setting br0 as their master. Both endpoints and br0 must be UP, while client and app addresses must be distinct members of the same subnet so connected routes and ARP operate in one Layer 2 domain. A bridge does not automatically route between different CIDRs or create a gateway.",
            )}</p>
            <div className="network-invariant-table" role="table" aria-label={t("bridge topology invariant", "Bridge topology conditions")}>
              <div role="row"><strong role="cell">PORTS</strong><span role="cell">veth-cli-host · veth-app-host → master br0</span></div>
              <div role="row"><strong role="cell">ADDRESS</strong><span role="cell">10.20.0.2/24 ↔ 10.20.0.3/24</span></div>
              <div role="row"><strong role="cell">ROUTE</strong><span role="cell">10.20.0.0/24 dev eth0 · connected</span></div>
            </div>
          </section>

          <section className="article-section" id="router">
            <div className="margin-label">03 — ROUTER MODE · TWO L3 LINKS</div>
            <h2>{t("router namespace는 서로 다른 두 subnet을 가진 두 interface 사이를 전달합니다", "A router namespace forwards between two interfaces on different subnets")}</h2>
            <p>{t(
              "router mode에서는 client-side와 app-side veth peer가 모두 router namespace에 있지만 서로 다른 interface와 subnet으로 남습니다. client gateway 10.20.0.1은 client link에서 on-link이고, app gateway 10.30.0.1은 app link에서 on-link여야 합니다. 이 실습의 주소 계획은 두 subnet의 중첩을 허용하지 않습니다. 실제로는 더 긴 prefix가 우선해 일부 목적지가 의도와 다른 link로 갈 수 있습니다.",
              "In router mode, the client-side and app-side peers both live in the router namespace but remain separate interfaces and subnets. Client gateway 10.20.0.1 must be on-link on the client leg, and app gateway 10.30.0.1 must be on-link on the app leg. This lab rejects overlapping subnets. In practice a longer prefix may win, directing some destinations to an unintended link.",
            )}</p>
            <pre className="network-observation-command" aria-label={t("router namespace 핵심 state", "Core router-namespace state")}>{`client: 10.20.0.2/24  route 10.30.0.0/24 via 10.20.0.1
router: 10.20.0.1/24 ↔ 10.30.0.1/24  net.ipv4.ip_forward=1
app:    10.30.0.2/24  route 10.20.0.0/24 via 10.30.0.1`}</pre>
          </section>

          <section className="article-section" id="round-trip">
            <div className="margin-label">04 — REQUEST IS NOT A ROUND TRIP</div>
            <h2>{t("forward path가 열려도 reply route가 없으면 TCP 연결은 완성되지 않습니다", "An open forward path cannot complete TCP without a reply route")}</h2>
            <p>{t(
              "client의 SYN이 app listener에 도착한 것은 절반일 뿐입니다. app이 보내는 SYN-ACK에도 client subnet으로 돌아갈 route와, 같은 link에 있는 gateway가 있어야 합니다. 이 장의 검사기는 forward와 return trace를 별도로 실행하고, 가장 먼저 막힌 hop을 표시합니다.",
              "A client SYN that reaches the app listener is only half the story. The app's SYN-ACK also needs a route and on-link gateway back to the client subnet. This chapter's checker executes forward and return traces separately and exposes the first blocked hop.",
            )}</p>
          </section>

          <section className="article-section" id="topology-lab">
            <div className="margin-label">05 — REQUIRED TOPOLOGY BUILDER</div>
            <h2>{t("같은 두 service를 bridge와 router 두 방식으로 연결하세요", "Connect the same two services through both a bridge and a router")}</h2>
            <p>{t(
              "설정을 바꿀 때마다 topology와 명령 출력이 브라우저 안에서 다시 계산됩니다. path가 통하는지는 실행하기 전에는 보이지 않습니다. 실행하면 가는 길과 돌아오는 길에서 처음 막힌 곳이 드러납니다. bridge와 router mode를 각각 한 번 통과해야 활동이 완료됩니다.",
              "Each change you make updates the topology and the command output in the browser. Whether the path works stays hidden until you run it; then you see the first hop that failed on the forward or the return path. Complete both bridge and router modes to finish the activity.",
            )}</p>
            <VethTopologyLab onCompletionChange={setTopologyCompletion} />
          </section>

          <section className="article-section" id="incidents">
            <div className="margin-label">06 — DEBUG FOUR TOPOLOGY INCIDENTS</div>
            <h2>{t("증상을 넓은 우회책이 아니라 최초 실패 조건으로 수리합니다", "Repair the first failed condition instead of applying a broad workaround")}</h2>
            <p>{t(
              "네 가지 결함을 같은 모델로 다시 실행합니다. peer가 bridge에 붙어 있지 않은 경우, 주소가 중복된 경우, forwarding이 꺼진 경우, 돌아오는 route가 빠진 경우입니다. NAT를 추가하거나 subnet을 하나로 합쳐서 문제 자체를 없애는 선택은 통과하지 않습니다.",
              "Four faults are run again here: a peer not attached to the bridge, a duplicate address, disabled forwarding, and a missing return route. Adding NAT, or merging the subnets so that the problem disappears, does not pass.",
            )}</p>
            <VethRoutingIncidentLab onCompletionChange={setIncidentsComplete} />
          </section>

          <section className="article-section" id="real-linux">
            <div className="margin-label">07 — OPTIONAL REAL IPROUTE2 OBSERVATION</div>
            <h2>{t("실제 Linux에서는 owner namespace와 transit device를 함께 기록합니다", "On real Linux, record both owner namespace and transit device")}</h2>
            <p>{t(
              "아래의 읽기 전용 명령은 마음대로 써도 되는 일회용 Linux 환경에서, 권한이 있을 때만 실행해 보세요. 이름과 출력은 환경마다 다를 수 있고, root shell이나 외부 network는 완료 조건이 아닙니다. 필요한 것은 모두 브라우저의 topology 모델로 할 수 있습니다.",
              "Try the read-only observations below only in a disposable Linux environment with suitable permission. Names and output vary by environment; a root shell and external network are not completion requirements. Everything required can be done with the topology model in the browser.",
            )}</p>
            <pre className="network-observation-command" aria-label={t("선택 veth bridge routing 관찰 명령", "Optional veth bridge routing observation commands")}>{`ip -d link show type veth
bridge link show
ip -n client -br address
ip -n client route show
ip -n router -br address
ip -n router route show
ip netns exec router sysctl net.ipv4.ip_forward
ip netns exec app ss -lnt '( sport = :8080 )'`}</pre>
          </section>

          <section className="article-section" id="transfer">
            <div className="margin-label">08 — TRANSFER TO EGRESS · NAT · CONNTRACK</div>
            <h2>{t("routing이 먼저 맞아야 주소 번역과 stateful reply를 논의할 수 있습니다", "Routing must work before address translation and stateful replies make sense")}</h2>
            <div className="network-transfer-task">
              <strong>{t("전이 과제", "TRANSFER TASK")}</strong>
              <p>{t(
                "router의 app 쪽 path는 그대로 두고, client가 있는 곳을 private subnet으로 보아 외부로 나가는 egress를 하나 추가한다고 합시다. 세 가지를 적으세요. source 주소를 어디에서 바꿀지, reply를 원래의 어느 flow와 연결할지, route 실패와 conntrack 실패를 무엇으로 구분할지입니다. 빠진 route를 NAT로 대신할 수는 없습니다.",
                "Keep the router's app-side path and add one external egress while treating the client as a private subnet. Identify where to translate the source address, how a reply maps back to the original flow, and what output tells a route failure apart from a conntrack failure. NAT cannot stand in for a missing route.",
              )}</p>
            </div>
          </section>

          <section className="article-section concept-check" id="check">
            <div className="margin-label">09 — CONCEPT CHECK</div>
            <VethRoutingConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
            <div className="network-completion-checklist" role="status" aria-live="polite">
              <span className={topologyCompletion.bridge ? "is-complete" : undefined}>{topologyCompletion.bridge ? "✓" : "○"} {t("bridge topology 통과", "Bridge topology passed")}</span>
              <span className={topologyCompletion.router ? "is-complete" : undefined}>{topologyCompletion.router ? "✓" : "○"} {t("router topology 통과", "Router topology passed")}</span>
              <span className={incidentsComplete ? "is-complete" : undefined}>{incidentsComplete ? "✓" : "○"} {t("네 topology 사례 수리", "Four topology incidents repaired")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("개념 확인", "Concept check")}</span>
            </div>
            <CompleteChapter
              steps={{ lab: Object.values(topologyCompletion).every(Boolean), followUp: incidentsComplete, quiz: conceptsMastered }}
              curriculumSlug={INFRASTRUCTURE_CURRICULUM_SLUG}
              slug="veth-bridges-and-routing"
              canComplete={canComplete}
              lockedMessage={t(
                "bridge·router topology, 네 사례와 다섯 개념 확인을 모두 완료하세요.",
                "Complete both bridge and router topologies, all four incidents, and all five concept checks.",
              )}
            />
          </section>

          <CitationSection
            citations={[
              {
                title: "TCP/IP Illustrated (Stevens, Fall & Stevens)",
                url: "https://www.oreilly.com/library/view/tcpip-illustrated-volume/9780132808200/",
              },
            ]}
          />

          <noscript>{t(
            "topology 활동에는 JavaScript가 필요합니다. 위의 veth·bridge·route 설명과 iproute2 관찰 명령은 계속 읽을 수 있습니다.",
            "The topology activities require JavaScript. The veth, bridge, and route explanations plus iproute2 observation commands remain readable.",
          )}</noscript>
        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#round-trip",
      topic: ["요청과 응답이 지나는 길", "paths in both directions"],
      example: ["노트북에서 서버까지 요청이 도착해도 서버가 노트북 주소로 가는 길을 모르면 답을 보낼 수 없습니다. 도착한 요청마다 서버에서 출발하는 길도 확인하세요.", "A request can reach a server from a laptop even when the server has no route back to the laptop. Check the return route for each arriving request."],
    },
    prompt: ["클라이언트 셋의 요청이 서버에 도착했습니다. 서버에는 두 클라이언트로 돌아가는 경로만 있고 기본 경로가 없습니다. 요청마다 한 번 응답하고 다른 문제가 없다면 응답을 받는 클라이언트는 몇 명인가요?", "Requests from three clients reach a server. It has return routes for only two clients and no default route. It replies once per request. With no other faults, how many clients receive replies?"],
    answer: 2,
    reasons: [
      ["요청이 도착하면 돌아가는 경로도 자동으로 생긴다.", "Receiving a request automatically creates a return route."],
      ["응답마다 클라이언트 주소로 갈 경로가 필요하다.", "Each reply needs a route to its client address."],
    ],
    correct: 1,
    hint: ["서버가 응답을 보낼 때 세 번째 주소와 일치하는 경로가 있나요?", "Which route would match the third address when the server replies?"],
    explanation: ["돌아갈 경로가 있는 두 곳만 응답을 받습니다. 세 번째 요청은 도착해도 왕복할 수 없습니다.", "Only the 2 clients with return routes receive replies. The third request arrives but cannot complete the round trip."],
  },
  title: ["요청 도착만으로 왕복이 끝날까요?", "Does request delivery prove a round trip?"],
  prompt: ["요청 한 건이 라우터를 거쳐 서버에 도착했습니다. 서버가 응답을 보낼 때 아래 경로 조건만 바뀝니다. 클라이언트가 받을 응답 수를 적으세요. 그 밖의 전달 조건은 모두 충족합니다.", "One request reached the server through a router. Only the server's return route changes. All other forwarding conditions hold. How many replies reach the client?"],
  scenarios: [
    { condition: ["클라이언트로 가는 경로 있음", "Route to client present"], answer: 1 },
    { condition: ["기본 경로를 포함해 일치하는 경로 없음", "No matching route, even a default"], answer: 0 },
  ],
  example: {
    question: ["노트북이 서버에 보낸 요청이 도착했습니다. 서버가 응답의 경로를 찾을 때 목적지는 어디일까요?", "A request from a laptop has reached a server. Which destination does the server look up when routing its reply?"],
    choices: [["노트북", "Laptop"], ["서버", "Server"]],
    correct: 0,
    hint: ["서버는 요청을 받았습니다. 이번에 응답을 받아야 하는 쪽은 어디일까요?", "The server received the request. Which side should receive the reply?"],
    explanation: ["응답은 요청을 보낸 노트북으로 갑니다. 돌아오는 방향에서도 목적지까지 가는 경로가 필요합니다.", "The reply goes to the laptop that sent the request. The return direction needs its own usable route."],
  },
  commonMistake: {
    values: [0, 1],
    hint: ["두 요청은 모두 도착했습니다. 이번에는 서버에서 출발해 클라이언트까지 응답 한 건을 보낼 수 있는지 추적하세요.", "Both requests arrived. Now start at the server and trace whether one reply can reach the client."],
  },
  hint: ["응답을 보낼 때 목적지 주소는 누구의 주소인가요?", "Whose address is the destination on the way back?"],
  explanation: ["A는 응답을 라우터로 보냅니다. B는 서버가 응답의 다음 홉을 정할 수 없어 왕복에 실패합니다.", "A sends the reply to the router. In B the server cannot select a next hop for the reply."],
} satisfies PredictionTask;
