import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { LINUX_CURRICULUM_SLUG, linuxChaptersEn, linuxChaptersKo } from "../../data/curriculum";
import { useLocale } from "../../features/localization/localization";
import { canCompleteNetworkingChapter } from "../../features/linux-runtime/networking-from-a-packet";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { LinuxNetworkIncidentLab } from "./LinuxNetworkIncidentLab";
import { LinuxNetworkingConceptCheck } from "./LinuxNetworkingConceptCheck";
import { LinuxPacketJourneyLab } from "./LinuxPacketJourneyLab";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "socket-boundary", label: "fd에서 kernel socket으로" },
    { id: "routing", label: "route와 next hop" },
    { id: "transport", label: "TCP byte stream" },
    { id: "delivery", label: "listener에서 recv까지" },
    { id: "network-lab", label: "필수 패킷 여정 실습" },
    { id: "incidents", label: "네트워크 사례 진단" },
    { id: "real-linux", label: "실제 Linux 관찰" },
    { id: "transfer", label: "작은 Linux로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "socket-boundary", label: "From fd to kernel socket" },
    { id: "routing", label: "Routes and next hops" },
    { id: "transport", label: "TCP byte stream" },
    { id: "delivery", label: "From listener to recv" },
    { id: "network-lab", label: "Required packet journey lab" },
    { id: "incidents", label: "Diagnose network incidents" },
    { id: "real-linux", label: "Observe real Linux" },
    { id: "transfer", label: "Transfer to tiny Linux" },
    { id: "check", label: "Concept check" },
  ],
} as const;

