import type { AdvancedChapterConfig } from "../../features/linux-networking/advanced-networking";
import { useLocale } from "../../features/localization/localization";
import { ConceptCheckRenderer } from "../interactive/ConceptCheckRenderer";

export function AdvancedNetworkConceptCheck({ config, onMasteryChange }: { config: AdvancedChapterConfig; onMasteryChange: (mastered: boolean) => void }) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const hints: Record<string, Record<string, string>> = {
    "longest-prefix": {
      "first-route": t("표시 순서를 뒤집으면 일치하는 프리픽스도 달라질까요?", "Would reversing display order change prefix matches?"),
      "lowest-default": t("기본 경로의 비용과 더 구체적인 경로 중 무엇부터 비교하나요?", "Is default route cost checked before specificity?"),
    },
    "metric-scope": {
      "after-arp": t("어느 이웃에게 물을지는 언제 정하나요?", "When is the neighbor to resolve selected?"),
      "all-routes": t("길이가 다른 프리픽스끼리도 비용이 먼저인가요?", "Does cost take priority across prefix lengths?"),
    },
    "router-frame": {
      "same-ttl": t("라우터 전후의 TTL 값을 나란히 보세요.", "Compare TTL before and after forwarding."),
      "ethernet-header": t("다음 링크에서 같은 MAC 주소를 쓸 수 있나요?", "Would the next link reuse the same MAC addresses?"),
    },
    "ttl-boundary": {
      "tcp-reset": t("패킷 수명이 끝난 곳이 상대 TCP인가요?", "Did the expired packet reach the peer’s TCP stack?"),
      "dns-nxdomain": t("이름 해석은 이미 끝났는지 확인하세요.", "Check whether name resolution has already finished."),
    },
    "route-evidence": {
      "ss-listen": t("대기 소켓 목록이 경로 선택을 보여 주나요?", "Would a listening socket list reveal a route decision?"),
      "ip-neigh": t("이웃 목록에서 특정 목적지로 갈 경로까지 선택하나요?", "Does a neighbor listing select a route for a destination?"),
    },
    "listener-accepted": {
      "listener-converts": t("기존 번호가 연결로 바뀌면 다음 접속은 어디서 받나요?", "If converted, what would accept the next connection?"),
      "listener-closes": t("수락 직후 기존 번호가 LISTEN에 남는지 확인하세요.", "Check LISTEN for the original descriptor after accept."),
    },
    "four-tuple": {
      "pid-only": t("한 프로세스가 여러 연결을 가질 수 있나요?", "Could one process own several connections?"),
      "port-only": t("같은 서버 포트에 두 클라이언트가 접속했다면요?", "What if two clients connect to the same server port?"),
    },
    "ack-scope": {
      "response-correct": t("ACK 안에 응답 본문의 의미가 들어 있나요?", "Does an ACK describe the response body?"),
      "app-read": t("수신 대기열에 데이터가 남아 있어도 ACK가 나갈까요?", "Can an ACK be sent with unread data in the queue?"),
    },
    "recv-proof": {
      "syn-seen": t("연결을 시작한 시점과 데이터를 읽은 시점을 비교하세요.", "Compare connection initiation with the time of the read."),
      "arp-entry": t("이웃 정보에서 프로세스의 읽기 결과를 볼 수 있나요?", "Can a neighbor entry show a process reading data?"),
    },
    "listener-scope": {
      "remote-subnet": t("다른 호스트에서 127.0.0.1은 어디로 이어지나요?", "Where does 127.0.0.1 lead on another host?"),
      "all-interfaces": t("모든 주소에 묶인 경우와 표시를 비교하세요.", "Compare the bind address with a wildcard listener."),
    },
    "dns-proof": {
      "service-healthy": t("주소를 받은 뒤 어떤 요청을 보내 봐야 할까요?", "Which request could test the service after resolution?"),
      "port-listening": t("A 레코드에 포트 상태가 있나요?", "Does an A record contain port status?"),
    },
    "ttl-role": {
      "tcp-timeout": t("연결을 시작하기 전에도 캐시 시간은 흐를까요?", "Does cache time pass before a connection starts?"),
      "packet-hops": t("IP 헤더의 TTL과 DNS 응답의 TTL은 단위가 같나요?", "Do IP and DNS TTLs use the same unit?"),
    },
    "resolver-evidence": {
      "ss": t("소켓 목록에서 시스템의 이름 해석 규칙을 검사할 수 있나요?", "Would a socket list exercise system name resolution?"),
      "ip-route": t("경로를 찾을 때 입력한 주소는 어느 단계에서 얻었나요?", "Which step supplied the route lookup address?"),
    },
    "refused-boundary": {
      "dns-nxdomain": t("연결 시도에 쓰인 주소가 이미 있나요?", "Was an address already available to the connection attempt?"),
      "no-route": t("경로가 전혀 없을 때와 연결 거절의 메시지를 비교하세요.", "Compare refusal with an unreachable network."),
    },
    "full-reachability": {
      "arp-only": t("다음 홉이 응답해도 서비스가 실패할 수 있나요?", "Can the service fail despite a reachable next hop?"),
      "a-record-only": t("주소가 맞아도 서버가 오류를 돌려줄 수 있나요?", "Could the right address still return an error?"),
    },
    "first-boundary": {
      "most-complex-config": t("복잡한 설정이 실제 실패한 단계와 일치하나요?", "Does the most complex setting coincide with the failure?"),
      "last-log-line": t("마지막 메시지보다 앞선 오류가 원인일 수 있나요?", "Could an earlier failure have caused the last message?"),
    },
    "capture-absence": {
      "listener-restart": t("관찰 위치가 맞는지 확인하기 전에 상태를 바꿔야 할까요?", "Should you change state before checking where you observed it?"),
      "dns-record": t("숫자 IP로 보낸 패킷도 안 보이면 어디를 확인할까요?", "Where would you look if even numeric IP traffic was missing?"),
    },
    "ping-scope": {
      "icmp-reply": t("ping 성공에 필요한 응답이 무엇인지 확인하세요.", "Which reply was necessary for ping to succeed?"),
      "some-ip-return": t("왕복하지 않고도 응답을 관찰할 수 있을까요?", "Could you receive the reply without a return path?"),
    },
    "return-evidence": {
      "client-dns": t("서버 쪽에 SYN이 도착했는지 확인하세요.", "Has the SYN already reached the server?"),
      "source-mac": t("서버가 응답을 내보낼 경로도 확인했나요?", "Have you checked how the server routes its response?"),
    },
    "repair-proof": {
      "one-command": t("한 명령의 성공이 원래 요청 전체를 검증하나요?", "Does one successful command verify the original request?"),
      "config-saved": t("저장한 설정이 실제 요청에 적용됐는지 어떻게 보일까요?", "What would prove the saved configuration affected real traffic?"),
    },
  };
  const questions = config.questions.map((question, index) => ({
    id: question.id, hints: hints[question.id],
    review: { href: "#required-figure", label: locale === "ko" ? "단계별 출력 다시 보기" : "Review the step outputs" },
    index: String(index + 1).padStart(2, "0"),
    prompt: question.prompt[locale],
    options: question.options.map((candidate) => ({ value: candidate.value, label: candidate.label[locale] })),
    correctAnswer: question.correctAnswer,
    answerLabel: `${locale === "ko" ? "정답" : "Answer"}: ${question.options.find((candidate) => candidate.value === question.correctAnswer)?.label[locale]}`,
    correctFeedback: question.explanation[locale],
    incorrectFeedback: question.explanation[locale],
  }));
  return <ConceptCheckRenderer locale={locale} questions={questions} onMasteryChange={onMasteryChange} copy={{ kicker: "CHECK WHAT THE EVIDENCE PROVES", title: locale === "ko" ? "관찰한 사실보다 더 많이 추론하지 마세요" : "Do not conclude more than the output proves", description: locale === "ko" ? `다섯 질문으로 ${config.number}장의 핵심 경계를 점검합니다.` : `Five questions check the main ideas of chapter ${config.number}.`, correct: locale === "ko" ? "정확합니다" : "Correct", incorrect: locale === "ko" ? "다시 확인하세요" : "Check again", checkAnswers: locale === "ko" ? "답 확인하기" : "Check answers", completed: locale === "ko" ? "개념 확인 완료" : "Concept check complete", retry: locale === "ko" ? "실행 그림을 다시 확인한 뒤 수정하세요." : "Go back to the figure above, then revise your answers.", idle: locale === "ko" ? "다섯 답을 선택하세요." : "Choose all five answers." }} />;
}
