import { useEffect, useMemo, useState } from "react";
import {
  calculateCapacity,
  capacityScenarioFixtures,
  capacityScenarioIds,
  evaluateCapacityScenario,
  evaluateObservationEvidence,
  observationEvidencePresets,
  type CapacityPlanId,
  type CapacityResource,
  type CapacityScenarioEvaluation,
  type CapacityScenarioId,
  type ObservationClaim,
  type ObservationEvidenceDraft,
  type ObservationFailureReason,
  type ObservationNamespace,
  type ObservationProbeId,
} from "../../features/infrastructure/network-observability-capacity";
import { useLocale } from "../../features/localization/localization";
import {
  InfrastructureChoiceRail,
  InfrastructureWorkspace,
} from "./InfrastructureInteractionPrimitives";
import { NetworkObservabilityCapacityView } from "./NetworkObservabilityCapacityView";

type Completion = {
  evidence: boolean;
  bandwidth: boolean;
  queue: boolean;
  connections: boolean;
};

type FeedbackTone = "neutral" | "success" | "error";
type Feedback = { ko: string; en: string; tone: FeedbackTone };

function message(ko: string, en: string, tone: FeedbackTone = "neutral"): Feedback {
  return { ko, en, tone };
}

const initialFeedback = message(
  "네 probe를 object를 소유한 namespace에 놓고 주장 범위를 좁히세요.",
  "Place all four probes in the namespace that owns the object and narrow each claim.",
);

const scenarioCompletionKey: Record<CapacityScenarioId, keyof Omit<Completion, "evidence">> = {
  "bandwidth-saturation": "bandwidth",
  "burst-queue": "queue",
  "connection-limit": "connections",
};

