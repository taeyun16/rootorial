// Independent, small examples. Switching views never changes the graded lab.
type Text = readonly [ko: string, en: string];
type Node = "shell" | "folder" | "file" | "chip" | "server" | "route" | "lock" | "db" | "app";
type Case = {
  option: Text;
  result: string;
  note: Text;
  path: readonly [string, string, string];
  stop?: 1 | 2;
};
export type ChapterExample = {
  goal: Text;
  question: Text;
  action: Text;
  labels: readonly [Text, Text, Text];
  steps: readonly [Text, Text];
  diagram: readonly [Node, Node, Node];
  views: readonly [Case, Case];
};
function view(
  option: Text | string,
  result: string,
  ko: string,
  en: string,
  path: Case["path"],
  stop?: Case["stop"],
): Case {
  return { option: typeof option === "string" ? [option, option] : option, result, note: [ko, en], path, stop };
}

export const chapterExamples: Record<string, ChapterExample> = {
  "boot-to-shell": {
    goal: ["첫 프로그램이 PID 1로 시작되는지 확인하기", "Find the first program running as PID 1"],
    question: ["커널이 없으면 어떻게 될까요?", "What happens without a kernel?"],
    action: [
      "커널을 넣어 보세요. 전원을 켠 뒤 첫 프로그램까지 이어지는 과정을 따라가요.",
      "Add the kernel. Follow startup from power on to the first program.",
    ],
    labels: [
      ["전원 켜기", "Power on"],
      ["운영체제 핵심", "OS core"],
      ["첫 프로세스", "First process"],
    ],
    steps: [
      [
        "전원이 켜지면 펌웨어가 장치를 준비하고 부팅할 코드를 찾아요.",
        "At power on, firmware prepares hardware and locates boot code.",
      ],
      [
        "부트로더가 커널을 메모리에 올려요. 이제 커널이 장치를 관리해요.",
        "The bootloader loads the kernel into memory. The kernel takes over the hardware.",
      ],
    ],
    diagram: ["chip", "server", "shell"],
    views: [
      view(
        ["커널 없음", "No kernel"],
        "kernel ×",
        "펌웨어 다음에 실행할 커널이 없어서 첫 프로세스까지 갈 수 없어요.",
        "Without a kernel to run, boot cannot reach the first process.",
        ["firmware", "kernel", "PID 1"],
        1,
      ),
      view(
        ["정상 부팅", "Boot OK"],
        "PID 1",
        "커널이 루트 파일시스템을 준비하고 첫 사용자 프로세스를 시작해요.",
        "The kernel prepares the root filesystem and starts the first user process.",
        ["firmware", "kernel", "PID 1"],
      ),
    ],
  },
  "processes-and-signals": {
    goal: ["터미널 대신 out.log에 출력 보내기", "Send output to out.log instead of the terminal"],
    question: ["자식이 쓴 글은 어디로 갈까요?", "Where does a child process write?"],
    action: [
      "부모의 출력 위치를 고르세요. 자식은 만들어질 때 이 연결을 물려받아요.",
      "Choose where the parent writes. A new child inherits this connection.",
    ],
    labels: [
      ["부모", "Parent"],
      ["자식", "Child"],
      ["출력 위치", "Output"],
    ],
    steps: [
      [
        "부모 프로세스는 1번 통로로 글을 내보내요. 이 통로를 표준 출력이라고 해요.",
        "A parent sends text through channel 1, called standard output.",
      ],
      [
        "자식을 만들면 자식의 1번 통로도 부모와 같은 곳으로 이어져요.",
        "When a child is created, its channel 1 leads to the same destination.",
      ],
    ],
    diagram: ["app", "app", "file"],
    views: [
      view(
        ["터미널", "Terminal"],
        "fd 1 → tty",
        "부모의 표준 출력이 터미널이면 자식도 그 연결을 물려받아요.",
        "A child inherits its parent's terminal as standard output.",
        ["parent", "child", "tty"],
      ),
      view(
        ["파일", "File"],
        "fd 1 → out.log",
        "자식을 만들기 전에 부모의 표준 출력을 바꾸면 자식도 파일에 써요.",
        "Redirect before forking and the child writes to the file too.",
        ["parent", "child", "out.log"],
      ),
    ],
  },
  "storage-and-filesystems": {
    goal: ["같은 폴더에서 datafs의 파일 보기", "See files from datafs in the same folder"],
    question: ["같은 폴더인데 파일이 사라졌어요", "Where did the file go?"],
    action: [
      "다른 저장 공간을 폴더에 연결해 보세요. 연결을 풀면 무엇이 다시 보이나요?",
      "Attach storage to the folder, then detach it. What reappears?",
    ],
    labels: [
      ["접근 경로", "Path"],
      ["연결된 공간", "Storage"],
      ["보이는 파일", "Visible file"],
    ],
    steps: [
      [
        "사용자는 /mnt라는 같은 경로를 열어요. 지금 어떤 저장 공간에 연결돼 있을까요?",
        "The user opens /mnt each time. Which storage is attached to it?",
      ],
      [
        "마운트는 폴더에 저장 공간을 연결하는 일이에요. 지금 연결된 쪽의 파일이 보여요.",
        "Mounting attaches a filesystem at a folder. You see files from the attached filesystem.",
      ],
    ],
    diagram: ["folder", "db", "file"],
    views: [
      view(
        ["마운트 전", "Before"],
        "rootfs",
        "예시 폴더 /mnt에서 원래 파일 a가 보여요.",
        "The original file a is visible in /mnt.",
        ["/mnt", "rootfs", "a"],
      ),
      view(
        ["마운트 후", "Mounted"],
        "datafs",
        "다른 파일시스템이 원래 내용을 가려요. 마운트를 풀면 a가 다시 보여요.",
        "Mounting hides the old contents. Unmount to see a again.",
        ["/mnt", "datafs", "b"],
      ),
    ],
  },
  "assemble-a-tiny-linux": {
    goal: ["첫 프로그램 /init 실행하기", "Start the first program, /init"],
    question: ["첫 프로그램이 왜 멈출까요?", "Why can’t the first program start?"],
    action: [
      "시작 파일에 실행 권한을 주세요. 파일이 있다는 것과 실행할 수 있다는 것은 달라요.",
      "Allow the startup file to run. Having the file alone is not enough.",
    ],
    labels: [
      ["운영체제 핵심", "Kernel"],
      ["시작 파일", "Start file"],
      ["첫 서비스", "Service"],
    ],
    steps: [
      [
        "커널은 첫 사용자 프로그램으로 실행할 /init 파일을 찾아요.",
        "The kernel looks for /init to run as the first user program.",
      ],
      [
        "실행 권한이 있어서 커널이 /init을 시작할 수 있어요.",
        "The execute bit allows the kernel to start /init.",
      ],
    ],
    diagram: ["chip", "lock", "app"],
    views: [
      view(
        ["실행 불가", "No execute"],
        "/init ×",
        "파일이 있어도 실행 비트가 없으면 여기서 멈춰요.",
        "Even a present file needs an execute bit.",
        ["kernel", "/init", "service"],
        1,
      ),
      view(
        ["실행 허용", "Allow execution"],
        "/init ✓",
        "다른 조건이 맞으면 첫 프로세스가 서비스를 시작할 수 있어요.",
        "With other prerequisites met, init can now start the service.",
        ["kernel", "/init", "service"],
      ),
    ],
  },
  "interfaces-addresses-and-loopback": {
    goal: ["컴퓨터 밖으로 나가는 통로 찾기", "Find the interface that sends traffic off the machine"],
    question: ["내 컴퓨터로 보내도 선을 탈까요?", "Does a local message leave the machine?"],
    action: [
      "목적지를 바꿔 보세요. 자기 자신과 옆 컴퓨터로 가는 출구가 달라요.",
      "Change the destination. Compare the exit to this machine and a neighbor.",
    ],
    labels: [
      ["보내는 앱", "App"],
      ["출구", "Interface"],
      ["받는 곳", "Receiver"],
    ],
    steps: [
      [
        "앱이 목적지 주소를 정하면 운영체제가 보낼 길을 찾아요.",
        "An app supplies a destination. The operating system looks for a route.",
      ],
      [
        "lo는 내 컴퓨터 안으로 돌아오는 길이에요. 이 예시에서 eth0은 옆 컴퓨터로 이어져요.",
        "lo loops back inside this machine. In this example eth0 leads to its neighbor.",
      ],
    ],
    diagram: ["app", "route", "server"],
    views: [
      view(
        "127.0.0.1",
        "lo",
        "루프백 주소로 보내면 같은 네트워크 공간 안에 머물러요.",
        "Traffic to loopback stays in this network namespace.",
        ["app", "lo", "local"],
      ),
      view(
        "10.0.0.2",
        "eth0",
        "이 예시에서 이웃 호스트로 가는 경로는 eth0을 써요.",
        "Here the route to the neighboring host uses eth0.",
        ["app", "eth0", "peer"],
      ),
    ],
  },
  "subnets-neighbors-and-gateways": {
    goal: ["다른 네트워크로 갈 때 첫 수신자 찾기", "Find the first hop to another network"],
    question: ["첫 번째로 누구에게 건넬까요?", "Who gets the first frame?"],
    action: [
      "출발지는 10.0.0.2/24예요. 목적지를 바꿔 첫 상대의 주소를 확인하세요.",
      "Start at 10.0.0.2/24. Change the destination and check the first peer.",
    ],
    labels: [
      ["출발지", "Source"],
      ["주소 찾기", "Find MAC"],
      ["첫 상대", "First peer"],
    ],
    steps: [
      [
        "보내는 쪽에서 경로를 보고 다음에 건넬 상대를 정해요.",
        "The sender looks up the route to choose the next hop.",
      ],
      [
        "같은 링크에 있는 상대의 IP 주소로 장치 주소를 알아내는 절차가 ARP예요.",
        "ARP finds the hardware address for a local neighbor using its IP address.",
      ],
    ],
    diagram: ["server", "route", "server"],
    views: [
      view(
        "10.0.0.5",
        "10.0.0.5",
        "10.0.0.2/24와 같은 링크라서 상대의 MAC 주소를 찾아요.",
        "On the same link as 10.0.0.2/24, look up the peer's MAC.",
        ["10.0.0.2", "ARP", "10.0.0.5"],
      ),
      view(
        "10.0.1.5",
        "10.0.0.1",
        "이 경로의 첫 프레임은 게이트웨이로 가요. 최종 IP 목적지는 유지돼요.",
        "The frame goes to the gateway. The final IP destination stays the same.",
        ["10.0.0.2", "ARP", "gateway"],
      ),
    ],
  },
  "routes-and-packet-paths": {
    goal: ["더 구체적인 경로로 출구 바꾸기", "Change the exit with a more specific route"],
    question: ["같은 목적지, 어느 길로 갈까요?", "Two routes, which one wins?"],
    action: [
      "10.2.3.4로 보낼 때 더 구체적인 경로를 추가해 보세요.",
      "Add a more specific route to the same destination, 10.2.3.4.",
    ],
    labels: [
      ["목적지 확인", "Lookup"],
      ["고른 경로", "Route"],
      ["출구", "Exit"],
    ],
    steps: [
      [
        "주소 10.2.3.4와 일치하는 항목을 경로 표에서 모두 찾아요.",
        "Find every entry in the routing table that matches 10.2.3.4.",
      ],
      [
        "같은 표에서 일치한 항목 중 앞부분이 가장 길게 맞는 길을 골라요.",
        "Of the matching routes in this table, choose the one with the longest prefix.",
      ],
    ],
    diagram: ["app", "route", "server"],
    views: [
      view(
        ["기본 경로만", "Default only"],
        "0.0.0.0/0",
        "일치하는 경로가 기본 경로 하나라서 eth0을 선택해요.",
        "Only the default matches. The packet leaves on eth0.",
        ["lookup", "/0", "eth0"],
      ),
      view(
        ["/24 추가", "Add /24"],
        "10.2.3.0/24",
        "같은 표에서 더 긴 접두사가 일치해 eth1로 바뀌어요.",
        "A longer prefix matches in the same table, selecting eth1.",
        ["lookup", "/24", "eth1"],
      ),
    ],
  },
  "dns-and-service-reachability": {
    goal: ["주소를 찾은 뒤 80번 포트에 연결하기", "Connect to port 80 after looking up the address"],
    question: ["주소는 찾았는데 왜 연결이 안 될까요?", "Why can a known address refuse a connection?"],
    action: [
      "서버의 80번 포트를 열어 보세요. 주소를 찾는 단계와 연결하는 단계를 따로 살펴봐요.",
      "Open port 80. Look at name lookup and connection as separate steps.",
    ],
    labels: [
      ["이름 조회", "Lookup"],
      ["찾은 주소", "Address"],
      ["연결 요청", "Connect"],
    ],
    steps: [
      [
        "DNS는 사람이 읽는 서비스 이름을 컴퓨터가 쓸 주소로 바꿔 줘요.",
        "DNS translates a service name into an address a computer can use.",
      ],
      [
        "이름에 해당하는 IP 주소를 찾았어요. 다음으로 80번 포트에 연결을 시도해요.",
        "We found the IP address. Next, try to connect to port 80.",
      ],
    ],
    diagram: ["server", "route", "app"],
    views: [
      view(
        ["포트 닫힘", "Closed"],
        "TCP ×",
        "주소를 찾아도 이 예시의 서버는 포트 80에서 연결을 받지 않아요.",
        "The name resolves, but this server refuses connections on port 80.",
        ["DNS", "10.0.0.8", ":80"],
        2,
      ),
      view(
        ["포트 열림", "Listening"],
        "TCP ✓",
        "이제 연결이 맺어져요. 올바른 HTTP 응답인지는 따로 확인해요.",
        "TCP connects. Check the HTTP response separately.",
        ["DNS", "10.0.0.8", ":80"],
      ),
    ],
  },
  "diagnose-a-linux-network": {
    goal: ["목적지에 도착한 뒤 연결이 막힌 곳 찾기", "Locate the failure after the packet arrives"],
    question: ["어디서 처음 막혔을까요?", "Where did the request stop?"],
    action: [
      "두 고장을 번갈아 만들어 보세요. 막힌 위치에 따라 먼저 확인할 명령이 달라져요.",
      "Switch faults. The first failed step tells you which command to try.",
    ],
    labels: [
      ["출발지", "Source"],
      ["경로 확인", "Route"],
      ["연결 요청", "Connect"],
    ],
    steps: [
      [
        "연결을 시작하는 컴퓨터부터 살펴봐요. 목적지까지 가는 길이 있을까요?",
        "Start at the machine opening the connection. Is there a route to the destination?",
      ],
      [
        "길이 있으니 이제 목적지에서 연결을 받을 프로그램을 찾아봐요.",
        "There is a route. Check for a program listening at the destination.",
      ],
    ],
    diagram: ["server", "route", "app"],
    views: [
      view(
        ["경로 누락", "No route"],
        "ip route get",
        "출발지에서 경로를 찾지 못해요. 먼저 라우팅 표를 살펴봐요.",
        "The source has no route. Inspect its routing table first.",
        ["host", "route", "TCP"],
        1,
      ),
      view(
        ["리스너 누락", "No listener"],
        "ss -lnt",
        "목적지까지 도착했다면 그곳의 수신 대기 포트를 확인해요.",
        "If traffic reaches the destination, check listening ports there.",
        ["host", "route", "TCP"],
        2,
      ),
    ],
  },
  "network-namespaces-and-boundaries": {
    goal: ["앱에서 호스트의 서버에 닿지 않는 이유 찾기", "See why the app cannot reach the host’s server"],
    question: ["같은 주소인데 다른 곳에 닿을까요?", "Can the same address point elsewhere?"],
    action: [
      "127.0.0.1을 호출하는 쪽을 바꾸세요. 자기 자신이 누구인지가 달라져요.",
      "Change who calls 127.0.0.1. Each network space has its own local address.",
    ],
    labels: [
      ["호출한 곳", "Caller"],
      ["자기 자신", "Loopback"],
      ["대기 포트", "Port"],
    ],
    steps: [
      [
        "연결을 시작하는 프로그램이 어느 네트워크 공간에서 실행되는지 확인해요.",
        "Check which network namespace contains the calling program.",
      ],
      [
        "각 공간에 자기만의 lo가 있어요. 127.0.0.1은 항상 현재 공간 안을 가리켜요.",
        "Each namespace has its own lo. The address 127.0.0.1 stays inside that namespace.",
      ],
    ],
    diagram: ["app", "route", "server"],
    views: [
      view(
        ["호스트", "Host"],
        "host · lo",
        "호스트에서 자기 자신을 가리켜요. 여기에서만 서버가 대기 중이에요.",
        "Only the host has a listener on its own loopback.",
        ["host", "lo", ":8080"],
      ),
      view(
        ["앱 공간", "App"],
        "app · lo",
        "앱 공간의 루프백은 별개예요. 같은 주소로 호스트의 서버에 닿지 않아요.",
        "The app has its own loopback, separate from the host listener.",
        ["app", "lo", ":8080"],
        2,
      ),
    ],
  },
  "veth-bridges-and-routing": {
    goal: ["가상 케이블 반대편까지 신호 보내기", "Get a signal to the far end of the virtual cable"],
    question: ["가상 케이블 한쪽을 끄면?", "What if one cable end is off?"],
    action: [
      "두 끝을 연결한 가상 케이블이에요. 반대쪽을 켜서 신호가 어디까지 가는지 보세요.",
      "Switch the far end of this virtual cable on. See how far the frame travels.",
    ],
    labels: [
      ["앱 쪽 끝", "App end"],
      ["반대쪽 끝", "Far end"],
      ["연결 장치", "Bridge"],
    ],
    steps: [
      [
        "앱이 보낸 데이터가 가상 케이블의 한쪽 끝으로 들어가요.",
        "Data from the app enters one end of a virtual cable.",
      ],
      [
        "양쪽 끝이 모두 켜지면 반대쪽 끝에서 데이터를 받아요.",
        "With both ends up, the peer receives the frame.",
      ],
    ],
    diagram: ["app", "route", "server"],
    views: [
      view(
        ["한쪽 꺼짐", "One end off"],
        "link ×",
        "한쪽 끝이 꺼져 있으면 프레임이 반대편까지 가지 않아요.",
        "A down endpoint prevents the frame from crossing the pair.",
        ["eth0", "peer", "br0"],
        1,
      ),
      view(
        ["양쪽 켜짐", "Both on"],
        "link ✓",
        "양쪽 끝을 켜고 반대쪽을 연결하면 프레임이 브리지에 닿아요.",
        "With both ends up and the peer attached, frames can reach the bridge.",
        ["eth0", "peer", "br0"],
      ),
    ],
  },
  "egress-nat-and-conntrack": {
    goal: ["답장이 원래 주소로 돌아가는 과정 따라가기", "Trace a reply back to the original address"],
    question: ["답장은 어떻게 나를 찾을까요?", "How does a reply find you?"],
    action: [
      "나가는 요청과 돌아오는 응답을 번갈아 보세요. 가운데 장치가 주소를 바꿔요.",
      "Compare the outgoing request with the reply. Watch the middle device change the address.",
    ],
    labels: [
      ["보낸 쪽", "Sender"],
      ["주소 변환", "Translation"],
      ["받는 쪽", "Receiver"],
    ],
    steps: [
      [
        "요청할 때는 내부 컴퓨터가, 응답할 때는 외부 서버가 보내요.",
        "The internal client sends the request. The external server sends the reply.",
      ],
      [
        "게이트웨이는 바꾼 주소를 연결별로 기억해 돌아오는 응답도 처리해요.",
        "The gateway remembers each address mapping so it can translate the reply.",
      ],
    ],
    diagram: ["server", "route", "server"],
    views: [
      view(
        ["나갈 때", "Outbound"],
        "src 203.0.113.10",
        "게이트웨이가 내부 출발지 주소를 공인 주소로 바꿔요.",
        "The gateway replaces the private source with its public address.",
        ["client", "SNAT", "server"],
      ),
      view(
        ["돌아올 때", "Reply"],
        "dst 10.0.0.2",
        "일치하는 연결 기록으로 응답의 목적지 주소를 복원해요.",
        "The matching connection entry restores the reply destination.",
        ["server", "state", "client"],
      ),
    ],
  },
  "network-policy-and-firewalls": {
    goal: ["라우터를 통과하는 패킷의 검사 위치 찾기", "Find where the router checks forwarded packets"],
    question: ["라우터가 받을까요, 전달할까요?", "Receive or forward?"],
    action: [
      "목적지를 바꾸세요. 라우터가 직접 받는지에 따라 적용할 방화벽 규칙이 달라요.",
      "Change the destination to see which firewall rules apply.",
    ],
    labels: [
      ["보낸 쪽", "Sender"],
      ["적용 규칙", "Rules"],
      ["도착지", "Destination"],
    ],
    steps: [
      [
        "패킷이 라우터에 들어오면 목적지가 라우터 자신인지 먼저 구분해요.",
        "On arrival the router checks whether the packet is addressed to itself.",
      ],
      [
        "자신이 받으면 INPUT, 다른 곳으로 보내면 FORWARD 규칙을 적용해요.",
        "INPUT handles packets for this router. FORWARD handles transit traffic.",
      ],
    ],
    diagram: ["server", "lock", "app"],
    views: [
      view(
        ["로컬 도착", "Local"],
        "INPUT",
        "라우터 자신이 받는 패킷은 로컬 입력 규칙을 확인해요.",
        "Check local input rules for packets addressed to the router.",
        ["client", "INPUT", "local"],
      ),
      view(
        ["경유", "Transit"],
        "FORWARD",
        "라우터를 통과하는 패킷은 전달 규칙을 확인해요.",
        "Check forwarding rules for packets crossing the router.",
        ["client", "FORWARD", "peer"],
      ),
    ],
  },
  "assemble-a-namespace-platform": {
    goal: ["앱에서 데이터베이스로 연결하기", "Connect the app to the database"],
    question: ["누가 데이터베이스에 닿을까요?", "Who can reach the database?"],
    action: [
      "요청을 보내는 쪽을 바꾸세요. 이 설계에서는 앱만 데이터베이스에 연결할 수 있어요.",
      "Change the sender. This design allows only the app to connect.",
    ],
    labels: [
      ["보낸 쪽", "Source"],
      ["접근 규칙", "Access rule"],
      ["데이터 저장소", "Database"],
    ],
    steps: [
      [
        "데이터베이스에 접근하려는 요청이 어디에서 왔는지 확인해요.",
        "Check where the database request originated.",
      ],
      [
        "이 예시의 규칙은 앱에서 데이터베이스로 가는 요청을 허용해요.",
        "This policy allows a connection from the app to the database.",
      ],
    ],
    diagram: ["app", "lock", "db"],
    views: [
      view(
        ["외부 요청", "External"],
        "DROP",
        "이 설계에서 외부 클라이언트의 직접 연결은 차단해요.",
        "This design blocks direct external access to the database.",
        ["public", "policy", "db"],
        1,
      ),
      view(
        ["앱 요청", "App"],
        "ACCEPT",
        "허용한 앱에서 데이터베이스 포트로 가는 연결만 열어 둬요.",
        "Allow the approved application to reach the database port.",
        ["app", "policy", "db"],
      ),
    ],
  },
};
