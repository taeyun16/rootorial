import { infrastructureEgressNatQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import { ConceptCheckRenderer, type ConceptQuestionSpec } from "../interactive/ConceptCheckRenderer";

type QuestionId = keyof typeof infrastructureEgressNatQuestions;

export function EgressNatConceptCheck({ onMasteryChange }: { onMasteryChange: (mastered: boolean) => void }) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const { recordAnswers } = useLearningAnalytics();
  const specs: Array<{
    id: QuestionId;
    prompt: [string, string];
    options: Array<[string, string, string]>;
    answer: [string, string];
    why: [string, string];
  }> = [
    {
      id: "nat-after-routing",
      prompt: ["source NAT가 실행되기 전에 무엇이 egress interface를 결정할까요?", "What selects the egress interface before source NAT runs?"],
      options: [["source-nat-runs-on-selected-egress", "경로를 먼저 선택", "Route first"], ["nat-creates-route", "NAT가 빠진 route를 생성", "NAT creates a missing route"], ["conntrack-skips-routing", "conntrack이 route lookup을 생략", "conntrack skips route lookup"]],
      answer: ["정답: route가 먼저 egress를 선택합니다", "Answer: routing selects the egress first"],
      why: ["forward되는 packet은 prerouting, route 결정, forward, postrouting 순으로 hook을 지납니다. source NAT는 postrouting에서 일어나므로 그때는 이미 egress interface가 정해져 있습니다. NAT는 주소를 바꿀 뿐 없는 route를 만들지 못합니다.", "A forwarded packet passes the hooks in the order prerouting, routing decision, forward, postrouting. Source NAT happens in postrouting, by which time the egress interface is already chosen. NAT rewrites an address; it cannot create a route that does not exist."],
    },
    {
      id: "snat-vs-masquerade",
      prompt: ["고정된 public 주소와, lease로 바뀌는 interface 주소에 각각 알맞은 target은?", "Which targets fit a fixed public address and an interface address that changes with its lease?"],
      options: [["static-snat-dynamic-masquerade", "고정 주소는 SNAT, 동적 주소는 MASQUERADE", "SNAT for fixed addresses; masquerade for dynamic ones"], ["snat-always-follows-interface", "SNAT도 항상 현재 interface 주소를 자동 추적", "SNAT always follows the current interface address"], ["both-ignore-address-lifetime", "둘 다 address 수명과 무관", "Both ignore address lifetime"]],
      answer: ["정답: 고정 SNAT와 동적 MASQUERADE", "Answer: static SNAT and dynamic masquerade"],
      why: ["SNAT rule에는 바꿀 주소를 직접 적으므로 그 주소가 바뀌지 않을 때 맞습니다. MASQUERADE는 flow가 만들어질 때 나가는 interface의 현재 주소를 읽어 쓰므로 DHCP처럼 주소가 바뀌는 egress에 맞습니다.", "An SNAT rule names the replacement address explicitly, so it fits an address that does not change. Masquerade reads the egress interface's current address when the flow is created, so it fits an egress whose address changes, as with DHCP."],
    },
    {
      id: "conntrack-reply-tuple",
      prompt: ["바깥에서 온 reply가 private client의 주소와 port로 되돌아갈 수 있는 까닭은?", "What lets an external reply get back to the private client's address and port?"],
      options: [["remote-knows-private-address", "상대 service가 private 주소를 기억한다", "the remote service remembers the private address"], ["tcp-creates-private-route", "TCP가 private route를 생성", "TCP creates a private route"], ["reply-maps-to-original-private-flow", "응답이 저장한 튜플과 일치", "A matching reply tuple"]],
      answer: ["정답: conntrack이 reply tuple을 원래 flow와 짝지어 둠", "Answer: conntrack pairs the reply tuple with the original flow"],
      why: ["conntrack entry 하나에는 original tuple과, reply가 가질 것으로 기대하는 tuple이 함께 들어 있습니다. reply packet이 그 reply tuple과 일치하면 kernel이 같은 entry의 original 쪽 값으로 destination을 되돌립니다. 외부 service는 private address를 본 적이 없습니다.", "One conntrack entry holds the original tuple together with the tuple a reply is expected to carry. When a reply packet matches that reply tuple, the kernel rewrites its destination back from the original side of the same entry. The external service never saw the private address."],
    },
    {
      id: "nat-not-routing",
      prompt: ["NAT rule이 있어도 packet이 upstream에 도달하지 못할 수 있는 이유는?", "Why can a packet still miss the upstream despite a NAT rule?"],
      options: [["nat-enables-forwarding", "NAT가 forwarding도 자동 활성화", "NAT automatically enables forwarding"], ["routing-and-forwarding-remain-required", "route와 IP forwarding은 별도 규칙", "routes and IP forwarding remain separate requirements"], ["translation-opens-listener", "translation이 remote listener를 열어 줌", "translation opens the remote listener"]],
      answer: ["정답: routing과 forwarding은 여전히 필요합니다", "Answer: routing and forwarding are still required"],
      why: ["NAT rule은 packet이 postrouting hook에 도달해야 적용됩니다. route가 없거나 net.ipv4.ip_forward가 0이면 packet은 그 전에 버려져 rule의 counter조차 오르지 않습니다.", "A NAT rule applies only when a packet reaches the postrouting hook. With no route, or with net.ipv4.ip_forward at 0, the packet is dropped earlier and the rule's counter does not even increase."],
    },
    {
      id: "stateful-return-path",
      prompt: ["이 실습처럼 변환 상태를 공유하지 않는 라우터에서 NAT한 연결의 reply가 돌아오려면 무엇이 꼭 필요할까요?", "In this lab the routers do not share state. How must a reply return?"],
      options: [["client-route-restores-state", "client의 route가 conntrack state를 되살린다", "the client route restores the conntrack state"], ["any-router-can-reverse", "어느 router든 주소를 되돌릴 수 있다", "any router can reverse the translation"], ["reply-must-cross-original-stateful-router", "reply가 처음 NAT한 router를 지나간다", "the reply passes through the router that did the NAT"]],
      answer: ["정답: 같은 router를 다시 지나야 합니다", "Answer: the reply must pass through the same router"],
      why: ["다른 라우터와 상태를 동기화하는 이중화 구성은 예외입니다. 이 실습에서 translation 기록은 packet을 바꾼 router의 conntrack table에만 있습니다. reply가 다른 router로 들어오면 그 router에는 일치하는 entry가 없어 destination을 private address로 되돌릴 수 없습니다.", "A failover peer with synchronized state can also translate replies. In this lab the translation record exists only in the conntrack table of the router that rewrote the packet. A reply arriving at a different router finds no matching entry there, so its destination cannot be restored to the private address."],
    },
  ];

  const reviewTargets: Record<QuestionId, string> = {
    "nat-after-routing": "#route-before-nat",
    "snat-vs-masquerade": "#snat-masquerade",
    "conntrack-reply-tuple": "#conntrack-binding",
    "nat-not-routing": "#reply-path",
    "stateful-return-path": "#reply-path",
  };
  const hints: Record<QuestionId, Record<string, string>> = {
    "nat-after-routing": {
      "nat-creates-route": t("목적지 경로가 없으면 변환할 출구를 고를 수 있나요?", "Could translation choose an exit without a matching route?"),
      "conntrack-skips-routing": t("기억한 변환 정보가 출구 장치까지 정해 주나요?", "Does a stored translation itself select an outgoing device?"),
    },
    "snat-vs-masquerade": {
      "snat-always-follows-interface": t("고정 주소를 지정한 뒤 장치 주소가 바뀌었다면요?", "What if the interface changes after a fixed address was specified?"),
      "both-ignore-address-lifetime": t("주소를 명시하는 규칙과 장치에서 가져오는 규칙을 비교하세요.", "Compare an explicit address with one read from the device."),
    },
    "conntrack-reply-tuple": {
      "remote-knows-private-address": t("원격 서버가 실제로 본 출발지 주소는 무엇인가요?", "Which source address did the remote server actually see?"),
      "tcp-creates-private-route": t("전송 계층이 라우팅 표를 수정한 적이 있나요?", "Did the transport layer edit the routing table?"),
    },
    "nat-not-routing": {
      "nat-enables-forwarding": t("장치 간 전달 스위치가 바뀌었나요?", "Did the forwarding switch change?"),
      "translation-opens-listener": t("서버 프로그램이 실제로 포트를 열었나요?", "Did the server program open the port?"),
    },
    "stateful-return-path": {
      "any-router-can-reverse": t("다른 라우터에도 같은 연결 기록이 있나요?", "Does another router hold the same connection entry?"),
      "client-route-restores-state": t("주소 변환이 기록된 위치와 경로 표의 위치를 비교하세요.", "Compare the translation state with the client’s routing table."),
    },
  };
  const questions: Array<ConceptQuestionSpec<QuestionId>> = specs.map((spec, index) => ({
    id: spec.id, hints: hints[spec.id], review: { href: reviewTargets[spec.id], label: t("관련 내용 복습", "Review this topic") },
    index: String(index + 1).padStart(2, "0"),
    prompt: t(...spec.prompt),
    options: spec.options.map(([value, ko, en]) => ({ value, label: t(ko, en) })),
    correctAnswer: infrastructureEgressNatQuestions[spec.id].correctAnswer,
    answerLabel: t(...spec.answer),
    correctFeedback: t(...spec.why),
    incorrectFeedback: t(...spec.why),
  }));

  return <ConceptCheckRenderer locale={locale} questions={questions} onMasteryChange={onMasteryChange} onSubmitAttempt={recordAnswers} copy={{
    kicker: "ROUTE → TRANSLATE → TRACK → RESTORE",
    title: t("egress translation 규칙을 확인하세요", "Judge the egress translation path"),
    description: t("NAT mode 두 개, 사례 네 개, 개념 문제 다섯 개를 모두 마치면 챕터를 완료할 수 있습니다.", "Finish both NAT modes, all four incidents, and all five concept questions to complete the chapter."),
    correct: t("NAT와 conntrack 경계를 정확히 분리했습니다", "You kept NAT and conntrack apart correctly"),
    incorrect: t("route, 주소가 바뀌는지, reply의 state를 다시 확인하세요", "Recheck the routes, whether the address changes, and the reply state"),
    checkAnswers: t("egress 판단 확인", "Check egress decisions"),
    completed: t("이해 확인 완료 — 두 필수 활동의 상태를 확인하세요.", "Concept check complete — now make sure both required activities are done."),
    retry: t("하나 이상의 translation 조건이 아직 섞여 있습니다.", "Some translation conditions are still mixed up."),
    idle: t("다섯 답을 고른 뒤 tuple lifecycle을 확인하세요.", "Choose all five answers, then check the tuple lifecycle."),
  }} />;
}
