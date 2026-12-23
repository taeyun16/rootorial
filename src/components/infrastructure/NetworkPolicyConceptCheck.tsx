import { infrastructureNetworkPolicyQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";

type QuestionId = keyof typeof infrastructureNetworkPolicyQuestions;

export function NetworkPolicyConceptCheck({
  onMasteryChange,
}: {
  onMasteryChange: (mastered: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const { recordAnswers } = useLearningAnalytics();

  const questions: Array<ConceptQuestionSpec<QuestionId>> = [
    {
      id: "filter-hook-scope",
      hints: {
        "router-local-input-uses-forward": t("패킷이 이 장치에서 끝나는지 먼저 판단하세요.", "First decide whether delivery ends on this router."),
        "all-ingress-uses-input": t("패킷을 처음 만든 주체가 라우터의 로컬 프로세스인가요?", "Did a local process on the router originate this packet?"),
      },
      review: { href: "#hooks", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "client에서 app으로 지나가며 router 자체 주소가 목적지가 아닌 packet은 어느 filter hook을 통과할까요?",
        "Which filter hook sees a client-to-app packet whose destination is not the router itself?",
      ),
      options: [
        { value: "router-local-input-uses-forward", label: t("INPUT", "INPUT") },
        { value: "transit-packet-uses-forward-hook", label: t("FORWARD", "FORWARD") },
        { value: "all-ingress-uses-input", label: t("OUTPUT", "OUTPUT") },
      ],
      correctAnswer: infrastructureNetworkPolicyQuestions["filter-hook-scope"].correctAnswer,
      answerLabel: t("정답: transit packet은 FORWARD hook", "Answer: transit packets use the FORWARD hook"),
      correctFeedback: t(
        "맞았습니다. route 결정 뒤 local stack이 소비하지 않는 packet은 FORWARD chain에서 정책을 적용받습니다.",
        "Correct. After routing, a packet not consumed by the local stack is filtered through the FORWARD chain.",
      ),
      incorrectFeedback: t(
        "interface에 들어왔다는 사실과 최종 목적지를 분리하세요. router 자체가 목적지일 때만 INPUT입니다.",
        "Separate arrival on an interface from the final destination. INPUT applies only when the router itself is the destination.",
      ),
    },
    {
      id: "default-deny-contract",
      hints: {
        "accept-then-deny-known-ports": t("새 포트에 대한 규칙이 없으면 어떤 처리로 끝날까요?", "What happens on a new port with no matching rule?"),
        "nat-implies-deny": t("주소 변환 규칙과 허용 결정을 따로 보세요.", "Separate address translation from the filtering decision."),
      },
      review: { href: "#default-deny", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "default-deny 정책의 가장 작은 규칙은 무엇일까요?",
        "What is the smallest useful form of a default-deny policy?",
      ),
      options: [
        { value: "explicit-allow-else-drop", label: t("필요한 flow만 명시적으로 allow하고 나머지는 drop", "explicitly allow required flows and drop everything else") },
        { value: "accept-then-deny-known-ports", label: t("우선 모두 accept하고 알려진 port만 deny", "accept everything first, then deny known ports") },
        { value: "nat-implies-deny", label: t("NAT가 있으면 자동으로 deny", "NAT automatically implies deny") },
      ],
      correctAnswer: infrastructureNetworkPolicyQuestions["default-deny-contract"].correctAnswer,
      answerLabel: t("정답: 명시적 allow 외에는 drop", "Answer: drop everything outside explicit allows"),
      correctFeedback: t(
        "맞았습니다. 표본 deny rule 목록이 아니라 base policy까지 fail-closed여야 새로운 일치하지 않은 traffic도 닫힙니다.",
        "Correct. The base policy—not only a list of sampled deny rules—must fail closed for new unmatched traffic.",
      ),
      incorrectFeedback: t(
        "알려진 bad traffic을 열거하는 방식은 새로운 port와 protocol을 놓칩니다. 필요한 flow를 기준으로 allow하세요.",
        "Enumerating known-bad traffic misses new ports and protocols. Build allows from required flows instead.",
      ),
    },
    {
      id: "terminal-verdict-order",
      hints: {
        "rule-order-only-affects-counters": t("평가를 끝내는 판정 뒤에도 다음 규칙을 방문하나요?", "Does evaluation continue after a terminal verdict?"),
        "last-rule-always-wins": t("마지막 규칙까지 실제로 도달하는지 확인하세요.", "Does the packet reach the last rule?"),
      },
      review: { href: "#rule-order", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "specific allow보다 앞선 counter drop이 packet과 match하면 뒤의 allow는 어떻게 될까요?",
        "What happens when counter drop matches before a later specific allow?",
      ),
      options: [
        { value: "rule-order-only-affects-counters", label: t("counter 값만 달라지고 verdict는 같음", "only counters change; the verdict is unchanged") },
        { value: "last-rule-always-wins", label: t("항상 마지막 allow가 승리", "the last allow always wins") },
        { value: "first-matching-terminal-verdict-controls-chain", label: t("첫 drop에서 중단", "Stop at the first matching drop") },
      ],
      correctAnswer: infrastructureNetworkPolicyQuestions["terminal-verdict-order"].correctAnswer,
      answerLabel: t("정답: 먼저 match한 terminal verdict", "Answer: the first matching terminal verdict"),
      correctFeedback: t(
        "맞았습니다. counter 자체는 계속 진행할 수 있지만 drop verdict는 즉시 terminal이며 뒤의 allow를 보지 않습니다.",
        "Correct. A counter alone can continue, but a drop verdict is terminal and prevents the later allow from being evaluated.",
      ),
      incorrectFeedback: t(
        "non-terminal statement와 accept/drop verdict를 나누세요. 이 장의 단일 base-chain 모델에서는 terminal verdict 순서가 결과를 결정합니다.",
        "Separate non-terminal statements from accept/drop verdicts. In this chapter's single-base-chain model, terminal-verdict order decides the result.",
      ),
    },
    {
      id: "stateful-reply-rule",
      hints: {
        "reply-is-new-to-opposite-port": t("방향이 바뀌어도 기존 연결 기록에 일치하나요?", "Could the reverse direction match an existing connection?"),
        "allow-all-ephemeral-ports": t("관련 없는 연결까지 열리지 않는지 확인하세요.", "Would unrelated connections be allowed too?"),
      },
      review: { href: "#stateful-return", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "이 단일 서비스 모델에서 포트 범위를 열지 않고 연결 상태로 응답을 허용하는 규칙은?",
        "In this single-service model, which rule admits replies by connection state without opening a port range?",
      ),
      options: [
        { value: "reply-is-new-to-opposite-port", label: t("reply를 반대 방향의 새로운 연결로 취급", "treat the reply as a new reverse connection") },
        { value: "ct-established-allows-mapped-reply", label: "ct state established accept" },
        { value: "allow-all-ephemeral-ports", label: t("모든 ephemeral port를 무조건 allow", "unconditionally allow every ephemeral port") },
      ],
      correctAnswer: infrastructureNetworkPolicyQuestions["stateful-reply-rule"].correctAnswer,
      answerLabel: t("정답: conntrack의 established reply", "Answer: the conntrack-established reply"),
      correctFeedback: t(
        "맞았습니다. reply tuple은 기존 connection state에 연결되므로 넓은 reverse-port rule이 필요하지 않습니다.",
        "Correct. The reply tuple belongs to existing connection state, so it does not need a broad reverse-port rule.",
      ),
      incorrectFeedback: t(
        "service port를 열었다고 reply가 가는 ephemeral port 범위까지 똑같이 열지는 마세요. established는 기존 연결의 양방향에 적용됩니다.",
        "Do not mirror service ports with a broad ephemeral range. The established state can match both directions of existing connections.",
      ),
    },
    {
      id: "firewall-vs-reachability",
      hints: {
        "drop-policy-creates-return-route": t("필터가 경로 표에 어떤 항목을 추가했나요?", "Did the filter add a route?"),
        "accept-policy-enables-forwarding": t("허용 규칙과 커널의 전달 설정을 각각 확인하세요.", "Inspect the allow rule and forwarding switch separately."),
      },
      review: { href: "#reachability-first", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "return route가 없고 forwarding도 꺼진 topology에 policy accept를 적용하면 무엇이 수리될까요?",
        "What is repaired by applying policy accept to a topology with no return route and forwarding disabled?",
      ),
      options: [
        { value: "accept-policy-enables-forwarding", label: t("accept policy가 IP forwarding을 켠다", "an accept policy turns on IP forwarding") },
        { value: "drop-policy-creates-return-route", label: t("drop policy가 돌아오는 route를 만든다", "a drop policy creates the return route") },
        { value: "firewall-does-not-repair-route-or-nat", label: t("아무것도 수리되지 않음 — route, forwarding, NAT는 별도 조건", "nothing—routes, forwarding, and NAT are separate conditions") },
      ],
      correctAnswer: infrastructureNetworkPolicyQuestions["firewall-vs-reachability"].correctAnswer,
      answerLabel: t("정답: firewall은 reachability를 만들지 않습니다", "Answer: a firewall does not create reachability"),
      correctFeedback: t(
        "맞았습니다. 먼저 route, forwarding, NAT로 왕복 path를 검증하고 그 위에 allow/drop 정책을 적용해야 합니다.",
        "Correct. First verify the round-trip path through routes, forwarding, and NAT; then apply allow/drop policy on top.",
      ),
      incorrectFeedback: t(
        "연결이 되는 것과 허용하는 것은 다릅니다. filter의 verdict는 kernel의 route나 forwarding 설정을 만들어 주지 않습니다.",
        "Separate connectivity from authorization. A filter verdict does not create kernel routes or forwarding state.",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "HOOK → ORDER → STATE → LEAST ALLOW",
        title: t("연결 가능한 path 위의 policy 규칙을 확인하세요", "Judge the policy on top of a reachable path"),
        description: t("다섯 문제와 필수 활동 두 개를 모두 마치면 챕터를 완료할 수 있습니다.", "Finish all five questions and both required activities to complete the chapter."),
        correct: t("hook, rule 순서, reply의 state 처리를 정확히 나눴습니다", "You kept hooks, rule order, and reply state apart"),
        incorrect: t("INPUT·FORWARD와 첫 terminal verdict를 다시 추적하세요", "Retrace INPUT, FORWARD, and the first terminal verdict"),
        checkAnswers: t("정책 판단 확인", "Check policy decisions"),
        completed: t("이해 확인 완료 — 두 policy mode와 사례 완료 상태를 확인하세요.", "Concept check complete — now make sure both policy modes and the incidents are done."),
        retry: t("최소 허용 규칙 중 하나가 아직 넓거나 잘못된 hook에 있습니다.", "One least-allow rule is still overbroad or attached to the wrong hook."),
        idle: t("다섯 답을 고른 뒤 policy가 어디에 걸리는지 확인하세요.", "Choose all five answers, then check where each policy applies."),
      }}
    />
  );
}