export function LinuxNetworkingChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? linuxChaptersKo : linuxChaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "networking-from-a-packet");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [journeyComplete, setJourneyComplete] = useState(false);
  const [incidentsComplete, setIncidentsComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteNetworkingChapter({ packetLabComplete: journeyComplete, incidentsComplete, conceptsMastered });

  return (
    <main className="chapter-shell linux-chapter-shell linux-networking-chapter-shell">
      <header className="chapter-topbar">
        <Link className="wordmark" to="/" search={isKo ? {} : { lang: "en" }} aria-label={t("Rootorial 홈", "Rootorial home")}>
          <RootorialMark className="wordmark-mark" /><span className="wordmark-name">Rootorial</span>
        </Link>
        <div className="chapter-header-actions">
          <span className="chapter-runtime-status"><span className="status-dot" aria-hidden="true" /> {chapter.runtime}</span>
          <div className="chapter-progress-label"><span>CHAPTER {String(chapterNumber).padStart(2, "0")}</span><div className="mini-progress"><span style={{ width: `${(chapterNumber / chapters.length) * 100}%` }} /></div><span>{chapterNumber} / {chapters.length}</span></div>
          <LanguageSwitcher compact /><AuthControls compact />
        </div>
      </header>

      <div className="article-layout">
        <ChapterToc items={[...tocItems[locale]]} />
        <article className="lesson-article">
          <header className="lesson-hero linux-lesson-hero linux-networking-hero">
            <p className="eyebrow">{isKo ? "보낸 데이터가 상대 앱에 닿기까지" : "Following data to the receiving app"} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}</p>
            <div className="lesson-number">07</div><h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterStartSlot />
            <p className="lesson-deck">{t(
              "한 프로그램이 파일에서 읽은 바이트를 보냈습니다. 상대 프로그램이 읽었다고 말하려면 어디까지 확인해야 할까요? 소켓에 쓴 데이터가 경로를 따라 상대의 수신 대기열에 도착하고 프로그램으로 넘어가는 과정을 살펴봅니다.",
              "A program sends bytes it read from a file. What proves the other program read them? Follow a write through a socket, along the network path, into the receive queue and finally to the receiving process.",
            )}</p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary><ul>
              <li>{t("프로세스 안에서만 쓰는 fd, kernel의 socket, 양쪽 endpoint를 구분하고, fd 번호가 packet header에 실리지 않는 이유를 설명할 수 있다.", "Distinguish a process-local fd from a kernel socket and its local and remote endpoints, explaining why an fd number never appears in a packet header.")}</li>
              <li>{t("목적지 IPv4에 가장 긴 prefix 규칙(longest-prefix match)을 적용해, 나가는 interface와 next hop(직접 또는 gateway)을 구할 수 있다.", "Apply longest-prefix matching to a destination IPv4 address and compute the egress interface and direct or gateway next hop.")}</li>
              <li>{t("MTU에서 TCP MSS를 계산하고 3,000바이트를 sequence 범위로 나눈 뒤, 중간이 빠졌을 때 누적 ACK와 재전송이 어떻게 되는지 따라갈 수 있다.", "Derive TCP MSS from an MTU, split 3,000 bytes into sequence ranges, and trace cumulative acknowledgements and retransmission across a loss gap.")}</li>
              <li>{t("listener fd는 LISTEN 상태로 남고 accept가 연결마다 새 fd를 만든다는 것을 4-tuple로 확인할 수 있다.", "Use the four-tuple to show that the listener fd stays in LISTEN while accept creates a new fd for each connection.")}</li>
              <li>{t("send의 반환, 상대 TCP의 ACK, 상대 receive queue, application의 recv가 각각 어디까지 전달됐다는 뜻인지 나눠 진단할 수 있다.", "Tell what each of these says about delivery: send returning, the peer TCP's ACK, the remote receive queue, and the application's recv.")}</li>
            </ul></details>
          </header>
          <ChapterCompassSlot />

          <section className="article-section" id="socket-boundary">
            <div className="margin-label">01 — PROCESS FD → KERNEL SOCKET</div>
            <h2>{t("fd 4는 wire 주소가 아니라 프로세스 안의 참조입니다", "File descriptor 4 is a process-local reference, not an address on the wire")}</h2>
            <p>{t("socket()은 지금 프로세스의 fd table에 작은 정수 하나를 만들고, 그 번호가 kernel 안의 socket 객체를 가리키게 합니다. connect()가 끝나면 socket은 protocol과 자기 쪽 10.0.0.10:49152, 상대 쪽 203.0.113.20:443을 기억합니다. TCP header에는 두 port가, IP header에는 두 IP가 들어가지만 PID와 fd 4는 들어가지 않습니다.", "socket() creates a small integer in the current process's fd table that references a kernel socket object. After connect(), the socket remembers its protocol, local 10.0.0.10:49152, and remote 203.0.113.20:443. The TCP header carries the two ports and the IP header carries the two IPs, but neither PID nor fd 4 travels on the wire.")}</p>
            <div className="network-boundary-strip" role="group" aria-label={t("프로세스 fd에서 frame까지의 단계", "From a process fd to a frame")}><span><small>{t("프로세스", "PROCESS")}</small><strong>fd 4</strong></span><span aria-hidden="true">→</span><span><small>{t("커널", "KERNEL")}</small><strong>TCP socket · 4-tuple</strong></span><span aria-hidden="true">→</span><span><small>{t("전송", "WIRE")}</small><strong>TCP/IP/Ethernet</strong></span></div>
            <div className="concept-callout network-prerequisite"><span className="callout-mark">↩</span><div><strong>{t("선행 개념", "Prerequisites")}</strong><p>{t("프로세스의 fd table과, read/write가 user buffer를 거쳐 바이트를 옮긴다는 것만 기억하면 충분합니다. 이번 장은 hostname을 IPv4로 바꾸는 고정된 대응표와 Ethernet/ARP 예시를 씁니다. 실제 DNS packet 교환, IPv6, NAT, firewall, TLS, congestion control은 필수 범위 밖입니다.", "You need to remember the process's fd table and that read and write copy bytes through a user buffer. This chapter uses a fixed hostname-to-IPv4 resolver mapping and Ethernet/ARP example. Real DNS packet exchange, IPv6, NAT, firewalls, TLS, and congestion control are outside the required model.")}</p><PreviousChapterLink /></div></div>
          </section>

          <section className="article-section" id="routing">
            <div className="margin-label">02 — DESTINATION → ROUTE → NEXT HOP</div>
            <h2>{t("route는 port가 아니라 목적지 IP의 가장 긴 prefix로 고릅니다", "A route follows the longest destination-IP prefix, not a port")}</h2>
            <p>{t("10.0.0.0/24와 0.0.0.0/0이 둘 다 맞으면 /24가 더 구체적이므로 /24가 뽑힙니다. prefix 길이가 같으면 이 예시는 metric이 낮은 쪽을, metric까지 같으면 먼저 적힌 쪽을 고릅니다. 같은 subnet의 목적지는 목적지 자신이 next hop이지만, 203.0.113.20처럼 다른 link에 있는 목적지는 default gateway 10.0.0.1이 next hop입니다. 이때 Ethernet 목적지는 gateway의 MAC이고, IP 목적지는 여전히 원격 서버입니다.", "When both 10.0.0.0/24 and 0.0.0.0/0 match, /24 wins because it is more specific. For equal prefix lengths, this example chooses the lower metric, then declaration order when metrics also tie. An on-link destination is its own next hop; an off-link destination such as 203.0.113.20 uses default gateway 10.0.0.1. The Ethernet destination is then the gateway MAC while the IP destination remains the remote server.")}</p>
            <div className="network-route-figure" role="group" aria-label={t("직접 경로와 gateway 경로 비교", "Comparison of direct and gateway routes")}><article><span>{t("같은 link", "ON LINK")}</span><strong>10.0.0.42</strong><p>ARP 10.0.0.42 → {t("peer MAC", "peer MAC")}</p></article><article><span>{t("원격 link", "OFF LINK")}</span><strong>203.0.113.20</strong><p>default via 10.0.0.1 → {t("gateway MAC", "gateway MAC")}</p></article><article><span>{t("end-to-end", "END TO END")}</span><strong>IP dst 203.0.113.20</strong><p>{t("router가 link header를 새로 만들고 TTL과 IPv4 checksum을 고침", "Router rebuilds the link header and updates TTL and the IPv4 checksum")}</p></article></div>
            <details className="network-prediction-answer"><summary>{t("예측: gateway를 거치면 IP 목적지도 10.0.0.1로 바뀔까요?", "Predict: does the IP destination change to 10.0.0.1 when using a gateway?")}</summary><p>{t("아닙니다. NAT가 없는 이 예시에서 route가 정하는 것은 다음 link로 보낼 frame의 목적지(gateway)입니다. IP 목적지는 203.0.113.20 그대로이고, router는 TTL을 하나 줄인 뒤 새 frame에 담아 보냅니다.", "No. In this no-NAT example, routing selects the gateway as the frame target on the next link. The IP destination stays 203.0.113.20, and the router forwards it in a new frame after decrementing TTL.")}</p></details>
          </section>

          <section className="article-section" id="transport">
            <div className="margin-label">03 — TCP SEQUENCE · GAP · CUMULATIVE ACK</div>
            <h2>{t("TCP는 packet 개수가 아니라 다음에 필요한 byte를 ACK합니다", "TCP acknowledges the next required byte, not a packet count")}</h2>
            <p>{t("client ISN 1000의 SYN은 sequence 하나를 소비하므로 첫 data는 1001에서 시작합니다. IPv4·TCP option이 없는 이 예시에서 MTU 1500에서 IPv4 20바이트와 TCP 20바이트를 빼면 MSS는 1460입니다. 따라서 3,000바이트는 [1001,2461), [2461,3921), [3921,4001) 세 범위가 됩니다.", "A SYN with client ISN 1000 consumes one sequence number, so data begins at 1001. In this example with no IPv4 or TCP options, subtracting 20-byte IPv4 and TCP headers from MTU 1500 yields MSS 1460. The 3,000 bytes therefore occupy [1001,2461), [2461,3921), and [3921,4001).")}</p>
            <ol className="network-ack-pipeline"><li><span>01</span><strong>ACK 2461</strong><p>{t("첫 범위가 연속으로 도착했습니다.", "The first contiguous range arrived.")}</p></li><li><span>02</span><strong>ACK 2461</strong><p>{t("두 번째는 유실되고 세 번째만 먼저 도착해 gap을 건너뛰지 않습니다.", "The second range was lost; an early third range cannot skip the gap.")}</p></li><li><span>03</span><strong>RTO · seq 2461</strong><p>{t("같은 byte 범위를 새 sequence가 아니라 그대로 재전송합니다.", "Retransmit the same byte range, not a newly numbered one.")}</p></li><li><span>04</span><strong>ACK 4001</strong><p>{t("gap이 채워져 buffer의 연속 범위까지 한 번에 누적 확인합니다.", "Filling the gap cumulatively acknowledges the buffered contiguous range too.")}</p></li></ol>
            <p>{t("여기서 두 번째 구간은 미리 정한 RTO가 지나서 다시 보냅니다. 뒤따르는 duplicate ACK가 모자라므로 fast retransmit이라고 부르지 않습니다. 이 모델은 TCP segmentation만 다루고 IP fragmentation은 만들지 않습니다.", "The second range is recovered by an explicit fixed RTO. Too few duplicate acknowledgements follow for this to be fast retransmit. The model performs TCP segmentation only and does not create IP fragmentation.")}</p>
          </section>

          <section className="article-section" id="delivery">
            <div className="margin-label">04 — LISTEN → ACCEPTED FD → RECV</div>
            <h2>{t("연결된 것과 application에 전달된 것은 서로 다른 흔적을 남깁니다", "A connection and delivery to the application leave different traces")}</h2>
            <p>{t("서버의 0.0.0.0:443 listener는 모든 local address(wildcard)로 들어온 SYN을 받아 갈라 줍니다. 이 blocking connect 예시에서 handshake가 끝나도 listener fd 3은 LISTEN에 남고, accept는 연결된 socket인 fd 5를 돌려줍니다. send(3000)가 3000을 반환하면 내 쪽 send queue가 모든 바이트를 받았다는 뜻이고, 상대의 ACK는 상대 TCP가 바이트를 받았다는 뜻입니다. 상대 application이 바이트를 받았다고 말할 수 있는 것은 fd 5에서 recv가 그 바이트를 꺼낸 뒤이며, 그것도 처리를 끝냈다는 뜻은 아닙니다. 실제 nonblocking connect는 EINPROGRESS를, send는 일부 바이트 수만 반환할 수 있습니다.", "The server's 0.0.0.0:443 listener demultiplexes the SYN through a wildcard local address. In this blocking-connect example, listener fd 3 remains in LISTEN after the handshake and accept returns connected fd 5. When this example's send(3000) returns 3000, the local send queue accepted every byte; a peer ACK means remote TCP accepted them. You know the remote application has the bytes only after recv takes them from fd 5, and even that does not prove the application has finished processing them. A real nonblocking connect may return EINPROGRESS, and send may return a partial byte count.")}</p>
            <div className="network-delivery-strip" role="group" aria-label={t("전달의 네 단계", "Four stages of delivery")}><span><small>client</small><strong>send returned</strong></span><span aria-hidden="true">→</span><span><small>server TCP</small><strong>ACK 4001</strong></span><span aria-hidden="true">→</span><span><small>kernel</small><strong>receive queue 3000 B</strong></span><span aria-hidden="true">→</span><span><small>PID 91</small><strong>recv 3000 B</strong></span></div>
          </section>

          <div id="network-lab" className="lab-entry"><LinuxPacketJourneyLab onCompletionChange={setJourneyComplete} /></div>
          <section className="article-section" id="incidents"><div className="margin-label">06 — DEBUG NETWORK INCIDENTS</div><h2>{t("ping 하나를 믿지 말고 실패한 단계를 상태로 바로잡습니다", "Fix the failed stage by its state instead of trusting one ping")}</h2><p>{t("다음 활동은 네 가지를 확인합니다: 가장 구체적인 route, gateway를 거치는 frame의 주소, 누적 ACK에서 빠진 구간, listener와 application 전달의 차이. 정해진 답을 고르는 것이 아니라 같은 route·TCP 모델로 입력을 다시 계산하므로, 일부 값만 맞춰서는 통과하지 않습니다.", "The next activity checks four things: the most specific route, the addresses on a frame sent through a gateway, a gap under cumulative ACKs, and the difference between a listener and delivery to the application. Each submission is recomputed with the same route and TCP model, so partial answers cannot pass.")}</p><LinuxNetworkIncidentLab onCompletionChange={setIncidentsComplete} /></section>

          <section className="article-section" id="real-linux"><div className="margin-label">07 — OPTIONAL REAL LINUX OBSERVATION</div><h2>{t("실제 명령으로 모델이 말하는 것을 관찰합니다. 챕터 완료와는 상관없습니다", "Observe what the model describes with real commands; this does not affect completion")}</h2><p>{t("Linux를 쓸 수 있다면 아래의 읽기 전용 명령으로 interface, 고른 route, neighbor, TCP socket 상태를 견줘 보세요. 203.0.113.20은 문서용 예시입니다. 일치하는 경로가 없으면 Network unreachable이 정상입니다. ss -l은 리스너만 표시하며 -p의 프로세스 정보는 권한에 따라 생략됩니다. 출력에 나오는 이름과 필요한 권한은 배포판, namespace, kernel에 따라 다릅니다. 이 챕터를 마치는 데는 shell, VM, root 권한, 외부 네트워크가 필요하지 않습니다.", "If you have a Linux machine, compare interfaces, a chosen route, neighbors, and TCP socket state with these read-only commands. 203.0.113.20 is a documentation address. Network unreachable is expected without a matching route. The -l flag lists listeners only and -p may omit process details without permission. Completing this chapter needs no shell, VM, root access, or external network.")}</p><pre className="network-observation-command" aria-label={t("선택 Linux 네트워크 관찰 명령", "Optional Linux networking observation commands")}>{"ip address show\nip route get 203.0.113.20\nip neigh show\nss -tnlp"}</pre></section>

          <section className="article-section" id="transfer"><div className="margin-label">08 — TRANSFER TO TINY LINUX</div><h2>{t("마지막 장에서는 이 경로를 직접 부팅한 시스템에 조립합니다", "The final chapter assembles this path into a system you boot")}</h2><div className="network-transfer-task"><strong>{t("전이 과제", "TRANSFER TASK")}</strong><p>{t("eth0은 있지만 down이고 address도 default route도 없는 작은 Linux에서, 다음 상태를 순서대로 조립하세요: driver와 interface가 있음 → PID 1이 link up, 10.0.0.20/24 address, default via 10.0.0.1을 설정 → reportd 시작 → 0.0.0.0:8080에 bind/listen → accept → report 파일 read → 연결된 fd로 send. 드라이버 정보는 지원 장치에서 ethtool -i로, 링크와 주소는 ip address로, route는 ip route get으로, listener는 ss -lnt로, TCP 연결 상태는 ss -tn으로, accept 완료와 파일 읽기, send는 reportd의 이벤트 기록으로 확인하세요.", "On a tiny Linux system where eth0 exists but is down and has no address or default route, assemble these states in order: driver/interface exists → PID 1 configures link up, address 10.0.0.20/24, and default via 10.0.0.1 → start reportd → bind/listen on 0.0.0.0:8080 → accept → read the report file → send through the connected fd. Use ethtool -i for driver details where supported, ip address for link and addresses, ip route get for routing and ss -lnt for listeners. Check TCP state with ss -tn and confirm accept, read and send in the reportd event log.")}</p></div></section>

          <section className="article-section concept-check" id="check"><div className="margin-label">09 — CONCEPT CHECK</div><LinuxNetworkingConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
            <div className="network-completion-checklist" role="status" aria-live="polite"><span className={journeyComplete ? "is-complete" : undefined}>{journeyComplete ? "✓" : "○"} {t("필수 패킷 여정 실습", "Required packet journey lab")}</span><span className={incidentsComplete ? "is-complete" : undefined}>{incidentsComplete ? "✓" : "○"} {t("네트워크 사례 진단", "Network incident diagnosis")}</span><span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("개념 확인", "Concept check")}</span></div><CompleteChapter steps={{ lab: journeyComplete, followUp: incidentsComplete, quiz: conceptsMastered }} curriculumSlug={LINUX_CURRICULUM_SLUG} slug="networking-from-a-packet" canComplete={canComplete} lockedMessage={t("필수 패킷 여정, 사례 진단과 다섯 개념 확인을 모두 완료하세요.", "Complete the required packet journey, incident diagnosis, and all five concept checks.")} />          </section>

          <CitationSection
            citations={[
              {
                title: "Operating Systems: Three Easy Pieces (OSTEP)",
                url: "https://pages.cs.wisc.edu/~remzi/OSTEP/",
              },
              {
                title: "TCP/IP Illustrated (Stevens, Fall & Stevens)",
                url: "https://www.oreilly.com/library/view/tcpip-illustrated-volume/9780132808200/",
              },
              {
                title: "Beej's Guide to Network Programming",
                url: "https://beej.us/guide/bgnet/",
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
      href: "#socket-boundary",
      topic: ["연결별 파일 번호", "socket descriptors"],
      example: ["서버가 5번 소켓으로 연결을 기다립니다. accept가 차례로 11과 12를 반환하면 첫 손님의 데이터는 11에서, 다음 손님의 데이터는 12에서 읽습니다.", "A server listens on socket 5. If accept returns 11 and then 12, read the first client’s data from 11 and the next client’s data from 12."],
    },
    prompt: ["서버의 듣기 소켓은 fd 3입니다. 민수의 연결을 받았을 때 accept는 8, 이어서 지수의 연결을 받았을 때 9를 반환했습니다. 둘 다 연결돼 있다면 민수의 데이터를 읽을 fd는?", "The server listens on fd 3. Accepting Min’s connection returned 8, then accepting Ji’s returned 9. Both are still connected. Which fd reads data from Min?"],
    answer: 8,
    reasons: [
      ["가장 최근에 수락한 연결의 번호를 쓴다.", "Use the descriptor from the latest accept call."],
      ["읽으려는 클라이언트를 수락할 때 받은 번호를 쓴다.", "Use the descriptor returned for that particular client."],
    ],
    correct: 1,
    hint: ["두 연결을 각각 수락한 순간의 반환값을 짝지어 보세요.", "Pair each client with its own accept result."],
    explanation: ["민수의 연결은 8입니다. 9는 지수의 연결이고 3은 새 연결을 기다립니다.", "Min uses 8. Ji uses 9 and fd 3 waits for new connections."],
  },
  title: ["서버는 어느 번호로 데이터를 읽을까요?", "Which descriptor does the server read?"],
  prompt: ["서버의 듣기 소켓은 fd 3입니다. 각 실행에서 연결을 수락한 뒤 해당 클라이언트의 데이터를 읽을 때 쓸 서버 쪽 fd 번호를 적으세요.", "The server listens on fd 3. After accepting a connection, which server fd reads that client's data in each run?"],
  scenarios: [
    { condition: "client fd 7 · accept(3) → 4", answer: 4 },
    { condition: "client fd 7 · accept(3) → 6", answer: 6 },
  ],
  example: {
    question: ["서버에서 accept(9) → 12를 확인했습니다. 다음 연결을 수락할 때 다시 쓸 fd는 무엇일까요?", "The server sees accept(9) → 12. Which fd should it use to accept the next connection?"],
    choices: ["9", "12"],
    correct: 0,
    hint: ["12는 방금 연결된 상대와 통신할 때 씁니다. 새 연결을 기다리던 소켓은 어느 쪽인가요?", "Use 12 to exchange data with the connected peer. Which socket was listening for new connections?"],
    explanation: ["9는 계속 연결을 기다리고 12는 이번 연결의 데이터를 주고받습니다. 원래 문제에서는 데이터를 읽는 쪽을 찾으세요.", "9 keeps listening while 12 carries data for this connection. For the original question, find the data socket."],
  },
  commonMistake: {
    values: [3, 3],
    hint: ["이 번호는 서버가 새 연결을 기다리는 소켓입니다. 이미 연결된 상대와 통신할 번호는 accept의 어느 쪽에 표시되나요?", "This socket waits for new connections. Where does the accept call show the descriptor for the established connection?"],
  },
  hint: ["각 프로세스는 자기 번호표를 씁니다. 서버에서 연결마다 새로 반환된 값을 찾으세요.", "Each process has its own descriptor table. Find the new value returned per connection on the server."],
  explanation: ["3은 다음 연결을 받기 위해 남습니다. 서버는 accept가 반환한 4 또는 6으로 연결 데이터를 읽습니다.", "Descriptor 3 keeps listening. The server reads the connection through 4 or 6, returned by accept."],
} satisfies PredictionTask;
