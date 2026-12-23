import { infrastructureAvailabilityQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import { ConceptCheckRenderer, type ConceptQuestionSpec } from "../interactive/ConceptCheckRenderer";

type QuestionId = keyof typeof infrastructureAvailabilityQuestions;

export function AvailabilityFailureDomainConceptCheck({ onMasteryChange }: { onMasteryChange: (mastered: boolean) => void }) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const { recordAnswers } = useLearningAnalytics();
  const specs: Array<{ id: QuestionId; prompt: [string, string]; options: Array<[string, string, string]>; why: [string, string] }> = [
    { id: "failure-domain-diversity", prompt: ["한 zone의 장애로 replica 세 개가 모두 멈추는 것을 막기 위한 배치 원칙은?", "Which placement principle prevents one zone failure from taking out all three replicas?"], options: [["replica-count-is-enough", "replica 수만큼 서로 독립적이 된다", "independence grows with the replica count"], ["replicas-must-span-failure-domains", "replica가 서로 다른 failure domain에 있어야 함", "replicas must span failure domains"], ["load-balancer-removes-zone-risk", "load balancer가 zone risk를 제거", "a load balancer removes zone risk"]], why: ["zone 장애는 그 zone 안의 replica를 한꺼번에 없앱니다. 같은 zone에 셋을 두면 process 장애에는 버티지만 zone 장애에는 replica 하나와 다르지 않습니다. load balancer는 살아 있는 backend로만 보낼 수 있으므로 남은 backend가 없으면 소용이 없습니다.", "A zone failure removes every replica in that zone at once. Three replicas in one zone survive a process crash but behave like a single replica when the zone fails. A load balancer can only send traffic to backends that are still alive, so it cannot help when none remain."] },
    { id: "gateway-diversity", prompt: ["app이 분산돼도 gateway 둘이 zone A에만 있으면 남는 위험은?", "What risk remains when apps are spread but both gateways stay in zone A?"], options: [["front-door-remains-correlated", "진입점 동시 장애", "Shared gateway failure"], ["gateway-size-prevents-outage", "gateway size가 outage를 방지", "gateway size prevents outage"], ["dns-ttl-creates-gateway", "DNS TTL이 gateway를 생성", "DNS TTL creates a gateway"]], why: ["request는 gateway를 지나야 app에 닿습니다. gateway가 모두 zone A에 있으면 zone B와 C의 app이 살아 있어도 들어갈 입구가 없습니다. 인스턴스를 키우거나 DNS TTL을 바꿔도 입구가 한 zone에 묶여 있다는 사실은 바뀌지 않습니다.", "A request must pass a gateway to reach an app. With every gateway in zone A, the apps alive in zones B and C have no entrance left. A larger instance or a different DNS TTL does not change the fact that the entrance is tied to one zone."] },
    { id: "failover-budget", prompt: ["99.5% 목표에서 failover 시간을 설계할 때 필요한 것은?", "What is required when designing failover time for a 99.5% target?"], options: [["retry-until-success", "성공할 때까지 무제한 retry", "retry without limit until success"], ["hide-loss-from-metric", "loss를 metric에서 제외", "exclude loss from the metric"], ["bound-recovery-and-request-loss", "recovery 시간과 request loss를 명시적으로 제한", "explicitly bound recovery time and request loss"]], why: ["99.5%는 10,000건 가운데 50건까지만 잃을 수 있다는 뜻입니다. failover 동안 실패하는 request 수는 복구 시간에 비례하므로, 복구 시간과 허용 손실을 숫자로 정해야 목표를 지킬 수 있는지 계산할 수 있습니다. 무제한 retry는 부하만 키우고, 손실을 metric에서 빼면 측정값이 실제와 달라집니다.", "99.5% means at most 50 of 10,000 requests may be lost. The number of requests that fail during failover grows with recovery time, so only explicit numbers for recovery time and allowed loss let you calculate whether the target holds. Unlimited retries add load, and removing loss from the metric makes the measurement false."] },
    { id: "dependency-budget", prompt: ["없어도 되는 추천 서비스가 실패했을 때 핵심 response를 지키는 설계는?", "Which design protects the core response when optional recommendations fail?"], options: [["make-every-dependency-required", "모든 dependency를 required로 지정", "make every dependency required"], ["optional-dependency-has-degraded-mode", "추천 없이 핵심 응답 제공", "Serve without recommendations"], ["retry-multiplies-availability", "retry가 availability를 자동 증가", "retries automatically multiply availability"]], why: ["추천은 없어도 핵심 응답을 만들 수 있습니다. 짧은 timeout 뒤에 추천 없이 응답하는 degraded mode가 있으면 추천 서비스의 장애가 전체 실패로 번지지 않습니다. 모든 dependency를 required로 두면 가용성은 그 곱으로 낮아지고, retry는 이미 죽은 서비스를 살리지 못합니다.", "The core response can be built without recommendations. A degraded mode that answers without them after a short timeout keeps a recommendations outage from becoming a total failure. Making every dependency required multiplies their availabilities downward, and retries cannot revive a service that is down."] },
    { id: "availability-math", prompt: ["10,000개 중 9,960개 request가 제공되면 측정 가용성은?", "If 9,960 of 10,000 requests are served, what is measured availability?"], options: [["served-over-total-is-99-6", "served / total = 99.6%", "served / total = 99.6%"], ["replicas-over-zones-is-150", "replicas / zones = 150%", "replicas / zones = 150%"], ["failover-seconds-is-percent", "failover seconds를 percent로 사용", "use failover seconds as percent"]], why: ["가용성은 제공한 request를 전체 request로 나눈 값입니다. 9,960 ÷ 10,000 = 0.996, 곧 99.6%이고 목표 99.5%(손실 50건 이하)를 넘습니다. replica 수나 failover 초는 단위가 달라 이 비율에 직접 넣을 수 없습니다.", "Availability is served requests divided by total requests: 9,960 ÷ 10,000 = 0.996, or 99.6%, which is above the 99.5% target of at most 50 lost. Replica counts and failover seconds are different units and cannot be placed in this ratio directly."] },
  ];
  const reviewTargets: Record<QuestionId, string> = {
    "failure-domain-diversity": "#domain",
    "gateway-diversity": "#front-door",
    "failover-budget": "#recovery",
    "dependency-budget": "#dependency",
    "availability-math": "#recovery",
  };
  const hints: Record<QuestionId, Record<string, string>> = {
    "failure-domain-diversity": {
      "replica-count-is-enough": t("같은 구역이 멈출 때 몇 개가 남는지 세세요.", "Count survivors when the shared zone fails."),
      "load-balancer-removes-zone-risk": t("분배할 곳이 하나도 남지 않았다면요?", "What if no backend survives to receive traffic?"),
    },
    "gateway-diversity": {
      "gateway-size-prevents-outage": t("더 큰 장치도 그 구역과 함께 멈추나요?", "Does a larger device survive the loss of its zone?"),
      "dns-ttl-creates-gateway": t("캐시 시간이 바뀌면 다른 구역에 입구가 생기나요?", "Does a TTL change create an entry point in another zone?"),
    },
    "failover-budget": {
      "retry-until-success": t("다시 시도하는 동안의 실패도 손실에 들어가나요?", "Do failures during retries count toward the budget?"),
      "hide-loss-from-metric": t("사용자가 실패한 요청이 분모에 남아 있나요?", "Are failed user requests still in the denominator?"),
    },
    "dependency-budget": {
      "make-every-dependency-required": t("추천이 끊기면 핵심 응답도 멈춰야 할까요?", "Must the main response wait for recommendations?"),
      "retry-multiplies-availability": t("재시도를 늘릴 때 장애 중 부하를 예상해 보세요.", "Predict how retries affect load during an outage."),
    },
    "availability-math": {
      "replicas-over-zones-is-150": t("설비 수로 실제 응답 건수를 알 수 있나요?", "Can replica counts tell you how many requests succeeded?"),
      "failover-seconds-is-percent": t("초를 손실 건수로 바꾸려면 어떤 단위가 더 필요한가요?", "What rate converts seconds to lost requests?"),
    },
  };
  const questions: Array<ConceptQuestionSpec<QuestionId>> = specs.map((spec, index) => ({ id: spec.id, hints: hints[spec.id], review: { href: reviewTargets[spec.id], label: t("관련 내용 복습", "Review this topic") }, index: String(index + 1).padStart(2, "0"), prompt: t(...spec.prompt), options: spec.options.map(([value, ko, en]) => ({ value, label: t(ko, en) })), correctAnswer: infrastructureAvailabilityQuestions[spec.id].correctAnswer, answerLabel: (() => { const correct = spec.options.find(([value]) => value === infrastructureAvailabilityQuestions[spec.id].correctAnswer); return correct ? t(`정답: ${correct[1]}`, `Answer: ${correct[2]}`) : ""; })(), correctFeedback: t(...spec.why), incorrectFeedback: t(...spec.why) }));
  return <ConceptCheckRenderer locale={locale} questions={questions} onMasteryChange={onMasteryChange} onSubmitAttempt={recordAnswers} copy={{ kicker: "DOMAIN → FAILURE → RECOVERY → SERVED REQUESTS", title: t("가용성 설계 규칙을 확인하세요", "Judge the availability design"), description: t("두 mode, 네 사례와 다섯 개념을 모두 완료하세요.", "Complete both modes, four incidents, and all five concepts."), correct: t("failure domain과 복구에 드는 시간 예산을 구분했습니다", "You kept failure domains and recovery budgets apart"), incorrect: t("함께 실패하는 배치와 없어도 되는 dependency를 다시 확인하세요", "Recheck correlated placement and optional dependencies"), checkAnswers: t("가용성 판단 확인", "Check availability decisions"), completed: t("이해 확인 완료 — 두 필수 활동의 상태를 확인하세요.", "Concept check complete — now make sure both required activities are done."), retry: t("하나 이상의 가용성 조건이 아직 섞여 있습니다.", "Some availability conditions are still mixed up."), idle: t("다섯 답을 고른 뒤 N-1 design을 확인하세요.", "Choose all five answers, then check the N-1 design.") }} />;
}
