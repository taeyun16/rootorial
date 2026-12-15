import type { Locale } from "./curriculum";

type PracticeGuide = {
  target: `#${string}`;
  steps: Record<Locale, [string, string, string]>;
  observation: Record<Locale, string>;
};

// The hero link and the first step of the chapter guide describe the same action.
export const chapterPractice: Record<string, PracticeGuide> = {
  "shell-and-filesystem": {
    target: "#practice",
    steps: {
      ko: ["pwd를 입력하고 Enter를 누르세요", "시스템 정보를 읽고 lab 폴더를 만드세요", "메모를 저장하고 권한 오류도 확인하세요"],
      en: ["Type pwd and press Enter", "Read the system info and create the lab folder", "Save the note and check the permission error"],
    },
    observation: {
      ko: "pwd가 보여 준 폴더 아래에 lab이 생겼나요? cat lab/notes.txt로 저장한 글을 읽어 보세요.",
      en: "Did lab appear under the directory printed by pwd? Run cat lab/notes.txt to read the saved text.",
    },
  },
  "boot-to-shell": {
    target: "#boot-lab",
    steps: {
      ko: ["부팅이 멈출 곳을 예측하세요", "실행하고 마지막 로그를 찾으세요", "설정 하나를 고쳐 다시 부팅하세요"],
      en: ["Predict where boot will stop", "Run it and find the last log entry", "Change one setting and boot again"],
    },
    observation: {
      ko: "마지막으로 실행된 프로그램을 찾으세요. 첫 프로세스(PID 1)가 뜬 뒤 명령을 입력할 표시도 나왔나요?",
      en: "Find the last program that started. Did a shell prompt appear after the first process (PID 1) started?",
    },
  },
  "processes-and-signals": {
    target: "#lifecycle",
    steps: {
      ko: ["프로그램을 바꾸면 번호도 바뀔지 예측하세요", "두 자식을 만들고 하나를 멈춰 보세요", "다시 실행한 뒤 종료 상태를 확인하세요"],
      en: ["Predict whether exec changes the child’s ID", "Create two children and pause one", "Resume it and check the exit status"],
    },
    observation: {
      ko: "프로그램을 바꿔 실행하는 exec 전후에 자식 번호(PID)와 부모 번호(PPID)는 각각 유지되나요, 바뀌나요?",
      en: "Compare the child ID (PID) and parent ID (PPID) before and after exec runs another program.",
    },
  },
  "users-and-permissions": {
    target: "#policy-lab",
    steps: {
      ko: ["Joon이 파일을 읽을 수 있을지 예측하세요", "경로에서 처음 막힌 곳을 찾으세요", "필요한 권한만 바꿔 다시 확인하세요"],
      en: ["Predict whether Joon can read the file", "Find the first denial on the path", "Change only the necessary permissions and retry"],
    },
    observation: {
      ko: "각 폴더를 통과할 권한(x)과 마지막 파일을 읽을 권한(r)을 나눠 보세요. 어느 곳에서 막혔나요?",
      en: "Check traversal permission (x) on each directory and read permission (r) on the file. Where did access stop?",
    },
  },
  "memory-and-virtual-addresses": {
    target: "#memory-lab",
    steps: {
      ko: ["주소를 페이지 번호와 위치로 나눠 보세요", "읽기나 쓰기 결과를 예측하세요", "실행 뒤 부모와 자식의 저장 위치를 비교하세요"],
      en: ["Split an address into page and offset", "Predict a read or write", "Compare the parent and child storage locations after the access"],
    },
    observation: {
      ko: "같은 주소에 쓴 뒤 부모와 자식이 가리키는 물리 메모리 칸(프레임)과 그 안의 값이 각각 어떻게 달라졌나요?",
      en: "After a write to the same address, compare the physical frames and values seen by the parent and the child.",
    },
  },
  "storage-and-filesystems": {
    target: "#storage-lab",
    steps: {
      ko: ["파일이 저장된 위치를 예측하세요", "이름을 추가한 뒤 원래 이름을 지우세요", "저장 조건을 바꿔 두 번 재시작하세요"],
      en: ["Predict where the file is stored", "Add a name and remove the original", "Compare two restarts under different write conditions"],
    },
    observation: {
      ko: "재시작 직전 캐시와 디스크에 각각 어떤 글이 있었나요? 다시 열었을 때의 글과 비교하세요.",
      en: "Compare the cache and disk values just before each restart with the text you read afterward.",
    },
  },
  "networking-from-a-packet": {
    target: "#network-lab",
    steps: {
      ko: ["패킷이 갈 길을 예측하세요", "연결을 만들고 데이터를 보내세요", "빠진 조각을 확인하고 상대가 읽을 때까지 따라가세요"],
      en: ["Predict the packet path", "Connect and send data", "Find the missing piece and follow delivery through the peer’s read"],
    },
    observation: {
      ko: "다음에 기다리는 바이트 번호(ACK)와 프로그램이 실제로 읽은 바이트 수(recv)를 구분해 보세요.",
      en: "Compare the next byte number expected (ACK) with the byte count the program actually read (recv).",
    },
  },
  "assemble-a-tiny-linux": {
    target: "#assembly-lab",
    steps: {
      ko: ["조립한 시스템이 어디서 멈출지 예측하세요", "막힌 설정을 하나씩 고치세요", "마지막 실행에서 다섯 단계를 확인하세요"],
      en: ["Predict where the system will stop", "Repair one setting at a time", "Check all five stages on the final run"],
    },
    observation: {
      ko: "첫 프로세스 실행, 연결 대기, 상대의 응답 수신 중 어디까지 성공했나요? 실행 기록에서 해당 줄을 찾으세요.",
      en: "Which milestones did the log confirm? Look for the first process, a listening service and the peer receiving a reply.",
    },
  },
  "interfaces-addresses-and-loopback": {
    target: "#required-figure",
    steps: {
      ko: ["localhost로 연결할 때 필요한 조건을 예측하세요", "명령 하나로 장치 상태를 바꾸세요", "05와 06에서 주소와 응답을 따로 세어 보세요"],
      en: ["Predict what localhost needs for delivery", "Change one device setting", "Count addresses shown and replies received in steps 05 and 06"],
    },
    observation: {
      ko: "자기 자신과 통신하는 장치(lo)를 끄면 127.0.0.1 주소와 연결 결과가 각각 어떻게 달라지나요?",
      en: "When you turn off the loopback device (lo), what happens to the 127.0.0.1 address and to delivery?",
    },
  },
  "subnets-neighbors-and-gateways": {
    target: "#required-figure",
    steps: {
      ko: ["다음에 보낼 상대를 예측하세요", "목적지가 같은 네트워크에 있는지 보세요", "기본 경로를 지운 뒤 두 목적지를 비교하세요"],
      en: ["Predict the next recipient", "Check whether the destination is local", "Compare both destinations after removing the default route"],
    },
    observation: {
      ko: "최종 목적지의 IP 주소와 지금 장치 주소(MAC)를 물어보는 대상의 IP 주소가 같은가요?",
      en: "Compare the final destination IP with the IP whose hardware address (MAC) the sender asks for.",
    },
  },
  "routes-and-packet-paths": {
    target: "#required-figure",
    steps: {
      ko: ["경로를 고르는 기준을 예측하세요", "목적지와 일치한 길이를 비교하세요", "선택된 길을 따라가세요"],
      en: ["Predict how the route is chosen", "Compare matching prefix lengths", "Follow the chosen path"],
    },
    observation: {
      ko: "목적지와 가장 길게 일치한 경로만 남기세요. 같은 길이끼리 비용(metric)을 비교하면 어느 길이 남나요?",
      en: "Keep the longest matching routes. Which one wins when you compare costs (metrics) among routes of equal length?",
    },
  },
  "sockets-ports-and-tcp": {
    target: "#required-figure",
    steps: {
      ko: ["프로그램이 읽었다는 단서를 고르세요", "연결 대기와 수신을 따라가세요", "아직 읽지 않은 양을 계산하세요"],
      en: ["Identify proof of a program read", "Follow the connection and delivery", "Calculate how much remains unread"],
    },
    observation: {
      ko: "수신 확인(ACK)이 온 시점과 프로그램이 데이터를 읽은 시점을 찾으세요. 읽기 전후에 대기 중인 양이 달라졌나요?",
      en: "Find the acknowledgment (ACK) and the program’s read. How many bytes were waiting before and after the read?",
    },
  },
  "dns-and-service-reachability": {
    target: "#required-figure",
    steps: {
      ko: ["주소를 찾은 다음 할 일을 고르세요", "연결과 서비스 응답을 확인하세요", "주소를 다시 묻기까지 남은 시간을 구하세요"],
      en: ["Choose what to check after a DNS answer", "Check the connection and service reply", "Find how long the cached address remains valid"],
    },
    observation: {
      ko: "주소를 다시 묻기까지 몇 초 남았나요? 여기서 DNS의 TTL은 초 단위입니다. 앞 장에서 패킷이 라우터를 지날 때마다 줄어든 IP의 TTL과 구분하세요.",
      en: "How many seconds remain on the cached answer? DNS TTL measures time in seconds. The IP TTL in the routing exercise decreased at each router.",
    },
  },
  "diagnose-a-linux-network": {
    target: "#required-figure",
    steps: {
      ko: ["진단 전에 무엇을 정할지 고르세요", "어느 장치에서 본 기록인지 확인하세요", "처음 실패한 지점을 찾으세요"],
      en: ["Choose what to establish before diagnosis", "Check where each observation was made", "Find the first failed step"],
    },
    observation: {
      ko: "같은 요청의 주소와 포트를 따라가세요. 마지막 성공과 첫 실패가 각각 어느 장치의 기록에 나오나요?",
      en: "Follow the same addresses and ports. Which devices recorded the last success and the first failure?",
    },
  },
  "network-namespaces-and-boundaries": {
    target: "#namespace-topology-lab",
    steps: {
      ko: ["두 곳에서 같은 주소로 접속해 보세요", "app에서 응답한 프로그램을 찾으세요", "host에서 나온 결과와 비교하세요"],
      en: ["Try the same address from two namespaces", "Identify what answered inside app", "Compare the result from host"],
    },
    observation: {
      ko: "127.0.0.1은 요청을 보낸 곳 자신을 가리킵니다. app과 host에서 같은 주소로 접속하면 각각 누가 응답하나요?",
      en: "127.0.0.1 refers to the caller’s own network. Who answers when app and host each connect to that address?",
    },
  },
  "veth-bridges-and-routing": {
    target: "#veth-connections",
    steps: {
      ko: ["두 케이블을 같은 스위치에 연결하세요", "요청이 app까지 가는 길을 따라가세요", "응답도 돌아올 수 있는지 확인하세요"],
      en: ["Connect both cables to one switch", "Trace the devices on the way to app", "Check whether the reply can get back"],
    },
    observation: {
      ko: "요청이 app에 도착한 뒤에는 출발지와 목적지가 바뀝니다. app은 client로 가는 응답을 어디로 보내나요?",
      en: "Source and destination swap for the reply. Where does app send the reply on its way back to client?",
    },
  },
  "egress-nat-and-conntrack": {
    target: "#nat-client-settings",
    steps: {
      ko: ["요청을 다른 네트워크로 보낼 길을 확인하세요", "전달을 켜고 변환 전후 포트를 비교하세요", "응답에 찍힌 포트로 원래 연결을 찾으세요"],
      en: ["Check the route out of the private network", "Enable forwarding and compare the ports", "Match the reply to the original connection"],
    },
    observation: {
      ko: "응답의 목적지 포트와 같은 외부 포트를 찾으세요. 그 줄의 원래 출발지 포트는 얼마인가요?",
      en: "Find the external port that matches the reply’s destination port. What was the original source port on that row?",
    },
  },
  "network-policy-and-firewalls": {
    target: "#policy-boundary",
    steps: {
      ko: ["장치가 직접 받을지 전달할지 고르세요", "일치하는 규칙이 없을 때의 처리를 정하세요", "위에서부터 규칙을 대조하세요"],
      en: ["Choose local delivery or forwarding", "Set a default for unmatched traffic", "Read its rules from the top"],
    },
    observation: {
      ko: "요청의 주소와 포트를 규칙에 대입해 보세요. 처음으로 허용 또는 차단을 결정한 줄은 어디인가요?",
      en: "Compare the request’s address and port with each rule. Which line first accepts or drops the packet?",
    },
  },
  "service-discovery-and-load-balancing": {
    target: "#service-settings",
    steps: {
      ko: ["주소를 언제 다시 찾을지 고르세요", "기존 주소를 언제까지 쓸지 정하세요", "새 연결이 가는 곳과 비교하세요"],
      en: ["Choose when to look up the address again", "Decide when to retire the old address", "Compare where a new connection goes"],
    },
    observation: {
      ko: "저장한 주소의 유효 시간(TTL)이 지나 다시 조회하면 새 연결은 어느 서버로 가나요? 기존 연결도 바뀌었나요?",
      en: "After the cached address expires (TTL), look it up again. Which server gets the new connection? Did the existing one move?",
    },
  },
  "availability-and-failure-domains": {
    target: "#zone-placement",
    steps: {
      ko: ["장치와 서버를 어느 구역에 둘지 고르세요", "한 구역이 멈추면 몇 개가 남는지 세세요", "실패한 요청 수와 허용량을 비교하세요"],
      en: ["Choose zones for the gateways and servers", "Count the survivors if one zone fails", "Compare failed requests with the allowance"],
    },
    observation: {
      ko: "초당 요청 수에 서비스가 멈춘 초 수를 곱하면 전체 실패 수입니다. 그중 허용량을 초과한 요청은 몇 건인가요?",
      en: "Multiply requests per second by seconds without service to get total failures. How many failures exceed the allowance?",
    },
  },
  "network-observability-and-capacity": {
    target: "#probe-locations",
    steps: {
      ko: ["각 명령을 실행할 위치를 고르세요", "출력으로 알 수 있는 사실을 고르세요", "자원별 사용 비율을 비교하세요"],
      en: ["Choose where to run each command", "Decide what the output proves", "Compare utilization across resources"],
    },
    observation: {
      ko: "대역폭과 연결 수는 단위가 다릅니다. 각 사용량을 해당 한도로 나누면 어느 자원이 한도에 가장 가깝나요?",
      en: "Bandwidth and connection counts use different units. Divide each demand by its own limit. Which resource is closest to full?",
    },
  },
  "assemble-a-namespace-platform": {
    target: "#platform-checks",
    steps: {
      ko: ["기본 검사 일곱 개를 실행하세요", "네 가지 상황에서 요청을 보내세요", "설정을 바꾸면 네 상황을 다시 확인하세요"],
      en: ["Run the seven baseline checks", "Run requests in all four scenarios", "Retest all four after a configuration change"],
    },
    observation: {
      ko: "설정을 바꾸기 전의 결과는 이전 설계의 기록입니다. 새 설계로도 정상 요청부터 최대 부하까지 모두 통과하나요?",
      en: "Earlier results describe the old design. Does the new configuration pass every scenario from normal traffic to peak load?",
    },
  },
};
