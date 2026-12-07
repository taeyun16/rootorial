// Labs that run on the real kernel (unkernel) with the networking image built by
// scripts/linux-image. The learner's shell is the "host" of each chapter (10.20.0.2), or the
// router in the NAT chapter; every other machine is a network namespace the setup script creates.
//
// `expect` is what a correct run prints. The page does not grade with it; scripts/linux-image/
// verify-labs.mjs runs every step in the real image and fails if any output differs, so a lesson
// can never promise output the kernel does not produce.
//
// Keep this file free of imports: the verification script loads it directly with Node.

export type KernelLabText = { ko: string; en: string };

export type KernelLabStep = {
  command: string;
  note: KernelLabText;
  expect?: RegExp;
};

export type KernelLab = {
  id: KernelLabId;
  title: KernelLabText;
  intro: KernelLabText;
  /** Runs once as root after boot, before the learner's first command. Must be idempotent per boot. */
  setup: string;
  steps: KernelLabStep[];
};

export type KernelLabId =
  | "interfaces-addresses-and-loopback"
  | "subnets-neighbors-and-gateways"
  | "routes-and-packet-paths"
  | "sockets-ports-and-tcp"
  | "dns-and-service-reachability"
  | "diagnose-a-linux-network"
  | "egress-nat-and-conntrack"
  | "network-policy-and-firewalls";

const t = (ko: string, en: string): KernelLabText => ({ ko, en });

// One switch (bridge br0 in namespace lan) that the host's eth0 and other machines plug into.
const lanSwitch = `
ip netns add lan
ip -n lan link add br0 type bridge
ip -n lan link set br0 up
ip -n lan link set lo up
ip link set lo up
ip link add eth0 type veth peer name h0 netns lan
ip -n lan link set h0 master br0 up
ip addr add 10.20.0.2/24 dev eth0
ip link set eth0 up
`;

// plug NS IFACE ADDR: a namespace with one interface on the switch.
const plugHelper = `
plug() {
  ip netns list | grep -qx "$1" || ip netns add "$1"
  ip -n "$1" link set lo up
  ip -n "$1" link add "$2" type veth peer name "p-$1-$2" netns lan
  ip -n lan link set "p-$1-$2" master br0 up
  ip -n "$1" addr add "$3" dev "$2"
  ip -n "$1" link set "$2" up
}
# wire A AIF AADDR B BIF BADDR: a point-to-point link between two namespaces.
wire() {
  ip netns list | grep -qx "$4" || ip netns add "$4"
  ip -n "$4" link set lo up
  ip -n "$1" link add "$2" type veth peer name "$5" netns "$4"
  ip -n "$1" addr add "$3" dev "$2"
  ip -n "$1" link set "$2" up
  ip -n "$4" addr add "$6" dev "$5"
  ip -n "$4" link set "$5" up
}
`;

// A tiny HTTP service: answers any request with "ok". busybox has no httpd in this image.
const healthService = `
mkdir -p /usr/local/bin
cat > /usr/local/bin/health <<'SVC'
#!/bin/sh
read -r request
printf 'HTTP/1.0 200 OK\\r\\nContent-Type: text/plain\\r\\nContent-Length: 3\\r\\n\\r\\nok\\n'
SVC
chmod +x /usr/local/bin/health
`;

// The service network of chapters 4-6: api (10.30.0.8) behind gw (10.20.0.1 / 10.30.0.1).
const serviceNetwork = `
${lanSwitch}
${plugHelper}
${healthService}
plug gw lan0 10.20.0.1/24
wire gw svc0 10.30.0.1/24 api eth0 10.30.0.8/24
ip -n api route add default via 10.30.0.1
ip netns exec gw sysctl -q -w net.ipv4.ip_forward=1
ip route add default via 10.20.0.1
`;

