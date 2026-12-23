import { infrastructureServiceDiscoveryQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";

type QuestionId = keyof typeof infrastructureServiceDiscoveryQuestions;

export function ServiceDiscoveryConceptCheck({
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
      id: "dns-ttl-lifecycle",
      hints: {
        "refresh-on-authority-change": t("권한 서버가 캐시에 갱신 사실을 바로 통지하나요?", "Does the authoritative server notify this cache immediately?"),
        "cache-forever": t("남은 유효 시간이 0이 되면 어떻게 되나요?", "What happens when the cached lifetime reaches zero?"),
      },
      review: { href: "#ttl", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "이 실습에서 authority가 새 VIP를 게시했지만 resolver cache의 TTL이 아직 남아 있습니다. 올바른 동작은?",
        "In this exercise, the authority published a new VIP, but the resolver cache still has TTL remaining. What is correct?",
      ),
      options: [
        { value: "refresh-on-authority-change", label: t("authority 변경을 감지해 즉시 refresh", "refresh immediately when authority changes") },
        { value: "cache-until-expiry-then-refresh", label: t("만료 전에는 cache, 만료 경계부터 authority", "use the cache until it expires, then ask the authority") },
        { value: "cache-forever", label: t("한 번 받은 answer를 계속 사용", "keep the first answer forever") },
      ],
      correctAnswer: infrastructureServiceDiscoveryQuestions["dns-ttl-lifecycle"].correctAnswer,
      answerLabel: t("정답: TTL이 끝나는 시점이 cache를 얼마나 쓸지 정합니다", "Answer: the TTL expiry decides how long the cache is used"),
      correctFeedback: t("맞았습니다. authority 변경과 resolver cache 만료는 서로 다른 일입니다.", "Correct. Authority change and resolver-cache expiry are separate events."),
      incorrectFeedback: t("authority가 지금 가진 record와, resolver가 cache에서 아직 쓸 수 있는 answer를 구분하세요.", "Separate authority state from the cached answer the resolver may still use."),
    },
    {
      id: "dns-health-boundary",
      hints: {
        "dns-ttl-is-health-probe": t("응답의 질문과 A 레코드에서 이름과 주소를 찾아보세요.", "Find the queried name and address in the DNS question and A record."),
        "dns-removes-failed-process": t("A 레코드의 30은 초 단위 TTL입니다.", "The 30 in the A record is the TTL in seconds."),
      },
      review: { href: "#stable-name", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t("api.internal을 조회해 DNS 응답 api.internal. 30 IN A 10.40.0.10을 받았습니다. 이 응답만으로 알 수 없는 것은?", "A query for api.internal returned the DNS record api.internal. 30 IN A 10.40.0.10. What can’t you tell from this response alone?"),
      options: [
        { value: "dns-answer-is-address-not-readiness", label: t("서버의 요청 처리 가능 여부", "Server readiness") },
        { value: "dns-ttl-is-health-probe", label: t("query한 이름과 answer 주소", "the queried name and answer address") },
        { value: "dns-removes-failed-process", label: t("record의 남은 TTL", "the record's remaining TTL") },
      ],
      correctAnswer: infrastructureServiceDiscoveryQuestions["dns-health-boundary"].correctAnswer,
      answerLabel: t("정답: DNS answer는 readiness 증거가 아닙니다", "Answer: a DNS answer does not show readiness"),
      correctFeedback: t("맞았습니다. 이름 해석 성공 뒤에도 VIP listener와 backend health를 따로 검증해야 합니다.", "Correct. After successful name resolution, verify the VIP listener and backend health separately."),
      incorrectFeedback: t("주소를 찾는 일과 service가 healthy한지는 서로 다른 상태입니다. 따로 보세요.", "Treat address discovery and service health as separate control-plane states."),
    },
    {
      id: "health-eligibility",
      hints: {
        "all-registered-backends": t("등록된 서버 중 새 연결을 받지 않는 대상을 찾으세요.", "Find registered servers that cannot take new connections."),
        "affinity-overrides-health": t("이전 대상이 실패했다면 계속 보낼 수 있을까요?", "Can the previous target still serve after it fails?"),
      },
      review: { href: "#health", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t("등록은 됐지만 상태 검사에 실패한 app-b에 새 연결을 보내야 할까요?", "Should a new connection be sent to app-b when it is registered but its probe is failing?"),
      options: [
        { value: "all-registered-backends", label: t("예. 등록된 서버는 항상 후보입니다.", "Yes. Registration always makes it eligible.") },
        { value: "affinity-overrides-health", label: t("예. 고정 연결 대상이면 상태 검사보다 우선합니다.", "Yes. Affinity overrides health checks.") },
        { value: "new-connections-use-healthy-nondraining-backends", label: t("아니요. 정상이며 새 연결을 받는 대상만 선택합니다.", "No. Choose only healthy, non-draining targets.") },
      ],
      correctAnswer: infrastructureServiceDiscoveryQuestions["health-eligibility"].correctAnswer,
      answerLabel: t("아니요. 상태 검사에 실패한 app-b는 새 연결 대상에서 제외합니다.", "No. Exclude app-b from new connections while its health check fails."),
      correctFeedback: t("맞았습니다. pool에 존재하는 것과 새 flow를 받을 수 있는 것은 별도 상태입니다.", "Correct. Presence in the pool and eligibility for new flows are separate states."),
      incorrectFeedback: t("health와 draining 상태에 따라 새 connection을 받을 후보가 줄어든다는 점을 확인하세요.", "Remember that health and draining state narrow the candidate set for new connections."),
    },
    {
      id: "l4-selection-unit",
      hints: {
        "l4-balancer-selects-every-http-request": t("요청 두 개가 같은 TCP 연결을 공유한다면요?", "What if two requests share one TCP connection?"),
        "dns-selects-every-packet": t("한 연결 안에서 패킷마다 이름을 조회하나요?", "Does each packet in one connection trigger a DNS query?"),
      },
      review: { href: "#vip", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t("이 챕터의 L4 load balancer가 backend를 선택하는 단위는?", "At what unit does this chapter's Layer 4 load balancer select a backend?"),
      options: [
        { value: "l4-balancer-selects-connection-flows", label: t("transport connection flow", "a transport connection flow") },
        { value: "l4-balancer-selects-every-http-request", label: t("모든 HTTP request", "every HTTP request") },
        { value: "dns-selects-every-packet", label: t("각 packet마다 DNS가 선택", "DNS selects each packet") },
      ],
      correctAnswer: infrastructureServiceDiscoveryQuestions["l4-selection-unit"].correctAnswer,
      answerLabel: t("정답: L4 선택 단위는 connection flow입니다", "Answer: Layer 4 selects a connection flow"),
      correctFeedback: t("맞았습니다. 하나의 keep-alive connection 안의 HTTP request를 각각 재선택한다고 가정하지 않습니다.", "Correct. Do not assume each HTTP request inside one keep-alive connection is reselected."),
      incorrectFeedback: t("application request와 transport connection 경계를 분리하세요.", "Separate application requests from transport connections."),
    },
    {
      id: "affinity-failure",
      hints: {
        "keep-target-until-ttl": t("캐시 유효 시간이 남아도 서버가 실패할 수 있나요?", "Could a server fail before the cached record expires?"),
        "send-to-all-backends": t("한 연결을 여러 서버에 동시에 보내면 상태는 누가 유지하나요?", "Who would maintain one connection spread over every server?"),
      },
      review: { href: "#affinity", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t("sticky target이 unhealthy로 바뀌었습니다. 다음 신규 connection은?", "A sticky target became unhealthy. What should happen to the next new connection?"),
      options: [
        { value: "keep-target-until-ttl", label: t("DNS TTL까지 unhealthy target 유지", "keep the unhealthy target until DNS TTL expires") },
        { value: "send-to-all-backends", label: t("모든 backend로 복제", "duplicate it to every backend") },
        { value: "remap-when-sticky-target-ineligible", label: t("현재 healthy set에서 다시 매핑", "remap against the current healthy set") },
      ],
      correctAnswer: infrastructureServiceDiscoveryQuestions["affinity-failure"].correctAnswer,
      answerLabel: t("정답: affinity는 health eligibility를 넘지 않습니다", "Answer: affinity does not override health eligibility"),
      correctFeedback: t("맞았습니다. affinity는 eligible target 안에서만 연속성을 제공합니다.", "Correct. Affinity provides continuity only while its target remains eligible."),
      incorrectFeedback: t("sticky mapping을 현재 healthy 후보 set에 다시 적용해야 합니다.", "Reapply the sticky mapping to the current healthy candidate set."),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "NAME → VIP → HEALTHY SET → CONNECTION",
        title: t("service path의 control-plane 경계를 확인하세요", "Judge the service path's control-plane decisions"),
        description: t("다섯 문제와 필수 mode 두 개를 모두 마치면 챕터를 완료할 수 있습니다.", "Finish all five questions and both required modes to complete the chapter."),
        correct: t("DNS, health, affinity 경계를 정확히 분리했습니다", "You kept DNS, health, and affinity apart correctly"),
        incorrect: t("cache 수명과 backend eligibility를 다시 추적하세요", "Retrace cache lifetime and backend eligibility"),
        checkAnswers: t("service path 판단 확인", "Check service path decisions"),
        completed: t("이해 확인 완료 — 두 활동의 완료 상태를 확인하세요.", "Concept check complete — now make sure both activities are done."),
        retry: t("name resolution과 connection selection 중 하나가 아직 섞여 있습니다.", "Name resolution and connection selection are still mixed somewhere."),
        idle: t("다섯 답을 고른 뒤 service path를 확인하세요.", "Choose all five answers, then check the service path."),
      }}
    />
  );
}
