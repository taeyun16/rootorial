import { infrastructureNetworkObservabilityQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";

type QuestionId = keyof typeof infrastructureNetworkObservabilityQuestions;

export function NetworkObservabilityCapacityConceptCheck({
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
      id: "observation-scope",
      hints: {
        "host-output-is-global": t("호스트에서 다른 공간의 모든 장치를 볼 수 있나요?", "Are all other namespaces visible from the host?"),
        "tool-name-defines-scope": t("다른 공간에서 같은 명령을 실행해 보세요.", "Run the same tool in another namespace."),
      },
      review: { href: "#scope", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "host의 ss -lnt에 :8080이 없지만 app namespace에는 listener가 있을 수 있습니다. 어떤 관측이 그 존재를 확인할까요?",
        "Host ss -lnt has no :8080, but the app namespace may still contain the listener. Which observation can judge its presence?",
      ),
      options: [
        { value: "host-output-is-global", label: t("host 출력은 모든 namespace의 socket을 합칩니다", "Host output combines sockets from every namespace") },
        { value: "tool-name-defines-scope", label: t("도구 이름이 같으면 실행 위치는 중요하지 않습니다", "The execution location does not matter when the tool name is the same") },
        { value: "probe-in-owning-namespace", label: t("app namespace 안에서 ss를 실행합니다", "Run ss inside the app namespace") },
      ],
      correctAnswer: infrastructureNetworkObservabilityQuestions["observation-scope"].correctAnswer,
      answerLabel: t("정답: object를 소유한 namespace에서 probe 실행", "Answer: run the probe in the object's owning namespace"),
      correctFeedback: t("맞았습니다. 명령 output에는 실행한 network view가 암묵적으로 포함됩니다.", "Correct. Command output implicitly includes the network view from which it ran."),
      incorrectFeedback: t("어떤 도구를 썼는지보다 어디에서 관찰했는지를 먼저 적으세요. host의 socket table은 app의 socket table이 아닙니다.", "Record the observation scope before the tool. The host socket table is not the app socket table."),
    },
    {
      id: "counter-window",
      hints: {
        "absolute-counter-alone": t("누적 값 중 이번 구간에서 늘어난 양은 얼마인가요?", "How much of the total arrived in this window?"),
        "reset-counter-before-incident": t("기록을 지우지 않고 전후 차이를 구할 수 있나요?", "Could two readings give the change without a reset?"),
      },
      review: { href: "#counter", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "edge egress drop counter가 20,000입니다. 현재 1분 장애 구간에서 drop이 발생했음을 입증하려면 무엇이 더 필요할까요?",
        "The edge-egress drop counter is 20,000. What else do you need to show that drops happened during the current one-minute incident?",
      ),
      options: [
        { value: "same-interface-window-delta", label: t("같은 interface의 window 시작·끝 값을 비교", "Compare start and end values for the same interface and window") },
        { value: "absolute-counter-alone", label: t("누적값 20,000만 기록", "Record only the accumulated value of 20,000") },
        { value: "reset-counter-before-incident", label: t("장애 도중 counter를 먼저 reset", "Reset the counter during the incident") },
      ],
      correctAnswer: infrastructureNetworkObservabilityQuestions["counter-window"].correctAnswer,
      answerLabel: t("정답: 동일 scope와 window의 delta", "Answer: a delta from the same scope and window"),
      correctFeedback: t("맞았습니다. counter의 누적값이 아니라 장애 구간 동안 늘어난 양이 지금의 drop을 보여 줍니다.", "Correct. The increase during the incident window, not the running total, shows the current drops."),
      incorrectFeedback: t("counter가 언제부터 누적됐는지 알 수 없다면 현재 장애와 연결할 수 없습니다.", "Without knowing when accumulation began, the counter cannot be tied to the current incident."),
    },
    {
      id: "capture-absence",
      hints: {
        "absence-proves-no-traffic-anywhere": t("관찰하지 않은 다른 장치로 패킷이 지나갔다면요?", "Could traffic have crossed another interface?"),
        "capture-needs-no-flow-key": t("같은 시각의 다른 요청과 어떻게 구별할까요?", "How would you distinguish concurrent requests?"),
      },
      review: { href: "#capture", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "edge egress에서 request-17 packet이 보이지 않았습니다. 이 빈 capture로 바로 말할 수 있는 가장 좁은 주장은?",
        "No request-17 packet appeared at edge egress. What is the narrowest claim that empty capture supports?",
      ),
      options: [
        { value: "absence-proves-no-traffic-anywhere", label: t("전체 topology 어디에도 traffic이 없음", "No traffic exists anywhere in the topology") },
        { value: "absence-is-scope-and-window-bound", label: t("그 capture 지점에서, 그 flow를, 그 시간 구간에는 보지 못함", "It was not seen at that capture point, for that flow, in that window") },
        { value: "capture-needs-no-flow-key", label: t("flow key나 시간 구간 없이도 packet이 없다고 확정할 수 있음", "The packet is definitely absent, even without a flow key or time window") },
      ],
      correctAnswer: infrastructureNetworkObservabilityQuestions["capture-absence"].correctAnswer,
      answerLabel: t("정답: '없다'는 관찰도 그 지점과 시간 구간 안에서만 성립", "Answer: 'not seen' holds only for that point and time window"),
      correctFeedback: t("맞았습니다. 인접 capture와 비교해야 packet이 어느 경계 전에 멈췄는지 좁힐 수 있습니다.", "Correct. Compare an adjacent capture to narrow where the packet stopped."),
      incorrectFeedback: t("capture가 비어 있다고 해서 어디에도 packet이 없다고 넓혀 말하지 마세요. 어느 interface에서, 어떤 filter로, 어느 시간 동안 본 것인지 함께 읽어야 합니다.", "Do not expand an empty capture into global silence. Read the interface, filter, and time range together."),
    },
    {
      id: "limiting-resource",
      hints: {
        "average-all-utilizations": t("한 자원이 한도를 넘었는데도 평균은 낮을 수 있나요?", "Can the average hide an overloaded resource?"),
        "largest-capacity-value": t("서로 다른 단위의 용량을 그대로 비교해도 될까요?", "Are absolute capacities in different units comparable?"),
      },
      review: { href: "#capacity", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "수요가 한도의 128%(대역폭), 40%(큐), 62%(연결)입니다. 병목을 찾을 때 어떤 기준을 쓰나요?",
        "Demand is 128% of bandwidth capacity, 40% of queue capacity and 62% of the connection limit. Which criterion identifies the bottleneck?",
      ),
      options: [
        { value: "average-all-utilizations", label: t("세 utilization의 평균", "Average the three utilizations") },
        { value: "highest-ratio-crossing-limit", label: t("한도 대비 최대 수요 비율", "Highest relative load") },
        { value: "largest-capacity-value", label: t("절대 capacity 숫자가 가장 큰 resource", "The resource with the largest absolute capacity number") },
      ],
      correctAnswer: infrastructureNetworkObservabilityQuestions["limiting-resource"].correctAnswer,
      answerLabel: t("정답: resource별 동일 단위 ratio를 비교", "Answer: compare each resource through its own normalized ratio"),
      correctFeedback: t("맞았습니다. 단위가 다른 demand를 더하지 않고 각 한도에 대한 비율로 비교합니다. 여기서는 128%인 대역폭이 병목입니다.", "Correct. Compare demand with each limit. Bandwidth is the bottleneck at 128%."),
      incorrectFeedback: t("Mbps, packet과 connection 수는 직접 평균낼 수 없습니다. 각 capacity에 대한 비율을 먼저 만드세요.", "Mbps, packets, and connection counts cannot be averaged directly. Normalize each by its capacity first."),
    },
    {
      id: "queue-role",
      hints: {
        "queue-adds-link-bandwidth": t("기다릴 공간을 늘리면 초당 전송량도 늘까요?", "Does extra waiting space increase the service rate?"),
        "queue-removes-connection-limit": t("대기할 공간과 동시에 열 수 있는 연결 수를 구분하세요.", "Separate queue space from the concurrent connection limit."),
      },
      review: { href: "#capacity", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "들어오는 양이 빠져나가는 용량보다 계속 많을 때 queue만 키우면 무엇이 달라질까요?",
        "When sustained offered load exceeds drain capacity, what changes if only the queue is enlarged?",
      ),
      options: [
        { value: "queue-absorbs-bursts-not-sustained-overload", label: t("drop 시점을 늦추지만 throughput은 늘리지 않고 delay를 키울 수 있음", "It delays drops but does not add throughput and may increase delay") },
        { value: "queue-adds-link-bandwidth", label: t("link bandwidth가 queue 크기만큼 증가", "Link bandwidth increases with queue size") },
        { value: "queue-removes-connection-limit", label: t("application connection limit가 사라짐", "The application connection limit disappears") },
      ],
      correctAnswer: infrastructureNetworkObservabilityQuestions["queue-role"].correctAnswer,
      answerLabel: t("정답: queue는 잠깐 몰리는 요청을 받아 두는 곳이지 꾸준한 처리 용량이 아닙니다", "Answer: a queue absorbs bursts; it is not sustained capacity"),
      correctFeedback: t("맞았습니다. 과부하가 계속될 때는 빠져나가는 용량을 늘리거나 들어오는 양을 줄여야 합니다.", "Correct. Sustained overload requires changing drain capacity or offered load."),
      incorrectFeedback: t("buffer 크기와 처리 속도는 다릅니다. buffer를 키워도 처리 속도는 빨라지지 않습니다.", "Separate buffering from service rate. A larger buffer does not increase the service rate."),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "SCOPE → WINDOW → DELTA → CAPACITY",
        title: t("증거의 범위와 용량 한도를 확인하세요", "Judge evidence scope and capacity limits"),
        description: t("다섯 문제와 필수 활동 두 개를 모두 마치면 챕터를 완료할 수 있습니다.", "Finish all five questions and both required activities to complete the chapter."),
        correct: t("증거와 용량 규칙을 정확히 분리했습니다", "You kept evidence scope and capacity apart correctly"),
        incorrect: t("namespace, 시간 구간, 자원별 비율을 다시 확인하세요", "Check the namespace, time window, and per-resource ratios again"),
        checkAnswers: t("관측·용량 판단 확인", "Check observability and capacity decisions"),
        completed: t("이해 확인 완료 — lab과 사례 완료 상태를 확인하세요.", "Concept check complete — now make sure the lab and the incidents are done."),
        retry: t("증거 주장 하나가 scope를 벗어나거나 capacity 단위가 섞였습니다.", "One evidence claim exceeds its scope or capacity units remain mixed."),
        idle: t("다섯 답을 고른 뒤 증거 규칙을 확인하세요.", "Choose all five answers, then check what each observation shows."),
      }}
    />
  );
}
