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
        "선택된 경로 하나는 세 가지를 함께 정합니다. 패킷이 나갈 인터페이스(dev), 다음 홉(via, 같은 링크라면 목적지 자체), 그리고 패킷에 적힐 출발지 주소(src)입니다. ip route get은 목적지 하나에 대해 이 셋을 한 줄로 보여 줍니다.",
        "One selected route fixes three things together: the interface the packet leaves through (dev), the next hop (via, or the destination itself when it is on-link), and the source address written into the packet (src). ip route get prints all three on one line for a single destination.",
      ),
    ],
    boundary: [
      t(
        "라우터가 프레임을 새로 만드는 까닭은 MAC 주소가 링크 하나 안에서만 의미가 있기 때문입니다. 라우터의 링크 A 쪽 인터페이스는 프레임에 자기 MAC이 적혀 있어서 그 프레임을 받았습니다. 패킷을 이어 보내려면 라우터가 자기 라우팅 표를 조회하고, 링크 B에서 다음 홉의 MAC을 ARP로 알아낸 뒤 그 링크용 Ethernet header를 새로 붙입니다. IP header의 출발지와 목적지는 건드리지 않습니다.",
        "A router rebuilds the frame because a MAC address has meaning only on one link. The router's interface on link A received the frame because the frame carried that interface's MAC. To send the packet on, the router consults its own routing table, resolves the next hop's MAC on link B with ARP, and attaches a new Ethernet header for that link. The source and destination in the IP header are left alone.",
      ),
      t(
        "TTL은 라우팅 루프에 빠진 패킷이 영원히 돌지 않게 하려고 있습니다. 라우터마다 TTL을 1 줄이고, 0이 되면 패킷을 버린 뒤 출발지에 ICMP time exceeded를 돌려보냅니다. 그리고 Linux 호스트는 net.ipv4.ip_forward가 1일 때만 인터페이스 사이에서 패킷을 전달합니다. 0이면 다른 호스트로 가는 패킷은 도착하자마자 버려지며, 아래 세 번째 장애가 이 경우입니다.",
        "TTL exists so that a packet caught in a routing loop does not circulate forever. Each router decrements TTL by one and, at 0, discards the packet and returns ICMP time exceeded to the source. Separately, a Linux host forwards packets between its interfaces only when net.ipv4.ip_forward is 1. At 0, a packet addressed to another host is dropped on arrival, which is the third incident below.",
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
        "TCP는 패킷이 아니라 바이트에 번호를 붙입니다. 그림에서 클라이언트는 sequence 1001부터 5바이트를 보내고 서버 커널은 ack 1006으로 답합니다. 1006 앞의 바이트를 모두 받았다는 뜻입니다. 커널은 바이트가 socket의 receive queue에 들어오면 application과 상관없이 ACK를 보냅니다. application이 recv를 부르지 않으면 ACK는 계속 나가면서 queue(ss의 Recv-Q)만 커지고, receive window가 다 차면 보내는 쪽이 멈춥니다.",
        "TCP numbers bytes, not packets. In the figure the client sends 5 bytes starting at sequence 1001, and the server's kernel answers ack 1006: every byte before 1006 has arrived. The kernel sends that ACK on its own as soon as the bytes are in the socket's receive queue. If the application never calls recv, ACKs keep going out while the queue (Recv-Q in ss) grows, until the receive window is full and the sender has to stop.",
      ),
      t(
        "연결은 양쪽이 FIN을 보내고 서로 ACK해야 닫힙니다. 먼저 닫은 쪽(active close)은 마지막 ACK를 보낸 뒤 TIME-WAIT 상태로 남습니다. Linux에서는 60초입니다. 그동안 같은 4-tuple은 새 연결에 쓰이지 않으므로, 늦게 도착한 옛 연결의 패킷이 새 연결에 섞이지 않습니다. 짧은 연결을 아주 많이 여는 쪽에 TIME-WAIT가 쌓이는 이유입니다. listener가 없는 포트에 SYN이 오면 커널은 RST로 답하고, 보내는 쪽은 이것을 connection refused로 봅니다.",
        "A connection closes when each side has sent a FIN and the other has acknowledged it. The side that closes first (the active close) stays in TIME-WAIT after sending the last ACK: 60 seconds on Linux. During that time the same four-tuple is not reused, so late packets from the old connection cannot slip into a new one. This is why TIME-WAIT piles up on whichever side opens and closes many short connections. When a SYN arrives for a port with no listener, the kernel answers with RST, and the sender reports connection refused.",
      ),
      t(
        "UDP에는 연결도 handshake도 없습니다. socket은 데이터그램을 받을 준비만 하고, ss는 그 상태를 UNCONN으로 적습니다. 받는 socket이 없는 포트로 보내면 상대 커널이 ICMP port unreachable을 돌려줄 수 있지만, 한 번 보내고 마는 프로그램은 그것을 오류로 알리지 않습니다. 그래서 UDP 서비스가 살아 있는지는 응답이 돌아오는지로만 확인할 수 있습니다.",
        "UDP has no connection and no handshake. A socket is only ready to receive datagrams, and ss shows that state as UNCONN. Sending to a port with no socket may make the peer's kernel return ICMP port unreachable, but a program that sends once and moves on does not report it as an error. Whether a UDP service is alive can only be checked by whether an answer comes back.",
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
        "application은 DNS와 직접 통신하지 않습니다. getaddrinfo를 부르면 libc가 /etc/nsswitch.conf에 적힌 순서대로 출처를 찾아봅니다. 보통 /etc/hosts가 먼저이고, 그다음이 /etc/resolv.conf에 적힌 DNS resolver입니다. 이 resolver는 해당 zone의 authoritative server에 물어 실제 record를 받아 오고 그 답을 cache에 둡니다.",
        "An application does not speak DNS itself. It calls getaddrinfo, and libc consults the sources listed in /etc/nsswitch.conf in order: usually /etc/hosts first, then the DNS resolver named in /etc/resolv.conf. That resolver asks the zone's authoritative servers, which hold the actual record, and keeps the answer in its cache.",
      ),
      t(
        "record마다 초 단위 TTL이 붙습니다. resolver는 TTL이 남아 있는 동안 cache의 답을 다시 쓸 수 있고, 다 지나면 다시 물어야 합니다. 따라서 record를 바꾼 뒤에도 클라이언트는 최대 TTL만큼 이전 주소를 계속 쓸 수 있으며, 아래 두 번째 장애가 이 경우입니다. TTL을 짧게 잡으면 이 구간이 줄어드는 대신 질의가 늘어납니다. 이 TTL은 3장에서 본 IP header의 TTL(라우터 hop 수)과 이름만 같은 다른 값입니다.",
        "Every record carries a TTL in seconds. A resolver may reuse a cached answer while TTL remains and must ask again once it has run out. After a record changes, clients can therefore keep using the old address for up to one TTL, which is the second incident below. A shorter TTL narrows that window at the cost of more queries. This TTL is unrelated to the IP header's TTL from chapter 3, which counts router hops; the two only share a name.",
      ),
      t(
        "이름 하나에 주소가 여럿일 수 있습니다(A record 여러 개, 또는 /etc/hosts의 여러 줄). getaddrinfo는 주소를 모두 돌려주고, 대부분의 클라이언트는 앞의 주소부터 연결을 시도합니다. 그래서 요청 하나가 성공해도 나머지 주소가 살아 있다는 뜻은 아닙니다. 주소마다 따로 확인해야 합니다.",
        "One name can have several addresses (several A records, or several lines in /etc/hosts). getaddrinfo returns them all, and most clients try them from the first. One successful request therefore says nothing about the other addresses; each has to be checked on its own.",
      ),
      t(
        "DNS의 답은 record의 모음이고, record마다 type이 있습니다. A는 IPv4 주소, CNAME은 다른 이름, TXT는 글입니다. 답의 머리에는 결과 코드(rcode)가 있습니다. NOERROR는 답이 있다는 뜻이고, NXDOMAIN은 서버가 그런 이름이 없다고 답한 것입니다. 서버에 닿지 못해 답이 아예 없는 것은 이 둘과 다른 실패라서, 이름이 아니라 DNS 서버까지의 경로와 서버 자체를 봐야 합니다. 그리고 dig·drill 같은 도구는 DNS 서버에만 묻지만, 애플리케이션은 /etc/hosts를 먼저 봅니다. 둘의 답이 다르면 hosts 파일이 원인일 수 있습니다.",
        "A DNS answer is a set of records, and every record has a type: A is an IPv4 address, CNAME is another name, TXT is text. The header carries a result code (rcode). NOERROR means there is an answer; NXDOMAIN means the server replied that the name does not exist. Getting no reply at all because the server cannot be reached is a different failure from both, and the thing to check is the path to the DNS server and the server itself, not the name. Tools such as dig and drill ask only the DNS server, while applications read /etc/hosts first; when the two disagree, the hosts file may be why.",
      ),
    ],
    boundary: [
      t(
        "네 질문은 각각 확인하는 도구와 실패했을 때의 모습이 다릅니다. 이름은 getent나 dig로 확인하고, 실패하면 NXDOMAIN이나 resolver timeout이 납니다. 경로는 ip route get으로 확인하고, 실패하면 Network is unreachable이 납니다. TCP는 nc -vz나 ss로 확인합니다. connection refused는 호스트가 RST로 답했다는 뜻이므로 listener가 없는 것이고, timeout은 아무 답도 돌아오지 않았다는 뜻이므로 경로, 방화벽, 또는 호스트 자체를 의심합니다. application은 curl로 확인하고, 실패하면 오류 status나 기대와 다른 본문이 옵니다.",
        "Each of the four questions has its own tool and its own failure signature. Name: check with getent or dig; failure is NXDOMAIN or a resolver timeout. Route: check with ip route get; failure is Network is unreachable. TCP: check with nc -vz or ss; connection refused means the host answered with RST, so nothing listens there, while a timeout means no answer came back, so suspect the path, a firewall, or the host itself. Application: check with curl; failure is an error status or an unexpected body.",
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
        "순서는 의존 관계를 따릅니다. 경로는 인터페이스가 UP이고 주소가 있어야 쓸 수 있고, ARP는 경로가 다음 홉을 정한 뒤에 일어나며, SYN은 ARP가 성공해야 나가고, listener는 SYN이 도착한 뒤에야 의미가 있습니다. 앞 경계가 깨진 채로 뒤 경계를 고치면 증상이 그대로여서 아무것도 알 수 없습니다.",
        "The order follows dependency. A route is usable only when the interface is up and has an address; ARP runs only after a route has chosen a next hop; a SYN leaves only after ARP succeeded; a listener matters only once the SYN arrives. Fixing a later boundary while an earlier one is broken leaves the symptom unchanged and teaches you nothing.",
      ),
      t(
        "명령을 실행하기 전에 두 질문으로 범위를 좁힙니다. 한 목적지만 실패하는가, 모든 목적지가 실패하는가? 한 호스트에서만 실패하는가, 여러 호스트에서 실패하는가? 한 호스트에서 모든 목적지가 실패하면 그 호스트의 링크·주소·기본 경로를 봅니다. 여러 호스트에서 한 목적지만 실패하면 그 서버의 listener나 돌아오는 경로를 봅니다.",
        "Before running commands, narrow the scope with two questions. Does one destination fail, or every destination? Does it fail from one host, or from several? Every destination failing from one host points at that host's link, address, or default route. One destination failing from several hosts points at that server's listener or its return route.",
      ),
      t(
        "오류 문구는 경계의 이름입니다. Network is unreachable은 일치하는 경로가 없다는 뜻이고, No route to host는 다음 홉의 ARP가 실패했다는 뜻입니다. Connection refused는 호스트에 닿았지만 listener가 없다는 뜻이고, Connection timed out은 답이 돌아오지 않았다는 뜻이며, Could not resolve host는 이름 해석이 실패했다는 뜻입니다.",
        "An error message names a boundary. Network is unreachable means no route matched. No route to host means ARP for the next hop failed. Connection refused means the host was reached but nothing listens. Connection timed out means no answer came back, and Could not resolve host means name resolution failed.",
      ),
      t(
        "두 가지 장애는 앞의 순서로 걸러지지 않습니다. 첫째는 특정 포트만 버리는 방화벽입니다. ping은 되고 다른 포트는 바로 거절(RST)되는데 그 포트만 timeout이면, 경로가 아니라 그 포트의 패킷을 버리는 규칙을 찾습니다. 둘째는 MTU입니다. 연결과 작은 응답은 되는데 큰 응답만 멈추면, 경로 중간의 MTU가 작고 그것을 알리는 ICMP(fragmentation needed)가 어딘가에서 버려지는 경우입니다. 보내는 쪽이 path MTU를 배웠는지는 ip route get의 cache 줄에 mtu가 있는지로 확인합니다.",
        "Two faults slip past the order above. The first is a firewall that drops one port. If ping works and other ports are refused at once (RST) while that one port times out, look for a rule dropping that port, not for a route problem. The second is MTU. If connections and small responses work but large responses stall, a link in the middle has a smaller MTU and the ICMP message that reports it (fragmentation needed) is being dropped somewhere. Whether the sender has learned the path MTU shows as mtu on the cache line of ip route get.",
      ),
    ],
    boundary: [
      t(
        "capture는 인터페이스 하나, filter 하나, 시간 구간 하나에 대한 진술입니다. \"여기에 패킷이 없다\"는 그만큼만 뜻합니다. 그래서 capture 위치는 ip route get이 알려 준 egress로 정하고, filter는 추적하는 flow의 host와 port로 쓰며, 이웃한 두 지점을 비교합니다. SYN이 클라이언트 egress에는 보이고 라우터 egress에는 보이지 않는다면 실패는 라우터 안, 곧 forwarding이나 filter 규칙에 있습니다.",
        "A capture is a statement about one interface, one filter, and one time window. \"No packet here\" means exactly that much. So take the capture point from the egress that ip route get reports, write the filter from the host and port of the flow you are tracing, and compare two adjacent points. A SYN that is visible on the client's egress but not on the router's egress places the failure inside the router: forwarding or a filter rule.",
      ),
    ],
  },
};
