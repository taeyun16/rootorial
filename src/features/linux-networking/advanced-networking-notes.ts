import type { AdvancedLinuxNetworkingSlug, LocalizedText } from "./advanced-networking.ts";

/**
 * The explanation that carries chapters 3–6 from one step to the next: what the chapter assumes,
 * how the mechanism works, and why each observation proves only what it proves.
 * The chapter config holds the one-paragraph statement; these paragraphs follow it.
 */
export type AdvancedChapterNotes = Readonly<{
  prerequisite: LocalizedText;
  foundation: readonly LocalizedText[];
  boundary: readonly LocalizedText[];
}>;

const t = (ko: string, en: string): LocalizedText => Object.freeze({ ko, en });

export const advancedChapterNotes: Record<AdvancedLinuxNetworkingSlug, AdvancedChapterNotes> = {
  "routes-and-packet-paths": {
    prerequisite: t(
      "이 장은 2장에서 이어집니다. 호스트는 프리픽스로 같은 링크와 원격을 가르고, 다음 홉의 MAC을 ARP로 알아냅니다. 이번에는 고를 수 있는 경로가 여러 개입니다.",
      "This chapter continues from chapter 2: a host uses its prefix to tell on-link from remote and resolves the next hop's MAC with ARP. Here the host has several routes to choose from.",
    ),
    foundation: [
      t(
        "조회는 이렇게 진행됩니다. 커널은 경로마다 목적지의 앞쪽 비트가 그 경로의 프리픽스와 같은지 확인합니다. 203.0.113.20은 203.0.113.0/24와 앞 24비트가 같고, 0.0.0.0/0과는 비교할 비트가 하나도 없으므로 언제나 일치합니다. 일치한 경로 가운데 프리픽스가 가장 긴 것이 목적지를 가장 정확히 설명하므로 선택됩니다. ip route show가 행을 출력하는 순서는 선택에 영향을 주지 않습니다.",
        "The lookup works like this. For each route, the kernel checks whether the destination's leading bits equal the route's prefix. 203.0.113.20 agrees with 203.0.113.0/24 in its first 24 bits, and it always matches 0.0.0.0/0, because a /0 compares no bits at all. Among the matches, the longest prefix describes the destination most precisely, so it is selected. The order in which ip route show prints the rows plays no part.",
      ),
      t(
        "metric은 동점일 때만 쓰입니다. 198.51.100.0/24가 서로 다른 게이트웨이로 두 번 적혀 있으면 metric이 낮은 쪽이 선택됩니다. 예비 경로를 표에 넣어 두고도 평소에는 쓰지 않는 방법이 이것입니다. 반대로 metric이 500인 /24는 metric이 0인 기본 경로보다 여전히 먼저 선택됩니다.",
        "A metric only breaks ties. When 198.51.100.0/24 appears twice through different gateways, the entry with the lower metric is selected; this is how a backup path stays in the table without being used. Conversely, a /24 with metric 500 still wins over a default route with metric 0.",
      ),
      t(
        "이 실습에서는 호스트가 출발지 주소를 지정하지 않고 보냅니다. ip route get으로 선택한 인터페이스(dev), 게이트웨이(via가 없으면 여기서는 목적지에 직접 전송), 커널이 고른 출발지 주소(src)를 확인하세요. 이미 출발지 주소가 정해진 패킷을 전달하는 경우와 구분하세요.",
        "In this lab the sending application does not specify a source address. Inspect ip route get for the interface (dev), gateway (via, omitted for our direct route) and selected source address (src). A forwarded packet already has a source address.",
      ),
    ],
    boundary: [
      t(
        "라우터가 프레임을 새로 만드는 까닭은 MAC 주소가 링크 하나 안에서만 의미가 있기 때문입니다. 라우터의 링크 A 쪽 인터페이스는 프레임에 자기 MAC이 적혀 있어서 그 프레임을 받았습니다. 패킷을 이어 보내려면 라우터가 자기 라우팅 표를 조회하고, 링크 B에서 다음 홉의 MAC을 ARP로 알아낸 뒤 그 링크용 Ethernet header를 새로 붙입니다. IP header의 출발지와 목적지는 건드리지 않습니다.",
        "A router rebuilds the frame because a MAC address has meaning only on one link. The router's interface on link A received the frame because the frame carried that interface's MAC. To send the packet on, the router consults its own routing table, resolves the next hop's MAC on link B with ARP, and attaches a new Ethernet header for that link. The source and destination in the IP header are left alone.",
      ),
      t(
        "TTL은 패킷이 무한히 순환하는 것을 막습니다. 여기서는 라우터가 유니캐스트 패킷을 전달할 때마다 TTL을 1 줄이고, 0이 되면 폐기하고 ICMP Time Exceeded로 알립니다. 실제 네트워크에서는 ICMP 오류 생성 제한이나 필터링으로 이 응답이 보이지 않을 수 있습니다. 이 실습의 세 번째 장애는 라우터의 net.ipv4.ip_forward가 0이어서 발생합니다.",
        "TTL prevents endless routing loops. In this example each forwarding hop subtracts one from the unicast packet’s TTL. At zero the router discards it and sends ICMP Time Exceeded. ICMP suppression, rate limits or filtering can prevent a reply from reaching you. In the third incident this router has net.ipv4.ip_forward set to 0.",
      ),
    ],
  },
  "sockets-ports-and-tcp": {
    prerequisite: t(
      "이 장은 3장까지의 내용, 곧 커널이 목적지 IP에 대해 경로와 다음 홉을 고를 수 있다는 것을 전제로 합니다. 그 호스트에 도착한 바이트를 어느 프로세스가 받는지는 포트와 socket이 정합니다.",
      "This chapter assumes chapters 1–3: the kernel can already select a route and next hop for a destination IP. Ports and sockets decide which process on that host receives the bytes.",
    ),
    foundation: [
      t(
        "file descriptor(fd)는 한 프로세스 안에서만 통하는 작은 정수로, 그 프로세스가 연 파일과 socket의 표에서 한 칸을 가리킵니다. fd가 가리키는 socket은 커널 안에 있고 프로토콜 상태를 가지고 있습니다. 패킷에는 fd나 PID가 실리지 않습니다. 패킷이 싣는 것은 주소와 포트이고, 커널은 이 값으로 socket을 찾습니다.",
        "A file descriptor (fd) is a small integer valid only inside one process; it indexes that process's table of open files and sockets. The socket it refers to lives in the kernel and holds the protocol state. No packet carries an fd or a PID. Packets carry addresses and ports, and the kernel uses those to find the socket.",
      ),
      t(
        "서버는 bind로 local 주소와 포트를 차지하고 listen으로 연결 요청을 받기 시작합니다. 클라이언트가 connect를 부르면 SYN이 나가고, 서버 커널이 SYN-ACK로 답하고, 클라이언트가 ACK를 보냅니다. 이 three-way handshake는 두 커널이 끝냅니다. 서버 application은 accept를 불러 연결된 새 socket을 넘겨받을 때에야 관여합니다. 그래서 application이 아직 알아채지 못한 연결도 ESTABLISHED일 수 있습니다.",
        "The server calls bind to claim a local address and port, then listen to start receiving connection requests. When the client calls connect, a SYN goes out, the server's kernel answers SYN-ACK, and the client sends ACK. The two kernels complete this three-way handshake. The server application takes part only when it calls accept and is handed a new connected socket. A connection can therefore be ESTABLISHED before the application has noticed it.",
      ),
      t(
        "bind에 준 주소가 그 listener에 닿을 수 있는 범위를 정합니다. 127.0.0.1은 같은 호스트에서 loopback으로 들어온 연결만 받습니다. 특정 인터페이스 주소는 그 주소로 들어온 연결만, 0.0.0.0은 모든 local 주소로 들어온 연결을 받습니다.",
        "The address given to bind sets who can reach the listener. 127.0.0.1 accepts only connections made over loopback from the same host. A specific interface address accepts connections made to that address, and 0.0.0.0 accepts connections made to any local address.",
      ),
    ],
    boundary: [
      t(
        "TCP는 데이터 바이트에 순서 번호를 붙입니다. 그림의 첫 바이트는 1001이고 5바이트를 모두 받으면 ACK는 1006입니다. 앞선 바이트가 빠짐없이 모였다는 뜻이며 실제 도착 순서는 알 수 없습니다. TCP는 ACK를 잠시 지연할 수 있고 앱의 recv를 기다릴 필요가 없습니다. 앱이 읽지 않으면 Recv-Q가 커지고 수신 윈도가 0이 되면 새 데이터 전송이 제한됩니다.",
        "TCP numbers data bytes. Five bytes starting at 1001 lead to ACK 1006 once the prefix is complete, regardless of arrival order. TCP may delay an ACK and need not wait for the application to call recv. If the application stops reading, Recv-Q can grow and a zero receive window restricts new data.",
      ),
      t(
        "정상적인 양방향 종료에서는 각 방향의 FIN이 확인됩니다. 보통 먼저 닫은 쪽은 마지막 ACK를 보낸 뒤 TIME-WAIT에 머물며 늦은 세그먼트와 FIN 재전송에 대비합니다. Linux의 tcp_tw_reuse는 안전 조건이 맞으면 재사용을 허용할 수 있습니다. RST로 연결이 중단되는 경로도 있습니다. 닫힌 포트에 SYN이 도달하면 일반적으로 RST가 돌아오지만 방화벽도 거절 응답을 만들 수 있습니다.",
        "In an orderly close, a FIN is acknowledged in each direction. The active closer normally enters TIME-WAIT after the last ACK to cover delayed segments and retransmitted FINs. Linux tcp_tw_reuse can permit reuse under safe conditions. A reset can also abort a connection. A SYN reaching a closed port normally elicits a reset, but a firewall can also reject the connection.",
      ),
      t(
        "UDP에는 TCP식 핸드셰이크가 없습니다. 이 예시에서 상대를 지정하지 않은 소켓은 ss에 UNCONN으로 나옵니다. UDP도 connect로 기본 상대를 정할 수 있습니다. 전송이 성공해도 상대의 수신을 보장하지 않으며, ICMP Port Unreachable이 나중에 오류로 전달될 수 있습니다. 서비스 동작은 기대한 응답이나 서버 측 기록으로 확인하세요.",
        "UDP has no TCP-style handshake. Our unconnected socket appears as UNCONN in ss. A UDP application can still call connect to set a default peer. A successful send does not prove that the datagram arrived. ICMP Port Unreachable can surface later as an error. Check the expected response or server-side evidence.",
      ),
    ],
  },
  "dns-and-service-reachability": {
    prerequisite: t(
      "이 장은 4장을 전제로 합니다. connect에는 IP 주소와 포트가 필요합니다. 여기서는 이름에서 그 주소를 얻는 과정과, 주소를 얻었다는 사실이 무엇을 증명하고 무엇을 증명하지 못하는지를 다룹니다.",
      "This chapter assumes chapter 4: connect needs an IP address and a port. Here you see how that address is obtained from a name, and what obtaining it does and does not prove.",
    ),
    foundation: [
      t(
        "glibc에서 getaddrinfo를 쓰면 /etc/nsswitch.conf의 hosts 항목과 각 조회 결과에 따른 규칙이 출처를 결정합니다. files dns라면 보통 /etc/hosts부터 확인합니다. 자체 resolver나 cache를 쓰는 프로그램은 getent와 다른 답을 얻을 수 있습니다.",
        "On glibc, getaddrinfo follows the hosts entry in /etc/nsswitch.conf, including rules for each lookup result. With files dns it normally checks /etc/hosts first. Programs using their own resolver or cache may disagree with getent.",
      ),
      t(
        "DNS TTL은 보통 캐시에서 답을 재사용할 수 있는 최대 시간(초)입니다. 일찍 버리거나 갱신할 수도 있습니다. 이 실습에서는 남은 TTL이 끝나면 다음 조회에서 새로 묻습니다. 두 번째 장애처럼 이미 받은 주소는 기존 TTL이 남아 있는 동안 계속 쓰일 수 있습니다. 갱신 실패 시 만료된 응답을 제공하는 serve-stale 정책은 따로 다룹니다. IP 헤더의 TTL과 구분하세요.",
        "A DNS TTL normally caps cache reuse in seconds. Entries can be evicted or refreshed earlier. This lab refreshes on the next lookup after expiry. A previously cached address can persist for its remaining TTL, as in the second incident. Serving stale data when refresh fails is a separate policy. IP TTL has a different purpose.",
      ),
      t(
        "이름 하나에 주소가 여럿일 수 있습니다(A record 여러 개, 또는 /etc/hosts의 여러 줄). getaddrinfo의 결과와 순서는 주소 계열, 설정과 정책에 따라 다르고, 클라이언트가 여러 주소를 병렬로 시도하기도 합니다. 그래서 요청 하나가 성공해도 나머지 주소가 살아 있다는 뜻은 아닙니다. 주소마다 따로 확인해야 합니다.",
        "One name can have several addresses (several A records, or several lines in /etc/hosts). Address family, configuration and policy affect which addresses getaddrinfo returns and in what order. Clients may try several in parallel. One successful request therefore says nothing about the other addresses; each has to be checked on its own.",
      ),
      t(
        "DNS의 답은 record의 모음이고, record마다 type이 있습니다. A는 IPv4 주소, CNAME은 다른 이름, TXT는 글입니다. 답의 머리에는 결과 코드(rcode)가 있습니다. NOERROR는 오류가 없다는 뜻으로 요청한 레코드가 없어도 나올 수 있고, NXDOMAIN은 서버가 그런 이름이 없다고 답한 것입니다. 서버에 닿지 못해 답이 아예 없는 것은 이 둘과 다른 실패라서, 이름이 아니라 DNS 서버까지의 경로와 서버 자체를 봐야 합니다. dig와 drill은 DNS 응답을 보여 줍니다. getent와 다르면 조회한 주소 계열, NSS 설정, /etc/hosts와 캐시를 비교하세요.",
        "A DNS answer is a set of records, and every record has a type: A is an IPv4 address, CNAME is another name, TXT is text. The header carries a result code (rcode). NOERROR means no error, even if the requested record is absent. NXDOMAIN means the server replied that the name does not exist. Getting no reply at all because the server cannot be reached is a different failure from both, and the thing to check is the path to the DNS server and the server itself, not the name. dig and drill show DNS responses. If getent disagrees, compare address families, NSS configuration, /etc/hosts and caches.",
      ),
    ],
    boundary: [
      t(
        "네 질문은 각각 확인하는 도구와 실패했을 때의 모습이 다릅니다. getent로 시스템 조회 결과를 확인하고, dig로 DNS의 NXDOMAIN 응답과 응답 시간 초과를 구별합니다. 경로는 ip route get으로 확인하고, 실패하면 Network is unreachable이 납니다. TCP는 nc -vz나 ss로 확인합니다. connection refused가 뜨면 서버의 listener와 방화벽의 거절 규칙을 함께 확인하고, timeout은 아무 답도 돌아오지 않았다는 뜻이므로 경로, 방화벽, 또는 호스트 자체를 의심합니다. application은 curl로 확인하고, 실패하면 오류 status나 기대와 다른 본문이 옵니다.",
        "Each of the four questions has its own tool and its own failure signature. Check system lookup with getent. Use dig to distinguish an NXDOMAIN response from a DNS timeout. Route: check with ip route get; failure is Network is unreachable. TCP: check with nc -vz or ss; a refusal calls for checking both listeners and firewall rejection rules, while a timeout means no answer came back, so suspect the path, a firewall, or the host itself. Application: check with curl; failure is an error status or an unexpected body.",
      ),
    ],
  },
  "diagnose-a-linux-network": {
    prerequisite: t(
      "이 장은 앞의 다섯 장을 모두 사용합니다. 링크와 주소(1장), 프리픽스·다음 홉·ARP(2장), 경로(3장), socket(4장), 이름(5장)입니다. 새 개념은 없고, 확인하는 순서를 익힙니다.",
      "This chapter uses all five earlier chapters: link and address (1), prefix, next hop, and ARP (2), routes (3), sockets (4), and names (5). It introduces no new concept; the skill is the order in which you check.",
    ),
    foundation: [
      t(
        "이 실습의 IPv4 이더넷 경로에서 링크·주소와 경로를 먼저 확인합니다. 경로로 다음 홉을 고른 뒤 이웃 표에 쓸 수 있는 MAC 주소가 없으면 ARP로 알아냅니다. 새로 ARP를 하지 않아도 캐시된 주소로 SYN을 보낼 수 있습니다. 패킷이 서버에 도달한 뒤에는 필터와 listener도 확인합니다.",
        "For this IPv4 Ethernet lab, first check link, address and route. The route selects a next hop. If there is no usable neighbor entry, ARP resolves its MAC. A cached entry can carry a SYN without a new ARP exchange. At the server check filtering and the listener.",
      ),
      t(
        "명령을 실행하기 전에 두 질문으로 범위를 좁힙니다. 한 목적지만 실패하는가, 모든 목적지가 실패하는가? 한 호스트에서만 실패하는가, 여러 호스트에서 실패하는가? 한 호스트에서 모든 목적지가 실패하면 그 호스트의 링크·주소·기본 경로를 봅니다. 여러 호스트에서 한 목적지만 실패하면 그 서버의 listener나 돌아오는 경로를 봅니다.",
        "Before running commands, narrow the scope with two questions. Does one destination fail, or every destination? Does it fail from one host, or from several? Every destination failing from one host points at that host's link, address, or default route. One destination failing from several hosts points at that server's listener or its return route.",
      ),
      t(
        "오류 문구는 다음 관측의 단서입니다. Network is unreachable이면 경로를 확인하고, No route to host이면 이웃 해석과 ICMP 거절도 확인합니다. Connection refused이면 listener와 방화벽을 확인합니다. Connection timed out은 답이 돌아오지 않았다는 뜻이며, Could not resolve host는 이름 해석이 실패했다는 뜻입니다.",
        "An error points to the next check. For Network is unreachable inspect routes. For No route to host check neighbor resolution and ICMP rejection too. For Connection refused check listeners and firewall policy. Connection timed out means no answer came back, and Could not resolve host means name resolution failed.",
      ),
      t(
        "ping은 되는데 특정 포트만 시간 초과라면 포트별 필터의 카운터와 양쪽 캡처를 비교하세요. 작은 응답은 오고 큰 응답은 멈출 때는 경로 MTU 문제도 후보입니다. IPv4에서 DF가 설정된 큰 패킷을 전달할 수 없고 ICMP Fragmentation Needed까지 차단되면 이런 현상이 나타날 수 있습니다. 재전송과 크기별 결과를 비교해 원인을 좁히세요.",
        "If ping works but one port times out, compare filter counters and captures on both ends. If small replies arrive but larger ones stall, investigate path MTU. One possible cause is a large IPv4 packet with DF set that cannot be forwarded while ICMP Fragmentation Needed is filtered. Compare retransmissions and results at different sizes before concluding.",
      ),
    ],
    boundary: [
      t(
        "캡처 결과는 관측 지점, 필터, 시간 구간에 한정됩니다. ip route get으로 송신 인터페이스를 확인하고 같은 흐름을 추적하세요. 클라이언트 송신에는 SYN이 보이는데 라우터 송신에는 없다면 먼저 라우터 수신 지점에서도 확인하세요. 수신을 확인한 뒤 경로·전달 설정·필터 카운터를 비교하고 캡처 자체의 누락도 점검합니다.",
        "Captures cover a specific point, filter and time window. Check egress with ip route get and follow the same flow. If a SYN appears at client egress but not router egress, check router ingress too. Once arrival is confirmed, compare routing, forwarding and filter counters and check for missed captures.",
      ),
    ],
  },
};
