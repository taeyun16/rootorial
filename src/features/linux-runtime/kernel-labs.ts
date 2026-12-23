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
  /**
   * The learner picks this step's command before seeing it. The other options are plausible but
   * less informative at this point; each says why. They are never run.
   */
  choose?: { prompt: KernelLabText; others: { command: string; why: KernelLabText }[] };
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
      {
        command: "ip addr del 10.20.0.2/24 dev eth0",
        note: t("이제 prefix를 /26으로 줄여 봅니다. 먼저 /24 주소를 지웁니다.", "Now shrink the prefix to /26. First remove the /24 address."),
      },
      {
        command: "ip addr add 10.20.0.2/26 dev eth0",
        note: t(
          "/26은 마지막 옥텟을 64개씩 나눕니다. 10.20.0.2가 든 블록은 10.20.0.0–10.20.0.63입니다. 아래를 실행하기 전에 10.20.0.44, .63, .64가 각각 어떻게 될지 먼저 적어 보세요.",
          "A /26 splits the last octet into blocks of 64. The block holding 10.20.0.2 is 10.20.0.0–10.20.0.63. Before running the next steps, write down what you expect for 10.20.0.44, .63 and .64.",
        ),
      },
      {
        command: "ip route show",
        note: t(
          "커널이 계산한 네트워크 주소 10.20.0.0/26이 연결 경로로 들어왔습니다. 기본 경로는 없습니다: 주소를 지울 때 그 위에 서 있던 경로도 함께 사라졌습니다.",
          "The kernel computed the network address 10.20.0.0/26 and installed it as the connected route. The default route is gone: it was removed together with the address it relied on.",
        ),
        expect: /^10\.20\.0\.0\/26 dev eth0 proto kernel scope link src 10\.20\.0\.2/m,
      },
      {
        command: "ip route add default via 10.20.0.1",
        note: t("10.20.0.1은 새 /26 안에 있으니 기본 경로를 다시 넣을 수 있습니다.", "10.20.0.1 is inside the new /26, so the default route can go back."),
      },
      {
        command: "ip route get 10.20.0.44",
        note: t("44는 0–63 안이라 여전히 직접 보냅니다.", "44 is within 0–63, so it is still sent directly."),
        expect: /^10\.20\.0\.44 dev eth0 src 10\.20\.0\.2/m,
      },
      {
        command: "ip route get 10.20.0.63",
        note: t("블록의 마지막 주소는 호스트가 아니라 broadcast 주소입니다. 쓸 수 있는 호스트 주소는 .1부터 .62까지입니다.", "The last address of the block is the broadcast address, not a host. Usable host addresses run from .1 to .62."),
        expect: /^broadcast 10\.20\.0\.63 dev eth0/m,
      },
      {
        command: "ip route get 10.20.0.64",
        note: t("64부터는 다음 블록이라, 같은 스위치에 있더라도 이 호스트에게는 원격이고 게이트웨이로 갑니다.", "From 64 on it is the next block: even on the same switch, this host treats it as remote and uses the gateway."),
        expect: /^10\.20\.0\.64 via 10\.20\.0\.1 dev eth0/m,
      },
    ],
  },

  "routes-and-packet-paths": {
    id: "routes-and-packet-paths",
    title: t("실제 커널에서 경로 선택을 확인하기", "Check route selection on a real kernel"),
    intro: t(
      "이 셸(10.20.0.2)의 경로 표는 그림과 같게 시작합니다. 10.20.0.254가 기본 경로(metric 100)이고, 203.0.113.0/24만 10.20.0.1로 갑니다(metric 20). 198.51.100.0/24 경로 두 개는 직접 넣어 metric이 고르는 것을 봅니다.",
      "This shell (10.20.0.2) starts with the same table as the figure: 10.20.0.254 is the default (metric 100), and only 203.0.113.0/24 goes via 10.20.0.1 (metric 20). You add the two 198.51.100.0/24 routes yourself and watch the metric choose.",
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
ip route add default via 10.20.0.254 metric 100
ip route add 203.0.113.0/24 via 10.20.0.1 metric 20
`,
    steps: [
      {
        command: "ip -4 route show",
        note: t("경로 표 전체입니다. 203.0.113.20은 기본 경로와 /24 둘 다에 맞습니다.", "The whole table. 203.0.113.20 matches both the default and the /24."),
        expect: /203\.0\.113\.0\/24 via 10\.20\.0\.1 dev eth0 metric 20/,
      },
      {
        command: "ip route get 203.0.113.20",
        note: t("더 구체적인 /24가 이깁니다. `ip route get`은 metric을 출력하지 않습니다.", "The more specific /24 wins. `ip route get` never prints a metric."),
        expect: /203\.0\.113\.20 via 10\.20\.0\.1 dev eth0/,
      },
      {
        command: "ip route get fibmatch 203.0.113.20",
        note: t("fibmatch는 선택된 경로 항목 자체를 metric과 함께 보여 줍니다.", "fibmatch prints the route entry that was selected, metric included."),
        expect: /^203\.0\.113\.0\/24 via 10\.20\.0\.1 dev eth0 metric 20/m,
      },
      {
        command: "ip route get 198.51.100.8",
        note: t("구체적인 경로가 아직 없으니 기본 경로로 갑니다.", "There is no specific route yet, so it takes the default."),
        expect: /198\.51\.100\.8 via 10\.20\.0\.254 dev eth0/,
      },
      {
        command: "ip route add 198.51.100.0/24 via 10.20.0.254 metric 80",
        note: t("198.51.100.0/24 경로를 하나 넣습니다. 출력은 없습니다.", "Add a route for 198.51.100.0/24. It prints nothing."),
      },
      {
        command: "ip route add 198.51.100.0/24 via 10.20.0.1 metric 20",
        note: t("prefix가 같은 경로를 하나 더, metric 20으로 넣습니다.", "Add a second route with the same prefix, metric 20."),
      },
      {
        command: "ip -4 route show",
        note: t("같은 /24가 두 줄입니다. 그림의 경로 표와 같아졌습니다.", "The same /24 appears twice. The table now matches the figure."),
        expect: /198\.51\.100\.0\/24 via 10\.20\.0\.1 dev eth0 metric 20[\s\S]*198\.51\.100\.0\/24 via 10\.20\.0\.254 dev eth0 metric 80/,
      },
      {
        command: "ip route get 198.51.100.8",
        note: t("두 /24 모두 기본 경로보다 구체적이고, 그 둘 사이에서는 metric이 낮은 20이 이깁니다.", "Both /24 routes beat the default; between them, the lower metric, 20, wins."),
        expect: /198\.51\.100\.8 via 10\.20\.0\.1 dev eth0/,
      },
      {
        command: "ip route get fibmatch 198.51.100.8",
        note: t("이긴 항목입니다.", "The entry that won."),
        expect: /^198\.51\.100\.0\/24 via 10\.20\.0\.1 dev eth0 metric 20/m,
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
      {
        command: "ip addr add 10.20.0.9/24 dev eth0",
        note: t("경로 조회는 다음 홉과 함께 출발지 주소(src)도 정합니다. eth0에 주소를 하나 더 붙여 봅니다.", "A route lookup also picks the source address (src), not only the next hop. Give eth0 a second address."),
      },
      {
        command: "ip route get 203.0.113.20",
        note: t("주소가 둘이어도 src는 먼저 있던 10.20.0.2입니다. 경로가 src를 정해 두지 않으면 커널은 그 인터페이스의 첫 주소를 씁니다.", "With two addresses, src is still the earlier 10.20.0.2: when the route names no src, the kernel uses the interface's primary address."),
        expect: /203\.0\.113\.20 via 10\.20\.0\.1 dev eth0 src 10\.20\.0\.2/,
      },
      {
        command: "ip route change 203.0.113.0/24 via 10.20.0.1 metric 20 src 10.20.0.9",
        note: t("이 경로에만 src를 정해 줍니다.", "Set a src on this route only."),
      },
      {
        command: "ip route get 203.0.113.20",
        note: t("이제 이 목적지로는 10.20.0.9에서 나갑니다. 상대가 보는 주소와 답이 돌아올 주소가 바뀐 것입니다.", "Packets to this destination now leave from 10.20.0.9: the address the peer sees, and the one replies return to, has changed."),
        expect: /203\.0\.113\.20 via 10\.20\.0\.1 dev eth0 src 10\.20\.0\.9/,
      },
      {
        command: "ip route get 198.51.100.8",
        note: t("다른 경로는 그대로 10.20.0.2를 씁니다.", "Other routes still use 10.20.0.2."),
        expect: /198\.51\.100\.8 via 10\.20\.0\.1 dev eth0 src 10\.20\.0\.2/,
      },
    ],
  },

  "sockets-ports-and-tcp": {
    id: "sockets-ports-and-tcp",
    title: t("실제 커널에서 socket을 확인하기", "Check sockets on a real kernel"),
    intro: t(
      "이 셸(10.20.0.2)에서 게이트웨이 10.20.0.1 너머의 서버 10.30.0.8로 연결합니다. 서버에는 모든 주소의 TCP 8080과 127.0.0.1의 TCP 9090 listener, 그리고 UDP 5353 socket이 있습니다.",
      "From this shell (10.20.0.2), connect to the server 10.30.0.8 behind the gateway 10.20.0.1. The server listens on TCP 8080 on every address and TCP 127.0.0.1:9090, and has a UDP socket on 5353.",
    ),
    setup: `
${serviceNetwork}
ip netns exec api setsid nc -lk -p 8080 -e cat </dev/null >/dev/null 2>&1 &
ip netns exec api setsid nc -lk -s 127.0.0.1 -p 9090 -e cat </dev/null >/dev/null 2>&1 &
ip netns exec api setsid nc -lu -p 5353 -e cat </dev/null >/dev/null 2>&1 &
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
        note: t("연결이 성립해도 listener는 남습니다. ESTAB만으로 accept()가 반환됐는지는 알 수 없습니다.", "The listener remains after connection establishment. ESTAB alone does not show whether accept() returned."),
        expect: /:8080/,
      },
      {
        command: "echo hello | nc -w 1 10.30.0.8 8080",
        note: t("서버 프로그램이 읽고 되돌려 보낸 것까지 봐야 애플리케이션이 받았다고 말할 수 있습니다.", "Only a reply from the server program shows that the application actually read the data."),
        expect: /^hello$/m,
      },
      {
        command: "ss -tano",
        note: t(
          "방금 연결은 클라이언트가 먼저 닫았습니다(FIN). 먼저 닫은 쪽이 TIME-WAIT로 남고, timer가 그 시간(Linux는 60초)을 셉니다. 30초짜리 연결은 아직 ESTAB입니다.",
          "The client closed that connection first (FIN). The side that closes first stays in TIME-WAIT, and the timer counts down its time (60 seconds on Linux). The 30-second connection is still ESTAB.",
        ),
        expect: /TIME-WAIT\s+0\s+0\s+10\.20\.0\.2:\d+\s+10\.30\.0\.8:8080\s+timer:\(timewait,/,
      },
      {
        command: "ip netns exec api ss -tan",
        note: t("서버에는 TIME-WAIT가 없습니다. 먼저 닫지 않은 쪽은 마지막 ACK를 받으면 바로 끝납니다.", "The server has no TIME-WAIT: the side that did not close first is done as soon as the last ACK arrives."),
        expect: /^(?![\s\S]*TIME-WAIT)[\s\S]*LISTEN/,
      },
      {
        command: "ip netns exec api ss -lun",
        note: t("UDP socket은 연결이 없어 상태가 LISTEN이 아니라 UNCONN입니다.", "A UDP socket has no connection, so its state is UNCONN, not LISTEN."),
        expect: /UNCONN\s+0\s+0\s+0\.0\.0\.0:5353/,
      },
      {
        command: "echo ping | nc -u -w 1 10.30.0.8 5353",
        note: t("handshake 없이 데이터그램 하나가 가고, 서버 프로그램이 되돌려 보냅니다.", "One datagram goes out with no handshake, and the server program sends it back."),
        expect: /^ping$/m,
      },
      {
        command: "echo ping | nc -u -w 1 10.30.0.8 5354; echo exit=$?",
        note: t(
          "이 예에서 UDP 전송 성공은 상대의 수신을 보장하지 않습니다. Linux에서는 ICMP Port Unreachable을 받으면 뒤늦게 ECONNREFUSED가 보고될 수도 있습니다.",
          "A successful UDP send here does not guarantee receipt. On Linux an ICMP Port Unreachable may also surface later as ECONNREFUSED.",
        ),
        expect: /^exit=0$/m,
      },
    ],
  },

  "dns-and-service-reachability": {
    id: "dns-and-service-reachability",
    title: t("실제 커널에서 이름에서 서비스까지 가기", "Go from a name to a service on a real kernel"),
    intro: t(
      "이 셸은 이름을 /etc/hosts에서 먼저 찾고, 없으면 게이트웨이 10.20.0.1의 DNS 서버에 묻습니다. hosts에는 api.lab.test(동작하는 서버 10.30.0.8)와 old.lab.test(이미 없어진 10.30.0.7)가 있고, DNS 서버는 db.lab.test와 www.lab.test를 압니다.",
      "This shell looks names up in /etc/hosts first and, if they are not there, asks the DNS server on the gateway, 10.20.0.1. The hosts file has api.lab.test (the working server 10.30.0.8) and old.lab.test (10.30.0.7, which no longer exists); the DNS server knows db.lab.test and www.lab.test.",
    ),
    setup: `
${serviceNetwork}
grep -q api.lab.test /etc/hosts || printf '10.30.0.8 api.lab.test\\n10.30.0.7 old.lab.test\\n' >> /etc/hosts
ip netns exec api setsid nc -lk -p 8080 -e /usr/local/bin/health </dev/null >/dev/null 2>&1 &
ip netns exec gw dnsmasq --no-resolv --no-hosts --user=root --listen-address=10.20.0.1 --bind-interfaces \\
  --local=/lab.test/ --host-record=db.lab.test,10.30.0.8,30 --cname=www.lab.test,db.lab.test --txt-record=db.lab.test,owner=platform
printf 'nameserver 10.20.0.1\\n' > /etc/resolv.conf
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
      {
        command: "printf '10.30.0.9 api.lab.test\\n' >> /etc/hosts",
        note: t("같은 이름에 주소를 하나 더 적습니다. DNS에서 A record가 둘인 것과 같습니다.", "Give the same name a second address, as a DNS name with two A records would have."),
      },
      {
        command: "getent ahostsv4 api.lab.test",
        note: t("이 게스트에서는 두 IPv4 주소가 .8, .9 순으로 나옵니다. 반환 순서와 클라이언트가 실제로 시도하는 순서는 다를 수 있습니다.", "This guest returns both IPv4 addresses, .8 then .9. A client may try addresses in a different order."),
        expect: /10\.30\.0\.8\s+STREAM api\.lab\.test[\s\S]*10\.30\.0\.9\s+STREAM api\.lab\.test/,
      },
      {
        command: "getent hosts api.lab.test",
        note: t("이 게스트의 getent hosts 결과에서 .8을 확인하세요. 주소 개수와 순서는 시스템과 조회 방식에 따라 달라질 수 있습니다.", "Look for .8 in this guest’s getent hosts output. Address count and order depend on the system and lookup method."),
        expect: /^10\.30\.0\.8\s+api\.lab\.test/m,
      },
      {
        command: "wget -qO- http://api.lab.test:8080/health",
        note: t("10.30.0.9에는 아무도 없지만, 첫 주소에서 답이 왔으니 요청은 성공합니다. 두 번째 주소가 죽어 있다는 것은 이 결과로 알 수 없습니다.", "Nobody is at 10.30.0.9, but the first address answered, so the request succeeds. This result cannot tell you that the second address is dead."),
        expect: /^ok$/m,
      },
      {
        command: "cat /etc/resolv.conf",
        note: t("이 게스트에서 DNS 질의에 사용할 서버를 확인하세요. 이 파일만으로 이름 조회 순서를 알 수는 없습니다.", "Identify the DNS server configured in this guest. This file alone cannot tell you the lookup order."),
        expect: /^nameserver 10\.20\.0\.1$/m,
      },
      {
        command: "drill db.lab.test",
        note: t(
          "DNS 서버의 답을 그대로 봅니다. 머리의 rcode가 NOERROR이고, ANSWER의 한 줄이 record입니다: 이름, TTL(30초 동안 다시 묻지 않고 써도 된다), IN, type A, 주소.",
          "The DNS server's answer, as sent. The header's rcode is NOERROR, and the line under ANSWER is the record: name, TTL (it may be reused for 30 seconds without asking again), IN, type A, address.",
        ),
        expect: /rcode: NOERROR[\s\S]*db\.lab\.test\.\s+30\s+IN\s+A\s+10\.30\.0\.8/,
      },
      {
        command: "drill www.lab.test",
        note: t("CNAME은 주소가 아니라 다른 이름을 가리킵니다. 서버가 그 이름의 A record까지 함께 줍니다.", "A CNAME points at another name, not an address. The server adds that name's A record to the answer."),
        expect: /www\.lab\.test\.\s+\d+\s+IN\s+CNAME\s+db\.lab\.test\.[\s\S]*db\.lab\.test\.\s+30\s+IN\s+A\s+10\.30\.0\.8/,
      },
      {
        command: "drill db.lab.test TXT",
        note: t("같은 이름이라도 type마다 record가 따로 있습니다. TXT는 사람이 적어 둔 글입니다.", "One name holds separate records per type. TXT is free text someone published."),
        expect: /db\.lab\.test\.\s+\d+\s+IN\s+TXT\s+"owner=platform"/,
      },
      {
        command: "drill nope.lab.test",
        note: t(
          "NXDOMAIN은 해당 이름이 없다는 DNS 응답입니다. 이 질의에 대한 응답이 도착했다는 사실까지 확인할 수 있습니다.",
          "NXDOMAIN says the name does not exist. We know a response came back for this query.",
        ),
        expect: /rcode: NXDOMAIN/,
      },
      {
        command: "nslookup db.lab.test 10.30.0.8; echo exit=$?",
        note: t(
          "이번에는 DNS 서버가 없는 주소(10.30.0.8)에 물었습니다. NXDOMAIN이 아니라 \"no servers could be reached\"입니다. 이름이 없다는 답과, 답 자체가 오지 않은 것은 다른 실패입니다.",
          "This time the question went to an address with no DNS server (10.30.0.8). The result is \"no servers could be reached\", not NXDOMAIN: \"no such name\" and \"no answer at all\" are different failures.",
        ),
        expect: /no servers could be reached[\s\S]*exit=1/,
      },
      {
        command: "getent hosts db.lab.test",
        note: t("이 게스트의 getent hosts 결과가 앞서 본 DNS 응답과 같습니다. 결과만으로 어느 출처를 이용했는지 단정할 수는 없습니다.", "In this guest getent hosts agrees with the earlier DNS answer. The output alone does not identify the source."),
        expect: /^10\.30\.0\.8\s+db\.lab\.test/m,
      },
      {
        command: "printf '10.30.0.99 db.lab.test\\n' >> /etc/hosts",
        note: t("이제 같은 이름을 hosts에 다른 주소로 적습니다.", "Now write the same name into the hosts file with a different address."),
      },
      {
        command: "getent hosts db.lab.test",
        note: t("이 게스트에서는 /etc/hosts에 추가한 10.30.0.99가 나옵니다. 이 출력만으로 다른 DNS 질의가 없었다거나 모든 앱이 같은 순서로 조회한다고 단정할 수 없습니다.", "This guest now returns 10.30.0.99 from the /etc/hosts entry. The output cannot rule out other DNS queries or establish every application’s lookup order."),
        expect: /^10\.30\.0\.99\s+db\.lab\.test/m,
      },
      {
        command: "drill db.lab.test",
        note: t(
          "drill로 확인한 DNS 응답은 여전히 10.30.0.8입니다. 앱과 답이 다르면 앱의 resolver, 시스템 조회 설정과 /etc/hosts를 비교하세요.",
          "The DNS reply observed with drill is still 10.30.0.8. If the application disagrees, compare its resolver with the system configuration and /etc/hosts.",
        ),
        expect: /db\.lab\.test\.\s+30\s+IN\s+A\s+10\.30\.0\.8/,
      },
    ],
  },

  "diagnose-a-linux-network": {
    id: "diagnose-a-linux-network",
    title: t("실제 커널에서 장애를 진단하기", "Diagnose a fault on a real kernel"),
    intro: t(
      "api.lab.test:8080의 health 응답이 오지 않습니다. 아래 순서대로 한 층씩 확인해 처음 실패하는 곳을 찾고 고치세요. 고친 뒤에는 원인이 다른 장애가 두 번 더 이어집니다.",
      "The health check at api.lab.test:8080 gets no answer. Check one layer at a time in the order below, find the first failing boundary, and fix it. Two more faults with different causes follow the fix.",
    ),
    setup: `
${serviceNetwork}
grep -q api.lab.test /etc/hosts || printf '10.30.0.8 api.lab.test\\n' >> /etc/hosts
ip netns exec api setsid nc -lk -p 8080 -e /usr/local/bin/health </dev/null >/dev/null 2>&1 &
cat > /usr/local/bin/report <<'EOS'
#!/bin/sh
head -c 20000 /dev/zero
EOS
chmod +x /usr/local/bin/report
ip netns exec api setsid nc -lk -p 8081 -e /usr/local/bin/report </dev/null >/dev/null 2>&1 &
ip netns exec gw nft add table ip filter
ip netns exec gw nft 'add chain ip filter forward { type filter hook forward priority 0; policy accept; }'
ip netns exec api nft add table ip filter
ip netns exec api nft 'add chain ip filter input { type filter hook input priority 0; policy accept; }'
cat > /usr/local/bin/incident <<'EOS'
#!/bin/sh
case "$1" in
  2) ip netns exec gw nft add rule ip filter forward tcp dport 8080 drop ;;
  3) ip netns exec gw ip link set lan0 mtu 1000
     ip netns exec api ip route flush cache
     ip netns exec api nft add rule ip filter input icmp type destination-unreachable drop ;;
  *) echo "usage: incident 2|3"; exit 1 ;;
