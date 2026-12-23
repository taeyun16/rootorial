export type ChapterTerm = {
  english: string;
  label: { ko: string; en: string };
  definition: { ko: string; en: string };
};

export function term(ko: string, english: string, definitionKo: string, definitionEn: string): ChapterTerm {
  return { english, label: { ko, en: english }, definition: { ko: definitionKo, en: definitionEn } };
}

// Short definitions for the decisions learners make in the first activity.
export const chapterTerms: Record<string, ChapterTerm[]> = {
  "shell-and-filesystem": [
    term("셸", "shell", "입력한 명령을 읽고 실행하는 프로그램입니다.", "The program that reads and runs your commands."),
    term("현재 폴더", "working directory", "지금 작업하는 위치입니다. pwd로 확인합니다.", "Where you are working. Run pwd to see its location."),
    term("경로", "path", "/로 시작하면 맨 위 폴더부터 찾습니다. 현재 폴더가 /home/student라면 lab과 /home/student/lab은 같은 곳입니다.", "A leading / starts at the root. If you are in /home/student, both lab and /home/student/lab point to the same place."),
    term("파일시스템", "filesystem", "파일과 폴더의 이름, 위치, 내용을 관리하는 체계입니다.", "Organizes files, directories and their contents."),
    term("출력 보내기", "redirection", "명령 뒤에 >와 경로를 쓰면 출력이 그 파일에 기록됩니다.", "Use > followed by a path to write output to that file."),
  ],
  "boot-to-shell": [
    term("펌웨어", "firmware", "전원을 켜면 하드웨어를 준비하고 부팅을 시작합니다.", "Starts the boot process by preparing the hardware at power-on."),
    term("커널", "kernel", "장치와 메모리를 관리하고 첫 사용자 프로그램을 시작합니다.", "Manages devices and memory and starts the first user program."),
    term("루트 파일시스템", "rootfs", "부팅할 때 /에 연결되는 파일시스템입니다. 첫 프로그램의 경로가 /init이라면 이곳의 맨 위에서 init을 찾습니다.", "The filesystem mounted at / during boot. If the first program is /init, look for init at the top of this filesystem."),
    term("첫 사용자 프로세스", "PID 1", "커널이 처음 시작하는 사용자 프로그램의 실행 번호입니다.", "The process ID of the first user program started by the kernel."),
    term("콘솔", "console", "부팅 메시지를 읽는 통로입니다. 실습 환경에 따라 이름이 다를 수 있습니다.", "Where you read boot messages. Its device name can differ between environments."),
  ],
  "processes-and-signals": [
    term("프로세스 번호", "PID / PPID", "PID는 프로세스 번호, PPID는 부모의 번호입니다. 42번이 57번을 만들면 자식의 PID는 57, PPID는 42입니다.", "PID identifies a process and PPID identifies its parent. If process 42 creates process 57, the child has PID 57 and PPID 42."),
    term("표준 입출력", "stdio", "입력을 읽고 결과와 오류를 쓰는 세 통로입니다.", "The three channels for input, output and errors."),
    term("시그널", "signal", "프로세스에 정지나 재개 등을 알리는 신호입니다.", "A notification sent to a process, for example to pause or resume it."),
    term("자식 만들기와 프로그램 교체", "fork / exec", "fork는 자식을 만듭니다. exec는 실행할 프로그램을 바꾸고 프로세스 번호는 유지합니다.", "fork creates a child. exec replaces the program and keeps the process ID."),
    term("종료 정보 회수", "wait", "부모가 종료한 자식의 상태를 확인하고 기록을 거둡니다.", "A parent collects the exit status of a finished child."),
  ],
  "users-and-permissions": [
    term("사용자와 그룹", "UID / GID", "요청을 보낸 사람과 소속 그룹을 구별하는 번호입니다.", "Numbers that identify the user and group making a request."),
    term("경로 탐색", "directory search", "/a/b.txt를 열려면 /와 a를 통과할 권한(x)이 필요합니다. 파일을 읽는 권한(r)은 따로 확인합니다.", "Opening /a/b.txt requires search permission (x) on / and a. Reading b.txt also requires read permission (r) on the file."),
    term("파일 권한", "rwx", "파일에서 r은 읽기, w는 쓰기, x는 실행입니다.", "On a file, r permits reading, w writing and x execution."),
    term("권한 적용 대상", "owner / group / other", "파일 소유자, 소속 그룹, 그 외 사용자 중 누구의 권한을 적용할지 확인합니다.", "Select the permission bits that apply to the owner, group or others."),
    term("최소 권한", "least privilege", "요청한 작업에 꼭 필요한 권한만 줍니다.", "Grant only the permissions needed for the intended task."),
  ],
  "memory-and-virtual-addresses": [
    term("가상 주소", "VA", "프로그램이 보는 메모리 위치입니다. 한 페이지가 4096바이트면 주소 4100은 1번 페이지의 4번 위치입니다. 둘 다 0부터 셉니다.", "A memory location seen by a program. With 4096 bytes per page, address 4100 is on page 1 at offset 4. Both counts start at 0."),
    term("페이지 표 항목", "PTE", "한 페이지의 실제 메모리 위치와 접근 권한 등을 기록합니다.", "An entry describing a page’s mapping and access permissions."),
    term("최근 주소 변환 기록", "TLB", "여기에 기록이 없어도 페이지 표에서 변환 정보를 찾을 수 있습니다.", "A cache of translations. A missing entry may still be found in the page table."),
    term("페이지 예외", "page fault", "주소에 바로 접근할 수 없어 운영체제가 원인을 확인하는 상황입니다.", "An access that needs the operating system to resolve a memory mapping or permission issue."),
    term("쓸 때 복사", "COW", "처음에는 같은 페이지를 공유하다가 쓰기가 필요할 때 사본을 만듭니다.", "Share a page until a write requires a separate copy."),
  ],
  "storage-and-filesystems": [
    term("파일시스템 연결", "mount", "폴더 한 곳을 다른 파일시스템으로 들어가는 입구로 씁니다.", "Makes a filesystem accessible at a directory in the current tree."),
    term("파일 정보", "inode", "한 파일시스템 안에서 파일의 속성과 데이터 위치를 관리합니다. 이름 두 개가 같은 inode를 가리키면 어느 쪽으로 써도 같은 파일이 바뀝니다.", "Stores metadata and locates file data. Two names pointing to the same inode on one filesystem refer to the same file, so writes through either name affect both."),
    term("저장 동기화", "fsync", "파일 변경을 저장장치에 반영하도록 요청하고 완료를 기다립니다.", "Requests that file changes reach storage and waits for completion."),
    term("같은 파일의 여러 이름", "hard link", "한 파일에 다른 이름을 하나 더 연결합니다.", "An additional directory entry for the same file."),
    term("이름 연결 해제", "unlink", "이름 하나를 지웁니다. 다른 이름이나 열린 연결이 있으면 파일은 남을 수 있습니다.", "Removes a name. Other links or open handles can keep the file alive."),
  ],
  "networking-from-a-packet": [
    term("소켓 번호", "socket fd", "프로세스가 소켓을 가리킬 때 쓰는 번호입니다.", "The number a process uses to refer to an open socket."),
    term("다음 홉", "next hop", "최종 목적지까지 가는 길에서 바로 다음에 패킷을 받을 곳입니다.", "The next device to receive a packet on its way to the destination."),
    term("수신 확인과 읽기", "ACK / recv", "TCP에서 ACK는 받은 쪽이 다음에 기다리는 바이트 번호입니다. 5바이트를 받아도 프로그램이 recv로 2바이트만 읽으면 3바이트가 남습니다.", "A TCP ACK gives the next byte number expected. If five bytes arrive and the program reads two with recv, three remain queued."),
    term("최대 데이터 길이", "MSS", "TCP 한 조각에 담을 수 있는 데이터의 최대 바이트 수입니다.", "The maximum number of data bytes in one TCP segment."),
    term("재전송 대기 시간", "RTO", "수신 확인을 기다리다가 다시 보내는 기준이 되는 시간입니다.", "The timeout for retransmitting data when an acknowledgment has not arrived."),
  ],
  "assemble-a-tiny-linux": [
    term("부팅에 쓸 파일", "boot artifacts", "커널 이미지와 첫 프로그램이 담긴 파일시스템을 준비합니다.", "The kernel image and the filesystem containing the first program."),
    term("첫 사용자 프로세스", "PID 1", "이 모형에서는 /init이 처음 실행되어 다른 서비스를 준비합니다.", "In this model /init runs first and prepares other services."),
    term("준비 상태 검사", "readiness probe", "요청을 보내 서비스가 준비됐는지 확인합니다. 프로그램에 실행 번호(PID)가 있어도 응답이 아직 없을 수 있습니다.", "A test request checks whether a service is ready. A running program can already have a process ID (PID) before it can answer."),
    term("부팅 기록", "boot log", "장치와 프로그램이 어떤 순서로 준비됐는지 보여 주는 메시지입니다.", "Messages that show how far startup progressed."),
    term("서비스", "service", "여기서는 요청이 오면 보고서 파일을 읽어 보내는 프로그램입니다.", "In this exercise the program reads and sends a report on request."),
  ],
  "interfaces-addresses-and-loopback": [
    term("네트워크 장치", "interface", "컴퓨터가 데이터를 보내고 받는 통로입니다. 이름으로 구분합니다.", "A named channel through which a host sends and receives data."),
    term("링크 상태", "link state", "장치를 켜 둔 것과 실제 신호가 있는지는 별개입니다. 예를 들어 케이블을 빼도 설정에는 UP이 남을 수 있습니다.", "An enabled device may still have no signal. For example, unplugging a cable can leave the administrative UP flag set."),
    term("루프백", "loopback", "같은 네트워크 공간 안에서 자신에게 보내는 경로입니다.", "A path back to the same host within its current network namespace."),
    term("장치 주소", "MAC address", "한 링크 안에서 프레임을 받을 장치를 구별하는 주소입니다.", "An address used to deliver a frame within a link."),
    term("로컬 이름", "localhost", "이 실습에서는 자기 컴퓨터를 가리키는 127.0.0.1로 해석되는 이름입니다.", "A name that resolves to the local address 127.0.0.1 in this lab."),
  ],
  "subnets-neighbors-and-gateways": [
    term("프리픽스", "prefix", "IPv4에서 /24는 앞 24비트, 즉 점으로 나눈 네 수 중 앞 세 수를 비교합니다. 10.20.0.2와 10.20.0.9는 이 부분이 같습니다.", "An IPv4 /24 compares the first 24 bits, the first three numbers separated by dots. They match for 10.20.0.2 and 10.20.0.9."),
    term("이웃 주소 찾기", "ARP", "같은 링크의 IPv4 주소를 가진 장치에 MAC 주소를 묻습니다.", "Asks which MAC address belongs to an IPv4 neighbor on this link."),
    term("게이트웨이", "gateway", "다른 네트워크로 가는 패킷을 이어 보내는 장치입니다.", "A device that forwards packets to another network."),
    term("프레임", "frame", "한 링크에서 패킷을 전달하기 위해 주소 등을 덧붙인 전송 단위입니다.", "A packet wrapped with addressing information for one link."),
    term("이웃 표", "neighbor table", "같은 링크에서 알아낸 IP 주소와 MAC 주소의 관계를 보관합니다.", "Stores mappings between IP and MAC addresses on a link."),
  ],
  "routes-and-packet-paths": [
    term("경로 표", "routing table", "목적지 주소에 맞는 경로 후보를 모아 둔 표입니다.", "Lists the possible routes for a destination address."),
    term("경로 비용", "metric", "이 실습은 목적지와 일치하는 앞부분이 가장 긴 경로를 먼저 고릅니다. 그 길이가 같으면 비용 20보다 10인 경로가 우선입니다.", "The lab first keeps the most specific matching routes. With equal prefix lengths, a cost of 10 beats a cost of 20."),
    term("패킷 수명", "IP TTL", "패킷이 끝없이 돌지 않도록 라우터가 전달할 때 줄이는 값입니다. 이 실습에서 64로 보낸 패킷은 라우터 하나를 지나면 63입니다.", "A limit on how far a packet can loop. In this lab a packet starting with 64 leaves the first router with 63."),
    term("송신 장치", "dev", "선택한 경로로 패킷을 내보낼 장치 이름입니다.", "The interface used to send the packet along the selected route."),
    term("경유지", "via", "패킷을 다음으로 받을 게이트웨이의 주소입니다.", "The gateway address used for the next hop."),
  ],
  "sockets-ports-and-tcp": [
    term("소켓", "socket", "프로그램이 통신할 때 커널이 관리하는 연결의 한쪽 끝입니다.", "A communication endpoint managed by the kernel for a program."),
    term("포트", "port", "같은 IP 주소에서 통신할 대상을 구분하는 번호입니다. 127.0.0.1:8080에서 콜론 뒤의 8080이 포트입니다.", "A number that distinguishes endpoints at one IP address. In 127.0.0.1:8080, the number after the colon is port 8080."),
    term("수신 대기열", "receive queue", "도착했지만 프로그램이 아직 읽지 않은 데이터가 기다리는 곳입니다.", "Holds bytes that have arrived and are waiting for the program to read them."),
    term("연결 받기", "accept", "서버가 대기 중인 연결을 꺼내 통신할 소켓을 얻는 동작입니다.", "Takes a pending connection and returns a socket for communicating with that client."),
    term("읽기", "recv", "소켓에서 데이터를 읽습니다. 반환값이 양수라면 읽은 바이트 수입니다.", "Reads from a socket. A positive return value is the number of bytes read."),
  ],
  "dns-and-service-reachability": [
    term("이름 해석기", "resolver", "서비스 이름을 받아 접속할 주소를 찾습니다.", "Finds an address for a service name."),
    term("주소 보관 시간", "DNS TTL", "저장한 답을 다시 쓸 수 있는 시간입니다. 60초짜리 답을 받은 뒤 15초가 지나면 45초가 남습니다.", "How long a stored answer can be reused. A 60-second answer has 45 seconds left after 15 seconds."),
    term("서비스 응답", "HTTP response", "서버가 요청을 처리한 결과입니다. 응답에 담긴 상태 코드도 확인합니다.", "The server’s reply to a request. Check its status code as well."),
    term("주소 기록", "A record", "이름 하나에 연결된 IPv4 주소를 적은 DNS 항목입니다.", "A DNS record associating a name with an IPv4 address."),
    term("저장된 답", "cache", "다음 조회에서 재사용하기 위해 잠시 보관한 답입니다.", "A saved answer that can be reused for a later lookup."),
  ],
  "diagnose-a-linux-network": [
    term("관찰 위치", "observation point", "기록을 읽은 장치와 위치입니다. 보내는 쪽에서 패킷을 봤다면 출발은 확인했지만, 도착은 받는 쪽에서 확인해야 합니다.", "Where you observed a request. A packet seen on the sending interface shows departure. Check the receiving side for arrival."),
    term("첫 실패 지점", "first failed step", "같은 요청에서 마지막으로 성공한 단계 바로 다음을 확인합니다.", "Follow one request to the step after its last confirmed success."),
    term("복구 확인", "repair check", "수정 전과 같은 요청을 반복해 결과가 바뀌었는지 봅니다.", "Repeat the original request and compare the result after the repair."),
    term("패킷 기록", "packet capture", "특정 장치에서 오간 패킷을 시간순으로 모은 기록입니다.", "A record of packets observed on a specific interface over time."),
    term("출발지 포트", "source port", "요청을 보낸 쪽의 포트입니다. 같은 연결의 응답에서는 목적지 포트가 됩니다.", "The sending port of a request. It becomes the destination port in the reply."),
  ],
  "network-namespaces-and-boundaries": [
    term("네트워크 공간", "network namespace", "한 컴퓨터 안에서 네트워크 장치와 주소를 따로 관리하는 공간입니다. 127.0.0.1은 요청을 보낸 공간 안에서만 자신을 가리킵니다.", "A separate set of network devices and addresses on one computer. The address 127.0.0.1 refers back to the caller within that space."),
    term("연결 대기", "listener", "정해진 주소와 포트에서 새 연결을 기다리는 소켓입니다.", "A socket waiting for connections at an address and port."),
    term("접속 시험", "probe", "어느 공간에서 요청을 보내는지 정하고 응답을 확인합니다.", "A test request sent from a specific namespace to check the response."),
    term("루프백 장치", "lo", "현재 네트워크 공간 안에서 자신의 서비스에 연결할 때 쓰는 장치입니다.", "The interface for reaching local services within the current namespace."),
    term("소켓 표", "socket table", "이 공간의 프로그램이 사용 중인 주소와 포트를 확인하는 목록입니다.", "The sockets, addresses and ports in this namespace."),
  ],
  "veth-bridges-and-routing": [
    term("가상 케이블", "veth pair", "양 끝이 한 쌍인 가상 케이블입니다. 한쪽 끝으로 보낸 데이터가 반대쪽 끝(peer)으로 들어옵니다. 두 케이블이면 끝은 네 개입니다.", "A virtual cable with two ends. Data sent at one end arrives at its peer. Two cables have four ends to place."),
    term("브리지", "bridge", "연결된 장치 사이에서 MAC 주소를 보고 프레임을 전달합니다.", "Forwards frames between its ports using MAC addresses."),
    term("돌아오는 경로", "return path", "요청을 받은 쪽이 응답을 원래 보낸 곳까지 보내는 길입니다.", "The route a reply takes back to the sender."),
    term("반대쪽 끝", "peer", "가상 케이블의 다른 쪽 장치입니다. 어느 공간에 있는지 확인하세요.", "The other end of a virtual cable. Check which namespace owns it."),
    term("라우터", "router", "목적지 IP를 바탕으로 다음 네트워크로 패킷을 전달합니다.", "Forwards packets between networks using their destination IP."),
  ],
  "egress-nat-and-conntrack": [
    term("외부로 나가는 통신", "egress", "내부에서 출발해 정해 둔 네트워크 경계를 벗어나는 흐름입니다.", "Traffic leaving a network boundary from the inside."),
    term("출발지 주소 변환", "SNAT", "패킷이 나갈 때 출발지 주소를 바꿉니다. 포트도 바뀔 수 있습니다.", "Changes the source address on the way out. The port can change too."),
    term("연결 추적", "conntrack", "연결별로 요청과 응답을 짝짓는 기록입니다. 포트가 3000에서 8100으로 바뀌었다면 8100으로 온 응답을 원래 연결과 맞춰 봅니다.", "A record that matches replies to requests per connection. If port 3000 became 8100, a reply to 8100 is matched against that connection."),
    term("연결 식별 정보", "tuple", "프로토콜과 양쪽 주소, 포트를 한데 모아 연결을 구별합니다.", "The protocol, addresses and ports that together identify a flow."),
    term("동적 주소 변환", "MASQUERADE", "나가는 장치의 주소를 출발지 주소로 쓰는 방식입니다.", "A form of source translation using the outgoing interface’s address."),
  ],
  "network-policy-and-firewalls": [
    term("검사 위치", "hook", "패킷 처리 중 규칙을 적용할 지점입니다.", "A point in packet processing where rules can be applied."),
    term("수신과 전달", "INPUT / FORWARD", "이 장치가 직접 받으면 INPUT, 다른 곳으로 넘기면 FORWARD입니다. 라우터에 접속하는 요청과 라우터를 거쳐 서버로 가는 요청을 구분하세요.", "INPUT handles packets addressed to this device. FORWARD handles packets passing through it, such as a request crossing a router to reach a server."),
    term("최종 결정", "verdict", "이 모형에서 허용이나 차단이 확정되면 그 규칙 줄에서 검사를 마칩니다.", "In this model a final accept or drop ends the current rule check."),
    term("기본 차단", "default deny", "허용하는 규칙에 해당하지 않으면 통신을 차단합니다.", "Traffic is blocked unless a rule allows it."),
    term("연결 상태 확인", "stateful policy", "기존 연결에 대한 응답인지 확인해 규칙을 적용합니다.", "Uses connection state to distinguish replies from new requests."),
  ],
  "service-discovery-and-load-balancing": [
    term("주소 보관 시간", "DNS TTL", "이름을 조회해 얻은 주소의 보관 시간입니다. 10초에 받은 답의 유효 시간이 30초라면 40초부터 새로 조회합니다. 기존 연결은 별도로 추적합니다.", "How long to cache a lookup. An answer cached at 10 seconds with a 30-second lifetime expires at 40 seconds. Track existing connections separately."),
    term("가상 서비스 주소", "VIP", "여러 서버 앞에서 클라이언트가 접속하는 공통 주소입니다.", "A shared entry address in front of several servers."),
    term("연결 대상 유지", "affinity", "같은 사용자의 새 연결을 이전 서버로 보내려는 규칙입니다.", "A rule that tries to send a returning client to the same server."),
    term("상태 점검", "health check", "서버가 새 요청을 받을 수 있는지 확인하는 시험입니다.", "A test of whether a server is ready to handle new work."),
    term("부하 분산", "load balancing", "새 연결을 어느 서버가 맡을지 정합니다.", "Selects a server to handle each new connection."),
  ],
  "availability-and-failure-domains": [
    term("공통 장애 범위", "failure domain", "하나의 원인으로 함께 멈출 수 있는 자원 묶음입니다.", "Resources that can fail together because of a shared dependency."),
    term("대체 전환", "failover", "장애가 난 곳의 일을 다른 곳에서 이어받는 과정입니다.", "Moving work to another resource after a failure."),
    term("실패 허용량", "error budget", "목표를 지키면서 허용되는 실패 수입니다. 요청 1000건 중 99%가 성공해야 한다면 실패는 10건까지 허용됩니다.", "Failures allowed while meeting a target. If 99% of 1000 requests must succeed, the budget is 10 failures."),
    term("복제본", "replica", "같은 역할을 수행할 수 있도록 따로 둔 서비스의 사본입니다.", "Another instance of a service that can perform the same role."),
    term("가용성", "availability", "이 실습에서는 전체 요청 중 성공적으로 처리한 비율입니다.", "In this exercise, the fraction of requests served successfully."),
  ],
  "network-observability-and-capacity": [
    term("측정 범위", "scope", "어떤 공간과 장치에서 얼마 동안 잰 값인지 확인합니다.", "The namespace, interface and time window of a measurement."),
    term("누적값", "counter", "계속 쌓이는 수치입니다. 두 시점의 차이로 구간의 변화량을 봅니다.", "A running total. Compare two readings to measure a change over time."),
    term("여유 용량", "headroom", "한도에서 이미 쓰는 양을 뺀 나머지입니다. 초당 100건을 처리할 수 있고 70건을 쓰고 있다면 여유는 초당 30건입니다.", "Unused capacity. At 70 requests per second on a system rated for 100, the remaining capacity is 30 requests per second."),
    term("대기열", "queue", "지금 처리하지 못한 요청이나 패킷을 잠시 보관하는 곳입니다.", "Holds requests or packets waiting to be processed."),
    term("포화", "saturation", "처리 능력을 다 써서 더 많은 일을 바로 처리할 수 없는 상태입니다.", "A resource is fully occupied and cannot immediately take on more work."),
  ],
  "assemble-a-namespace-platform": [
    term("설계도", "blueprint", "장치와 서비스의 배치, 경로와 용량을 한데 모은 설정입니다.", "The placement, routes and capacity settings of a system."),
    term("검사 기록", "evidence", "어떤 설정에서 무엇을 시험해 얻은 결과인지 남긴 기록입니다. 예를 들어 서버 수를 바꾸면 이전 부하 시험은 바꾸기 전 설계의 기록입니다.", "A result tied to the settings tested. After changing the server count, the old load test describes the previous design."),
    term("시험 상황", "scenario", "평상시와 장애, 요청이 몰리는 때처럼 동작을 확인할 조건입니다.", "A condition to test, such as normal traffic, a failure or peak load."),
    term("격리", "isolation", "서로 접근할 수 있는 서비스의 범위를 제한합니다.", "Limits which services can reach one another."),
    term("유입과 유출", "ingress / egress", "경계를 기준으로 들어오는 흐름과 나가는 흐름을 구분합니다.", "Traffic entering and leaving a network boundary."),
  ],
};

