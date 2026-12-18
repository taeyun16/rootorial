import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { LINUX_NETWORKING_CURRICULUM_SLUG, linuxNetworkingChaptersEn, linuxNetworkingChaptersKo } from "../../data/curriculum";
import { canCompleteSubnetsChapter } from "../../features/linux-networking/subnets-neighbors-and-gateways";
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
import { LinuxNetworkingHandoff } from "./LinuxNetworkingHandoff";
import { SubnetConceptCheck } from "./SubnetConceptCheck";
import { SubnetIncidentLab } from "./SubnetIncidentLab";
import { SubnetPathFigure } from "./SubnetPathFigure";
import "./subnets-neighbors-gateways-chapter.css";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "boundary", label: "/24 경계 계산" }, { id: "next-hop", label: "다음 홉과 ARP" },
    { id: "required-figure", label: "필수 경로 실습" }, { id: "incidents", label: "경계별 장애 복구" },
    { id: "real-linux", label: "실제 커널 실습" }, { id: "transfer", label: "라우팅으로 전이" }, { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "boundary", label: "Compute the /24 boundary" }, { id: "next-hop", label: "Next hop and ARP" },
    { id: "required-figure", label: "Required path lab" }, { id: "incidents", label: "Repair boundary failures" },
    { id: "real-linux", label: "Real kernel lab" }, { id: "transfer", label: "Transfer to routing" }, { id: "check", label: "Concept check" },
  ],
} as const;