export function NetworkObservabilityCapacityLab({
  onCompletionChange,
}: {
  onCompletionChange: (completion: Completion) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [interactiveReady, setInteractiveReady] = useState(false);
  const [evidenceDraft, setEvidenceDraft] = useState<ObservationEvidenceDraft>(() => cloneEvidenceDraft(observationEvidencePresets.scaffold));
  const [evidenceResult, setEvidenceResult] = useState<ReturnType<typeof evaluateObservationEvidence> | null>(null);
  const [activeScenario, setActiveScenario] = useState<CapacityScenarioId>("bandwidth-saturation");
  const [predictions, setPredictions] = useState<Partial<Record<CapacityScenarioId, CapacityResource>>>({});
  const [plans, setPlans] = useState<Partial<Record<CapacityScenarioId, CapacityPlanId>>>({});
  const [capacityResults, setCapacityResults] = useState<Partial<Record<CapacityScenarioId, CapacityScenarioEvaluation>>>({});
  const [completed, setCompleted] = useState<Completion>({ evidence: false, bandwidth: false, queue: false, connections: false });
  const [feedback, setFeedback] = useState<Feedback>(initialFeedback);
  const [runtimeFailed, setRuntimeFailed] = useState(false);

  useEffect(() => setInteractiveReady(true), []);
  useEffect(() => onCompletionChange(completed), [completed, onCompletionChange]);

  const evidencePreview = useMemo(() => evaluateObservationEvidence(evidenceDraft), [evidenceDraft]);
  const activeFixture = capacityScenarioFixtures[activeScenario];
  const load = activeFixture.draft;
  const capacityPreview = useMemo(
    () => calculateCapacity({ ...activeFixture.draft }),
    [activeFixture],
  );
  const activeResult = capacityResults[activeScenario] ?? null;

  function publishCompletion(update: Partial<Completion>) {
    setCompleted((current) => ({ ...current, ...update }));
  }

  function updateReceipt(
    probeId: ObservationProbeId,
    update: Partial<{ namespaceId: ObservationNamespace; claim: ObservationClaim }>,
  ) {
    setRuntimeFailed(false);
    setEvidenceDraft((current) => ({
      receipts: current.receipts.map((receipt) => receipt.probeId === probeId
        ? { ...receipt, ...update }
        : { ...receipt }),
    }));
    setEvidenceResult(null);
    publishCompletion({ evidence: false });
    setFeedback(message(
      "증거 state가 바뀌었습니다. 같은 flow·window의 네 주장을 다시 확인하세요.",
      "Evidence state changed. Re-grade all four claims from the same flow and window.",
    ));
  }

  function runEvidence() {
    try {
      setRuntimeFailed(false);
      const result = evaluateObservationEvidence(evidenceDraft);
      setEvidenceResult(result);
      publishCompletion({ evidence: result.passed });
      if (result.passed) {
        setFeedback(message(
          `증거 정렬 통과 — 같은 request-17·12:00–12:01에서 edge drop delta ${result.counterDelta}를 확인했습니다.`,
          `Evidence alignment passed — the edge drop delta is ${result.counterDelta} within request-17 and 12:00–12:01.`,
          "success",
        ));
      } else {
        const reason = evidenceReason(result.reason);
        setFeedback(message(
          `증거 확인 실패: ${reason.ko}. 최초 불일치부터 수리하세요.`,
          `Evidence grade failed: ${reason.en}. Repair the first mismatch.`,
          "error",
        ));
      }
    } catch {
      setRuntimeFailed(true);
      setEvidenceResult(null);
      publishCompletion({ evidence: false });
      setFeedback(message(
        "브라우저의 증거 모델을 실행하지 못했습니다. 증거 기록을 처음 상태로 되돌리세요.",
        "The in-browser evidence model could not run. Reset the evidence records.",
        "error",
      ));
    }
  }

  function resetEvidence() {
    setEvidenceDraft(cloneEvidenceDraft(observationEvidencePresets.scaffold));
    setEvidenceResult(null);
    setRuntimeFailed(false);
    publishCompletion({ evidence: false });
    setFeedback(initialFeedback);
  }

  function invalidateScenario(scenarioId: CapacityScenarioId) {
    setRuntimeFailed(false);
    setCapacityResults((current) => {
      const next = { ...current };
      delete next[scenarioId];
      return next;
    });
    publishCompletion({ [scenarioCompletionKey[scenarioId]]: false });
  }

  function selectScenario(scenarioId: CapacityScenarioId) {
    setActiveScenario(scenarioId);
    setRuntimeFailed(false);
    const title = scenarioTitle(scenarioId, true);
    setFeedback(message(
      `${title} scenario로 전환했습니다. 이 scenario의 예측과 plan을 확인한 뒤 실행하세요.`,
      `${title} scenario selected. Review its prediction and plan, then run it.`,
    ));
  }

  function choosePrediction(value: CapacityResource) {
    setPredictions((current) => ({ ...current, [activeScenario]: value }));
    invalidateScenario(activeScenario);
    setFeedback(message(
      "병목 예측을 바꿨습니다. capacity plan을 선택하고 실행하세요.",
      "The bottleneck prediction changed. Choose a capacity plan and run it.",
    ));
  }

  function choosePlan(value: CapacityPlanId) {
    setPlans((current) => ({ ...current, [activeScenario]: value }));
    invalidateScenario(activeScenario);
    setFeedback(message(
      "capacity plan을 바꿨습니다. baseline 병목 예측과 30% headroom을 다시 확인하세요.",
      "The capacity plan changed. Re-grade the baseline bottleneck and 30% headroom.",
    ));
  }

  function runCapacityScenario() {
    const prediction = predictions[activeScenario];
    const plan = plans[activeScenario];
    if (!prediction || !plan) {
      setFeedback(message(
        "먼저 병목이 되는 resource를 예측하고 capacity plan을 선택하세요.",
        "Predict the limiting resource and choose a capacity plan first.",
        "error",
      ));
      return;
    }
    try {
      setRuntimeFailed(false);
      const result = evaluateCapacityScenario(activeScenario, prediction, plan);
      setCapacityResults((current) => ({ ...current, [activeScenario]: result }));
      publishCompletion({ [scenarioCompletionKey[activeScenario]]: result.passed });
      if (result.passed) {
        const limiting = resourceCopy(result.baseline.limitingResource);
        const maxPlanned = Math.max(...result.planned.metrics.map(({ utilization }) => utilization));
        setFeedback(message(
          `${limiting.ko} 예측 통과 — plan 뒤 최대 utilization은 ${Math.round(maxPlanned * 100)}%입니다.`,
          `${limiting.en} prediction passed — maximum utilization after the plan is ${Math.round(maxPlanned * 100)}%.`,
          "success",
        ));
      } else if (!result.predictionCorrect) {
        const actual = resourceCopy(result.baseline.limitingResource);
        setFeedback(message(
          `예측 불일치 — 가장 높은 baseline ratio는 ${actual.ko}입니다.`,
          `Prediction mismatch — the highest baseline ratio belongs to ${actual.en}.`,
          "error",
        ));
      } else {
        setFeedback(message(
          "병목 예측은 맞지만 plan 뒤에도 한 resource가 30% headroom 규칙을 충족하지 못합니다.",
          "The bottleneck prediction is correct, but one resource still misses the 30% headroom requirement after the plan.",
          "error",
        ));
      }
    } catch {
      setRuntimeFailed(true);
      setCapacityResults((current) => {
        const next = { ...current };
        delete next[activeScenario];
        return next;
      });
      publishCompletion({ [scenarioCompletionKey[activeScenario]]: false });
      setFeedback(message(
        "capacity 예시를 실행하지 못했습니다. 현재 scenario를 초기화하세요.",
        "The capacity example could not run. Reset the current scenario.",
        "error",
      ));
    }
  }

  function resetCapacityScenario() {
    setPredictions((current) => {
      const next = { ...current };
      delete next[activeScenario];
      return next;
    });
    setPlans((current) => {
      const next = { ...current };
      delete next[activeScenario];
      return next;
    });
    invalidateScenario(activeScenario);
    setFeedback(message(
      "현재 capacity 예시를 초기화했습니다. demand와 limit를 비교해 다시 예측하세요.",
      "The current capacity example was reset. Compare demand with limits and predict again.",
    ));
  }

  const activePrediction = predictions[activeScenario] ?? "";
  const activePlan = plans[activeScenario] ?? "";

  return (
    <section
      className="interactive-lab network-observability-capacity-lab"
      aria-labelledby="network-observability-capacity-lab-title"
      data-interactive-ready={interactiveReady ? "true" : "false"}
      data-active-scenario={activeScenario}
    >
      <header className="network-observability-lab-header">
        <div>
          <p className="concept-check-kicker">REQUIRED LAB · ALIGN → CALCULATE → PLAN</p>
          <h3 id="network-observability-capacity-lab-title">{t("packet path 증거와 세 capacity 한도를 함께 판단", "Judge packet-path evidence and three capacity limits together")}</h3>
          <p>{t("필수 증거 정렬과 bandwidth, queue, connection scenario 세 개를 모두 통과하세요.", "Complete the required evidence alignment and all three bandwidth, queue, and connection scenarios.")}</p>
        </div>
        <strong>{Number(completed.evidence) + Number(completed.bandwidth) + Number(completed.queue) + Number(completed.connections)} / 4</strong>
      </header>

      {runtimeFailed ? (
        <div className="network-observability-runtime-alert" role="alert">
          {t("브라우저 증거·용량 모델을 실행하지 못했습니다. 예시를 초기화하면 외부 runtime 없이 다시 시작합니다.", "The in-browser evidence and capacity model could not run. Reset an example to start again.")}
        </div>
      ) : null}

      <section className="network-observability-evidence-workspace" aria-labelledby="network-observability-evidence-title">
        <header>
          <div>
            <span>01 · EVIDENCE ALIGNMENT</span>
            <h4 id="network-observability-evidence-title">{t("네 probe의 scope와 주장을 같은 request window에 정렬", "Align four probe scopes and claims to one request window")}</h4>
          </div>
          <span>{completed.evidence ? "✓" : "○"}</span>
        </header>
        <p className="network-observability-window-key"><code>flow=request-17</code><code>window=12:00–12:01</code></p>
        <InfrastructureWorkspace
          label={t("패킷 경로와 probe 기록 작업 공간", "Packet path and probe record workspace")}
          stage={(
            <>
              <NetworkObservabilityCapacityView
                evidence={evidencePreview}
                capacity={activeResult?.planned ?? capacityPreview}
                scenarioId={activeScenario}
                baselineLimitingResource={activeResult?.baseline.limitingResource}
                evidenceGradeState={evidenceResult ? evidenceResult.passed ? "passed" : "failed" : "not-run"}
                capacityGradeState={activeResult ? activeResult.passed ? "passed" : "failed" : "not-run"}
              />
              <div id="probe-locations" className="network-observability-evidence-grid practice-start">
                <div className="design-scope">
                  <span>{t("프로브별 관찰 위치", "Probe locations")}</span>
                  {evidenceDraft.receipts.map((receipt, index) => <b key={receipt.probeId}>{index+1} · {receipt.namespaceId}</b>)}
                </div>
                {evidenceDraft.receipts.map((receipt, index) => (
                  <article data-probe-editor={receipt.probeId} key={receipt.probeId}>
                    <span>{String(index + 1).padStart(2, "0")} · {probeTitle(receipt.probeId)}</span>
                    <code>{receipt.command}</code>
                    <InfrastructureChoiceRail
                      compact
                      controlId={`evidence-${receipt.probeId}-scope`}
                      label={t("어느 network view에서 실행할까?", "Which network view runs the probe?")}
                      value={receipt.namespaceId}
                      options={(["host", "client", "edge", "app", "data"] as const).map((namespaceId) => ({
                        value: namespaceId,
                        label: `${namespaceId} netns`,
                      }))}
                      onChange={(namespaceId: ObservationNamespace) => updateReceipt(receipt.probeId, { namespaceId })}
                    />
                    <InfrastructureChoiceRail
                      compact
                      controlId={`evidence-${receipt.probeId}-claim`}
                      label={t("이 기록이 지지하는 주장은?", "What claim does this record support?")}
                      value={receipt.claim}
                      options={claimOptions(receipt.probeId).map((claim) => ({
                        value: claim,
                        label: claimLabel(claim, isKo),
                      }))}
                      onChange={(claim: ObservationClaim) => updateReceipt(receipt.probeId, { claim })}
                    />
                    {receipt.probeId === "edge-counter" ? <small>drops {receipt.counterStart} → {receipt.counterEnd}</small> : null}
                    {receipt.probeId === "edge-capture" ? <small>captured packets = {receipt.capturedPackets}</small> : null}
                    <small>{receipt.pathStage} · point={receipt.interfaceId}</small>
                  </article>
                ))}
              </div>
            </>
          )}
          inspector={(
            <div className="network-observability-evidence-contract">
              <span>{t("관측 규칙", "OBSERVATION RULE")}</span>
              <strong>flow=request-17</strong>
              <strong>window=12:00–12:01</strong>
              <p>{t("probe는 object를 소유한 namespace에서 실행하고 주장은 관측 범위 안에 둡니다.", "Run each probe in the namespace that owns the object and keep its claim inside the observed scope.")}</p>
            </div>
          )}
        />
        <div className="network-observability-action-row">
          <button type="button" className="button button-primary" onClick={runEvidence}>{t("네 증거 기록 확인", "Grade four evidence records")}</button>
          <button type="button" className="button button-ghost" onClick={resetEvidence}>{t("증거 기록 초기화", "Reset evidence records")}</button>
        </div>
      </section>

      <section className="network-observability-capacity-workspace" aria-labelledby="network-observability-capacity-title">
        <header>
          <div>
            <span>02 · CAPACITY SCENARIOS</span>
            <h4 id="network-observability-capacity-title">{t("자원별 수요/용량 비율과 30% 여유", "Demand-to-capacity ratio per resource, with 30% headroom")}</h4>
          </div>
          <span>{Number(completed.bandwidth) + Number(completed.queue) + Number(completed.connections)} / 3</span>
        </header>
        <div className="network-observability-scenario-toolbar" role="group" aria-label={t("capacity scenario", "Capacity scenarios") }>
          {capacityScenarioIds.map((scenarioId) => (
            <button
              type="button"
              className="button button-ghost"
              aria-pressed={activeScenario === scenarioId}
              onClick={() => selectScenario(scenarioId)}
              key={scenarioId}
            >
              {scenarioTitle(scenarioId, isKo)} {completed[scenarioCompletionKey[scenarioId]] ? "✓" : ""}
            </button>
          ))}
          <button type="button" className="button button-ghost" onClick={resetCapacityScenario}>{t("현재 scenario 초기화", "Reset current scenario")}</button>
        </div>

        <div className="network-observability-capacity-controls">
          <div className="network-observability-fixture-ledger">
            <div><span>LOAD</span><strong>{load.requestsPerSecond} rps · {load.bytesPerTransaction / 1_000} kB/txn</strong></div>
            <div><span>LINK</span><strong>{load.linkMegabitsPerSecond} Mbps</strong></div>
            <div><span>BURST</span><strong>{load.burstPacketsPerSecond} → {load.drainPacketsPerSecond} pps · {load.burstSeconds}s · limit {load.queueLimitPackets}</strong></div>
            <div><span>SOCKETS</span><strong>{load.averageConnectionMs} ms · limit {load.connectionLimit}</strong></div>
          </div>
          <details className="lab-term-help capacity-calculation">
            <summary>{t("계산 단서 · 단위와 30% 여유", "Calculation hints · units and 30% headroom")}</summary>
            <p>{t(
              `대역폭은 초당 ${load.requestsPerSecond}건 × 건당 ${load.bytesPerTransaction / 1_000} kB ÷ 1000으로 MB/s를 구하세요. 1바이트(B)는 8비트(b)이므로 8을 곱하면 Mbps가 됩니다.`,
              `For bandwidth, multiply ${load.requestsPerSecond} requests/s by ${load.bytesPerTransaction / 1_000} kB/request and divide by 1000 to get MB/s. Each byte (B) holds 8 bits (b), so multiply by 8 for Mbps.`,
            )}</p>
            <p>{t(
              `대기열은 초당 들어오는 ${load.burstPacketsPerSecond}개에서 처리하는 ${load.drainPacketsPerSecond}개를 빼고 ${load.burstSeconds}초를 곱하세요. 처리량이 더 크면 쌓이는 양은 0입니다.`,
              `For the queue, subtract ${load.drainPacketsPerSecond} departures/s from ${load.burstPacketsPerSecond} arrivals/s and multiply by ${load.burstSeconds} s. If departures are faster, the queue grows by zero.`,
            )}</p>
            <p>{t(
              `동시 연결 수는 초당 ${load.requestsPerSecond}건 × 평균 ${load.averageConnectionMs}밀리초 ÷ 1000입니다. 소수점 이하는 올림하세요.`,
              `For concurrent connections, multiply ${load.requestsPerSecond} requests/s by ${load.averageConnectionMs} ms and divide by 1000. Round up to a whole number.`,
            )}</p>
            <p>{t(
              "각 수요를 해당 한도로 나눠 가장 많이 찬 자원을 찾으세요. 변경 후에는 모든 자원의 사용률이 70% 이하여야 전체 용량의 30% 이상이 남습니다.",
              "Divide each demand by its limit and find the highest ratio. After the change, every ratio must be at most 70% to leave at least 30% of total capacity free.",
            )}</p>
          </details>
          <InfrastructureChoiceRail
            controlId="capacity-bottleneck-prediction"
            label={t("실행 전 병목이 되는 resource를 예측하세요", "Predict the limiting resource before execution")}
            value={activePrediction}
            options={(["edge-bandwidth", "edge-queue", "app-connections"] as const).map((resource) => ({
              value: resource,
              eyebrow: resource === "edge-bandwidth" ? "LINK" : resource === "edge-queue" ? "BURST" : "SOCKETS",
              label: resourceCopy(resource)[locale],
              detail: t("demand ÷ capacity ratio를 비교", "Compare demand ÷ capacity ratio"),
            }))}
            onChange={choosePrediction}
          />
          <InfrastructureChoiceRail
            controlId="capacity-plan"
            label={t("30% headroom을 만들 capacity plan을 선택하세요", "Choose the capacity plan that creates 30% headroom")}
            value={activePlan}
            options={activeFixture.planOptions.map((plan) => ({
              value: plan,
              label: planLabel(plan, isKo),
            }))}
            onChange={choosePlan}
          />
          <button type="button" className="button button-primary" onClick={runCapacityScenario}>{t("baseline 계산·plan 확인", "Calculate baseline and grade plan")}</button>
        </div>
      </section>

      <div className={`network-observability-lab-feedback${feedback.tone === "neutral" ? "" : ` is-${feedback.tone}`}`} role="status" aria-live="polite">
        {feedback[locale]}
      </div>
    </section>
  );
}

function cloneEvidenceDraft(draft: ObservationEvidenceDraft): ObservationEvidenceDraft {
  return { receipts: draft.receipts.map((receipt) => ({ ...receipt })) };
}

function probeTitle(probeId: ObservationProbeId): string {
  return ({
    "client-route": "ip route get",
    "edge-counter": "ip/tc counter",
    "edge-capture": "tcpdump",
    "app-sockets": "ss -lnt",
  } as const)[probeId];
}

function claimOptions(probeId: ObservationProbeId): readonly ObservationClaim[] {
  return ({
    "client-route": ["route-proves-listener", "route-identifies-egress-only"],
    "edge-counter": ["absolute-counter-proves-current-incident", "counter-delta-localizes-drops"],
    "edge-capture": ["capture-absence-proves-global-silence", "capture-absence-is-local"],
    "app-sockets": ["host-sockets-include-every-namespace", "socket-table-is-namespace-local"],
  } as const)[probeId];
}

function claimLabel(claim: ObservationClaim, isKo: boolean): string {
  const copy: Record<ObservationClaim, { ko: string; en: string }> = {
    "route-identifies-egress-only": { ko: "고른 route, 나가는 interface, next hop만 알 수 있음", en: "shows only the selected route, egress interface, and next hop" },
    "route-proves-listener": { ko: "목적지에 listener가 있다는 것까지 알 수 있음", en: "also shows that the destination listener exists" },
    "counter-delta-localizes-drops": { ko: "같은 시간 구간의 증가량으로 이 interface의 drop을 알 수 있음", en: "the increase within the same window shows drops on this interface" },
    "absolute-counter-proves-current-incident": { ko: "누적값만으로 이번 장애의 drop을 알 수 있음", en: "the running total alone shows drops in this incident" },
    "capture-absence-is-local": { ko: "이 point, flow, window에서 packet을 관측하지 못함", en: "no packet was observed at this point for this flow and window" },
    "capture-absence-proves-global-silence": { ko: "topology 어디에도 packet이 없다는 뜻", en: "shows that the packet is nowhere in the topology" },
    "socket-table-is-namespace-local": { ko: "이 namespace의 listener와 queue만 알 수 있음", en: "shows only this namespace's listeners and queues" },
    "host-sockets-include-every-namespace": { ko: "host의 table에 모든 namespace의 socket이 들어 있음", en: "the host table includes sockets from every namespace" },
  };
  return isKo ? copy[claim].ko : copy[claim].en;
}

function evidenceReason(reason: ObservationFailureReason): Feedback {
  return ({
    aligned: message("정렬됨", "aligned"),
    "missing-probe": message("필수 probe가 빠짐", "a required probe is missing"),
    "wrong-observation-scope": message("probe 실행 namespace가 object owner와 다름", "a probe runs outside the object's owning namespace"),
    "wrong-observation-point": message("probe의 path stage 또는 interface가 예상 지점과 다름", "a probe's path stage or interface differs from the expected observation point"),
    "flow-window-mismatch": message("flow 또는 window가 서로 다름", "the flow or window differs"),
    "absolute-counter-only": message("동일 window의 counter delta가 없음", "there is no same-window counter delta"),
    "measurement-claim-mismatch": message("실측값이 선택한 증거 주장과 모순됨", "a measured value contradicts the selected evidence claim"),
    "capture-claim-too-broad": message("증거 주장이 관측 범위를 넘어감", "an evidence claim exceeds its observation scope"),
  } as const)[reason];
}

function resourceCopy(resource: CapacityResource): Feedback {
  return ({
    "edge-bandwidth": message("edge bandwidth", "edge bandwidth"),
    "edge-queue": message("edge burst queue", "edge burst queue"),
    "app-connections": message("app connection limit", "app connection limit"),
  } as const)[resource];
}

function scenarioTitle(scenarioId: CapacityScenarioId, isKo: boolean): string {
  const copy = {
    "bandwidth-saturation": { ko: "BANDWIDTH", en: "BANDWIDTH" },
    "burst-queue": { ko: "BURST QUEUE", en: "BURST QUEUE" },
    "connection-limit": { ko: "CONNECTIONS", en: "CONNECTIONS" },
  } as const;
  return isKo ? copy[scenarioId].ko : copy[scenarioId].en;
}

function planLabel(plan: CapacityPlanId, isKo: boolean): string {
  const copy: Record<CapacityPlanId, { ko: string; en: string }> = {
    "upgrade-edge-link": { ko: "edge link를 200 Mbps로 확장", en: "upgrade the edge link to 200 Mbps" },
    "increase-edge-queue": { ko: "edge queue만 256 packet으로 확대", en: "only enlarge the edge queue to 256 packets" },
    "increase-drain-capacity": { ko: "drain capacity를 800 pps로 확장", en: "increase drain capacity to 800 pps" },
    "increase-connection-limit-only": { ko: "app connection limit만 600으로 확장", en: "only increase the app connection limit to 600" },
    "add-app-replica": { ko: "app replica를 늘려 합계 한도 512 만들기", en: "add an app replica for a combined limit of 512" },
  };
  return isKo ? copy[plan].ko : copy[plan].en;
}
