import { formatMatchedRoute, formatRoute, formatRouteLookup, learningRouteTable, routeLookupForPhase, type RouteLookup } from "./route-lookup.ts";

export const advancedLinuxNetworkingSlugs = [
  "routes-and-packet-paths",
  "sockets-ports-and-tcp",
  "dns-and-service-reachability",
  "diagnose-a-linux-network",
] as const;

export type AdvancedLinuxNetworkingSlug = (typeof advancedLinuxNetworkingSlugs)[number];
export type LocalizedText = Readonly<{ ko: string; en: string }>;

export type NetworkJourneyNode = Readonly<{
  id: string;
  label: LocalizedText;
  detail: string;
  x: number;
  y: number;
  kind: "host" | "router" | "service" | "resolver" | "kernel" | "evidence";
}>;

export type NetworkJourneyEdge = Readonly<{
  id: string;
  from: string;
  to: string;
  label: LocalizedText;
}>;

export type NetworkJourneyPhase = Readonly<{
  id: string;
  label: LocalizedText;
  routeLookup?: RouteLookup;
  command: string;
  output: readonly string[];
  activeNodes: readonly string[];
  activeEdges: readonly string[];
  decision: LocalizedText;
  facts: readonly Readonly<{ label: LocalizedText; value: string }>[];
}>;

export type NetworkIncident = Readonly<{
  id: string;
  title: LocalizedText;
  symptom: LocalizedText;
  evidence: string;
  hint: LocalizedText;
  repairs: readonly Readonly<{ id: string; label: LocalizedText }>[];
  correctRepair: string;
  explanation: LocalizedText;
}>;

export type NetworkQuestion = Readonly<{
  id: string;
  prompt: LocalizedText;
  options: readonly Readonly<{ value: string; label: LocalizedText }>[];
  correctAnswer: string;
  /** Why the correct option is correct; shown after the learner checks the answer. */
  explanation: LocalizedText;
}>;

export type AdvancedChapterConfig = Readonly<{
  slug: AdvancedLinuxNetworkingSlug;
  number: number;
  eyebrow: LocalizedText;
  deck: LocalizedText;
  objectives: readonly LocalizedText[];
  foundation: Readonly<{ title: LocalizedText; body: LocalizedText }>;
  boundary: Readonly<{ title: LocalizedText; body: LocalizedText; warning: LocalizedText }>;
  figure: Readonly<{
    kicker: string;
    title: LocalizedText;
    description: LocalizedText;
    nodes: readonly NetworkJourneyNode[];
    edges: readonly NetworkJourneyEdge[];
    phases: readonly NetworkJourneyPhase[];
  }>;
  incidents: readonly NetworkIncident[];
  questions: readonly NetworkQuestion[];
  linuxCommands: string;
  transfer: Readonly<{ title: LocalizedText; body: LocalizedText; infrastructureChapter: string }>;
}>;

const t = (ko: string, en: string): LocalizedText => Object.freeze({ ko, en });
const fact = (ko: string, en: string, value: string) => Object.freeze({ label: t(ko, en), value });
const node = (id: string, ko: string, en: string, detail: string, x: number, y: number, kind: NetworkJourneyNode["kind"]): NetworkJourneyNode => Object.freeze({ id, label: t(ko, en), detail, x, y, kind });
const edge = (id: string, from: string, to: string, ko: string, en: string): NetworkJourneyEdge => Object.freeze({ id, from, to, label: t(ko, en) });
const repair = (id: string, ko: string, en: string) => Object.freeze({ id, label: t(ko, en) });
const option = (value: string, ko: string, en: string) => Object.freeze({ value, label: t(ko, en) });

function routePhase(phase: NetworkJourneyPhase): NetworkJourneyPhase {
  const routeLookup = routeLookupForPhase(phase.id);
  const selected = routeLookup.selected!;
  if (phase.id === "inspect-table") return { ...phase, routeLookup, output: learningRouteTable.map(formatRoute), facts: [fact("일치 후보", "MATCHING CANDIDATES", "/24 · /0"), fact("선택 전", "BEFORE SELECT", `${routeLookup.candidates.length} matching routes`)] };
  // `ip route get` prints the chosen next hop but never a metric; `fibmatch` prints the table row that won.
  if (phase.id === "longest-prefix" || phase.id === "metric-tie") return { ...phase, routeLookup, command: `ip route get ${routeLookup.destination} && ip route get fibmatch ${routeLookup.destination}`, output: [formatRouteLookup(routeLookup), formatMatchedRoute(routeLookup)], facts: [fact("선택 경로", "SELECTED", selected.prefix), fact("다음 홉", "NEXT HOP", selected.nextHop), fact("선택 metric", "METRIC", String(selected.metric))] };
  return { ...phase, routeLookup };
}