export function SubnetsNeighborsGatewaysChapter({ learnerCount = 0, continuationAvailable = false }: { learnerCount?: number; continuationAvailable?: boolean }) {
  const { locale } = useLocale();
  const preview = usePublicationPreview();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? linuxNetworkingChaptersKo : linuxNetworkingChaptersEn;
  const chapter = chapters[1];
  const [labComplete, setLabComplete] = useState(false);
  const [incidentsComplete, setIncidentsComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteSubnetsChapter({ labComplete, incidentsComplete, conceptsMastered });
  return (
    <main className="chapter-shell linux-chapter-shell linux-network-foundations-chapter-shell subnet-chapter-shell">
      <header className="chapter-topbar">
        <Link className="wordmark" to="/" search={isKo ? {} : { lang: "en" }} aria-label={t("Rootorial 홈", "Rootorial home")}><RootorialMark className="wordmark-mark" /><span className="wordmark-name">Rootorial</span></Link>
        <div className="chapter-header-actions"><span className="chapter-runtime-status"><span className="status-dot" aria-hidden="true" /> {chapter.runtime}</span><div className="chapter-progress-label"><span>CHAPTER 02</span><div className="mini-progress"><span style={{ width: `${200 / chapters.length}%` }} /></div><span>2 / {chapters.length}</span></div><LanguageSwitcher compact /><AuthControls compact /></div>
      </header>
      <div className="article-layout">
        <ChapterToc items={[...tocItems[locale]]} />
        <article className="lesson-article">
          <header className="lesson-hero linux-lesson-hero linux-network-foundations-hero subnet-lesson-hero">
            <p className="eyebrow">{isKo ? "데이터를 처음 건네는 상대 찾기" : "Choosing the first hop"} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}</p>
            <div className="lesson-number">02</div><h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterStartSlot />
            <p className="lesson-deck">{isKo ? <>주소가 있다고 곧바로 목적지 MAC을 아는 것은 아닙니다. 먼저 <em>같은 링크인지</em> 확인하고, 그 결과로 <em>ARP할 다음 홉</em>을 선택해야 합니다.</> : <>An address does not immediately reveal the destination MAC. First decide <em>whether the destination is on-link</em>, then select <em>the next hop to resolve with ARP</em>.</>}</p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary><ul>
              <li>{t("IPv4 주소와 /24에서 네트워크 경계를 계산할 수 있다.", "Derive a network boundary from an IPv4 address and /24 prefix.")}</li>
              <li>{t("같은 링크 목적지와 원격 목적지의 다음 홉을 구분할 수 있다.", "Distinguish the next hop for on-link and remote destinations.")}</li>
              <li>{t("Ethernet 목적지와 IP 목적지가 서로 다를 수 있음을 설명할 수 있다.", "Explain why Ethernet and IP destinations can differ.")}</li>
              <li>{t("프리픽스·이웃·기본 경로·게이트웨이 장애를 최소 변경으로 복구할 수 있다.", "Repair prefix, neighbor, default-route, and gateway faults with the smallest change.")}</li>
            </ul></details>
          </header>
          <ChapterCompassSlot />

          <section className="article-section" id="boundary"><div className="margin-label">01 — PREFIX DEFINES THE LOCAL LINK</div><h2>{t("10.20.0.2/24에서 /24는 로컬 링크의 주소 경계를 만듭니다", "In 10.20.0.2/24, /24 defines the local-link address boundary")}</h2><p>{t("이 장은 1장에서 다룬 상태, 곧 인터페이스가 UP이고 IPv4 주소와 프리픽스가 붙어 있는 호스트에서 시작합니다.", "This chapter starts from the state chapter 1 built: a host whose interface is up and carries an IPv4 address with a prefix.")}</p><p>{isKo ? <><code>/24</code>는 앞 24비트를 네트워크 영역으로 사용합니다. 따라서 네트워크는 <code>10.20.0.0/24</code>이고 <code>10.20.0.44</code>는 같은 링크, <code>203.0.113.20</code>은 링크 밖입니다. 이 판단은 아직 ARP나 TCP를 실행하지 않습니다.</> : <><code>/24</code> uses the first 24 bits as the network portion. The derived network is <code>10.20.0.0/24</code>, so <code>10.20.0.44</code> is on-link and <code>203.0.113.20</code> is not. This decision runs before ARP or TCP.</>}</p>
            <p>{isKo ? <>/24에서는 두 주소의 앞 24비트만 비교합니다. 점으로 구분한 네 숫자 중 앞의 세 숫자가 각각 8비트씩을 차지하므로, 이 세 숫자만 보면 됩니다. <code>10.20.0.2</code>와 <code>10.20.0.44</code>는 둘 다 <code>10.20.0</code>이 남으므로 같은 링크이고, <code>203.0.113.20</code>은 <code>203.0.113</code>이 남으므로 다른 네트워크입니다. 호스트는 자기 주소와 프리픽스로 직접 연결된 네트워크의 범위를 정합니다. 주소를 붙이는 순간 커널이 <code>10.20.0.0/24 dev eth0</code> 연결 경로를 만들고, 이후 "같은 링크인가"라는 질문에는 이 경로가 답합니다.</> : <>The check itself is simple: keep the first 24 bits of each address, which for <code>/24</code> means the first three octets, and compare them. <code>10.20.0.2</code> and <code>10.20.0.44</code> both keep <code>10.20.0</code>, so they share a link; <code>203.0.113.20</code> keeps <code>203.0.113</code>, so it does not. The host makes this decision from its own address and prefix alone. When the address is added, the kernel installs the connected route <code>10.20.0.0/24 dev eth0</code>, and that route is what later answers the question "is this destination on-link?"</>}</p>
            <p>{isKo ? <>프리픽스가 8의 배수가 아니면 옥텟 하나가 중간에서 나뉩니다. <code>/26</code>이라면 마지막 옥텟의 위쪽 2비트까지가 네트워크 영역입니다. <code>10.20.0.44</code>(<code>00101100</code>)는 <code>00</code>이 남아 <code>10.20.0.0/26</code>에 속하고, <code>10.20.0.200</code>(<code>11001000</code>)은 <code>11</code>이 남아 <code>10.20.0.192/26</code>에 속합니다. 앞의 세 옥텟이 같아도 서로 다른 링크입니다.</> : <>A prefix that is not a multiple of 8 splits one octet. With <code>/26</code>, the top two bits of the last octet still belong to the network portion. <code>10.20.0.44</code> (<code>00101100</code>) keeps <code>00</code> and belongs to <code>10.20.0.0/26</code>, while <code>10.20.0.200</code> (<code>11001000</code>) keeps <code>11</code> and belongs to <code>10.20.0.192/26</code>. The first three octets match, yet the two addresses are on different links.</>}</p></section>

          <section className="article-section" id="next-hop"><div className="margin-label">02 — ROUTE DECISION BEFORE NEIGHBOR RESOLUTION</div><h2>{t("ARP는 최종 IP 목적지가 아니라 같은 링크의 다음 홉을 해석합니다", "ARP resolves the on-link next hop, not necessarily the final IP destination")}</h2><p>{t("같은 링크라면 목적지 자체가 다음 홉입니다. 원격 목적지라면 기본 경로가 10.20.0.1을 다음 홉으로 선택합니다. 그래서 원격 프레임의 Ethernet 목적지는 게이트웨이 MAC이지만 IP 목적지는 203.0.113.20으로 유지됩니다.", "For an on-link destination, the destination itself is the next hop. For a remote destination, the default route selects 10.20.0.1. The remote frame therefore targets the gateway MAC while the IP destination remains 203.0.113.20.")}</p><p>{t("MAC이 필요한 이유는 Ethernet이 프레임을 MAC 주소로 전달하기 때문입니다. IP 헤더는 프레임이 도착한 뒤에야 읽힙니다. ARP는 \"10.20.0.1을 가진 장치는 누구인가\"를 같은 링크 전체에 묻는 broadcast이고, broadcast는 라우터를 넘지 못합니다. 그래서 호스트가 알아낼 수 있는 MAC은 자기 링크에 있는 주소의 것뿐입니다. 받은 답은 이웃 표(ip neigh)에 저장되어 다음 패킷부터는 다시 묻지 않습니다. 경로가 맞아도 이웃 표의 MAC이 오래되었거나 틀리면 전달이 실패하는 까닭도 여기에 있습니다. 프레임이 그 IP에 더는 응답하지 않는 MAC으로 나가기 때문입니다.", "The host needs a MAC because Ethernet delivers frames by MAC address; the IP header is read only after the frame has arrived. ARP is a broadcast that asks every device on the local link \"who has 10.20.0.1?\", and broadcasts do not cross routers. A host can therefore learn MAC addresses only for IP addresses on its own link. The answer is stored in the neighbor table (ip neigh), so later packets do not ask again. This is also why a stale or wrong neighbor entry breaks delivery even when the route is correct: the frame goes to a MAC that no longer answers for that IP.")}</p><div className="concept-callout misconception-callout"><span className="callout-mark">!</span><div><strong>{t("원격 IP의 MAC을 ARP하지 않습니다", "Do not ARP for a remote IP's MAC")}</strong><p>{t("Ethernet 프레임은 링크마다 새로 만들어집니다. 현재 호스트는 현재 링크에서 도달 가능한 다음 홉의 MAC만 필요합니다.", "Ethernet frames are rebuilt on each link. This host only needs the MAC of the next hop reachable on its current link.")}</p></div></div></section>

          <section className="article-section" id="required-figure"><h2 className="sr-only">{t("같은 링크와 원격 목적지를 한 그림에서 실행하세요", "Send to an on-link and a remote destination in one figure")}</h2><SubnetPathFigure onMasteryChange={setLabComplete} /></section>

          <section className="article-section" id="incidents"><div className="margin-label">04 — REPAIR THE BROKEN BOUNDARY</div><h2>{t("비슷한 도달 실패를 서로 다른 증거로 분리하세요", "Separate similar reachability failures with different evidence")}</h2><p>{t("사례마다 한 경계만 고장 납니다. 전체 초기화 대신 증거와 일치하는 최소 복구를 실행하세요.", "Each incident breaks one thing. Apply the smallest repair that the observation supports instead of resetting everything.")}</p><SubnetIncidentLab onCompletionChange={setIncidentsComplete} /></section>

          <section className="article-section" id="real-linux"><div className="margin-label">05 — OPTIONAL REAL KERNEL LAB</div><h2>{t("실제 커널에서도 같은 결정 순서를 확인하세요", "Check the same decision order on a real kernel")}</h2><p>{t("아래 실습은 이 브라우저에서 실제 Linux 커널을 부팅하고 위 그림의 네트워크를 그대로 만들어 둡니다. 인터페이스 주소, 선택된 경로, 이웃 표를 차례로 읽고 각각이 직접 증명하는 것을 비교하세요. 챕터 완료 조건에는 들어가지 않습니다.", "The lab below boots a real Linux kernel in this browser and builds the network from the figure above. Read the interface address, the selected route, and the neighbor table in turn, and compare what each directly proves. It is not required for chapter completion.")}</p><div className="linux-kernel-section network-kernel-lab"><RealLinuxTerminal locale={locale} lab={kernelLabs["subnets-neighbors-and-gateways"]} fallbackHref="#incidents" /></div></section>

          <section className="article-section" id="transfer"><div className="margin-label">06 — TRANSFER TO ROUTING AND INFRASTRUCTURE</div><h2>{t("다음에는 여러 경로 중 가장 구체적인 경로를 고릅니다", "Next, choose the most specific route among several candidates")}</h2><p>{t("이번 장은 연결된 /24와 기본 경로 하나만 사용했습니다. 다음 장에서는 여러 프리픽스와 metric을 비교하고 router를 지나는 packet path를 추적합니다.", "This chapter used one connected /24 and one default route. The next chapter compares multiple prefixes and metrics, then traces the packet path across a router.")}</p><LinuxNetworkingHandoff targetChapter="veth-bridges-and-routing" preview={preview} continuationAvailable={continuationAvailable} /></section>

          <section className="article-section concept-check" id="check"><div className="margin-label">07 — CONCEPT CHECK</div><SubnetConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
            <div className="network-view-completion-checklist" role="status" aria-live="polite"><span className={labComplete ? "is-complete" : undefined}>{labComplete ? "✓" : "○"} {t("여섯 단계 관찰과 경로 비교", "Six path states and a route comparison")}</span><span className={incidentsComplete ? "is-complete" : undefined}>{incidentsComplete ? "✓" : "○"} {t("네 가지 장애 복구", "Four incident repairs")}</span><span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("다섯 개념 확인", "Five concept checks")}</span></div><CompleteChapter steps={{ lab: labComplete, followUp: incidentsComplete, quiz: conceptsMastered }} curriculumSlug={LINUX_NETWORKING_CURRICULUM_SLUG} slug="subnets-neighbors-and-gateways" canComplete={canComplete} lockedMessage={t("여섯 단계 관찰과 경로 비교, 네 가지 장애 복구와 다섯 개념 확인을 완료하세요.", "Complete all six path states, the route comparison, four incident repairs, and five concept checks.")} />          </section>

          <CitationSection
            citations={[
              {
                title: "TCP/IP Illustrated (Stevens, Fall & Stevens)",
                url: "https://www.oreilly.com/library/view/tcpip-illustrated-volume/9780132808200/",
              },
            ]}
          />

        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#boundary",
      topic: ["주소 범위와 다음 홉", "address ranges and next hops"],
      example: ["10.1.2.9/25에서 같은 링크의 마지막 숫자는 0~127입니다. 10.1.2.40에는 직접 보내고, 10.1.2.200에는 기본 게이트웨이를 거쳐 보냅니다. 이 예에는 두 경로만 있습니다.", "With 10.1.2.9/25 the on-link interval ends at 127. Send directly to 10.1.2.40 and through the default gateway for 10.1.2.200. These are the only two routes in this example."],
    },
    prompt: ["내 주소는 192.0.2.150/25입니다. 같은 링크의 주소는 마지막 숫자가 128~255 범위에 있고 기본 게이트웨이는 192.0.2.129입니다. 이 두 경로만 있고 이웃 표가 비어 있습니다. 192.0.2.70으로 보낼 때 ARP로 찾을 IPv4 주소는 무엇인가요?", "Your host is 192.0.2.150/25. Its link covers last octets 128 through 255. The default gateway is 192.0.2.129. There are only these two routes and the neighbor table is empty. Which IPv4 address does ARP query for a packet to 192.0.2.70?"],
    answer: "192.0.2.129",
    reasons: [
      ["목적지가 주어진 /25 범위 밖이라 게이트웨이에 묻는다.", "The destination falls outside this /25, so query the gateway."],
      ["앞 세 숫자가 같으므로 목적지에 직접 묻는다.", "The first three numbers match, so query the destination directly."],
    ],
    correct: 0,
    hint: ["이번에는 /25입니다. 마지막 숫자 70이 주어진 범위에 들어가나요?", "This time the prefix is /25. Does 70 fall in the given interval?"],
    explanation: ["목적지의 마지막 숫자 70은 128보다 작습니다. 패킷은 192.0.2.70으로 가지만 첫 프레임을 받을 장치는 192.0.2.129입니다.", "70 is below 128. The packet still targets 192.0.2.70, but the first frame goes to 192.0.2.129."],
  },
  title: ["ARP로 누구의 주소를 물을까요?", "Whose address does ARP look up?"],
  prompt: ["내 주소는 10.0.0.5/24, 기본 게이트웨이는 10.0.0.1입니다. 이 두 경로만 있고 이웃 표가 비었습니다. 각 목적지로 보낼 때 ARP로 찾을 IPv4 주소를 적으세요.", "The host is 10.0.0.5/24 with default gateway 10.0.0.1. There are only connected and default routes. With an empty neighbor table, which IPv4 address does ARP query for each destination?"],
  format: "ipv4",
  scenarios: [
    { condition: "10.0.0.42", answer: "10.0.0.42" },
    { condition: "10.0.1.42", answer: "10.0.0.1" },
  ],
  example: {
    question: ["내 주소는 192.0.2.5/24입니다. 같은 /24에 속하는 이웃은 누구일까요?", "Your address is 192.0.2.5/24. Which neighbor is in the same /24?"],
    choices: ["192.0.2.80", "192.0.3.5"],
    correct: 0,
    hint: ["마지막 숫자가 같아도 세 번째 숫자가 다릅니다. /24가 고정하는 부분은 어디까지일까요?", "The last number matches but the third differs. Which part does /24 fix?"],
    explanation: ["/24에서는 앞 세 숫자가 같습니다. 같은 망이면 직접 보낼 수 있고 다른 망이면 다음 홉을 찾습니다.", "A /24 fixes the first three numbers. For a local neighbor, send directly. For a remote destination, find the gateway."],
  },
  commonMistake: {
    values: ["10.0.0.1", "10.0.1.42"],
    hint: ["목적지와 게이트웨이 중 어느 주소에 물을지 다시 보세요. 내 주소와 앞 세 숫자가 같은 목적지에는 라우터가 필요한가요?", "Choose between the destination and the gateway. With this /24, do you need a router when the first three numbers match your own?"],
  },
  hint: ["같은 링크에서 프레임을 가장 먼저 받을 장치를 찾으세요.", "Find the first device that will receive the frame on this link."],
  explanation: ["A는 같은 /24 안에 있어 목적지에 직접 묻습니다. B는 다른 망이므로 다음 홉인 게이트웨이의 주소를 묻습니다.", "A is on the same /24, so ARP targets the destination directly. B is remote, so ARP targets the gateway."],
} satisfies PredictionTask;