export type ChapterAbbreviation = Readonly<{
  short: string;
  expansion: string;
  meaning: Readonly<{ ko: string; en: string }>;
}>;

function abbr(short: string, expansion: string, ko: string, en: string): ChapterAbbreviation {
  return { short, expansion, meaning: { ko, en } };
}

// Abbreviations that a chapter uses repeatedly before or without spelling them out.
// They appear next to the chapter's terms so a beginner can decode them before the first activity.
export const chapterAbbreviations: Record<string, ChapterAbbreviation[]> = {
  "memory-and-virtual-addresses": [
    abbr("VPN", "virtual page number", "가상 페이지 번호. 가상 주소를 page 크기로 나눈 몫입니다. 네트워크의 VPN과는 다른 말입니다.", "The virtual address divided by the page size. It is unrelated to a networking VPN."),
    abbr("PFN", "physical frame number", "물리 프레임 번호. 실제 메모리에서 page가 놓인 frame의 번호입니다.", "The number of the frame in physical memory that holds a page."),
    abbr("VMA", "virtual memory area", "가상 메모리 영역. /proc/PID/maps의 한 줄이 보여 주는 주소 범위와 권한입니다.", "The address range and permissions shown by one line of /proc/PID/maps."),
    abbr("RSS", "resident set size", "지금 RAM에 올라와 있는 양입니다. mapping된 크기와 다를 수 있습니다.", "How much is in RAM right now, which can differ from how much is mapped."),
    abbr("KiB", "kibibyte", "1 KiB는 1024바이트입니다. 이 장의 page는 4 KiB입니다.", "1 KiB is 1024 bytes. Pages in this chapter are 4 KiB."),
  ],
  "networking-from-a-packet": [
    abbr("MAC", "media access control address", "같은 링크 안에서 장치를 구별하는 하드웨어 주소입니다.", "The hardware address that identifies a device on one link."),
    abbr("MTU", "maximum transmission unit", "한 링크가 한 번에 실어 보낼 수 있는 IP 패킷의 최대 크기입니다.", "The largest IP packet a link can carry at once."),
    abbr("TTL", "time to live", "IP 패킷이 거칠 수 있는 router 수의 한도입니다. router를 지날 때마다 1씩 줄어듭니다.", "How many routers an IP packet may still pass. Each router lowers it by one."),
    abbr("SYN", "synchronize", "TCP 연결을 열 때 처음 보내는 패킷의 표시입니다.", "The flag on the first packet that opens a TCP connection."),
  ],
  "veth-bridges-and-routing": [
    abbr("L2", "layer 2 (data link)", "2계층. 같은 링크 안에서 MAC 주소를 보고 프레임을 전달하는 단계입니다.", "The layer that delivers frames within one link by MAC address."),
    abbr("CIDR", "Classless Inter-Domain Routing", "주소 범위를 적는 방법입니다. 10.0.1.0/24는 앞 24비트가 같은 주소 256개입니다.", "A way to write an address range. 10.0.1.0/24 is the 256 addresses that share the first 24 bits."),
    abbr("NAT", "network address translation", "패킷의 주소를 다른 주소로 바꿔 보내는 일입니다.", "Rewriting a packet's address on its way through."),
  ],
  "network-policy-and-firewalls": [
    abbr("NAT", "network address translation", "패킷의 주소를 다른 주소로 바꿔 보내는 일입니다.", "Rewriting a packet's address on its way through."),
    abbr("UDP", "User Datagram Protocol", "연결을 맺지 않고 데이터를 보내는 전송 방식입니다.", "A transport that sends data without setting up a connection."),
  ],
  "service-discovery-and-load-balancing": [
    abbr("L4", "layer 4 (transport)", "4계층. IP 주소와 포트를 보고 연결 단위로 서버를 고릅니다.", "Picks a server per connection from the IP address and port."),
    abbr("L7", "layer 7 (application)", "7계층. HTTP 요청의 내용을 보고 요청마다 경로를 정합니다.", "Routes each request by reading the content of the HTTP request."),
  ],
};