export const kernelLabs: Record<KernelLabId, KernelLab> = {
  "interfaces-addresses-and-loopback": {
    id: "interfaces-addresses-and-loopback",
    title: t("실제 커널에서 인터페이스 상태를 하나씩 바꿔 보기", "Change interface state one piece at a time on a real kernel"),
    intro: t(
      "이 셸의 eth0(10.0.0.2/24)은 케이블 건너편 장비(10.0.0.1)에 연결되어 있습니다. 관리 상태, 연결 신호, 주소, loopback을 하나씩 바꾸며 무엇이 달라지는지 보세요.",
      "This shell's eth0 (10.0.0.2/24) is cabled to a device at 10.0.0.1. Change the admin state, the carrier, the address, and loopback one at a time and watch what each changes.",
    ),
    setup: `
ip link set lo up
ip netns add peer
ip -n peer link set lo up
ip link add eth0 type veth peer name eth0 netns peer
ip addr add 10.0.0.2/24 dev eth0
ip link set eth0 up
ip -n peer addr add 10.0.0.1/24 dev eth0
ip -n peer link set eth0 up
sleep 0.3
`,
    steps: [
      {
        command: "ip -br link",
        note: t("lo와 eth0이 있습니다. eth0은 UP입니다.", "lo and eth0 exist; eth0 is UP."),
        expect: /eth0\S*\s+UP\s/,
      },
      {
        command: "cat /sys/class/net/eth0/operstate /sys/class/net/eth0/carrier",
        note: t("운용 상태(operstate)는 up, 연결 신호(carrier)는 1입니다.", "The operational state is up and the carrier is 1."),
        expect: /^up\n1$/m,
      },
      {
        command: "ip link set eth0 down",
        note: t("관리 상태를 내립니다. 사람이 끈 것입니다.", "Take the interface administratively down: a person turned it off."),
      },
      {
        command: "ip link show dev eth0",
        note: t("flag 목록에서 UP이 사라지고 state는 DOWN입니다.", "UP disappears from the flags, and the state is DOWN."),
        expect: /<BROADCAST,MULTICAST,M-DOWN>.*state DOWN|<BROADCAST,MULTICAST>.*state DOWN/,
      },
      {
        command: "ip link set eth0 up",
        note: t("다시 올립니다.", "Bring it back up."),
      },
      {
        command: "ip -n peer link set eth0 down",
        note: t("이번에는 케이블 건너편 장비를 끕니다. 이쪽 설정은 건드리지 않습니다.", "Now turn off the device at the other end of the cable. Nothing on this side changes."),
      },
      {
        command: "ip link show dev eth0; cat /sys/class/net/eth0/carrier",
        note: t(
          "관리 상태는 여전히 UP이지만 NO-CARRIER이고 carrier는 0입니다. 사람이 끈 것과 신호가 끊긴 것은 다른 상태입니다.",
          "The admin state is still UP, but there is NO-CARRIER and carrier is 0. Turned off by a person and losing the signal are different states.",
        ),
        expect: /NO-CARRIER,BROADCAST,MULTICAST,UP[\s\S]*^0$/m,
      },
      {
        command: "ip -n peer link set eth0 up",
        note: t("건너편을 다시 켭니다.", "Turn the other end back on."),
      },
      {
        command: "ip -br -4 addr",
        note: t("주소는 인터페이스와 따로 붙습니다. lo에는 127.0.0.1/8, eth0에는 10.0.0.2/24가 있습니다.", "Addresses are attached separately from the interface: lo has 127.0.0.1/8 and eth0 has 10.0.0.2/24."),
        expect: /eth0\S*\s+UP\s+10\.0\.0\.2\/24/,
      },
      {
        command: "ip route get 10.0.0.2",
        note: t("자기 주소로 보내는 packet은 eth0이 아니라 lo로 갑니다(local).", "A packet to this host's own address goes through lo, not eth0 (local)."),
        expect: /^local 10\.0\.0\.2 dev lo/m,
      },
      {
        command: "ip route get 127.0.0.1",
        note: t("127.0.0.1도 local이고 lo를 지납니다.", "127.0.0.1 is local too and goes through lo."),
        expect: /^local 127\.0\.0\.1 dev lo/m,
      },
      {
        command: "getent ahostsv4 localhost",
        note: t("localhost라는 이름은 /etc/hosts에서 127.0.0.1로 풀립니다.", "The name localhost resolves to 127.0.0.1 from /etc/hosts."),
        expect: /127\.0\.0\.1\s+STREAM localhost/,
      },
      {
        command: "ip link set lo down",
        note: t("loopback을 내립니다.", "Take loopback down."),
      },
      {
        command: "ping -c 1 -W 1 127.0.0.1",
        note: t("주소는 그대로인데 이 호스트 안의 통신이 멈춥니다.", "The address is unchanged, yet traffic inside this host stops."),
        expect: /1 packets transmitted, 0 packets received/,
      },
      {
        command: "ip link set lo up",
        note: t("loopback을 다시 올립니다.", "Bring loopback back up."),
      },
      {
        command: "ping -c 1 -W 1 127.0.0.1",
        note: t("다시 응답합니다.", "It answers again."),
        expect: /1 packets transmitted, 1 packets received/,
      },
    ],
  },

  "subnets-neighbors-and-gateways": {
    id: "subnets-neighbors-and-gateways",
    title: t("실제 커널에서 같은 결정을 확인하기", "Check the same decisions on a real kernel"),
    intro: t(
      "이 셸이 10.20.0.2/24 호스트입니다. 같은 스위치에 10.20.0.44와 게이트웨이 10.20.0.1이 있고, 게이트웨이 너머에 203.0.113.20이 있습니다. 위에서부터 차례로 실행하세요.",
      "This shell is the 10.20.0.2/24 host. The same switch holds 10.20.0.44 and the gateway 10.20.0.1, and 203.0.113.20 sits behind the gateway. Run the steps from the top.",
    ),
    setup: `
${lanSwitch}
${plugHelper}
plug peer eth0 10.20.0.44/24
plug gw lan0 10.20.0.1/24
wire gw wan0 203.0.113.1/24 remote eth0 203.0.113.20/24
ip -n remote route add default via 203.0.113.1
ip netns exec gw sysctl -q -w net.ipv4.ip_forward=1
ip route add default via 10.20.0.1
`,
    steps: [
      {
        command: "ip -4 addr show dev eth0",
        note: t("주소와 prefix 길이(/24)가 같은 링크의 범위를 정합니다.", "The address and its prefix length (/24) define what is on this link."),
        expect: /inet 10\.20\.0\.2\/24/,
      },
      {
        command: "ip route get 10.20.0.44",
        note: t("같은 /24 안이라 via가 없습니다. 상대에게 직접 보냅니다.", "Inside the same /24, so there is no via: the host sends directly."),
        expect: /10\.20\.0\.44 dev eth0 src 10\.20\.0\.2/,
      },
      {
        command: "ip route get 203.0.113.20",
        note: t("/24 밖이라 기본 경로의 게이트웨이(via 10.20.0.1)를 거칩니다.", "Outside the /24, so the default route's gateway (via 10.20.0.1) is used."),
        expect: /203\.0\.113\.20 via 10\.20\.0\.1 dev eth0/,
      },
      {
        command: "ping -c 1 -W 1 10.20.0.44",
        note: t("같은 링크의 상대에게 실제로 보냅니다.", "Send to the neighbor on the same link."),
        expect: /1 packets transmitted, 1 packets received/,
      },
      {
        command: "ping -c 1 -W 1 203.0.113.20",
        note: t("원격 주소에도 보냅니다. 패킷은 게이트웨이를 지납니다.", "Now send to the remote address; the packet crosses the gateway."),
        expect: /1 packets transmitted, 1 packets received/,
      },
      {
        command: "ip neigh show dev eth0",
        note: t(
          "이웃 표에는 10.20.0.44와 10.20.0.1만 있습니다. 203.0.113.20으로 가는 frame도 게이트웨이의 MAC 주소로 나갔기 때문입니다.",
          "The neighbor table holds only 10.20.0.44 and 10.20.0.1: frames for 203.0.113.20 also went to the gateway's MAC address.",
        ),
        expect: /10\.20\.0\.1 lladdr [0-9a-f:]{17}/,
      },
      {
        command: "ip route del default",
        note: t("기본 경로를 지워 봅니다.", "Remove the default route."),
      },
      {
        command: "ip route get 203.0.113.20",
        note: t("이제 원격 주소로 갈 경로가 없습니다. 같은 링크의 10.20.0.44는 여전히 갈 수 있습니다.", "There is no path to the remote address now; 10.20.0.44 on the same link is still reachable."),
        expect: /Network (is )?unreachable/,
      },
      {
        command: "ip route add default via 10.20.0.1",
        note: t("기본 경로를 되돌립니다.", "Put the default route back."),
      },
    ],
  },

  "routes-and-packet-paths": {
    id: "routes-and-packet-paths",
    title: t("실제 커널에서 경로 선택을 확인하기", "Check route selection on a real kernel"),
    intro: t(
      "이 셸(10.20.0.2)에는 두 라우터가 있습니다. 10.20.0.254가 기본 경로이고, 203.0.113.0/24만 10.20.0.1로 갑니다.",
      "This shell (10.20.0.2) has two routers: 10.20.0.254 is the default, and only 203.0.113.0/24 goes via 10.20.0.1.",
    ),
    setup: `
${lanSwitch}
${plugHelper}
plug wan lan0 10.20.0.1/24
plug edge lan0 10.20.0.254/24
wire wan wan0 203.0.113.1/24 remote eth0 203.0.113.20/24
wire edge out0 198.51.100.1/24 other eth0 198.51.100.8/24
ip -n remote route add default via 203.0.113.1
ip -n other route add default via 198.51.100.1
ip netns exec wan sysctl -q -w net.ipv4.ip_forward=1
ip netns exec edge sysctl -q -w net.ipv4.ip_forward=1
ip route add default via 10.20.0.254
ip route add 203.0.113.0/24 via 10.20.0.1
`,
    steps: [
      {
        command: "ip -4 route show",
        note: t("경로 표 전체입니다. 203.0.113.20은 기본 경로와 /24 둘 다에 맞습니다.", "The whole table. 203.0.113.20 matches both the default and the /24."),
        expect: /203\.0\.113\.0\/24 via 10\.20\.0\.1 dev eth0/,
      },
      {
        command: "ip route get 203.0.113.20",
        note: t("더 구체적인 /24가 이깁니다.", "The more specific /24 wins."),
        expect: /203\.0\.113\.20 via 10\.20\.0\.1 dev eth0/,
      },
      {
        command: "ip route get fibmatch 203.0.113.20",
        note: t("fibmatch는 선택된 경로 항목 자체를 보여 줍니다.", "fibmatch prints the route entry that was selected."),
        expect: /^203\.0\.113\.0\/24 via 10\.20\.0\.1 dev eth0/m,
      },
      {
        command: "ip route get 198.51.100.8",
        note: t("구체적인 경로가 없는 주소는 기본 경로로 갑니다.", "An address with no specific route takes the default."),
        expect: /198\.51\.100\.8 via 10\.20\.0\.254 dev eth0/,
      },
      {
        command: "ip route add 203.0.113.0/24 via 10.20.0.254 metric 50",
        note: t("prefix가 같은 경로를 하나 더 넣되 metric을 50으로 둡니다.", "Add a second route with the same prefix, metric 50."),
      },
      {
        command: "ip route get 203.0.113.20",
        note: t("prefix가 같으면 metric이 낮은 쪽(기본 0)이 선택됩니다.", "With equal prefixes, the lower metric (0 by default) wins."),
        expect: /203\.0\.113\.20 via 10\.20\.0\.1 dev eth0/,
      },
      {
        command: "traceroute -n -m 3 -w 1 203.0.113.20",
        note: t(
          "TTL을 1부터 올리며 보냅니다. 첫 줄의 10.20.0.1은 TTL이 0이 된 패킷을 돌려보낸 라우터입니다.",
          "Probes are sent with TTL 1, 2, 3. The first line, 10.20.0.1, is the router that returned the packet whose TTL reached 0.",
        ),
        expect: / 1 {2}10\.20\.0\.1 [\s\S]* 2 {2}203\.0\.113\.20 /,
      },
      {
        command: "ip netns exec wan sysctl -w net.ipv4.ip_forward=0",
        note: t("라우터 wan의 forwarding을 끕니다.", "Turn forwarding off on the wan router."),
        expect: /net\.ipv4\.ip_forward = 0/,
      },
      {
        command: "ping -c 1 -W 1 203.0.113.20",
        note: t("경로는 그대로지만 라우터가 패킷을 넘기지 않습니다.", "The route is unchanged, but the router no longer passes packets on."),
        expect: /1 packets transmitted, 0 packets received/,
      },
      {
        command: "ip netns exec wan sysctl -w net.ipv4.ip_forward=1",
        note: t("forwarding을 다시 켭니다.", "Turn forwarding back on."),
        expect: /net\.ipv4\.ip_forward = 1/,
      },
      {
        command: "ping -c 1 -W 1 203.0.113.20",
        note: t("다시 도착합니다.", "Packets arrive again."),
        expect: /1 packets transmitted, 1 packets received/,
      },
    ],
  },

  "sockets-ports-and-tcp": {
    id: "sockets-ports-and-tcp",
    title: t("실제 커널에서 socket을 확인하기", "Check sockets on a real kernel"),
    intro: t(
      "이 셸(10.20.0.2)에서 게이트웨이 10.20.0.1 너머의 서버 10.30.0.8로 연결합니다. 서버에는 모든 주소의 8080과 127.0.0.1의 9090 listener가 있습니다.",
      "From this shell (10.20.0.2), connect to the server 10.30.0.8 behind the gateway 10.20.0.1. The server listens on 8080 on every address and on 127.0.0.1:9090.",
    ),
    setup: `
${serviceNetwork}
ip netns exec api setsid nc -lk -p 8080 -e cat </dev/null >/dev/null 2>&1 &
ip netns exec api setsid nc -lk -s 127.0.0.1 -p 9090 -e cat </dev/null >/dev/null 2>&1 &
sleep 0.3
`,
    steps: [
      {
        command: "ss -lnt",
        note: t("이 호스트에는 listener가 없습니다. socket은 그것을 만든 namespace에 속합니다.", "This host has no listeners: a socket belongs to the namespace that created it."),
        expect: /Local Address:Port/,
      },
      {
        command: "ip netns exec api ss -lnt",
        note: t("서버 쪽에서 보면 8080은 모든 주소(*)에, 9090은 127.0.0.1에만 묶여 있습니다.", "On the server, 8080 is bound to every address (*) and 9090 only to 127.0.0.1."),
        expect: /127\.0\.0\.1:9090/,
      },
      {
        command: "nc -w 1 -z 10.30.0.8 8080 && echo open",
        note: t("8080에는 연결됩니다.", "Port 8080 accepts the connection."),
        expect: /^open$/m,
      },
      {
        command: "nc -w 1 -z 10.30.0.8 9090 || echo refused",
        note: t("9090은 loopback에만 있어 다른 주소로 온 연결은 거부됩니다.", "9090 listens only on loopback, so a connection to another address is refused."),
        expect: /^refused$/m,
      },
      {
        command: "sleep 30 | nc 10.30.0.8 8080 &",
        note: t("연결 하나를 30초 동안 열어 둡니다.", "Hold one connection open for 30 seconds."),
      },
      {
        command: "ss -tn",
        note: t("이쪽에서 본 4-tuple: 내 주소와 임시 포트, 상대 주소와 8080.", "The 4-tuple from this side: my address and ephemeral port, the peer's address and 8080."),
        expect: /ESTAB\s+\d+\s+\d+\s+10\.20\.0\.2:\d+\s+10\.30\.0\.8:8080/,
      },
      {
        command: "ip netns exec api ss -tn",
        note: t("서버에서 본 같은 연결입니다. 두 쌍의 순서만 바뀝니다.", "The same connection from the server: the two pairs swap places."),
        expect: /ESTAB\s+\d+\s+\d+\s+10\.30\.0\.8:8080\s+10\.20\.0\.2:\d+/,
      },
      {
        command: "ip netns exec api ss -lnt",
        note: t("연결을 받은 뒤에도 listener는 그대로 남아 다음 연결을 기다립니다.", "After accepting, the listener is still there, waiting for the next connection."),
        expect: /:8080/,
      },
      {
        command: "echo hello | nc -w 1 10.30.0.8 8080",
        note: t("서버 프로그램이 읽고 되돌려 보낸 것까지 봐야 애플리케이션이 받았다고 말할 수 있습니다.", "Only a reply from the server program shows that the application actually read the data."),
        expect: /^hello$/m,
      },
    ],
  },

  "dns-and-service-reachability": {
    id: "dns-and-service-reachability",
    title: t("실제 커널에서 이름에서 서비스까지 가기", "Go from a name to a service on a real kernel"),
    intro: t(
      "이 게스트에는 DNS 서버가 없어서 이름은 /etc/hosts가 정합니다. api.lab.test는 동작하는 서버 10.30.0.8을, old.lab.test는 이미 없어진 10.30.0.7을 가리킵니다.",
      "This guest has no DNS server, so /etc/hosts answers names. api.lab.test points at the working server 10.30.0.8, and old.lab.test at 10.30.0.7, which no longer exists.",
    ),
    setup: `
${serviceNetwork}
grep -q api.lab.test /etc/hosts || printf '10.30.0.8 api.lab.test\\n10.30.0.7 old.lab.test\\n' >> /etc/hosts
ip netns exec api setsid nc -lk -p 8080 -e /usr/local/bin/health </dev/null >/dev/null 2>&1 &
sleep 0.3
`,
    steps: [
      {
        command: "getent ahostsv4 api.lab.test",
        note: t("이름이 주소로 풀립니다. 아직 서버에 닿은 것은 아닙니다.", "The name resolves to an address. Nothing has reached the server yet."),
        expect: /10\.30\.0\.8\s+STREAM api\.lab\.test/,
      },
      {
        command: "getent ahostsv4 missing.lab.test; echo exit=$?",
        note: t("모르는 이름은 출력 없이 실패합니다(종료 코드 2).", "An unknown name fails with no output (exit status 2)."),
        expect: /^exit=2$/m,
      },
      {
        command: "ip route get 10.30.0.8",
        note: t("주소까지 가는 경로가 있습니다.", "There is a route to the address."),
        expect: /10\.30\.0\.8 via 10\.20\.0\.1 dev eth0/,
      },
      {
        command: "nc -w 1 -z api.lab.test 8080 && echo open",
        note: t("포트까지 TCP 연결이 됩니다.", "A TCP connection reaches the port."),
        expect: /^open$/m,
      },
      {
        command: "wget -qO- http://api.lab.test:8080/health",
        note: t("애플리케이션이 응답합니다. 여기까지 와야 서비스에 도달했다고 말할 수 있습니다.", "The application answers. Only now can we say the service is reachable."),
        expect: /^ok$/m,
      },
      {
        command: "getent ahostsv4 old.lab.test",
        note: t("이 이름도 풀립니다. 이름이 풀린다고 서버가 있다는 뜻은 아닙니다.", "This name resolves too. A name resolving does not mean a server exists."),
        expect: /10\.30\.0\.7\s+STREAM old\.lab\.test/,
      },
      {
        command: "nc -w 2 -z old.lab.test 8080 || echo unreachable",
        note: t("이름은 맞지만 그 주소에 아무도 없어 연결되지 않습니다.", "The name is fine, but nobody is at that address, so the connection fails."),
        expect: /^unreachable$/m,
      },
    ],
  },

  "diagnose-a-linux-network": {
    id: "diagnose-a-linux-network",
    title: t("실제 커널에서 장애를 진단하기", "Diagnose a fault on a real kernel"),
    intro: t(
      "api.lab.test:8080의 health 응답이 오지 않습니다. 아래 순서대로 한 층씩 확인해 처음 실패하는 곳을 찾고 고치세요.",
      "The health check at api.lab.test:8080 gets no answer. Check one layer at a time in the order below, find the first failing boundary, and fix it.",
    ),
    setup: `
${serviceNetwork}
grep -q api.lab.test /etc/hosts || printf '10.30.0.8 api.lab.test\\n' >> /etc/hosts
ip netns exec api setsid nc -lk -p 8080 -e /usr/local/bin/health </dev/null >/dev/null 2>&1 &
sleep 0.3
ip netns exec gw sysctl -q -w net.ipv4.ip_forward=0
`,
    steps: [
      {
        command: "wget -qO- -T 2 http://api.lab.test:8080/health || echo failed",
        note: t("증상: 응답이 없습니다.", "The symptom: no answer."),
        expect: /^failed$/m,
      },
      {
        command: "ip -br link",
        note: t("링크는 UP입니다.", "The link is UP."),
        expect: /eth0\S*\s+UP/,
      },
      {
        command: "ip -br -4 addr",
        note: t("주소도 있습니다.", "The address is there."),
        expect: /eth0\S*\s+UP\s+10\.20\.0\.2\/24/,
      },
      {
        command: "getent ahostsv4 api.lab.test",
        note: t("이름도 풀립니다.", "The name resolves."),
        expect: /10\.30\.0\.8\s+STREAM/,
      },
      {
        command: "ip route get 10.30.0.8",
        note: t("경로도 있습니다: 게이트웨이 10.20.0.1로 보냅니다.", "There is a route: send to the gateway 10.20.0.1."),
        expect: /10\.30\.0\.8 via 10\.20\.0\.1/,
      },
      {
        command: "ping -c 1 -W 1 10.20.0.1",
        note: t("게이트웨이 자체는 응답합니다.", "The gateway itself answers."),
        expect: /1 packets transmitted, 1 packets received/,
      },
      {
        command: "ping -c 1 -W 1 10.30.0.8",
        note: t("게이트웨이 너머로는 가지 못합니다. 실패는 게이트웨이에서 시작됩니다.", "Nothing gets past the gateway: the failure starts there."),
        expect: /1 packets transmitted, 0 packets received/,
      },
      {
        command: "ip netns exec gw sysctl net.ipv4.ip_forward",
        note: t("원인: 게이트웨이의 forwarding이 꺼져 있습니다.", "The cause: forwarding is off on the gateway."),
        expect: /net\.ipv4\.ip_forward = 0/,
      },
      {
        command: "ip netns exec gw sysctl -w net.ipv4.ip_forward=1",
        note: t("그것 하나만 고칩니다.", "Fix only that."),
        expect: /net\.ipv4\.ip_forward = 1/,
      },
      {
        command: "wget -qO- -T 2 http://api.lab.test:8080/health",
        note: t("처음 증상이 사라졌는지 같은 명령으로 확인합니다.", "Confirm with the same command that the original symptom is gone."),
        expect: /^ok$/m,
      },
    ],
  },

  "egress-nat-and-conntrack": {
    id: "egress-nat-and-conntrack",
    title: t("실제 커널에서 nftables로 SNAT하기", "Source NAT with nftables on a real kernel"),
    intro: t(
      "이 셸이 라우터입니다. client(10.20.0.2)는 lan0 쪽에, 위쪽 망(203.0.113.77)과 서버 198.51.100.20은 wan0(203.0.113.10) 쪽에 있습니다. 위쪽 망은 10.20.0.0/24로 돌아가는 경로를 모릅니다. 이 커널에는 masquerade가 없어 고정 주소로 snat합니다.",
      "This shell is the router. The client (10.20.0.2) is on lan0; the upstream network (203.0.113.77) and the server 198.51.100.20 are on wan0 (203.0.113.10). Upstream has no route back to 10.20.0.0/24. This kernel has no masquerade, so the rule uses snat to a fixed address.",
    ),
    setup: `
${plugHelper}
ip link set lo up
ip netns add client
ip netns add isp
ip netns add upstream
for ns in client isp upstream; do ip -n $ns link set lo up; done
ip link add lan0 type veth peer name eth0 netns client
ip addr add 10.20.0.1/24 dev lan0
ip link set lan0 up
ip -n client addr add 10.20.0.2/24 dev eth0
ip -n client link set eth0 up
ip -n client route add default via 10.20.0.1
ip link add wan0 type veth peer name up0 netns isp
ip addr add 203.0.113.10/24 dev wan0
ip link set wan0 up
ip -n isp addr add 203.0.113.77/24 dev up0
ip -n isp link set up0 up
wire isp srv0 198.51.100.1/24 upstream eth0 198.51.100.20/24
ip -n upstream route add default via 198.51.100.1
ip netns exec isp sysctl -q -w net.ipv4.ip_forward=1
sysctl -q -w net.ipv4.ip_forward=1
ip route add default via 203.0.113.77
ip netns exec upstream setsid nc -lk -p 443 -e cat </dev/null >/dev/null 2>&1 &
sleep 0.3
`,
    steps: [
      {
        command: "ip netns exec client ping -c 1 -W 1 198.51.100.20",
        note: t(
          "요청은 나가지만 응답이 없습니다. 서버는 10.20.0.2로 답하려 하는데, 위쪽 망은 그 주소로 가는 길을 모릅니다.",
          "The request goes out but no reply comes back: the server answers 10.20.0.2, and upstream has no way to reach it.",
        ),
        expect: /1 packets transmitted, 0 packets received/,
      },
      {
        command: "nft list ruleset",
        note: t("규칙이 아직 하나도 없습니다.", "There are no rules yet."),
      },
      {
        command: "nft add table ip nat",
        note: t("NAT 규칙을 담을 table을 만듭니다.", "Create a table for the NAT rules."),
      },
      {
        command: "nft 'add chain ip nat postrouting { type nat hook postrouting priority srcnat; }'",
        note: t("나가는 쪽(postrouting) hook에 nat chain을 겁니다. source를 바꾸는 규칙은 여기에 둡니다.", "Attach a nat chain to the outgoing (postrouting) hook. Rules that rewrite the source go here."),
      },
      {
        command: "nft add rule ip nat postrouting oifname wan0 counter snat to 203.0.113.10",
        note: t("wan0으로 나가는 패킷의 source를 라우터의 주소로 바꿉니다.", "Rewrite the source of packets leaving through wan0 to the router's own address."),
      },
      {
        command: "ip netns exec client ping -c 1 -W 1 198.51.100.20",
        note: t("이제 응답이 돌아옵니다.", "Replies come back now."),
        expect: /1 packets transmitted, 1 packets received/,
      },
      {
        command: "conntrack -L",
        note: t(
          "conntrack 항목 하나에 두 방향이 있습니다. 앞쪽은 client가 보낸 원래 주소, 뒤쪽은 응답이 올 주소(203.0.113.10)입니다. 응답은 이 항목을 보고 10.20.0.2로 되돌려집니다.",
          "One conntrack entry holds both directions: first the client's original addresses, then the address the reply comes to (203.0.113.10). The reply is translated back to 10.20.0.2 using this entry.",
        ),
        expect: /src=10\.20\.0\.2 dst=198\.51\.100\.20 .*src=198\.51\.100\.20 dst=203\.0\.113\.10/,
      },
      {
        command: "nft list ruleset",
        note: t("규칙의 counter는 첫 패킷만 셉니다. 같은 흐름의 다음 패킷은 conntrack이 처리합니다.", "The rule's counter sees only the first packet; later packets of the same flow are handled by conntrack."),
        expect: /counter packets 1 bytes \d+ snat to 203\.0\.113\.10/,
      },
      {
        command: "ip netns exec client sh -c 'sleep 20 | nc 198.51.100.20 443 &'",
        note: t("client에서 TCP 연결을 하나 열어 둡니다.", "Open a TCP connection from the client and keep it open."),
      },
      {
        command: "ip netns exec upstream ss -tn",
        note: t("서버가 보는 상대 주소는 client가 아니라 라우터의 203.0.113.10입니다.", "The server sees the router's 203.0.113.10 as its peer, not the client."),
        expect: /198\.51\.100\.20:443\s+203\.0\.113\.10:\d+/,
      },
    ],
  },

  "network-policy-and-firewalls": {
    id: "network-policy-and-firewalls",
    title: t("실제 커널에서 최소 허용 정책 만들기", "Build a least-allow policy on a real kernel"),
    intro: t(
      "이 셸이 router입니다. client(10.20.0.2)는 lan0 쪽, app(10.30.0.2, 8080과 22를 열어 둠)은 app0 쪽, 외부 호스트(198.51.100.25)는 wan0(198.51.100.10) 쪽에 있습니다. router 자신도 22를 열어 둡니다. 처음에는 규칙이 없어 모두 통과합니다. 이 브라우저 커널에는 연결 상태를 보는 `ct state` 조건이 없어서, 응답 방향을 규칙으로 직접 적습니다.",
      "This shell is the router. The client (10.20.0.2) is on lan0, the app (10.30.0.2, listening on 8080 and 22) on app0, and an outside host (198.51.100.25) on wan0 (198.51.100.10). The router itself also listens on 22. There are no rules yet, so everything gets through. This in-browser kernel has no `ct state` match, so the reply direction is written as a rule of its own.",
    ),
    setup: `
${plugHelper}
ip link set lo up
for ns in client app outside; do ip netns add $ns; ip -n $ns link set lo up; done
ip link add lan0 type veth peer name eth0 netns client
ip link add app0 type veth peer name eth0 netns app
ip link add wan0 type veth peer name eth0 netns outside
ip addr add 10.20.0.1/24 dev lan0
ip addr add 10.30.0.1/24 dev app0
ip addr add 198.51.100.10/24 dev wan0
for i in lan0 app0 wan0; do ip link set $i up; done
ip -n client addr add 10.20.0.2/24 dev eth0
ip -n app addr add 10.30.0.2/24 dev eth0
ip -n outside addr add 198.51.100.25/24 dev eth0
for ns in client app outside; do ip -n $ns link set eth0 up; done
ip -n client route add default via 10.20.0.1
ip -n app route add default via 10.30.0.1
ip -n outside route add default via 198.51.100.10
sysctl -q -w net.ipv4.ip_forward=1
ip netns exec app setsid nc -lk -p 8080 -e cat </dev/null >/dev/null 2>&1 &
ip netns exec app setsid nc -lk -p 22 -e cat </dev/null >/dev/null 2>&1 &
setsid nc -lk -p 22 -e cat </dev/null >/dev/null 2>&1 &
sleep 0.3
`,
    steps: [
      {
        command: "ip netns exec outside nc -w 1 -z 10.30.0.2 8080 && echo open",
        note: t("규칙이 없으니 외부에서도 app에 닿습니다.", "With no rules, the outside host reaches the app."),
        expect: /^open$/m,
      },
      {
        command: "nft add table ip filter",
        note: t("규칙을 담을 table을 만듭니다.", "Create a table to hold the rules."),
      },
      {
        command: "nft 'add chain ip filter forward { type filter hook forward priority filter; policy drop; }'",
        note: t("router를 지나가는 packet(forward hook)의 기본 처리를 drop으로 둡니다.", "Set the default for packets passing through the router (the forward hook) to drop."),
      },
      {
        command: "ip netns exec client nc -w 1 -z 10.30.0.2 8080 || echo blocked",
        note: t("이제 아무것도 지나가지 못합니다. 허용할 것을 하나씩 더합니다.", "Now nothing gets through. Add what should be allowed, one rule at a time."),
        expect: /^blocked$/m,
      },
      {
        command: "nft add rule ip filter forward ip saddr 10.20.0.2 ip daddr 10.30.0.2 tcp dport 8080 accept",
        note: t("client에서 app:8080으로 가는 packet을 허용합니다.", "Allow packets from the client to app:8080."),
      },
      {
        command: "ip netns exec client nc -w 1 -z 10.30.0.2 8080 || echo blocked",
        note: t(
          "여전히 막힙니다. 요청은 지나가지만 app의 응답(10.30.0.2:8080 → 10.20.0.2)은 어느 규칙에도 맞지 않아 기본 drop에 걸립니다.",
          "Still blocked. The request passes, but the app's reply (10.30.0.2:8080 → 10.20.0.2) matches no rule and falls to the default drop.",
        ),
        expect: /^blocked$/m,
      },
      {
        command: "nft add rule ip filter forward ip saddr 10.30.0.2 ip daddr 10.20.0.2 tcp sport 8080 accept",
        note: t(
          "응답 방향을 허용합니다. 보통의 Linux에서는 `ct state established accept` 한 줄이 conntrack으로 이 일을 합니다. 이 규칙은 그보다 넓어서, 요청이 없어도 app의 8080에서 나온 packet을 통과시킵니다.",
          "Allow the reply direction. On a usual Linux kernel, the single rule `ct state established accept` does this using conntrack. This rule is wider: it passes any packet from app port 8080, requested or not.",
        ),
      },
      {
        command: "nft add rule ip filter forward counter drop",
        note: t("나머지는 세면서 버립니다. 무엇이 막혔는지 나중에 볼 수 있습니다.", "Count and drop the rest, so you can see later what was blocked."),
      },
      {
        command: "ip netns exec client nc -w 1 -z 10.30.0.2 8080 && echo open",
        note: t("필요한 flow가 양방향으로 통과합니다.", "The required flow now passes in both directions."),
        expect: /^open$/m,
      },
      {
        command: "ip netns exec client nc -w 1 -z 10.30.0.2 22 || echo blocked",
        note: t("같은 client라도 22는 허용하지 않았습니다.", "Port 22 was never allowed, even from the same client."),
        expect: /^blocked$/m,
      },
      {
        command: "ip netns exec outside nc -w 1 -z 10.30.0.2 8080 || echo blocked",
        note: t("외부 호스트는 같은 port라도 막힙니다.", "The outside host is blocked, even on the same port."),
        expect: /^blocked$/m,
      },
      {
        command: "nft list chain ip filter forward",
        note: t("규칙은 위에서부터 차례로 맞춰 봅니다. 마지막 drop 규칙의 counter가 막힌 packet을 셉니다.", "Rules are tried from the top. The counter on the final drop rule counts the blocked packets."),
        expect: /counter packets [1-9]\d* bytes \d+ drop/,
      },
      {
        command: "ip netns exec outside nc -w 1 -z 198.51.100.10 22 && echo open",
        note: t(
          "router 자신의 22에는 여전히 닿습니다. router로 들어오는 packet은 forward가 아니라 input hook을 지납니다.",
          "The router's own port 22 is still reachable: packets addressed to the router take the input hook, not forward.",
        ),
        expect: /^open$/m,
      },
      {
        command: "nft 'add chain ip filter input { type filter hook input priority filter; policy drop; }'",
        note: t("input hook에도 기본 drop chain을 겁니다.", "Attach a default-drop chain to the input hook too."),
      },
      {
        command: "nft add rule ip filter input iif lo accept",
        note: t("router 안의 통신(loopback)은 허용합니다.", "Allow traffic inside the router (loopback)."),
      },
      {
        command: "ip netns exec outside nc -w 1 -z 198.51.100.10 22 || echo blocked",
        note: t("이제 router의 22도 외부에서 막힙니다.", "Now the router's port 22 is blocked from outside as well."),
        expect: /^blocked$/m,
      },
    ],
  },
};
