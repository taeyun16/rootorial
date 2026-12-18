import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { INFRASTRUCTURE_CURRICULUM_SLUG, infrastructureChaptersEn, infrastructureChaptersKo } from "../../data/curriculum";
import { canCompleteEgressNatChapter } from "../../features/infrastructure/egress-nat";
import { useLocale } from "../../features/localization/localization";
import { kernelLabs } from "../../features/linux-runtime/kernel-labs";
import { RealLinuxTerminal } from "../linux/RealLinuxTerminal";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { EgressNatConceptCheck } from "./EgressNatConceptCheck";
import { NatConntrackIncidentLab } from "./NatConntrackIncidentLab";
import { NatConntrackLab } from "./NatConntrackLab";
import "./egress-nat.css";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "route-before-nat", label: "NAT보다 먼저 route" },
    { id: "snat-masquerade", label: "SNAT와 MASQUERADE" },
    { id: "conntrack-binding", label: "conntrack tuple binding" },
    { id: "reply-path", label: "stateful reply path" },
    { id: "nat-lab", label: "필수 egress flow lab" },
    { id: "incidents", label: "네 NAT 사례" },
    { id: "real-linux", label: "선택 실제 커널 실습" },
    { id: "transfer", label: "firewall policy로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "route-before-nat", label: "Routing before NAT" },
    { id: "snat-masquerade", label: "SNAT and masquerade" },
    { id: "conntrack-binding", label: "Conntrack tuple binding" },
    { id: "reply-path", label: "Stateful reply path" },
    { id: "nat-lab", label: "Required egress flow lab" },
    { id: "incidents", label: "Four NAT incidents" },
    { id: "real-linux", label: "Optional real kernel lab" },
    { id: "transfer", label: "Transfer to firewall policy" },
    { id: "check", label: "Concept check" },
  ],
} as const;

