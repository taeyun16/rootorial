import { infrastructureNamespacePlatformQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import { ConceptCheckRenderer, type ConceptQuestionSpec } from "../interactive/ConceptCheckRenderer";

type QuestionId = keyof typeof infrastructureNamespacePlatformQuestions;

export function NamespacePlatformConceptCheck({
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
      id: "evidence-reexecution",
      hints: {
        "trust-stored-verdict": t("이전 실행 뒤 설정이 바뀌었는지 확인하세요.", "Could configuration have changed since the saved run?"),
        "accept-any-newer-timestamp": t("시각만으로 입력이 같은지 증명할 수 있나요?", "Can a timestamp prove the inputs match?"),
      },
      review: { href: "#evidence", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t("Ch3 기록에 passed가 저장돼 있습니다. 현재 capstone에서 가장 강한 검증은 무엇일까요?", "A Chapter 3 record stores passed. What is the strongest validation in the current capstone?"),
      options: [
        { value: "trust-stored-verdict", label: t("저장된 결과를 그대로 신뢰", "Trust the stored result") },
        { value: "accept-any-newer-timestamp", label: t("timestamp가 새로우면 통과", "Pass any newer timestamp") },
        { value: "rerun-current-evaluators", label: t("현재 기준 검사기를 재실행하고 fingerprint 비교", "Re-run the current reference checker and compare the fingerprint") },
      ],
      correctAnswer: infrastructureNamespacePlatformQuestions["evidence-reexecution"].correctAnswer,
      answerLabel: t("정답: 현재 검사기 재실행", "Answer: re-run the current checker"),
      correctFeedback: t("맞았습니다. 기록은 결과를 대체하지 않고 재실행 가능한 규칙을 가리킵니다.", "Correct. A record points to a check that can be run again; it does not replace running it."),
      incorrectFeedback: t("stale·변조된 결과를 구분하려면 현재 adapter revision과 검사기 결과가 필요합니다.", "Current adapter revisions and checker results are required to distinguish stale and tampered evidence."),
    },
    {
      id: "public-ingress-boundary",
      hints: {
        "edge-and-app-443": t("외부에서 보이는 입구를 세어 보세요.", "Count the public entry points."),
        "app-443-only": t("외부 요청을 처음 받아야 할 계층은 어디인가요?", "Which layer should receive the external request first?"),
      },
      review: { href: "#boundaries", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t("요구사항이 'public ingress는 edge:443만'이라면 어떤 listener 집합이 최소 허용일까요?", "If the requirement says 'public ingress only at edge:443,' which listener set is least-allow?"),
      options: [
        { value: "edge-443-only", label: "edge public tcp/443 only" },
        { value: "edge-and-app-443", label: "edge + app public tcp/443" },
        { value: "app-443-only", label: "app public tcp/443 only" },
      ],
      correctAnswer: infrastructureNamespacePlatformQuestions["public-ingress-boundary"].correctAnswer,
      answerLabel: t("정답: edge tcp/443 하나", "Answer: edge TCP 443 only"),
      correctFeedback: t("맞았습니다. app:8080과 data:5432는 안쪽 service 경로에만 남습니다.", "Correct. App 8080 and data 5432 stay on private service paths."),
      incorrectFeedback: t("route가 있다는 것과 public으로 드러난다는 것은 다릅니다. 내부에서 닿을 수 있다고 해서 public listener여야 하는 것은 아닙니다.", "Separate reachability from public exposure. Internal reachability does not require a public listener."),
    },
    {
      id: "private-egress-state",
      hints: {
        "assign-app-public-address": t("앱 주소를 비공개로 유지한다는 조건을 다시 확인하세요.", "Check the requirement to keep the app address private."),
        "edge-snat-without-state": t("응답을 원래 연결로 되돌릴 기록이 어디에 있나요?", "Which record associates the reply with the original flow?"),
      },
      review: { href: "#paths", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t("private app이 외부 update service에 요청하고 reply를 받아야 합니다. 어떤 경로가 전체 규칙을 충족할까요?", "A private app must call an external update service and receive the reply. Which path satisfies the full requirement?"),
      options: [
        { value: "assign-app-public-address", label: t("app에 public 주소 직접 할당", "Assign a public address directly to app") },
        { value: "edge-snat-without-state", label: t("edge에서 source만 바꾸고 state는 저장하지 않음", "Rewrite only the source at edge without retaining state") },
        { value: "edge-nat-conntrack-return", label: t("edge NAT와 conntrack reverse translation 사용", "Use edge NAT and conntrack reverse translation") },
      ],
      correctAnswer: infrastructureNamespacePlatformQuestions["private-egress-state"].correctAnswer,
      answerLabel: t("정답: edge NAT + conntrack", "Answer: edge NAT plus conntrack"),
      correctFeedback: t("맞았습니다. app은 private로 남고, conntrack으로 reply가 돌아오는 길도 유지됩니다.", "Correct. App stays private, and the reply still returns through conntrack."),
      incorrectFeedback: t("나갈 때 주소를 바꾸는 것만으로는 reply가 private app으로 돌아오지 않습니다.", "Forward translation alone does not restore the reply tuple to the private app."),
    },
    {
      id: "zone-failure-survival",
      hints: {
        "more-zone-a-replicas": t("구역 전체가 사라지면 그 안의 사본은 몇 개 남나요?", "How many replicas remain inside a lost zone?"),
        "larger-zone-a-edge": t("남은 구역만으로 경로가 이어지는지 살펴보세요.", "Trace a path using the surviving zone alone."),
      },
      review: { href: "#failure-capacity", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t("이 실습의 두 zone 중 A가 사라져도 service path가 살아 있으려면 어떤 배치가 필요한가요?", "In this two-zone lab, which placement keeps the service path available after losing Zone A?"),
      options: [
        { value: "more-zone-a-replicas", label: t("zone A에 replica 수만 증가", "Only add replicas in Zone A") },
        { value: "independent-zone-b-path", label: t("B에도 세 계층을 배치", "All three tiers in B") },
        { value: "larger-zone-a-edge", label: t("zone A edge 크기만 확대", "Only enlarge the Zone A edge") },
      ],
      correctAnswer: infrastructureNamespacePlatformQuestions["zone-failure-survival"].correctAnswer,
      answerLabel: t("정답: zone B의 완전한 독립 path", "Answer: a complete independent path in Zone B"),
      correctFeedback: t("맞았습니다. 중요한 것은 replica 수가 아니라, 요청이 지나는 path 전체가 서로 독립인 failure domain에 걸쳐 있는지입니다.", "Correct. Failure-domain independence across the whole request path matters more than replica count."),
      incorrectFeedback: t("같은 zone의 replica는 zone 장애와 상관됩니다.", "Replicas in the same zone remain correlated with a zone failure."),
    },
    {
      id: "capacity-headroom-contract",
      hints: {
        "average-ratio-only": t("한 자원의 초과를 다른 자원의 여유로 메울 수 있나요?", "Can spare capacity on one resource offset an overload on another?"),
        "highest-capacity-number": t("각 자원의 단위가 다를 때 무엇을 기준으로 비교할까요?", "How would you compare resources measured in different units?"),
      },
      review: { href: "#failure-capacity", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t("새 설계의 대역폭 사용률은 58%, 대기열은 70%, 동시 연결은 65%입니다. 30% headroom 규칙에 비추어 본 결과는?", "In a new design, bandwidth is at 58%, queue at 70%, and connections at 65%. What is the 30% headroom result?"),
      options: [
        { value: "all-resource-ratios-at-most-0-7", label: t("모든 resource가 70% 이하이므로 통과", "Pass because every resource is at or below 70%") },
        { value: "average-ratio-only", label: t("세 비율 평균만 70% 이하면 통과", "Pass if only the average of the three ratios is below 70%") },
        { value: "highest-capacity-number", label: t("절대 capacity가 가장 큰 항목만 확인", "Check only the largest absolute capacity") },
      ],
      correctAnswer: infrastructureNamespacePlatformQuestions["capacity-headroom-contract"].correctAnswer,
      answerLabel: t("정답: 각 resource ratio ≤ 0.70", "Answer: every resource ratio is at most 0.70"),
      correctFeedback: t("맞았습니다. 한 resource라도 70%를 넘으면 aggregate 평균과 무관하게 규칙을 위반합니다.", "Correct. Any resource above 70% violates the requirement regardless of the aggregate average."),
      incorrectFeedback: t("단위가 다른 resource는 각자 demand/capacity ratio로 검증합니다.", "Resources with different units are each checked through their own demand-to-capacity ratio."),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "EVIDENCE → BOUNDARY → PATH → FAILURE → HEADROOM",
        title: t("platform architecture 규칙을 최종 확인하세요", "Make the final platform architecture judgments"),
        description: t("다섯 문제와 증거, scenario, 문제 활동을 모두 마쳐야 완료할 수 있습니다.", "Complete all five questions plus the evidence, scenario, and incident activities."),
        correct: t("구조의 경계와 그것을 확인하는 규칙을 정확히 연결했습니다", "You connected each architectural boundary to the evidence it needs"),
        incorrect: t("처음 어긴 규칙과, 그것을 보여 주는 증거를 다시 찾아보세요", "Find the first rule that was broken and the evidence that shows it"),
        checkAnswers: t("platform 설계 판단 확인", "Check platform design decisions"),
        completed: t("개념 확인 완료 — studio와 사례 완료 상태를 확인하세요.", "Concept check complete — now make sure the studio and the incidents are done."),
        retry: t("한 설계 결정이 요구사항보다 넓거나 증거 범위를 벗어났습니다.", "One design decision is broader than the requirement or exceeds its evidence scope."),
        idle: t("다섯 답을 고른 뒤 platform 규칙을 확인하세요.", "Choose all five answers, then check the platform design."),
      }}
    />
  );
}