esac
echo "incident $1 started"
EOS
chmod +x /usr/local/bin/incident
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
      {
        command: "incident 2",
        note: t(
          "두 번째 장애를 시작합니다. 무엇이 바뀌었는지는 보여 주지 않습니다. 다음 단계의 설명을 읽기 전에, 어떤 명령부터 돌릴지 먼저 정해 보세요.",
          "Start a second fault. It does not say what changed. Before reading each next note, decide which command you would run first.",
        ),
        expect: /incident 2 started/,
      },
      {
        command: "wget -qO- -T 2 http://api.lab.test:8080/health || echo failed",
        note: t("같은 증상처럼 보입니다: 응답이 없습니다.", "It looks like the same symptom: no answer."),
        expect: /^failed$/m,
      },
      {
        command: "ping -c 1 -W 1 10.30.0.8",
        choose: {
          prompt: t("증상은 처음과 같습니다. 무엇부터 확인할까요?", "The symptom matches the first fault. What do you check first?"),
          others: [
            {
              command: "ip netns exec gw sysctl -w net.ipv4.ip_forward=1",
              why: t("지난번 원인을 다시 고치는 것은 확인이 아닙니다. 증상이 같아도 원인은 다를 수 있으니 먼저 어디까지 닿는지 봅니다.", "Re-applying the last fix is not a check. The same symptom can have a different cause, so first see how far packets get."),
            },
            {
              command: "ip netns exec api ss -lnt",
              why: t("서버 안을 보기 전에 서버까지 닿는지부터 봅니다. 닿지 않는다면 listener는 아직 의미가 없습니다.", "Before looking inside the server, see whether you can reach it. If you cannot, the listener does not matter yet."),
            },
          ],
        },
        note: t("이번에는 서버까지 갑니다. 링크, 주소, 경로, forwarding은 모두 정상이라는 뜻입니다.", "This time the server is reachable: link, address, route, and forwarding are all fine."),
        expect: /1 packets transmitted, 1 packets received/,
      },
      {
        command: "nc -w 2 -z 10.30.0.8 9; echo exit=$?",
        note: t(
          "이 실습에서 listener가 없는 포트 9는 바로 실패합니다. 일반적으로 즉시 실패했다는 사실만으로 RST의 출처나 listener 상태를 확정할 수 없습니다.",
          "In this lab port 9 has no listener and fails immediately. Timing alone cannot identify the source of a reset or establish listener state.",
        ),
        expect: /^exit=1$/m,
      },
      {
        command: "time nc -w 2 -z 10.30.0.8 8080; echo exit=$?",
        note: t(
          "8080 연결은 2초 안에 완료되지 않았습니다. 포트 9와 다른 이유를 좁히려면 서버의 listener와 필터 규칙을 차례로 확인하세요.",
          "The connection to 8080 did not complete within two seconds. Compare it with port 9 by checking the listener and then the filter rules.",
        ),
        expect: /real\s+0m ?2\.[\s\S]*exit=1/,
      },
      {
        command: "ip netns exec api ss -lnt",
        note: t("서버에 8080 listener가 있습니다. 필터 규칙을 확인할 차례입니다.", "The server has a listener on 8080. Check filtering next."),
        expect: /LISTEN\s+\d+\s+\d+\s+0\.0\.0\.0:8080/,
      },
      {
        command: "ip netns exec gw nft list chain ip filter forward",
        choose: {
          prompt: t("ping과 포트 9는 서버까지 가고, listener도 있는데 8080만 무응답입니다. 어디를 볼까요?", "Ping and port 9 reach the server, the listener exists, and only 8080 is silent. Where do you look?"),
          others: [
            {
              command: "ip route get 10.30.0.8",
              why: t("경로는 이미 증명됐습니다. ping과 포트 9의 패킷이 같은 경로로 서버까지 갔습니다.", "The route is already proven: ping and the port-9 packets took the same route to the server."),
            },
            {
              command: "ip netns exec gw sysctl net.ipv4.ip_forward",
              why: t("forwarding이 꺼져 있다면 ping도 지나가지 못했을 것입니다. 포트 하나만 가리는 것은 forwarding이 아닙니다.", "With forwarding off, ping would not get through either. Forwarding cannot single out one port."),
            },
          ],
        },
        note: t("원인: 게이트웨이의 forward chain이 8080으로 가는 TCP를 버립니다.", "The cause: the gateway's forward chain drops TCP to port 8080."),
        expect: /tcp dport 8080 drop/,
      },
      {
        command: "ip netns exec gw nft flush chain ip filter forward",
        note: t("그 규칙을 지웁니다.", "Remove that rule."),
      },
      {
        command: "wget -qO- -T 2 http://api.lab.test:8080/health",
        note: t("같은 명령으로 다시 확인합니다.", "Confirm with the same command."),
        expect: /^ok$/m,
      },
      {
        command: "incident 3",
        note: t("세 번째 장애입니다. 이번 신고는 다릅니다: health는 되는데 8081의 큰 보고서(20,000바이트)가 받아지지 않는다고 합니다.", "A third fault. The report is different this time: health works, but the large report on 8081 (20,000 bytes) never downloads."),
        expect: /incident 3 started/,
      },
      {
        command: "wget -qO- -T 2 http://api.lab.test:8080/health",
        note: t("작은 응답은 정상입니다. 이름, 경로, TCP, application이 모두 된다는 뜻입니다.", "The small response is fine: name, route, TCP, and application all work."),
        expect: /^ok$/m,
      },
      {
        command: "nc -w 3 10.30.0.8 8081 | wc -c",
        note: t("큰 응답은 한 바이트도 오지 않습니다. 연결은 되는데 큰 패킷만 사라지면 MTU를 의심합니다.", "Not one byte of the large response arrives. When connections open but only large packets vanish, suspect the MTU."),
        expect: /^0$/m,
      },
      {
        command: "ip netns exec gw ip link show lan0",
        choose: {
          prompt: t("작은 응답은 오고 큰 응답만 0바이트입니다. 무엇을 볼까요?", "Small responses arrive and only the large one returns 0 bytes. What do you look at?"),
          others: [
            {
              command: "ip netns exec api ss -lnt",
              why: t("이 실습에서는 8081 연결을 맺은 뒤 0바이트를 읽었습니다. 연결이 거절된 상황과 구분하세요.", "In this exercise the connection to 8081 opened before the zero-byte read. That differs from a refused connection."),
            },
            {
              command: "getent ahostsv4 api.lab.test",
              why: t("이름은 방금 health 요청에서 풀렸습니다. 게다가 실패한 명령은 이름이 아니라 IP 주소를 썼습니다.", "The name just resolved for the health request, and the failing command used an IP address, not the name."),
            },
          ],
        },
        note: t(
          "게이트웨이의 LAN 쪽 MTU가 1000입니다. 서버가 보낸 1500바이트 패킷은 여기를 지나지 못하고, 게이트웨이는 서버에게 ICMP \"fragmentation needed\"로 알립니다.",
          "The gateway's LAN side has an MTU of 1000. The server's 1500-byte packets cannot pass, and the gateway tells the server so with ICMP \"fragmentation needed\".",
        ),
        expect: /mtu 1000/,
      },
      {
        command: "ip netns exec api ip route get 10.20.0.2",
        note: t("그런데 서버는 그 알림을 배운 흔적이 없습니다. 배웠다면 cache 줄에 mtu 1000이 있어야 합니다.", "Yet the server shows no sign of having learned it: the cache line would say mtu 1000."),
        expect: /^(?![\s\S]*mtu 1000)[\s\S]*10\.20\.0\.2 via 10\.30\.0\.1/,
      },
      {
        command: "ip netns exec api nft list chain ip filter input",
        note: t("원인: 서버의 방화벽이 ICMP destination-unreachable을 버립니다. \"fragmentation needed\"도 그 안에 들어 있어서, 서버는 큰 패킷을 같은 크기로 계속 다시 보냅니다.", "The cause: the server's firewall drops ICMP destination-unreachable. \"Fragmentation needed\" is one of those, so the server keeps resending the large packets at the same size."),
        expect: /icmp type destination-unreachable drop/,
      },
      {
        command: "ip netns exec api nft flush chain ip filter input",
        note: t("MTU를 올리는 대신, 알림이 서버에 닿게 합니다. 경로 중간의 MTU는 내가 고칠 수 없는 경우가 많습니다.", "Rather than raising the MTU, let the message reach the server. The MTU in the middle of a path is often not yours to change."),
      },
      {
        command: "nc -w 3 10.30.0.8 8081 | wc -c",
        note: t("이제 전부 옵니다.", "Now all of it arrives."),
        expect: /^20000$/m,
      },
      {
        command: "ip netns exec api ip route get 10.20.0.2",
        note: t("서버가 이 목적지의 path MTU를 배웠습니다.", "The server has learned the path MTU for this destination."),
        expect: /mtu 1000/,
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
      {
        command: "nft 'add chain ip nat prerouting { type nat hook prerouting priority dstnat; }'",
        note: t("마지막으로, SNAT 규칙을 prerouting에 넣으면 어떻게 되는지 봅니다. 먼저 prerouting chain을 만듭니다.", "Last, see what happens when a source NAT rule goes into prerouting. First create the prerouting chain."),
      },
      {
        command: "nft add rule ip nat prerouting ip saddr 10.20.0.0/24 snat to 203.0.113.10",
        note: t(
          "커널이 거절합니다. prerouting은 경로를 정하기 전이라 어느 인터페이스로 나갈지 아직 모릅니다. 이 전달 경로에서는 postrouting에 SNAT를 둡니다. 로컬 수신용 input hook은 별개입니다.",
          "The kernel refuses. Prerouting runs before the routing decision, when the outgoing interface is still unknown. For this forwarded path use SNAT in postrouting. The input hook for local delivery is a separate case.",
        ),
        expect: /Error: Could not process rule: (Operation n|N)ot supported/,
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