export function EgressNatChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? infrastructureChaptersKo : infrastructureChaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "egress-nat-and-conntrack");
  const chapter = chapters[chapterIndex];
  const [modeCompletion, setModeCompletion] = useState({ snat: false, masquerade: false });
  const [incidentsComplete, setIncidentsComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteEgressNatChapter({ snatComplete: modeCompletion.snat, masqueradeComplete: modeCompletion.masquerade, incidentsComplete, conceptsMastered });
  const tuples = [
    "ORIGINAL    10.20.0.2:41000 → 198.51.100.20:443",
    "TRANSLATED  203.0.113.10:61000 → 198.51.100.20:443",
    "REPLY       198.51.100.20:443 → 203.0.113.10:61000",
    "RESTORED    198.51.100.20:443 → 10.20.0.2:41000",
  ].join("\n");

  return (
    <main className="chapter-shell infrastructure-chapter-shell egress-nat-chapter-shell">
      <header className="chapter-topbar">
        <Link className="wordmark" to="/" search={isKo ? {} : { lang: "en" }} aria-label={t("Rootorial 홈", "Rootorial home")}><RootorialMark className="wordmark-mark" /><span className="wordmark-name">Rootorial</span></Link>
        <div className="chapter-header-actions"><span className="chapter-runtime-status"><span className="status-dot" aria-hidden="true" /> {chapter.runtime}</span><div className="chapter-progress-label"><span>CHAPTER 03</span><div className="mini-progress"><span style={{ width: `${(3 / chapters.length) * 100}%` }} /></div><span>3 / {chapters.length}</span></div><LanguageSwitcher compact /><AuthControls compact /></div>
      </header>
      <div className="article-layout">
        <ChapterToc items={[...tocItems[locale]]} />
        <article className="lesson-article">
          <header className="lesson-hero infrastructure-lesson-hero egress-nat-lesson-hero">
            <p className="eyebrow">{isKo ? "외부로 나간 요청과 돌아오는 응답" : "Following a request and its reply"} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}</p>
            <div className="lesson-number">03</div><h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterStartSlot />
            <p className="lesson-deck">{t(
              "내부 주소로 보낸 요청에 외부 서버가 답할 때, 응답은 어떻게 원래 프로그램까지 돌아올까요? 주소 변환(NAT) 전후의 주소와 포트를 비교하고 연결 기록을 따라갑니다.",
              "When an internal client contacts an external server, how does the reply find its way back? Compare addresses and ports before and after NAT, then follow the connection tracking entry.",
            )}</p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary><ul><li>{t("route lookup, forwarding, source NAT가 어떤 순서로 일어나는지 구분한다.", "Put route lookup, forwarding, and source NAT in the order they happen.")}</li><li>{t("주소가 고정된 egress에는 SNAT, 주소가 바뀌는 egress에는 MASQUERADE를 고른다.", "Choose SNAT for an egress with a fixed address and MASQUERADE for one whose address changes.")}</li><li>{t("conntrack의 original tuple과 reply tuple로 주소가 어떻게 되돌려지는지 설명한다.", "Explain how the address is translated back, using conntrack's original and reply tuples.")}</li><li>{t("asymmetric return과 stale address 사례를 최초 실패 경계에서 진단한다.", "Diagnose asymmetric-return and stale-address incidents at the first condition that fails.")}</li></ul></details>
          </header>
          <ChapterCompassSlot />

          <section className="article-section" id="route-before-nat"><div className="margin-label">01 — ROUTE BEFORE TRANSLATION</div><h2>{t("NAT는 빠진 route나 꺼진 forwarding을 수리하지 않습니다", "NAT does not repair a missing route or disabled forwarding")}</h2><p>{t("kernel은 먼저 목적지에 맞는 route를 찾아 packet이 나갈 interface를 정합니다. 다른 곳으로 전달되는 packet이라면 router namespace의 IP forwarding도 켜져 있어야 합니다. 그런 다음에야 postrouting의 source-NAT rule이, 정해진 egress에서 source 주소만 바꿉니다. route, forwarding, 주소 변환은 서로 대신할 수 없는 세 단계입니다.", "The kernel first selects an output interface from the destination route. A transit packet also requires IP forwarding in the router namespace. Only then does a source-NAT rule in postrouting change the packet's source address on the egress that was selected. Routing, forwarding, and translation are three separate requirements.")}</p><p>{t("nftables는 이 순서를 강제합니다. snat 문은 postrouting(또는 input) chain에서만 받아들여지고, prerouting chain에 넣으려 하면 kernel이 Operation not supported로 거부합니다. 아래 lab에서는 rule의 위치를 직접 고를 수 있게 해 두었습니다. route가 egress를 정하기 전에는 source를 바꿀 근거가 없다는 점을 확인하기 위해서입니다.", "nftables enforces this order. An snat statement is accepted only in a postrouting (or input) chain; the kernel rejects it in a prerouting chain with Operation not supported. The lab below still lets you choose where the rule goes, so that you can see why the source cannot be changed before a route has selected the egress.")}</p><div className="nat-contract-strip"><span>1 · ROUTE LOOKUP</span><span>2 · IP FORWARD</span><span>3 · POSTROUTING NAT</span></div></section>

          <section className="article-section" id="snat-masquerade"><div className="margin-label">02 — ADDRESS LIFETIME CHOOSES THE TARGET</div><h2>{t("고정 주소는 SNAT, 변하는 egress 주소는 MASQUERADE로 표현합니다", "Use SNAT for fixed addresses and masquerade for a changing egress address")}</h2><p>{t("SNAT rule에 적는 주소는 gateway가 실제로 가지고 있고, upstream이 그 주소로 reply를 보낼 수 있는 고정 주소여야 합니다. DHCP처럼 wan0의 주소가 바뀌는 환경에서는 MASQUERADE를 씁니다. MASQUERADE는 flow가 만들어지는 순간 interface가 가진 주소를 골라 씁니다. 이 장은 public 주소가 하나인 gateway만 다룹니다.", "The address named in an SNAT rule must be a fixed address that the gateway owns and that replies from upstream can reach. If the wan0 address changes with DHCP or a temporary lease, masquerade selects the current interface address when the flow is created. This chapter covers only a gateway with a single public address.")}</p><div className="network-invariant-table" role="table" aria-label={t("SNAT와 MASQUERADE 비교", "SNAT and masquerade comparison")}><div role="row"><strong role="cell">SNAT</strong><span role="cell">static 203.0.113.10 · explicit target</span></div><div role="row"><strong role="cell">MASQUERADE</strong><span role="cell">dynamic wan0 lease · derived target</span></div></div></section>

          <section className="article-section" id="conntrack-binding"><div className="margin-label">03 — ONE FLOW, TWO DIRECTIONS</div><h2>{t("첫 packet이 NAT binding을 만들고 후속 packet은 그 state를 재사용합니다", "The first packet creates a NAT binding that later packets reuse")}</h2><p>{t("conntrack은 private 쪽의 original tuple과 public 쪽의 reply tuple을 flow entry 하나에 함께 적어 둡니다. 외부 service가 보는 것은 바뀐 source뿐입니다. reply가 그 public tuple로 돌아오면 kernel은 같은 entry를 찾아 destination을 원래의 private client로 되돌립니다. packet마다 변환을 새로 정하는 것이 아닙니다.", "Conntrack keeps the private original tuple and the public reply tuple together in one flow entry. The external service sees only the translated source. When the reply returns to that public tuple, the same entry restores the destination to the original private client. It does not create an unrelated translation for every packet.")}</p><pre className="network-observation-command">{tuples}</pre><p>{t("Linux는 source port가 비어 있으면 그대로 유지하므로, flow가 하나뿐이라면 실제 translated source는 203.0.113.10:41000이 됩니다. 이 예시는 주소와 port가 모두 바뀔 수 있음을 보이려고 61000으로 다시 배정된 경우를 그렸습니다. 다른 private client가 이미 같은 port를 쓰고 있을 때 이렇게 됩니다.", "Linux keeps the source port when it is free, so with a single flow the real translated source would be 203.0.113.10:41000. This example shows the port remapped to 61000 to make clear that both address and port may change, which is what happens when another private client already uses the same port.")}</p></section>

          <section className="article-section" id="reply-path"><div className="margin-label">04 — STATEFUL RETURN IS A PATH REQUIREMENT</div><h2>{t("reply는 처음 conntrack state를 만든 gateway를 지나야 합니다", "The reply must pass through the gateway that holds the original conntrack state")}</h2><p>{t("나가는 packet은 nat-gw-a에서 주소가 바뀌었는데 reply가 nat-gw-b로 돌아오면, 두 번째 gateway에는 원래 주소를 적어 둔 기록이 없습니다. 그래서 세 가지를 따로 확인합니다. upstream에서 돌아오는 route, reply가 같은 router를 지나는지, private subnet으로 돌아가는 route입니다. packet이 외부 service에 한 방향으로 도착했다고 해서 왕복 연결이 된 것은 아닙니다.", "If the forward packet is translated at nat-gw-a but the reply returns through nat-gw-b, the second gateway lacks the original mapping. Verify the upstream return route, the same stateful router, and the private-subnet return route separately. A packet that arrives at the external service in one direction is not yet a working round trip.")}</p></section>

          <section className="article-section" id="nat-lab"><div className="margin-label">05 — REQUIRED EGRESS FLOW LAB</div><h2>{t("고정 SNAT와 동적 MASQUERADE flow를 모두 조립하세요", "Assemble both static-SNAT and dynamic-masquerade flows")}</h2><p>{t("설정을 바꾸면 이전 실행 결과는 무효가 됩니다. 실행 전에는 topology와 tuple 후보만 보이고, hop마다의 결과와 conntrack 상태는 숨겨져 있습니다. 결과를 먼저 예측한 뒤 request와 reply를 실행해 두 mode를 모두 통과하세요.", "Changing any control invalidates the prior run. Before you run it, you see only the topology and the possible tuples; the result at each hop and the conntrack state stay hidden. Predict the result, run request and reply, and pass both modes.")}</p><NatConntrackLab onCompletionChange={setModeCompletion} /></section>

          <section className="article-section" id="incidents"><div className="margin-label">06 — DEBUG FOUR NAT AND CONNTRACK INCIDENTS</div><h2>{t("넓은 우회책 대신 최초 실패 translation 조건을 수리합니다", "Repair the first failed translation condition instead of adding a broad workaround")}</h2><p>{t("네 가지 결함을 다시 실행합니다. rule이 잘못된 hook에 있는 경우, gateway가 가지지 않은 주소를 쓴 경우, reply가 다른 router로 돌아오는 경우, 바뀌는 주소에 고정 rule을 쓴 경우입니다. private 주소를 upstream에 알리거나, conntrack을 끄거나, 만료된 주소를 다시 고정하는 것은 요구사항을 충족하는 대신 없애 버리는 것이므로 통과하지 않습니다.", "Four faults are run again here: a rule on the wrong hook, an address the gateway does not own, a reply that returns by another router, and a fixed rule on an address that changes. Advertising the private address, disabling conntrack, or repinning an expired address removes the requirement instead of meeting it, and does not pass.")}</p><NatConntrackIncidentLab onCompletionChange={setIncidentsComplete} /></section>

          <section className="article-section" id="real-linux"><div className="margin-label">07 — OPTIONAL REAL KERNEL LAB</div><h2>{t("실제 커널에서 nftables 규칙과 conntrack 항목을 맞춰 봅니다", "Match nftables rules with conntrack entries on a real kernel")}</h2><p>{t("아래 실습은 이 브라우저에서 실제 Linux 커널을 부팅하고, 이 셸을 라우터로 둔 채 client와 위쪽 망을 namespace로 만들어 둡니다. 규칙을 넣기 전과 뒤를 비교하고, 응답이 돌아오는 근거를 conntrack 항목에서 찾으세요. 챕터 완료 조건에는 들어가지 않습니다.", "The lab below boots a real Linux kernel in this browser, makes this shell the router, and builds the client and the upstream network as namespaces. Compare before and after adding the rule, and find in the conntrack entry why replies come back. It is not required for chapter completion.")}</p><div className="linux-kernel-section network-kernel-lab"><RealLinuxTerminal locale={locale} lab={kernelLabs["egress-nat-and-conntrack"]} fallbackHref="#incidents" /></div></section>

          <section className="article-section" id="transfer"><div className="margin-label">08 — TRANSFER TO LEAST-ALLOW POLICY</div><h2>{t("이어지는 route와 NAT 위에 firewall policy를 더합니다", "Add firewall policy on top of working routes and NAT")}</h2><div className="network-transfer-task"><strong>{t("전이 과제", "TRANSFER TASK")}</strong><p>{t("지금의 왕복 flow는 그대로 두고, client가 443으로 나가는 것만 허용하며 router 자신의 listener는 열지 않는다고 합시다. 세 가지를 따로 적으세요. 지나가는 packet을 보는 hook, 이미 맺어진 연결의 reply를 받아들이는 rule, 그 밖의 packet에 적용되는 기본 처리입니다.", "Keep this round-trip flow while allowing only client egress to port 443 without opening a router-local listener. Name three things separately: the hook that sees transit packets, the rule that admits replies of established connections, and what happens to everything else.")}</p></div></section>

          <section className="article-section concept-check" id="check"><div className="margin-label">09 — CONCEPT CHECK</div><EgressNatConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
            <div className="network-completion-checklist" role="status" aria-live="polite"><span className={modeCompletion.snat ? "is-complete" : undefined}>{modeCompletion.snat ? "✓" : "○"} {t("static SNAT mode", "Static SNAT mode")}</span><span className={modeCompletion.masquerade ? "is-complete" : undefined}>{modeCompletion.masquerade ? "✓" : "○"} {t("dynamic MASQUERADE mode", "Dynamic masquerade mode")}</span><span className={incidentsComplete ? "is-complete" : undefined}>{incidentsComplete ? "✓" : "○"} {t("네 egress 사례", "Four egress incidents")}</span><span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("다섯 개념", "Five concepts")}</span></div><CompleteChapter steps={{ lab: Object.values(modeCompletion).every(Boolean), followUp: incidentsComplete, quiz: conceptsMastered }} curriculumSlug={INFRASTRUCTURE_CURRICULUM_SLUG} slug="egress-nat-and-conntrack" canComplete={canComplete} lockedMessage={t("두 NAT mode, 네 사례와 다섯 개념 확인을 모두 완료하세요.", "Complete both NAT modes, four incidents, and all five concept checks.")} />          </section>

          <CitationSection
            citations={[
              {
                title: "TCP/IP Illustrated (Stevens, Fall & Stevens)",
                url: "https://www.oreilly.com/library/view/tcpip-illustrated-volume/9780132808200/",
              },
            ]}
          />

          <noscript>{t("NAT 활동에는 JavaScript가 필요합니다. 위의 tuple lifecycle과 선택 관찰 명령은 계속 읽을 수 있습니다.", "The NAT activities require JavaScript. The tuple lifecycle and optional observation commands remain readable.")}</noscript>
        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#reply-path",
      topic: ["응답 포트를 되돌리는 기록", "return port mappings"],
      example: ["내부 포트 3000이 외부 포트 9100으로 바뀐 연결을 생각하세요. 그 연결의 응답이 9100에 도착하면 저장한 기록에서 원래 포트 3000을 찾습니다.", "Suppose an internal port of 3000 was translated to external port 9100. When the matching reply reaches 9100, the saved mapping identifies the original port 3000."],
    },
    prompt: ["나갈 때 내부 포트가 외부 포트로 6100 → 8200, 6200 → 8100처럼 바뀌었습니다. 두 기록이 유효합니다. 외부 포트 8200으로 온 응답은 어느 내부 포트로 돌아갈까요?", "Outbound translations map internal to external ports as 6100 → 8200 and 6200 → 8100. Both records are active. Which internal port receives the reply addressed to external port 8200?"],
    answer: 6100,
    reasons: [
      ["내부 포트와 외부 포트를 각각 작은 순으로 짝짓는다.", "Pair the internal and external ports in ascending order."],
      ["응답이 도착한 외부 포트의 기록을 거꾸로 읽는다.", "Follow the matching external port record backward."],
    ],
    correct: 1,
    hint: ["8200이 화살표 오른쪽에 있는 기록을 찾으세요.", "Find the record with 8200 on the right of the arrow."],
    explanation: ["6100 → 8200을 거꾸로 따라가면 6100입니다. 포트의 크기 순서는 관계없습니다.", "Following 6100 → 8200 backward gives 6100. Numerical order does not matter."],
  },
  title: ["응답을 어느 포트로 돌려보낼까요?", "Which port receives the restored reply?"],
  prompt: ["나갈 때의 포트 기록은 4100 → 5100, 4200 → 7300입니다. 화살표 왼쪽은 내부 포트, 오른쪽은 외부 포트입니다. 아래 응답을 각각 어느 내부 포트로 돌려보내야 할까요?", "The outgoing port mappings are 4100 → 5100 and 4200 → 7300 (internal → external). Which internal port should receive each reply?"],
  scenarios: [
    { condition: "→ 7300", answer: 4200 },
    { condition: "→ 5100", answer: 4100 },
  ],
  example: {
    question: ["외부로 나갈 때 출발지 포트 3200이 7400으로 바뀌었습니다. 외부 서버가 응답을 보낼 목적지 포트는 무엇일까요?", "The source port changes from 3200 to 7400 on the way out. Which destination port does the external server reply to?"],
    choices: ["3200", "7400"],
    correct: 1,
    hint: ["외부 서버가 본 요청은 변환 전의 요청일까요, 변환 뒤의 요청일까요?", "Does the external server see the request before or after translation?"],
    explanation: ["서버가 본 출발지 포트는 7400입니다. 응답이 변환 장비를 지나 내부로 돌아오면 목적지 포트가 3200으로 복원됩니다.", "The server saw source port 7400. On the way back through the translator, the reply’s destination port is restored to 3200."],
  },
  commonMistake: {
    values: [7300, 5100],
    hint: ["응답 패킷에 찍힌 외부 포트입니다. 이 포트에 대응하는 변환 전 출발지 포트를 찾으세요.", "This is the external port on the reply. Which original source port was translated to that number?"],
  },
  hint: ["항상 같은 수를 빼는 규칙은 없습니다. 응답의 포트를 오른쪽에서 찾아 왼쪽으로 따라가세요.", "There is no fixed offset. Find the reply port on the right and trace the mapping back to the left."],
  explanation: ["응답의 목적지 7300은 원래 출발지 4200으로, 5100은 4100으로 돌아갑니다.", "Reply destination 7300 maps back to the original source port 4200, and 5100 maps back to 4100."],
} satisfies PredictionTask;