export const advancedLinuxNetworkingConfigs: Record<AdvancedLinuxNetworkingSlug, AdvancedChapterConfig> = {
  "routes-and-packet-paths": {
    slug: "routes-and-packet-paths",
    number: 3,
    eyebrow: t("같은 목적지로 가는 여러 길 중 하나 고르기", "Choosing a route to a destination"),
    deck: t("라우팅 표는 위에서부터 읽는 목록이 아닙니다. 목적지와 가장 길게 일치하는 프리픽스를 찾고, 같은 길이일 때만 metric을 비교합니다.", "A routing table is not a first-match list. Linux selects the longest matching prefix and compares metrics only among equally specific routes."),
    objectives: [
      t("longest-prefix match로 경로를 선택할 수 있다.", "Select a route with longest-prefix matching."),
      t("egress interface, source address와 next hop을 구분할 수 있다.", "Separate the egress interface, source address, and next hop."),
      t("router에서 Ethernet header와 TTL이 바뀌는 이유를 설명할 수 있다.", "Explain why the Ethernet header and TTL change at a router."),
      t("누락 경로, 잘못된 metric과 TTL 실패를 최소 변경으로 복구할 수 있다.", "Repair a missing route, a wrong metric, and disabled forwarding with the smallest change."),
    ],
    foundation: {
      title: t("가장 구체적인 경로가 기본 경로보다 먼저 선택됩니다", "The most specific route wins over the default route"),
      body: t("203.0.113.20은 203.0.113.0/24와 0.0.0.0/0에 모두 일치하지만 /24가 더 구체적입니다. metric은 프리픽스 길이가 같은 후보끼리만 우선순위를 정합니다.", "203.0.113.20 matches both 203.0.113.0/24 and 0.0.0.0/0, but /24 is more specific. A metric ranks only candidates with the same prefix length."),
    },
    boundary: {
      title: t("라우터는 IP 목적지를 유지하고 링크 전달만 새로 만듭니다", "A router preserves the IP destination and rebuilds link delivery"),
      body: t("호스트는 게이트웨이 MAC으로 프레임을 보내고, 라우터는 그 프레임을 제거합니다. TTL을 1 줄인 뒤 다음 링크의 MAC 주소로 새 프레임을 만듭니다.", "The host sends a frame to the gateway MAC. The router removes that frame, decrements TTL, and creates a new frame for the next link."),
      warning: t("TTL 만료는 DNS나 TCP 실패가 아니라 forwarding 경계의 증거입니다.", "A TTL that expires tells you about forwarding. It is not a DNS or TCP failure."),
    },
    figure: {
      kicker: "EXECUTABLE FIGURE · ROUTE LOOKUP AND TWO LINKS",
      title: t("목적지에서 실제 packet path를 계산하세요", "Compute the packet path from the destination"),
      description: t("경로 조회부터 두 링크의 프레임과 TTL 변화를 순서대로 실행합니다.", "Run the route lookup, then follow the frame on each of the two links and watch TTL change."),
      nodes: [
        node("host", "출발 호스트", "SOURCE HOST", "10.20.0.2", 120, 150, "host"),
        node("router", "라우터", "ROUTER", "10.20.0.1 / 203.0.113.1", 470, 150, "router"),
        node("remote", "원격 호스트", "REMOTE HOST", "203.0.113.20", 820, 150, "service"),
      ],
      edges: [
        edge("host-router", "host", "router", "링크 A · 게이트웨이 MAC", "LINK A · GATEWAY MAC"),
        edge("router-remote", "router", "remote", "링크 B · 원격 MAC", "LINK B · REMOTE MAC"),
      ],
      phases: [
        routePhase({ id: "inspect-table", label: t("경로 표 읽기", "Read routes"), command: "ip -4 route show", output: ["203.0.113.0/24 via 10.20.0.1 dev eth0 metric 20", "default via 10.20.0.254 dev eth0 metric 100"], activeNodes: ["host"], activeEdges: [], decision: t("/24와 /0 후보를 찾았습니다.", "Found /24 and /0 candidates."), facts: [fact("후보", "CANDIDATES", "/24 · /0"), fact("선택 전", "BEFORE SELECT", "2 routes")] }),
        routePhase({ id: "longest-prefix", label: t("가장 긴 프리픽스", "Longest prefix"), command: "ip route get 203.0.113.20", output: ["203.0.113.20 via 10.20.0.1 dev eth0 src 10.20.0.2"], activeNodes: ["host", "router"], activeEdges: ["host-router"], decision: t("/24가 /0보다 구체적이므로 선택됩니다.", "/24 is selected because it is more specific than /0."), facts: [fact("선택 경로", "SELECTED", "203.0.113.0/24"), fact("다음 홉", "NEXT HOP", "10.20.0.1")] }),
        routePhase({ id: "metric-tie", label: t("같은 길이의 metric", "Metric tie-break"), command: "ip route get 198.51.100.8", output: ["198.51.100.8 via 10.20.0.1 dev eth0 src 10.20.0.2"], activeNodes: ["host", "router"], activeEdges: ["host-router"], decision: t("같은 /24 후보 중 metric 20이 선택됩니다.", "Metric 20 wins among equal /24 candidates."), facts: [fact("프리픽스", "PREFIX", "/24 = /24"), fact("선택 metric", "METRIC", "20")] }),
        routePhase({ id: "first-link", label: t("첫 링크 전송", "First link"), command: "tcpdump -env -i eth0 'host 203.0.113.20'", output: ["02:00:00:00:00:02 > 02:00:00:00:00:01, ethertype IPv4 (0x0800), length 74: (tos 0x0, ttl 64, id 53080, offset 0, flags [DF], proto TCP (6), length 60)", "    10.20.0.2.49152 > 203.0.113.20.443: Flags [S], seq 1000, win 64240, length 0"], activeNodes: ["host", "router"], activeEdges: ["host-router"], decision: t("프레임은 게이트웨이로, IP 패킷은 원격 호스트로 향합니다.", "The frame targets the gateway while the IP packet targets the remote host."), facts: [fact("Ethernet dst", "ETHERNET DST", "gateway MAC"), fact("IP dst", "IP DST", "203.0.113.20")] }),
        routePhase({ id: "forward", label: t("라우터 전달", "Router forwards"), command: "tcpdump -env -i eth1 'host 203.0.113.20'", output: ["# captured on the router's second interface (203.0.113.1)", "02:00:00:00:01:01 > 02:00:00:00:01:20, ethertype IPv4 (0x0800), length 74: (tos 0x0, ttl 63, id 53080, offset 0, flags [DF], proto TCP (6), length 60)", "    10.20.0.2.49152 > 203.0.113.20.443: Flags [S], seq 1000, win 64240, length 0"], activeNodes: ["router", "remote"], activeEdges: ["router-remote"], decision: t("링크 헤더는 교체되고 TTL은 63이 됩니다.", "The link header is replaced and TTL becomes 63."), facts: [fact("새 프레임", "NEW FRAME", "link B"), fact("TTL", "TTL", "64 → 63")] }),
        routePhase({ id: "ttl-expired", label: t("TTL 만료", "TTL expires"), command: "traceroute -n -m 1 203.0.113.20", output: ["traceroute to 203.0.113.20 (203.0.113.20), 1 hops max, 60 byte packets", " 1  10.20.0.1  0.412 ms  0.398 ms  0.391 ms", "# 10.20.0.1 answered each of the three probes with ICMP time exceeded; none went further"], activeNodes: ["host", "router"], activeEdges: ["host-router"], decision: t("TTL 1은 첫 라우터에서 0이 되어 전달되지 않습니다.", "TTL 1 becomes 0 at the first router and is not forwarded."), facts: [fact("중단 경계", "STOPPED AT", "router"), fact("ICMP", "ICMP", "time exceeded")] }),
      ],
    },
    incidents: [
      { id: "missing-specific-route", title: t("원격 /24가 기본 경로로 샙니다", "Remote /24 falls through to default"), symptom: t("ip route get이 10.20.0.254를 선택합니다.", "ip route get selects 10.20.0.254."), evidence: "no 203.0.113.0/24 route", hint: t("목적지 IP가 이미 있습니다. 경로 표에 그 대역과 일치하는 행이 있나요?", "The destination IP is known. Is its network present in the routing table?"), repairs: [repair("flush-neighbors", "이웃 표 전체 삭제", "Flush the neighbor table"), repair("restore-specific-route", "203.0.113.0/24 경로 복구", "Restore 203.0.113.0/24 route"), repair("restart-dns", "resolver 재시작", "Restart the resolver")], correctRepair: "restore-specific-route", explanation: t("일치하는 /24 경로가 없어 조회가 기본 경로로 넘어갔습니다. 구체적인 경로를 복구합니다.", "No /24 route matches, so the lookup falls through to the default route. Restore the specific route.") },
      { id: "wrong-metric", title: t("백업 경로가 주 경로를 이깁니다", "Backup route beats the primary"), symptom: t("같은 /24 중 느린 링크가 선택됩니다.", "The slow link wins among equal /24 routes."), evidence: "metric 10 on backup · metric 50 on primary", hint: t("두 경로의 길이가 같습니다. 어느 쪽의 비용이 더 작나요?", "Both prefixes have the same length. Which path costs less?"), repairs: [repair("widen-prefix", "경로를 /16으로 확장", "Widen the route to /16"), repair("add-default", "기본 경로 추가", "Add another default route"), repair("fix-primary-metric", "주 경로 metric을 더 낮게 수정", "Lower the primary route metric")], correctRepair: "fix-primary-metric", explanation: t("두 경로의 프리픽스가 같으므로 metric이 낮은 쪽이 선택됩니다. 주 경로의 metric만 더 낮게 고칩니다.", "Both routes have the same prefix, so the lower metric wins. Give the primary route the lower metric and change nothing else.") },
      { id: "forwarding-off", title: t("라우터에서 패킷이 멈춥니다", "Packet stops at the router"), symptom: t("ingress capture는 보이지만 egress capture가 없습니다.", "Ingress capture is present but egress capture is absent."), evidence: "net.ipv4.ip_forward = 0", hint: t("패킷이 라우터에 들어왔습니다. 다른 인터페이스로 내보낼 수 있는 설정인가요?", "The packet reached the router. Can this router pass it to another interface?"), repairs: [repair("enable-forwarding", "의도한 라우터에서 forwarding 활성화", "Enable forwarding on the intended router"), repair("change-dns", "DNS 주소 변경", "Change the DNS address"), repair("open-listener", "클라이언트 listener 추가", "Add a client listener")], correctRepair: "enable-forwarding", explanation: t("패킷은 도착했지만 다음 링크로 나가지 않습니다. 라우터의 forwarding이 꺼져 있고, 경로와 주소는 정상입니다.", "The packet arrives but is never sent on: forwarding is switched off on the router. Routes and addresses are fine.") },
    ],
    questions: [
      { id: "longest-prefix", prompt: t("/24와 기본 경로가 모두 일치할 때 선택은?", "What wins when /24 and default both match?"), options: [option("first-route", "표의 첫 번째 행", "The first listed row"), option("lowest-default", "기본 경로의 metric", "The default route metric"), option("specific-prefix", "더 구체적인 /24", "The more specific /24")], correctAnswer: "specific-prefix", explanation: t("커널은 목적지와 일치하는 경로 가운데 프리픽스가 가장 긴 것을 고릅니다. /24는 24비트가 일치해야 하므로 0비트만 요구하는 기본 경로보다 구체적이고, 표에 적힌 순서나 기본 경로의 metric은 이 비교에 끼어들지 않습니다.", "The kernel picks the matching route with the longest prefix. A /24 requires 24 matching bits, so it is more specific than the default route, which requires none. Row order and the default route's metric never enter this comparison.") },
      { id: "metric-scope", prompt: t("metric은 언제 경로 선택을 가르나요?", "When does a metric break a route tie?"), options: [option("after-arp", "ARP 이후", "After ARP"), option("equal-prefix", "프리픽스 길이가 같을 때", "Equal prefix lengths"), option("all-routes", "일치하는 모든 경로", "All matching routes")], correctAnswer: "equal-prefix", explanation: t("metric은 프리픽스 길이가 같은 경로끼리만 비교합니다. 더 긴 프리픽스는 metric이 아무리 커도 먼저 선택되고, ARP는 경로가 정해진 뒤에 다음 홉에 대해서만 일어납니다.", "A metric is compared only between routes whose prefix length is equal. A longer prefix wins however large its metric is, and ARP happens later, for the next hop the chosen route names.") },
      { id: "router-frame", prompt: t("라우터를 지난 뒤 유지되는 것은?", "What stays the same after a packet crosses a router?"), options: [option("ip-destination", "최종 IP 목적지", "Final IP destination"), option("same-ttl", "동일한 TTL", "Unchanged TTL"), option("ethernet-header", "기존 Ethernet header", "Original Ethernet header")], correctAnswer: "ip-destination", explanation: t("라우터는 받은 프레임의 Ethernet header를 버리고 다음 링크용 header를 새로 만들며 TTL을 1 줄입니다. 끝까지 그대로 남는 것은 IP header의 최종 목적지 주소입니다(NAT가 없을 때).", "A router discards the Ethernet header it received, builds a new one for the next link, and decrements TTL by one. What survives unchanged, when no NAT is involved, is the final destination address in the IP header.") },
      { id: "ttl-boundary", prompt: t("TTL 1이 첫 라우터에 도착하면?", "What happens when a packet with TTL 1 reaches the first router?"), options: [option("tcp-reset", "TCP reset", "TCP reset"), option("dns-nxdomain", "DNS NXDOMAIN", "DNS NXDOMAIN"), option("time-exceeded", "TTL 만료로 폐기 후 ICMP 시간 초과 응답", "Drop and return ICMP time exceeded")], correctAnswer: "time-exceeded", explanation: t("라우터는 전달하기 전에 TTL을 1 줄입니다. 0이 되면 패킷을 버리고 출발지로 ICMP time exceeded를 보냅니다. traceroute는 TTL을 1부터 늘려 가며 이 응답으로 각 홉을 알아냅니다. TCP reset이나 DNS 응답과는 무관한 계층입니다.", "A router decrements TTL before forwarding. At 0 it drops the packet and sends ICMP time exceeded back to the source; traceroute raises TTL from 1 and uses these replies to discover each hop. TCP resets and DNS answers belong to other layers.") },
      { id: "route-evidence", prompt: t("한 목적지의 실제 선택 경로를 보는 명령은?", "Which command shows the selected route for one destination?"), options: [option("ss-listen", "ss -lnt", "ss -lnt"), option("route-get", "ip route get <주소>", "ip route get <address>"), option("ip-neigh", "ip neigh", "ip neigh")], correctAnswer: "route-get", explanation: t("ip route get은 목적지 하나에 대해 커널이 실제로 고를 egress, 다음 홉과 source address를 보여 줍니다. ip neigh는 IP→MAC 표, ss -lnt는 listening socket을 보여 줄 뿐 경로 선택을 알려 주지 않습니다.", "ip route get shows the egress interface, next hop, and source address the kernel would actually choose for one destination. ip neigh lists IP-to-MAC entries and ss -lnt lists listening sockets; neither reports a route decision.") },
    ],
    linuxCommands: "ip -4 route show\nip route get 203.0.113.20\nip route get fibmatch 203.0.113.20\ntraceroute -n 203.0.113.20\ntcpdump -env -i eth0 'host 203.0.113.20'",
    transfer: { title: t("다음에는 선택된 경로 위에 TCP 연결을 올립니다", "Next, place a TCP connection on the selected path"), body: t("IP 경로가 존재해도 어느 프로세스도 포트를 듣지 않으면 서비스에는 도달하지 못합니다. 다음 장은 kernel socket과 application read 경계를 연결합니다.", "An IP path does not make a service reachable when no process listens on the port. The next chapter connects kernel sockets to application reads."), infrastructureChapter: "veth-bridges-and-routing" },
  },

  "sockets-ports-and-tcp": {
    slug: "sockets-ports-and-tcp",
    number: 4,
    eyebrow: t("데이터가 도착한 때와 앱이 읽는 때", "Arrival and reading happen separately"),
    deck: t("프로세스가 가진 fd, 커널의 socket, 네트워크의 4-tuple은 같은 대상을 서로 다른 경계에서 본 것입니다. ACK는 커널 도착을 증명하지만 application read를 증명하지 않습니다.", "A process's fd, the kernel's socket, and the four-tuple on the network describe the same connection from three places. An ACK proves the bytes reached the peer's kernel, not that the application read them."),
    objectives: [t("fd와 kernel socket의 관계를 설명할 수 있다.", "Explain the relationship between an fd and a kernel socket."), t("bind, listen, connect, accept를 TCP 상태에 배치할 수 있다.", "Place bind, listen, connect, and accept in the TCP lifecycle."), t("ACK·receive queue·recv의 증거 범위를 구분할 수 있다.", "Distinguish what an ACK, the receive queue, and recv each prove."), t("listener와 queue 장애를 최소 변경으로 복구할 수 있다.", "Repair listener and queue failures with the smallest change.")],
    foundation: { title: t("listen socket과 accepted socket은 서로 다른 역할을 가집니다", "A listening socket and an accepted socket have different roles"), body: t("listen socket은 새 연결을 기다립니다. accept는 연결 하나를 위한 새 fd를 반환하며, 실제 byte stream은 이 accepted socket에서 recv합니다.", "A listening socket waits for new connections. accept returns a new fd for one connection, and recv reads the byte stream from that accepted socket.") },
    boundary: { title: t("TCP ACK는 application이 읽었다는 뜻이 아닙니다", "A TCP ACK does not mean the application read the bytes"), body: t("ACK는 상대 커널의 receive queue까지 연속된 바이트가 도착했음을 뜻합니다. application 전달은 recv가 바이트를 반환할 때 별도로 증명됩니다.", "An ACK means contiguous bytes reached the peer kernel receive queue. Application delivery is proven separately when recv returns those bytes."), warning: t("포트가 열려 있다는 사실과 올바른 application response는 서로 다른 증거입니다.", "An open port and a correct application response are two different facts.") },
    figure: {
      kicker: "EXECUTABLE FIGURE · TCP FROM PROCESS TO PROCESS",
      title: t("5바이트가 두 프로세스 사이를 이동하는 과정을 따라가세요", "Follow five bytes from one process to another"),
      description: t("listener 생성부터 accept, ACK와 recv까지 커널과 application 경계를 분리합니다.", "Go from creating the listener through accept, ACK, and recv, and note at each step whether the kernel or the application acted."),
      nodes: [node("client-app", "클라이언트", "CLIENT PROCESS", "fd 7", 100, 100, "host"), node("client-kernel", "클라이언트 커널", "CLIENT KERNEL", "10.20.0.2:49152", 300, 210, "kernel"), node("server-kernel", "서버 커널", "SERVER KERNEL", "10.30.0.8:8080", 650, 210, "kernel"), node("server-app", "서버", "SERVER PROCESS", "listen fd 3 · accepted fd 4", 860, 100, "service")],
      edges: [edge("client-fd", "client-app", "client-kernel", "send / socket fd", "send / socket fd"), edge("tcp-flow", "client-kernel", "server-kernel", "TCP 4-tuple", "TCP FOUR-TUPLE"), edge("server-fd", "server-kernel", "server-app", "accept / recv", "accept / recv")],
      phases: [
        { id: "listen", label: t("bind·listen", "Bind and listen"), command: "ss -lntp 'sport = :8080'", output: ["LISTEN 0 128 10.30.0.8:8080 0.0.0.0:* users:((\"server\",pid=42,fd=3))"], activeNodes: ["server-kernel", "server-app"], activeEdges: ["server-fd"], decision: t("server fd 3이 새 연결을 기다립니다.", "Server fd 3 waits for new connections."), facts: [fact("상태", "STATE", "LISTEN"), fact("local", "LOCAL", "10.30.0.8:8080")] },
        { id: "connect", label: t("connect", "Connect"), command: "connect(7, 10.30.0.8:8080)", output: ["SYN 10.20.0.2:49152 → 10.30.0.8:8080", "SYN-ACK ← · ACK →"], activeNodes: ["client-kernel", "server-kernel"], activeEdges: ["tcp-flow"], decision: t("4-tuple이 연결 하나를 식별합니다.", "The four-tuple identifies one connection."), facts: [fact("source", "SOURCE", "10.20.0.2:49152"), fact("destination", "DESTINATION", "10.30.0.8:8080")] },
        { id: "accept", label: t("accept", "Accept"), command: "accept4(3, ...) = 4", output: ["listener fd 3 remains LISTEN", "accepted fd 4 is ESTABLISHED"], activeNodes: ["server-kernel", "server-app"], activeEdges: ["server-fd"], decision: t("listener는 유지되고 연결 전용 fd 4가 생깁니다.", "The listener remains and connection fd 4 is created."), facts: [fact("listener", "LISTENER", "fd 3"), fact("connected", "CONNECTED", "fd 4")] },
        { id: "send", label: t("send", "Send bytes"), command: "send(7, \"GET /\", 5, 0) = 5", output: ["seq 1001:1006 · len 5", "server receive queue +5 bytes"], activeNodes: ["client-app", "client-kernel", "server-kernel"], activeEdges: ["client-fd", "tcp-flow"], decision: t("바이트는 서버 커널 queue에 도착했습니다.", "Bytes reached the server kernel queue."), facts: [fact("보낸 byte", "SENT", "5"), fact("수신 queue", "RECV-Q", "5")] },
        { id: "ack", label: t("ACK 확인", "Observe ACK"), command: "tcpdump -nn 'tcp port 8080'", output: ["IP 10.30.0.8.8080 > 10.20.0.2.49152: Flags [.], ack 1006, win 509, length 0"], activeNodes: ["client-kernel", "server-kernel"], activeEdges: ["tcp-flow"], decision: t("ACK 1006은 커널 수신까지만 증명합니다.", "ACK 1006 proves only that the kernel received the bytes."), facts: [fact("연속 수신", "CONTIGUOUS", "through 1005"), fact("app read", "APP READ", "not proven")] },
        { id: "recv", label: t("recv", "Application recv"), command: "recvfrom(4, \"GET /\", 4096, 0, ...) = 5", output: ["accepted fd 4 returned 5 bytes", "server receive queue 5 → 0"], activeNodes: ["server-kernel", "server-app"], activeEdges: ["server-fd"], decision: t("이제 application 전달이 증명됩니다.", "Application delivery is now proven."), facts: [fact("반환 byte", "RETURNED", "5"), fact("수신 queue", "RECV-Q", "0")] },
      ],
    },
    incidents: [
      { id: "loopback-listener", title: t("원격 연결만 거절됩니다", "Only remote connections are refused"), symptom: t("localhost:8080은 성공하지만 10.30.0.8:8080은 거절됩니다.", "localhost:8080 works but 10.30.0.8:8080 is refused."), evidence: "LISTEN 127.0.0.1:8080", hint: t("서버가 듣는 주소와 원격 요청이 향한 주소를 비교하세요.", "Compare the listening address with the address used by the remote client."), repairs: [repair("add-default-route", "기본 경로 추가", "Add a default route"), repair("flush-dns", "DNS cache 삭제", "Flush DNS cache"), repair("bind-service-address", "서비스 주소 또는 0.0.0.0에 bind", "Bind the service address or 0.0.0.0")], correctRepair: "bind-service-address", explanation: t("listener가 loopback 연결만 받고 있습니다. 서비스 주소에 bind하면 되고, 경로나 DNS는 관련이 없습니다.", "The listener accepts only loopback connections. Bind it to the service address; routes and DNS are not involved.") },
      { id: "accept-stalled", title: t("handshake 뒤 application이 멈춥니다", "Application stalls after handshake"), symptom: t("ESTABLISHED 연결과 커지는 Recv-Q가 보입니다.", "ESTABLISHED connections and a growing Recv-Q are visible."), evidence: "ACK present · recvfrom absent", hint: t("연결이 성립한 뒤 쌓여 가는 바이트를 누가 꺼내야 할까요?", "The connection is established. Who should consume the queued bytes?"), repairs: [repair("resume-accept-recv", "accept/recv loop 복구", "Restore the accept/recv loop"), repair("change-mtu", "MTU 축소", "Reduce MTU"), repair("replace-gateway", "게이트웨이 교체", "Replace the gateway")], correctRepair: "resume-accept-recv", explanation: t("네트워크는 바이트를 전달했고 커널은 ACK까지 보냈습니다. application이 읽기를 멈췄으므로 accept/recv loop를 복구합니다.", "The network delivered the bytes and the kernel acknowledged them. The application stopped reading, so repair its accept/recv loop.") },
      { id: "port-conflict", title: t("서버가 시작되지 않습니다", "Server cannot start"), symptom: t("bind가 EADDRINUSE로 실패합니다.", "bind fails with EADDRINUSE."), evidence: "another pid owns 0.0.0.0:8080", hint: t("이 포트를 이미 사용 중인 프로세스가 있는지 확인하세요.", "Check which process already holds this port."), repairs: [repair("delete-route", "connected route 삭제", "Delete the connected route"), repair("resolve-port-owner", "기존 listener 소유자를 확인해 충돌 해소", "Identify the existing listener and resolve the conflict"), repair("disable-arp", "ARP 비활성화", "Disable ARP")], correctRepair: "resolve-port-owner", explanation: t("다른 프로세스가 이미 그 포트를 쓰고 있습니다. ss -lntp로 찾아 종료하거나 다른 포트를 고릅니다. 네트워크 문제가 아닙니다.", "Another process already holds the port. Find it with ss -lntp and stop it or choose a different port; the network is not at fault.") },
    ],
    questions: [
      { id: "listener-accepted", prompt: t("accept가 성공한 뒤 listener fd는?", "What happens to the listener fd after accept succeeds?"), options: [option("listener-remains", "기존 fd 유지, 연결 fd 추가", "A new fd alongside the listener"), option("listener-converts", "연결 fd로 변환됨", "It becomes the connected fd"), option("listener-closes", "자동 종료됨", "It closes automatically")], correctAnswer: "listener-remains", explanation: t("accept는 완료된 연결 하나를 queue에서 꺼내 새 fd로 돌려줍니다. listening socket은 LISTEN 상태로 남아 다음 연결을 계속 받습니다. 그래서 서버 하나가 여러 클라이언트를 동시에 처리할 수 있습니다.", "accept takes one completed connection off the queue and returns it as a new fd. The listening socket stays in LISTEN and keeps receiving further connections, which is how one server handles many clients at once.") },
      { id: "four-tuple", prompt: t("TCP 연결 하나를 구분하는 값은?", "What identifies one TCP connection?"), options: [option("pid-only", "process id만", "Process ID only"), option("src-dst-pairs", "양쪽 IP와 포트", "Both IPs and ports"), option("port-only", "destination port만", "Destination port only")], correctAnswer: "src-dst-pairs", explanation: t("서버의 목적지 포트는 모든 클라이언트가 같으므로 연결을 구분하지 못합니다. 커널은 source IP·port와 destination IP·port 네 값으로 들어온 segment가 어느 socket의 것인지 찾습니다. PID는 packet에 실리지 않습니다.", "Every client uses the same server port, so the destination port alone cannot tell connections apart. The kernel matches an arriving segment to a socket by source IP and port plus destination IP and port. A PID never appears in a packet.") },
      { id: "ack-scope", prompt: t("ACK가 직접 증명하는 것은?", "What does an ACK directly prove?"), options: [option("peer-kernel-received", "상대 커널이 연속 바이트를 수신", "The peer's kernel received the bytes in order"), option("response-correct", "응답 내용이 정확함", "The response content is correct"), option("app-read", "application이 recv 완료", "The application called recv")], correctAnswer: "peer-kernel-received", explanation: t("ACK 번호는 상대 TCP가 그 앞 바이트까지 빠짐없이 받았다는 뜻입니다. 이 바이트는 커널의 receive queue에 있을 뿐이고, application이 recv로 꺼냈는지와 무엇을 응답할지는 ACK로 알 수 없습니다.", "An ACK number says the peer's TCP has received every byte before it without gaps. Those bytes sit in the kernel receive queue; an ACK says nothing about whether the application has called recv or what it will answer.") },
      { id: "recv-proof", prompt: t("application 전달의 직접 증거는?", "What directly proves application delivery?"), options: [option("syn-seen", "SYN 관찰", "A SYN is observed"), option("arp-entry", "ARP entry 존재", "An ARP entry exists"), option("recv-returns", "recv로 데이터 수신", "Bytes returned by recv")], correctAnswer: "recv-returns", explanation: t("application이 바이트를 넘겨받았다는 직접 증거는 accepted fd에서 recv가 그 바이트를 반환하는 것뿐입니다. SYN은 연결 시도, ARP entry는 링크 계층의 이웃 정보만 증명합니다.", "The only direct proof that the application took the bytes is recv on the accepted fd returning them. A SYN proves only a connection attempt, and an ARP entry proves only link-layer neighbor information.") },
      { id: "listener-scope", prompt: t("127.0.0.1:8080 listener의 도달 범위는?", "Who can reach a listener bound to 127.0.0.1:8080?"), options: [option("remote-subnet", "원격 서브넷", "Remote subnets"), option("local-loopback", "같은 호스트의 루프백 접속", "Local loopback clients"), option("all-interfaces", "모든 인터페이스", "All interfaces")], correctAnswer: "local-loopback", explanation: t("127.0.0.1에 bind한 socket은 목적지 주소가 127.0.0.1인 연결만 받습니다. 그런 패킷은 같은 네트워크 스택의 lo 안에서만 생기므로 다른 호스트는 이 listener에 닿을 수 없습니다. 모든 인터페이스에서 받으려면 0.0.0.0이나 서비스 주소에 bind해야 합니다.", "A socket bound to 127.0.0.1 accepts only connections whose destination address is 127.0.0.1. Such packets exist only on lo inside the same network stack, so another host cannot reach this listener. Accepting on every interface requires binding 0.0.0.0 or the service address.") },
    ],
    linuxCommands: "ss -lntp\nss -nto 'sport = :8080 or dport = :8080'\nstrace -f -e trace=network -p <pid>\ntcpdump -nn 'tcp port 8080'",
    transfer: { title: t("다음에는 hostname이 이 4-tuple의 목적지 주소가 되는 과정을 봅니다", "Next, see how a hostname becomes the destination address in this four-tuple"), body: t("socket 연결 전에 resolver가 이름을 주소로 바꿉니다. 다음 장은 DNS cache와 실제 서비스 연결 증거를 분리합니다.", "Before a socket connects, the resolver turns a name into an address. The next chapter separates DNS cache evidence from actual service connectivity."), infrastructureChapter: "network-namespaces-and-boundaries" },
  },

  "dns-and-service-reachability": {
    slug: "dns-and-service-reachability", number: 5,
    eyebrow: t("서비스 이름으로 연결하는 과정", "Connecting to a service by name"),
    deck: t("DNS 성공은 주소를 얻었다는 뜻이고, 서비스 성공은 그 주소의 포트에 연결해 올바른 응답을 받았다는 뜻입니다. 한 번의 curl 실패를 네 경계로 나눠야 합니다.", "A successful DNS lookup means only that you obtained an address. A working service means you connected to a port at that address and received the expected response. A single failed curl can come from any of four boundaries."),
    objectives: [t("resolver와 authoritative answer의 역할을 구분할 수 있다.", "Distinguish the role of a resolver from that of an authoritative server."), t("TTL이 cache 수명을 제한하는 방식을 설명할 수 있다.", "Explain how TTL bounds cache lifetime."), t("이름, 경로, TCP, application 실패를 각 증거로 분리할 수 있다.", "Tell name, route, TCP, and application failures apart from their output."), t("stale record와 잘못된 listener를 최소 변경으로 복구할 수 있다.", "Repair a stale record and a missing listener with the smallest change.")],
    foundation: { title: t("resolver는 이름을 주소로 바꾸지만 서비스 상태를 보장하지 않습니다", "A resolver turns a name into an address but does not guarantee service health"), body: t("getent는 application이 사용하는 이름 해석 경로를 보여 주고 dig는 DNS 응답과 TTL을 자세히 보여 줍니다. 일반적인 cache에서 TTL은 resolver가 출처를 다시 확인해야 하는 시점이며, 권한 DNS 갱신이 실패할 때만 명시적인 복원력 정책이 만료 데이터를 serve-stale로 제공할 수 있습니다. 어느 출력도 listener를 증명하지는 않습니다.", "getent shows the name-resolution path used by applications, while dig exposes DNS answers and TTLs. In ordinary caching, TTL marks when the resolver must reconsult the source; only an explicit serve-stale resiliency policy may use expired data when authoritative refresh fails. Neither output proves that a process listens on the target port.") },
    boundary: { title: t("같은 증상을 네 개의 독립된 질문으로 나눕니다", "Split one symptom into four independent questions"), body: t("이름이 주소가 되는가, 그 주소까지 경로가 있는가, 포트에 TCP 연결되는가, application이 올바르게 응답하는가를 순서대로 확인합니다.", "Ask in order: does the name become an address, is there a route to it, does TCP connect to the port, and does the application return the expected response?"), warning: t("DNS record를 바꾸어 route나 listener 문제를 가리지 마세요.", "Do not change DNS records to mask route or listener problems.") },
    figure: {
      kicker: "EXECUTABLE FIGURE · NAME TO VERIFIED RESPONSE",
      title: t("이름에서 응답까지 각 증거 경계를 실행하세요", "Check each boundary from the name to the response"),
      description: t("요청 하나를 cache miss, DNS 답, 경로, TCP 연결, HTTP 응답 순서로 따라갑니다.", "Follow one request through a cache miss, the DNS answer, the route, the TCP connection, and the HTTP response."),
      nodes: [node("client", "클라이언트", "CLIENT", "api.lab.test", 90, 150, "host"), node("resolver", "resolver", "RESOLVER", "10.20.0.53", 300, 70, "resolver"), node("cache", "로컬 cache", "LOCAL CACHE", "TTL countdown", 300, 235, "kernel"), node("endpoint", "서비스 주소", "SERVICE ADDRESS", "10.30.0.8:8080", 610, 150, "router"), node("service", "application", "APPLICATION", "HTTP 200", 860, 150, "service")],
      edges: [edge("client-resolver", "client", "resolver", "질의", "QUERY"), edge("resolver-cache", "resolver", "cache", "A record · TTL", "A RECORD · TTL"), edge("cache-endpoint", "cache", "endpoint", "선택 주소", "SELECTED ADDRESS"), edge("endpoint-service", "endpoint", "service", "TCP · HTTP", "TCP · HTTP")],
      phases: [
        { id: "cache-miss", label: t("cache miss", "Cache miss"), command: "getent ahostsv4 api.lab.test", output: ["10.30.0.8       STREAM api.lab.test", "10.30.0.8       DGRAM  ", "10.30.0.8       RAW    ", "# no unexpired cache entry: the resolver at 10.20.0.53 was queried"], activeNodes: ["client", "resolver"], activeEdges: ["client-resolver"], decision: t("resolver 질의가 필요합니다.", "A resolver query is required."), facts: [fact("이름", "NAME", "api.lab.test"), fact("cache", "CACHE", "MISS")] },
        { id: "dns-answer", label: t("DNS 응답", "DNS answer"), command: "dig +noall +answer api.lab.test A", output: ["api.lab.test. 30 IN A 10.30.0.8"], activeNodes: ["resolver", "cache"], activeEdges: ["resolver-cache"], decision: t("주소 10.30.0.8을 30초 동안 cache할 수 있습니다.", "10.30.0.8 may be cached for 30 seconds."), facts: [fact("record", "RECORD", "A 10.30.0.8"), fact("TTL", "TTL", "30s")] },
        { id: "cache-hit", label: t("cache hit", "Cache hit"), command: "getent hosts api.lab.test", output: ["10.30.0.8       api.lab.test", "# answered from cache; 18 s of the 30 s TTL remain (getent does not print TTLs)"], activeNodes: ["client", "cache", "endpoint"], activeEdges: ["cache-endpoint"], decision: t("새 질의 없이 cache 주소를 사용합니다.", "The cached address is used without a new query."), facts: [fact("주소", "ADDRESS", "10.30.0.8"), fact("남은 TTL", "TTL LEFT", "18s")] },
        { id: "route", label: t("주소 경로", "Route to address"), command: "ip route get 10.30.0.8", output: ["10.30.0.8 via 10.20.0.1 dev eth0 src 10.20.0.2"], activeNodes: ["client", "endpoint"], activeEdges: ["cache-endpoint"], decision: t("이름 해석 뒤 별도로 IP 경로가 선택됩니다.", "An IP route is selected separately after resolution."), facts: [fact("egress", "EGRESS", "eth0"), fact("next hop", "NEXT HOP", "10.20.0.1")] },
        { id: "tcp-connect", label: t("TCP 연결", "TCP connect"), command: "nc -vz 10.30.0.8 8080", output: ["Connection to 10.30.0.8 8080 port [tcp/http-alt] succeeded!"], activeNodes: ["endpoint", "service"], activeEdges: ["endpoint-service"], decision: t("포트의 listener까지 도달했습니다.", "The listener on the port is reachable."), facts: [fact("TCP", "TCP", "ESTABLISHED"), fact("port", "PORT", "8080")] },
        { id: "response", label: t("응답 검증", "Verify response"), command: "curl -sS -w '\\nHTTP %{http_code}\\n' http://api.lab.test:8080/health", output: ['{"status":"ok"}', "HTTP 200"], activeNodes: ["client", "endpoint", "service"], activeEdges: ["cache-endpoint", "endpoint-service"], decision: t("기대한 application 본문과 HTTP 상태를 함께 검증했습니다.", "The expected application body and HTTP status are verified together."), facts: [fact("HTTP", "HTTP", "200"), fact("health", "HEALTH", "status=ok")] },
      ],
    },
    incidents: [
      { id: "nxdomain", title: t("이름이 주소가 되지 않습니다", "Name does not become an address"), symptom: t("curl: (6) Could not resolve host: api.lab.test", "curl: (6) Could not resolve host: api.lab.test"), evidence: "dig status: NXDOMAIN", hint: t("NXDOMAIN 응답에서 접속할 주소를 얻을 수 있나요?", "Does NXDOMAIN give you an address to connect to?"), repairs: [repair("open-port", "서버 포트 개방", "Open the server port"), repair("restore-a-record", "권한 DNS의 A record 복구", "Restore the authoritative A record"), repair("add-route", "클라이언트 route 추가", "Add a client route")], correctRepair: "restore-a-record", explanation: t("이름이 해석되지 않아 그 뒤 단계는 시도조차 되지 않았습니다. record를 복구합니다. 포트와 경로는 아직 관련이 없습니다.", "The name does not resolve, so nothing after it was attempted. Restore the record; ports and routes are not involved yet.") },
      { id: "stale-address", title: t("만료 전 오래된 주소를 사용합니다", "An old address remains cached"), symptom: t("DNS 서버는 새 주소를 주지만 application은 이전 주소에 연결합니다.", "The DNS server returns a new address while the application connects to the old one."), evidence: "cached A 10.30.0.7 · TTL 22s remaining", hint: t("이전 응답의 남은 유효 시간을 살펴보세요.", "Look at the remaining lifetime of the cached answer."), repairs: [repair("wait-or-evict-cache", "TTL 만료를 기다리거나 해당 cache entry만 제거", "Wait for TTL expiry or evict only that cache entry"), repair("lower-mtu", "MTU 낮추기", "Lower MTU"), repair("flush-routes", "모든 route 삭제", "Flush all routes")], correctRepair: "wait-or-evict-cache", explanation: t("출처의 record는 이미 올바릅니다. 오래된 것은 cache에 남은 사본뿐이므로 TTL이 끝나기를 기다리거나 그 항목 하나만 지웁니다.", "The record is already correct at the source. Only the cached copy is old: wait for its TTL to run out or remove that one entry.") },
      { id: "connection-refused", title: t("이름과 경로는 맞지만 연결이 거절됩니다", "Name and route work but connection is refused"), symptom: t("10.30.0.8:8080에서 RST를 받습니다.", "A reset returns from 10.30.0.8:8080."), evidence: "A record correct · route present · no LISTEN :8080", hint: t("주소와 경로가 맞습니다. 그 주소의 8080 포트를 누가 듣고 있나요?", "The address and route are valid. Who is listening on port 8080 there?"), repairs: [repair("change-record", "DNS를 다른 임의 주소로 변경", "Point DNS to an arbitrary address"), repair("add-neighbor", "원격 IP를 ARP 표에 추가", "Add the remote IP to ARP"), repair("restore-listener", "10.30.0.8:8080 listener 복구", "Restore the 10.30.0.8:8080 listener")], correctRepair: "restore-listener", explanation: t("이름이 해석됐고 호스트가 응답했으므로 DNS와 경로는 정상입니다. 포트를 듣는 프로세스가 없어 RST가 돌아온 것이므로 listener를 복구합니다.", "The name resolved and the host answered, so DNS and routing work. The host answered with a reset because nothing listens on the port: restore the listener.") },
    ],
    questions: [
      { id: "dns-proof", prompt: t("DNS A 응답이 직접 증명하는 것은?", "What does a DNS A answer directly prove?"), options: [option("name-to-address", "이름과 IPv4 주소의 매핑", "A name-to-IPv4 mapping"), option("service-healthy", "서비스가 정상", "The service is healthy"), option("port-listening", "포트가 LISTEN", "The port is listening")], correctAnswer: "name-to-address", explanation: t("A 응답은 그 이름이 어느 IPv4 주소에 대응하는지만 알려 줍니다. 그 주소에서 프로세스가 포트를 듣고 있는지, 올바르게 응답하는지는 연결과 요청을 해 봐야 알 수 있습니다.", "An A answer tells you which IPv4 address the name maps to, and nothing more. Whether a process listens on a port at that address, or answers correctly, is known only after connecting and sending a request.") },
      { id: "ttl-role", prompt: t("record TTL의 역할은?", "What is a record TTL for?"), options: [option("tcp-timeout", "TCP connect timeout", "TCP connect timeout"), option("packet-hops", "IP packet의 hop 수", "IP packet hop count"), option("cache-lifetime", "출처를 다시 확인할 시점", "When to reconsult the source")], correctAnswer: "cache-lifetime", explanation: t("record TTL은 resolver가 답을 cache에 둘 수 있는 초 단위 시간입니다. 지나면 출처에 다시 물어야 합니다. IP header의 TTL(hop 수 제한)과 이름만 같을 뿐 다른 값이고, TCP 연결 timeout과도 무관합니다.", "A record TTL is the number of seconds a resolver may keep the answer in its cache; after that it must ask the source again. It shares only a name with the IP header's TTL, which limits hops, and has nothing to do with TCP connect timeouts.") },
      { id: "resolver-evidence", prompt: t("application이 실제로 사용하는 이름 해석 결과를 보는 명령은?", "Which command shows name resolution as used by applications?"), options: [option("ss", "ss -lnt", "ss -lnt"), option("getent", "getent hosts", "getent hosts"), option("ip-route", "ip route show", "ip route show")], correctAnswer: "getent", explanation: t("getent는 application과 같은 libc 이름 해석 경로(/etc/nsswitch.conf, /etc/hosts, 그다음 DNS)를 거칩니다. dig는 DNS 서버에 직접 묻기 때문에 /etc/hosts가 가로채는 경우를 보여 주지 못합니다. ip route와 ss는 이름을 다루지 않습니다.", "getent follows the same libc resolution path as applications: /etc/nsswitch.conf, /etc/hosts, then DNS. dig asks a DNS server directly, so it cannot show an /etc/hosts entry taking precedence. ip route and ss do not deal with names at all.") },
      { id: "refused-boundary", prompt: t("정확한 주소에서 connection refused가 뜻하는 것은?", "What does connection refused mean when the address is correct?"), options: [option("dns-nxdomain", "DNS NXDOMAIN", "DNS NXDOMAIN"), option("no-route", "호스트까지 가는 경로가 없음", "There is no route to the host"), option("listener-boundary", "해당 포트에 리스너 없음", "No listener on that port")], correctAnswer: "listener-boundary", explanation: t("connection refused는 SYN이 그 주소의 호스트까지 도달했고 그 호스트가 RST로 답했다는 뜻입니다. 이름 해석과 왕복 경로는 이미 통과했고, 남은 실패 경계는 그 포트의 listener입니다. 경로가 없었다면 timeout이나 unreachable이 났을 것입니다.", "Connection refused means the SYN reached the host at that address and the host answered with RST. Name resolution and the round-trip path have already worked; the failed boundary is the listener on that port. A missing route would have produced a timeout or an unreachable error instead.") },
      { id: "full-reachability", prompt: t("서비스 도달을 끝까지 증명하는 것은?", "What proves service reachability end to end?"), options: [option("arp-only", "ARP entry 하나", "An ARP entry alone"), option("expected-response", "기대한 서비스 응답", "The expected service response"), option("a-record-only", "A record 하나", "An A record alone")], correctAnswer: "expected-response", explanation: t("A record나 ARP entry는 경로의 한 경계만 증명합니다. 이름 해석, 연결, 그리고 기대한 application 응답까지 모두 확인해야 서비스에 도달했다고 말할 수 있습니다.", "An A record or an ARP entry each proves one boundary along the way. Only resolution, connection, and the expected application response together show that the service was reached.") },
    ],
    linuxCommands: "getent ahostsv4 api.lab.test\ndig +noall +answer api.lab.test A\nip route get 10.30.0.8\nnc -vz 10.30.0.8 8080\ncurl -v http://api.lab.test:8080/health",
    transfer: { title: t("마지막 장에서는 모든 경계의 증거를 한 진단 순서로 묶습니다", "The final chapter combines evidence from every boundary into one diagnostic order"), body: t("무작정 설정을 바꾸지 않고, 가장 가까운 경계부터 증거를 모아 첫 실패 지점을 찾습니다.", "Instead of changing settings at random, collect evidence from the nearest boundary outward and locate the first failure."), infrastructureChapter: "service-discovery-and-load-balancing" },
  },

  "diagnose-a-linux-network": {
    slug: "diagnose-a-linux-network", number: 6,
    eyebrow: t("연결이 처음 끊긴 지점 찾기", "Finding the first failed step"),
    deck: t("좋은 진단은 명령을 많이 실행하는 일이 아니라 첫 실패 경계를 좁히는 일입니다. interface부터 application response까지 같은 순서로 증거를 정렬합니다.", "Good diagnosis is not running many commands. It is finding the first boundary that failed, by checking in the same order every time: from the interface up to the application's response."),
    objectives: [t("증상을 local, same-link, remote, service 범위로 좁힐 수 있다.", "Narrow symptoms to local, same-link, remote, or service scope."), t("interface부터 application까지 첫 실패 경계를 찾을 수 있다.", "Find the first failed boundary from interface through application."), t("tcpdump의 관찰 위치와 부재 증거를 해석할 수 있다.", "Interpret where tcpdump was run and what an empty capture means."), t("여러 결함이 섞인 사례를 최소 변경과 재검증으로 해결할 수 있다.", "Resolve incidents with more than one fault by making one small change at a time and checking again.")],
    foundation: { title: t("항상 가장 가까운 확실한 사실에서 시작합니다", "Start from the nearest fact you can be sure of"), body: t("link, address, route, neighbor, listener, DNS, connect, response 순서로 확인하면 뒤 단계의 실패를 앞 단계 설정으로 가리는 일을 피할 수 있습니다.", "Check link, address, route, neighbor, listener, name, connection, and response in that order. Then a change you make early cannot hide a failure that lies further along.") },
    boundary: { title: t("패킷이 보이지 않는 위치도 증거입니다", "A place where no packet appears also tells you something"), body: t("송신 interface에는 SYN이 있지만 라우터 egress에는 없다면 두 관찰점 사이가 첫 실패 범위입니다. 단, capture filter와 interface 선택이 맞는지 먼저 확인해야 합니다.", "If a SYN appears on the source interface but not on the router's egress, the first failure lies between those two points. Confirm the capture filter and interface first."), warning: t("ping이 성공했다고 DNS, TCP listener, application까지 정상이라고 보지 마세요.", "A successful ping does not prove DNS, a TCP listener, or a healthy application."),
    },
    figure: {
      kicker: "EXECUTABLE FIGURE · EVIDENCE LADDER",
      title: t("첫 실패 경계가 나타날 때까지 증거를 한 단계씩 쌓으세요", "Check one boundary at a time until the first failure appears"),
      description: t("서비스 요청 하나를 interface, route, packet capture, listener, 이름 해석, 응답의 여섯 관찰 지점에서 따라갑니다.", "Follow one service request past six checkpoints: interface, route, packet capture, listener, name, and response."),
      nodes: [node("link", "링크·주소", "LINK · ADDRESS", "ip link / addr", 85, 90, "evidence"), node("route", "경로·이웃", "ROUTE · NEIGH", "ip route / neigh", 250, 220, "evidence"), node("packet", "패킷 관찰", "PACKET CAPTURE", "tcpdump", 430, 90, "evidence"), node("socket", "소켓", "SOCKET", "ss", 610, 220, "evidence"), node("name", "이름", "NAME", "getent / dig", 770, 90, "evidence"), node("response", "응답", "RESPONSE", "curl", 900, 220, "service")],
      edges: [edge("link-route", "link", "route", "local state", "LOCAL STATE"), edge("route-packet", "route", "packet", "selected path", "SELECTED PATH"), edge("packet-socket", "packet", "socket", "SYN / ACK", "SYN / ACK"), edge("socket-name", "socket", "name", "endpoint", "ENDPOINT"), edge("name-response", "name", "response", "request", "REQUEST")],
      phases: [
        { id: "scope-link", label: t("링크·주소", "Link and address"), command: "ip -br -4 addr", output: ["lo               UNKNOWN        127.0.0.1/8", "eth0             UP             10.20.0.2/24"], activeNodes: ["link"], activeEdges: [], decision: t("local interface 경계는 정상입니다.", "The local interface boundary is healthy."), facts: [fact("eth0", "ETH0", "UP"), fact("IPv4", "IPV4", "10.20.0.2/24")] },
        { id: "scope-route", label: t("경로·이웃", "Route and neighbor"), command: "ip route get 10.30.0.8 && ip neigh show 10.20.0.1", output: ["10.30.0.8 via 10.20.0.1 dev eth0", "10.20.0.1 dev eth0 lladdr 02:00:00:00:00:01 REACHABLE"], activeNodes: ["link", "route"], activeEdges: ["link-route"], decision: t("egress와 다음 홉 해석은 정상입니다.", "Egress and next-hop resolution are healthy."), facts: [fact("egress", "EGRESS", "eth0"), fact("next hop", "NEXT HOP", "10.20.0.1")] },
        { id: "scope-packet", label: t("패킷 위치", "Packet location"), command: "tcpdump -nn -i eth0 'host 10.30.0.8 and tcp port 8080'", output: ["IP 10.20.0.2.49152 > 10.30.0.8.8080: Flags [S], seq 1000, win 64240, length 0", "IP 10.30.0.8.8080 > 10.20.0.2.49152: Flags [S.], seq 5000, ack 1001, win 65160, length 0"] , activeNodes: ["route", "packet", "socket"], activeEdges: ["route-packet", "packet-socket"], decision: t("왕복 SYN이 보여 IP 경로를 통과했습니다.", "Bidirectional SYN traffic proves the IP path."), facts: [fact("outbound", "OUTBOUND", "SYN"), fact("return", "RETURN", "SYN-ACK")] },
        { id: "scope-socket", label: t("listener", "Listener"), command: "ss -lntp 'sport = :8080'", output: ["# run on the server 10.30.0.8: a listener exists only in the socket table of the host that owns it", "LISTEN 0 128 10.30.0.8:8080 0.0.0.0:* users:((\"api\",pid=42,fd=3))"], activeNodes: ["socket"], activeEdges: [], decision: t("서비스 주소에서 listener가 확인됩니다.", "A listener is confirmed on the service address."), facts: [fact("state", "STATE", "LISTEN"), fact("owner", "OWNER", "pid 42") ] },
        { id: "scope-name", label: t("이름·주소", "Name and address"), command: "getent ahostsv4 api.lab.test", output: ["10.30.0.8       STREAM api.lab.test", "10.30.0.8       DGRAM  ", "10.30.0.8       RAW    "], activeNodes: ["socket", "name"], activeEdges: ["socket-name"], decision: t("application resolver도 같은 endpoint를 선택합니다.", "The application resolver selects the same endpoint."), facts: [fact("name", "NAME", "api.lab.test"), fact("address", "ADDRESS", "10.30.0.8")] },
        { id: "scope-response", label: t("응답 검증", "Response proof"), command: "curl -fsS -w '\\nHTTP %{http_code}\\n' http://api.lab.test:8080/health", output: ["{\"status\":\"ok\"}", "HTTP 200"], activeNodes: ["name", "response"], activeEdges: ["name-response"], decision: t("기대한 응답 본문과 HTTP 상태로 전체 경로를 검증했습니다.", "The expected response body and HTTP status verify the entire path."), facts: [fact("HTTP", "HTTP", "200"), fact("body", "BODY", "status=ok")] },
      ],
    },
    incidents: [
      { id: "two-faults", title: t("주소와 listener가 함께 잘못되었습니다", "Address and listener are both wrong"), symptom: t("처음에는 no route, 주소 복구 뒤에는 connection refused가 납니다.", "The first error is no route; after fixing the address, connection is refused."), evidence: "eth0 has 10.21.0.2/24 · service process bound 127.0.0.1:8080", hint: t("통신 전 주소와 통신 후 접속 거절을 시간순으로 나눠 보세요.", "Separate the initial addressing problem from the later connection refusal."), repairs: [repair("change-dns-only", "DNS 주소만 변경", "Change only DNS"), repair("flush-everything", "네트워크 상태 전체 초기화", "Reset all network state"), repair("fix-address-then-listener", "10.20.0.2/24 복구 후 listener를 서비스 주소에 bind", "Restore 10.20.0.2/24, then bind the listener to the service address")], correctRepair: "fix-address-then-listener", explanation: t("두 결함이 앞뒤로 겹쳐 있습니다. 첫 실패를 복구하고 다시 확인한 뒤, 그 확인에서 드러난 다음 실패를 복구합니다.", "Two faults hide behind each other. Repair the first failure, check again, and only then repair what the next check reveals.") },
      { id: "return-path", title: t("SYN은 나가지만 응답이 없습니다", "SYN leaves but no reply returns"), symptom: t("클라이언트 egress에는 SYN, 서버 ingress에는 SYN이 보입니다.", "SYN appears on client egress and server ingress."), evidence: "server route get 10.20.0.2 → unreachable", hint: t("요청이 서버까지 왔습니다. 서버에서 클라이언트로도 길이 있나요?", "The request reached the server. Can it route traffic back to the client?"), repairs: [repair("restart-resolver", "resolver 재시작", "Restart the resolver"), repair("restore-return-route", "서버의 10.20.0.0/24 반환 경로 복구", "Restore the server return route to 10.20.0.0/24"), repair("change-client-port", "client source port 고정", "Pin the client source port")], correctRepair: "restore-return-route", explanation: t("SYN이 도착했으므로 forward path는 정상입니다. 서버에 클라이언트 서브넷으로 돌아가는 경로가 없어 응답을 보내지 못합니다.", "The SYN arrived, so the forward path works. The server cannot send its reply because it has no route back to the client's subnet.") },
      { id: "wrong-answer", title: t("연결되지만 health 검증이 실패합니다", "Connection succeeds but health verification fails"), symptom: t("TCP는 성공하고 HTTP 503을 받습니다.", "TCP succeeds and HTTP 503 is returned."), evidence: "SYN/SYN-ACK/ACK complete · listener present · response body degraded", hint: t("연결은 성립했습니다. 응답 본문에 서비스 상태가 어떻게 표시되나요?", "The connection succeeded. What service state is in the response body?"), repairs: [repair("repair-application-dependency", "application이 기대는 서비스와 health 상태 되살리기", "Restore the application's dependency and health state"), repair("add-arp-entry", "정적 ARP entry 추가", "Add a static ARP entry"), repair("widen-prefix", "client prefix를 /8로 변경", "Change the client prefix to /8")], correctRepair: "repair-application-dependency", explanation: t("TCP가 연결됐고 HTTP가 응답했으므로 네트워크 경계는 모두 정상입니다. 503은 application이 낸 것이므로 그 dependency를 복구합니다.", "TCP connected and HTTP answered, so every network boundary works. The 503 comes from the application: repair its dependency.") },
      { id: "capture-mismatch", title: t("capture에 패킷이 전혀 없습니다", "No packet appears in the capture"), symptom: t("curl은 timeout이지만 tcpdump는 조용합니다.", "curl times out while tcpdump stays silent."), evidence: "capture on eth1 · selected egress is eth0", hint: t("캡처한 장치와 실제로 패킷을 내보내는 장치가 같은가요?", "Compare the capture device with the selected outgoing interface."), repairs: [repair("declare-network-drop", "즉시 방화벽 drop으로 결론", "Immediately conclude firewall drop"), repair("capture-selected-egress", "ip route get으로 고른 eth0에서 다시 capture", "Capture again on eth0 selected by ip route get"), repair("delete-default", "기본 경로 삭제", "Delete the default route")], correctRepair: "capture-selected-egress", explanation: t("패킷이 지나가지 않는 인터페이스에서 capture했습니다. 패킷이 없다고 결론짓기 전에 ip route get이 알려 준 egress에서 다시 capture합니다.", "The capture ran on an interface the packet never uses. Capture on the egress that ip route get reports before concluding anything from silence.") },
    ],
    questions: [
      { id: "first-boundary", prompt: t("진단에서 먼저 찾을 것은?", "What should diagnosis locate first?"), options: [option("most-complex-config", "가장 복잡한 설정", "The most complex configuration"), option("first-failed-boundary", "첫 실패 지점", "First failed step"), option("last-log-line", "마지막 로그 한 줄", "The last log line")], correctAnswer: "first-failed-boundary", explanation: t("경로는 link, address, route, neighbor, listener, 이름, 응답 순으로 서로 의존합니다. 앞 경계가 깨지면 뒤 경계의 증상은 모두 그 결과일 수 있으므로, 증거가 처음 끊기는 곳을 찾아야 원인을 고칠 수 있습니다.", "The boundaries depend on one another in order: link, address, route, neighbor, listener, name, response. When an earlier one fails, every later symptom may be a consequence, so the cause is found where the evidence first breaks.") },
      { id: "capture-absence", prompt: t("tcpdump에 패킷이 없을 때 먼저 확인할 것은?", "What should you check first when tcpdump shows no packet?"), options: [option("observation-point", "관찰 장치와 필터", "Interface and filter"), option("dns-record", "DNS record 삭제", "Delete the DNS record"), option("listener-restart", "listener 재시작", "Restart the listener")], correctAnswer: "observation-point", explanation: t("tcpdump는 지정한 인터페이스에서 filter에 맞는 패킷만 보여 줍니다. 패킷이 다른 인터페이스로 나갔거나 filter가 틀렸다면 정상 트래픽도 보이지 않습니다. 그래서 '없음'을 해석하기 전에 ip route get으로 실제 egress를 확인합니다.", "tcpdump shows only packets on the interface you named that match your filter. If the packet left through another interface, or the filter is wrong, healthy traffic is invisible too. Confirm the real egress with ip route get before interpreting silence.") },
      { id: "ping-scope", prompt: t("ping 성공이 증명하지 못하는 것은?", "What does a successful ping not prove?"), options: [option("application-response", "TCP listener와 application 응답", "A TCP listener and application response"), option("icmp-reply", "ICMP reply", "An ICMP reply"), option("some-ip-return", "일부 IP 왕복", "Some IP return path")], correctAnswer: "application-response", explanation: t("ping은 ICMP echo 요청과 응답이 왕복했다는 것, 곧 IP 수준의 왕복 경로가 있다는 것만 증명합니다. TCP 포트를 듣는 프로세스가 있는지, application이 올바르게 응답하는지는 ICMP가 건드리지 않는 경계입니다.", "ping proves that an ICMP echo request and its reply made the round trip, so some IP path exists in both directions. Whether a process listens on a TCP port, or the application answers correctly, are boundaries ICMP never touches.") },
      { id: "return-evidence", prompt: t("서버 ingress에 SYN이 있고 client에 SYN-ACK가 없을 때 다음 증거는?", "A SYN reaches the server, but no SYN-ACK reaches the client. What should you check next?"), options: [option("client-dns", "client DNS cache만", "Only the client's DNS cache"), option("source-mac", "원격 최종 호스트의 MAC", "The MAC address of the remote host"), option("server-reply-route", "리스너와 복귀 경로", "Listener and return route")], correctAnswer: "server-reply-route", explanation: t("SYN이 서버에 도착했다면 forward path는 통과했습니다. SYN-ACK가 돌아오지 않는 원인은 서버 쪽에 있습니다. 그 포트에 listener가 있는지, 그리고 서버에 클라이언트 주소로 돌아가는 경로가 있는지를 확인합니다.", "A SYN arriving at the server shows the forward path works. The missing SYN-ACK must be explained on the server side: check that a listener exists on that port and that the server has a route back to the client's address.") },
      { id: "repair-proof", prompt: t("복구가 끝났음을 증명하는 방식은?", "How do you prove a repair is complete?"), options: [option("one-command", "한 명령의 exit 0", "One command exits 0"), option("config-saved", "설정 파일 저장", "Save the config file"), option("rerun-end-to-end", "같은 요청 재검증", "Repeat the end-to-end test")], correctAnswer: "rerun-end-to-end", explanation: t("설정 파일을 저장하거나 명령 하나가 0으로 끝난 것은 그 한 단계만 말해 줍니다. 처음 실패했던 요청을 같은 경로로 다시 보내 기대한 응답을 받아야 복구가 끝난 것입니다.", "Saving a config file or one command exiting 0 speaks for that single step. The repair is complete only when the request that originally failed is sent again along the same path and returns the expected response.") },
    ],
    linuxCommands: "ip -br link\nip -br -4 addr\nip route get <service-ip>\nip neigh show\nss -lntp\ngetent ahostsv4 <service-name>\ntcpdump -nn -i <egress> 'host <service-ip>'\ncurl -v http://<service-name>:<port>/health",
    transfer: { title: t("이제 단일 호스트 진단을 격리된 인프라 설계로 확장합니다", "Next, apply single-host diagnosis to the design of isolated infrastructure"), body: t("동일한 interface, route, socket, DNS 증거를 namespace, veth, bridge, NAT, policy와 가용성 경계에 다시 적용합니다. 기초 과정에서 익힌 진단 순서가 설계 검증 규칙이 됩니다.", "Reuse the same interface, route, socket, and DNS evidence across namespaces, veth pairs, bridges, NAT, policy, and availability boundaries. The order you used to diagnose here becomes the order in which you verify a design."), infrastructureChapter: "network-observability-and-capacity" },
  },
};

export function getAdvancedLinuxNetworkingConfig(slug: AdvancedLinuxNetworkingSlug): AdvancedChapterConfig {
  return advancedLinuxNetworkingConfigs[slug];
}

export function evaluateAdvancedIncident(slug: AdvancedLinuxNetworkingSlug, incidentId: string, repairId: string): boolean {
  const incident = advancedLinuxNetworkingConfigs[slug].incidents.find((candidate) => candidate.id === incidentId);
  return incident?.correctRepair === repairId;
}

export function canCompleteAdvancedIncidents(slug: AdvancedLinuxNetworkingSlug, repairs: Readonly<Record<string, string>>): boolean {
  return advancedLinuxNetworkingConfigs[slug].incidents.every((incident) => repairs[incident.id] === incident.correctRepair);
}

export function canCompleteAdvancedChapter(input: { figureComplete: boolean; incidentsComplete: boolean; conceptsMastered: boolean }): boolean {
  return input.figureComplete && input.incidentsComplete && input.conceptsMastered;
}
