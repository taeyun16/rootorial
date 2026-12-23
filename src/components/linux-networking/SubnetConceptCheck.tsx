import { useLocale } from "../../features/localization/localization";
import { ConceptCheckRenderer } from "../interactive/ConceptCheckRenderer";

export function SubnetConceptCheck({ onMasteryChange }: { onMasteryChange: (mastered: boolean) => void }) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const reviewTargets: Record<string, string> = {
    "same-link-decision": "#boundary",
    "remote-next-hop": "#next-hop",
    "frame-vs-packet": "#next-hop",
    "neighbor-role": "#required-figure",
    "missing-default": "#next-hop",
  };
  const hints: Record<string, Record<string, string>> = {
    "same-link-decision": {
      "use-default": t("두 주소의 앞 24비트를 비교하세요.", "Compare the first 24 bits of both addresses."),
      "ask-remote-mac": t("같은 링크에서 직접 물어볼 수 있는 상대를 찾으세요.", "Who could answer directly on this link?"),
    },
    "remote-next-hop": {
      "remote-ip": t("원격 주소가 지금 연결된 대역 안에 있나요?", "Is the remote address on the local subnet?"),
      "host-ip": t("내 주소를 알아내면 다음 수신자를 찾을 수 있나요?", "Would resolving your own address identify the next recipient?"),
    },
    "frame-vs-packet": {
      "remote-mac-remote-ip": t("첫 프레임을 받아야 할 장치는 어디에 있나요?", "Which device must receive the first frame?"),
      "gateway-mac-gateway-ip": t("패킷에 최종 목적지 주소를 남겨야 하는 이유를 생각하세요.", "How will the next router know the final destination?"),
    },
    "neighbor-role": {
      "dns-to-port": t("이웃 표에 호스트 이름이나 포트 열이 있나요?", "Do you see a hostname or port in the neighbor table?"),
      "route-to-process": t("ip neigh 출력의 lladdr 값을 확인하세요.", "Inspect lladdr in the neighbor table."),
    },
    "missing-default": {
      "tcp-ack": t("응답을 기다리기 전에 요청을 내보낼 수 있나요?", "Could the request leave before you wait for a reply?"),
      "dns-cache": t("숫자 주소로 보낼 때에도 필요한 정보를 찾으세요.", "What is still required with a numeric destination?"),
    },
  };
  const questions = [
    { id: "same-link-decision", index: "01", prompt: t("10.20.0.2/24에서 10.20.0.44는 어떻게 전송할까요?", "How should 10.20.0.2/24 send to 10.20.0.44?"), options: [["arp-destination", t("목적지 자체를 ARP로 해석", "ARP for the destination itself")], ["use-default", t("기본 게이트웨이로 전송", "Send through the default gateway")], ["ask-remote-mac", t("원격 라우터에게 목적지 MAC 요청", "Ask a remote router for its MAC")]], correct: "arp-destination", why: t("10.20.0.44는 앞 24비트가 호스트와 같으므로 연결 경로 10.20.0.0/24에 일치합니다. 같은 링크에서는 목적지 자체가 다음 홉이고, 프레임을 보내려면 그 주소의 MAC을 ARP로 알아내야 합니다. 게이트웨이는 링크 밖 목적지에만 쓰입니다.", "10.20.0.44 shares its first 24 bits with the host, so it matches the connected route 10.20.0.0/24. On the same link the destination is its own next hop, and sending the frame requires that address's MAC from ARP. The gateway is used only for off-link destinations.") },
    { id: "remote-next-hop", index: "02", prompt: t("이 실습의 기본 경로로 203.0.113.20에 보낼 때 ARP 대상은?", "Using this lab’s default route to 203.0.113.20, which IP is the ARP target?"), options: [["gateway-ip", "10.20.0.1"], ["host-ip", "10.20.0.2"], ["remote-ip", "203.0.113.20"]], correct: "gateway-ip", why: t("203.0.113.20은 10.20.0.0/24 밖이므로 기본 경로가 다음 홉 10.20.0.1을 고릅니다. ARP는 같은 링크의 다음 홉에 대해서만 일어납니다. ARP 브로드캐스트는 라우터를 넘지 않습니다. 이 실습에서는 다른 호스트를 대신해 답하는 proxy ARP를 쓰지 않습니다.", "203.0.113.20 is outside 10.20.0.0/24, so the default route selects next hop 10.20.0.1. ARP runs only for the next hop on the local link. Routers do not forward the ARP broadcast. This lab does not use proxy ARP, in which another device answers on behalf of the destination.") },
    { id: "frame-vs-packet", index: "03", prompt: t("원격 전송 프레임과 IP 패킷의 목적지는?", "What are the remote frame and IP packet destinations?"), options: [["remote-mac-remote-ip", t("원격 MAC · 원격 IP", "Remote MAC · remote IP")], ["gateway-mac-remote-ip", t("게이트웨이 MAC · 원격 IP", "Gateway MAC · remote IP")], ["gateway-mac-gateway-ip", t("게이트웨이 MAC · 게이트웨이 IP", "Gateway MAC · gateway IP")]], correct: "gateway-mac-remote-ip", why: t("Ethernet header는 이번 링크에서 프레임을 받을 장치, 곧 게이트웨이의 MAC을 적습니다. IP header는 최종 목적지 203.0.113.20을 그대로 둡니다. IP 목적지까지 게이트웨이로 바꾸면 게이트웨이가 패킷을 자기 것으로 받아들이고 더 전달하지 않습니다.", "The Ethernet header names the device that receives the frame on this link: the gateway's MAC. The IP header keeps the final destination 203.0.113.20. If the IP destination were changed to the gateway too, the gateway would accept the packet as its own and forward nothing.") },
    { id: "neighbor-role", index: "04", prompt: t("이웃 표가 저장하는 핵심 연결은?", "What mapping does the neighbor table hold?"), options: [["dns-to-port", "DNS → port"], ["route-to-process", t("경로 → 프로세스", "Route → process")], ["next-hop-ip-to-mac", t("같은 링크의 다음 홉 IP → MAC", "On-link next-hop IP → MAC")]], correct: "next-hop-ip-to-mac", why: t("이웃 표(ip neigh)는 ARP로 알아낸 같은 링크 IP 주소의 MAC과 그 항목의 상태(REACHABLE, STALE 등)를 저장합니다. 이름, 포트, 프로세스는 이 표에 없습니다.", "The neighbor table (ip neigh) stores the MAC that ARP learned for an on-link IP address, together with the entry's state such as REACHABLE or STALE. Names, ports, and processes are not in it.") },
    { id: "missing-default", index: "05", prompt: t("원격 IP에 일치하는 경로가 없고 기본 경로도 없을 때 먼저 실패하는 단계는?", "What fails first when a remote IP has no matching route and there is no default route?"), options: [["tcp-ack", "TCP ACK"], ["route-selection", t("경로 선택", "Routing")], ["dns-cache", "DNS cache"]], correct: "route-selection", why: t("링크 밖 목적지에 일치하는 경로가 하나도 없으면 커널은 다음 홉을 정하지 못해 Network is unreachable로 즉시 실패합니다. ARP도 프레임도 TCP segment도 만들어지지 않습니다. 같은 링크 목적지는 연결 경로가 남아 있어 계속 동작합니다.", "With no route matching an off-link destination, the kernel cannot choose a next hop and fails at once with Network is unreachable. No ARP request, frame, or TCP segment is created. On-link destinations keep working because the connected route is still there.") },
  ].map((question) => ({ id: question.id, hints: hints[question.id], review: { href: reviewTargets[question.id], label: t("관련 내용 복습", "Review this topic") }, index: question.index, prompt: question.prompt, options: question.options.map(([value, label]) => ({ value, label })), correctAnswer: question.correct, answerLabel: t(`정답: ${question.options.find(([value]) => value === question.correct)?.[1]}`, `Answer: ${question.options.find(([value]) => value === question.correct)?.[1]}`), correctFeedback: question.why, incorrectFeedback: question.why }));
  return <ConceptCheckRenderer locale={locale} questions={questions} onMasteryChange={onMasteryChange} copy={{ kicker: "CHECK THE NEXT-HOP RULE", title: t("IP 목적지와 다음 홉을 분리하세요", "Keep the IP destination separate from the next hop"), description: t("다섯 질문으로 /24, ARP, 기본 경로와 프레임 목적지를 점검합니다.", "Use five questions to check /24 boundaries, ARP, the default route, and frame destinations."), correct: t("정확합니다", "Correct"), incorrect: t("다시 확인하세요", "Check again"), checkAnswers: t("답 확인하기", "Check answers"), completed: t("개념 확인 완료", "Concept check complete"), retry: t("경로 그림을 다시 실행한 뒤 수정하세요.", "Run the path figure again, then revise your answers."), idle: t("다섯 답을 선택하세요.", "Choose all five answers.") }} />;
}
