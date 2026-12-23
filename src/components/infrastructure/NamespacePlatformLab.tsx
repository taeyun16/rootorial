import { useEffect, useState } from "react";
import { infrastructureChaptersEn, infrastructureChaptersKo } from "../../data/curriculum";
import {
  cloneNamespacePlatformDraft,
  evaluateNamespacePlatformDraftChecks,
  evaluateNamespacePlatformScenario,
  namespacePlatformPresets,
  namespacePlatformScenarioIds,
  type NamespacePlatformDraft,
  type NamespacePlatformScenarioEvaluation,
  type NamespacePlatformScenarioId,
} from "../../features/infrastructure/namespace-platform";
import {
  createNamespacePlatformEvidenceBundle,
  evaluateNamespacePlatformEvidenceBundle,
  type NamespacePlatformEvidenceBundleEvaluation,
  type NamespacePlatformEvidenceReceipt,
} from "../../features/infrastructure/namespace-platform-evidence";
import { useLocale } from "../../features/localization/localization";
import {
  InfrastructureChoiceRail,
  InfrastructureWorkspace,
} from "./InfrastructureInteractionPrimitives";
import { NamespacePlatformView } from "./NamespacePlatformView";

export type NamespacePlatformLabCompletion = {
  evidence: boolean;
  normal: boolean;
  egress: boolean;
  failure: boolean;
  peak: boolean;
};

const emptyCompletion: NamespacePlatformLabCompletion = {
  evidence: false,
  normal: false,
  egress: false,
  failure: false,
  peak: false,
};

const scenarioCompletionKey: Record<
  NamespacePlatformScenarioId,
  Exclude<keyof NamespacePlatformLabCompletion, "evidence">
> = {
  "normal-request": "normal",
  "private-egress": "egress",
  "zone-a-failure": "failure",
  "peak-load": "peak",
};

// Each plan trades off the same three limits under an identical workload.
const exampleCapacity = {
  ...namespacePlatformPresets.working.peakCapacity,
  linkMegabitsPerSecond: 200,
  queueLimitPackets: 128,
};
const capacityPlans = [
  { id: "a", limits: namespacePlatformPresets.scaffold.peakCapacity },
  { id: "b", limits: exampleCapacity },
  { id: "c", limits: namespacePlatformPresets.working.peakCapacity },
  { id: "d", limits: { ...namespacePlatformPresets.working.peakCapacity, connectionLimit: 240, queueLimitPackets: 200 } },
];

export function NamespacePlatformLab({
  onCompletionChange,
}: {
  onCompletionChange: (completion: NamespacePlatformLabCompletion) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [draft, setDraft] = useState<NamespacePlatformDraft>(() =>
    cloneNamespacePlatformDraft(namespacePlatformPresets.scaffold));
  const [receipts, setReceipts] = useState<NamespacePlatformEvidenceReceipt[]>([]);
  const [evidence, setEvidence] = useState<NamespacePlatformEvidenceBundleEvaluation | null>(null);
  const [activeScenario, setActiveScenario] = useState<NamespacePlatformScenarioId>("normal-request");
  const [scenarioResults, setScenarioResults] = useState<Partial<Record<NamespacePlatformScenarioId, NamespacePlatformScenarioEvaluation>>>({});
  const [completion, setCompletion] = useState<NamespacePlatformLabCompletion>(emptyCompletion);
  const [feedback, setFeedback] = useState({
    tone: "idle" as "idle" | "success" | "error",
    ko: "먼저 1–7장의 검사기를 다시 실행해 증거를 모으세요.",
    en: "Start by re-running the Chapter 1–7 checkers to collect the evidence.",
  });
  const [interactiveReady, setInteractiveReady] = useState(false);
  const [runtimeFailed, setRuntimeFailed] = useState(false);

  useEffect(() => setInteractiveReady(true), []);
  useEffect(() => onCompletionChange(completion), [completion, onCompletionChange]);

  const activeResult = scenarioResults[activeScenario] ?? null;
  const chapters = isKo ? infrastructureChaptersKo : infrastructureChaptersEn;

  function updateCompletion(change: Partial<NamespacePlatformLabCompletion>) {
    setCompletion((current) => ({ ...current, ...change }));
  }

  function clearScenarioResults() {
    setScenarioResults({});
    setCompletion((current) => ({ ...current, normal: false, egress: false, failure: false, peak: false }));
  }

  function loadPreset(preset: "scaffold" | "network") {
    const next = cloneNamespacePlatformDraft(namespacePlatformPresets[preset === "network" ? "working" : "scaffold"]);
    if (preset === "network") next.peakCapacity = { ...exampleCapacity };
    setDraft(next);
    clearScenarioResults();
    setRuntimeFailed(false);
    setFeedback({
      tone: "idle",
      ko: preset === "network" ? "네트워크 예시를 불러왔습니다. 900 rps 부하를 실행하고 여유가 부족한 자원을 찾아 용량을 조정하세요." : "미완성 설계를 불러왔습니다. 경계 규칙을 고치세요.",
      en: preset === "network" ? "Network example loaded. Run the 900 rps test, find the resource with too little headroom and adjust the capacity." : "Loaded the unfinished design. Fix its boundary rules.",
    });
  }

  function applyConcreteChange(change: (draft: NamespacePlatformDraft) => NamespacePlatformDraft) {
    setDraft((current) => change(cloneNamespacePlatformDraft(current)));
    clearScenarioResults();
    setRuntimeFailed(false);
    setFeedback({
      tone: "idle",
      ko: "설계가 바뀌었습니다. 새 설정으로 네 상황을 다시 실행하세요.",
      en: "The design changed. Re-run the four affected scenarios.",
    });
  }

  function applyDesignChoice(kind: string, value: string) {
    applyConcreteChange((current) => {
      const working = cloneNamespacePlatformDraft(namespacePlatformPresets.working);
      if (kind === "public-ingress") {
        const edgeListener = { ...working.listeners.find(({ id }) => id === "edge-https")! };
        const retainedListeners = current.listeners
          .filter(({ id, namespaceId, exposure }) => id !== "edge-https"
            && id !== "app-public-https"
            && (exposure !== "public" || namespaceId === "data"))
          .map((item) => ({ ...item }));
        const appPublic = { id: "app-public-https", namespaceId: "app" as const, address: current.namespaces.find(({ id }) => id === "app")?.address ?? "10.30.0.10", port: 443, exposure: "public" as const, up: true };
        return {
          ...current,
          listeners: value === "edge-443-only"
            ? [...retainedListeners, edgeListener]
            : value === "edge-and-app-443"
              ? [...retainedListeners, edgeListener, appPublic]
              : [...retainedListeners, appPublic],
        };
      }
      if (kind === "app-exposure" || kind === "data-exposure") {
        const namespaceId = kind === "app-exposure" ? "app" : "data";
        return {
          ...current,
          namespaces: current.namespaces.map((item) => item.id === namespaceId ? { ...item, addressScope: value as "public" | "private" } : item),
          listeners: current.listeners.map((item) => item.namespaceId === namespaceId ? { ...item, exposure: value as "public" | "private" } : item),
        };
      }
      if (kind.startsWith("edge-app-") || kind.startsWith("app-data-")) {
        const routeId = kind.startsWith("edge-app-") ? "edge-app" : "app-data";
        const workingRoute = working.routes.find(({ id }) => id === routeId)!;
        const workingListener = working.listeners.find(({ namespaceId }) => namespaceId === workingRoute.destinationNamespaceId)!;
        const workingEndpoint = working.serviceEndpoints.find(({ namespaceId }) => namespaceId === workingRoute.destinationNamespaceId)!;
        const workingPolicy = working.policyRules.find(({ id }) => id === `allow-${routeId}`)!;
        const wrongPort = routeId === "edge-app" ? 8443 : 3306;
        if (kind.endsWith("-route")) {
          const retainedRoutes = current.routes.filter(({ id }) => id !== routeId);
          return {
            ...current,
            routes: value === "missing"
              ? retainedRoutes
              // A wrong route points at the wrong address; a route has no port to get wrong.
              : [...retainedRoutes, value === "correct" ? { ...workingRoute } : { ...workingRoute, destinationAddress: routeId === "edge-app" ? "10.30.9.10" : "10.40.9.10" }],
          };
        }
        if (kind.endsWith("-listener")) {
          const retainedListeners = current.listeners.filter(({ id }) => id !== workingListener.id);
          return {
            ...current,
            listeners: value === "missing"
              ? retainedListeners
              : [...retainedListeners, value === "correct" ? { ...workingListener } : { ...workingListener, port: wrongPort }],
          };
        }
        if (kind.endsWith("-discovery")) {
          const retainedEndpoints = current.serviceEndpoints.filter(({ name }) => name !== workingEndpoint.name);
          return {
            ...current,
            serviceEndpoints: value === "missing"
              ? retainedEndpoints
              : [...retainedEndpoints, value === "correct" ? { ...workingEndpoint } : { ...workingEndpoint, port: wrongPort, healthy: false }],
          };
        }
        if (kind.endsWith("-policy")) {
          const retainedRules = current.policyRules.filter(({ id }) => id !== workingPolicy.id);
          return {
            ...current,
            policyRules: value === "missing"
              ? retainedRules
              : [...retainedRules, value === "correct" ? { ...workingPolicy } : { ...workingPolicy, destinationPort: wrongPort }],
          };
        }
      }
      if (kind === "private-egress") {
        const workingRoute = working.routes.find(({ id }) => id === "app-external")!;
        return {
          ...current,
          routes: [
            ...current.routes.filter(({ id }) => id !== "app-external"),
            { ...workingRoute, viaNamespaceId: value === "direct-public" ? null : "edge" },
          ],
          nat: value === "edge-nat-conntrack"
            ? { ...working.nat }
            : value === "edge-without-conntrack"
              ? { ...working.nat, conntrackEnabled: false }
              : { ...working.nat, hook: "none", conntrackEnabled: false },
        };
      }
      if (kind === "placement") {
        return {
          ...current,
          placements: value === "split-zones"
            ? working.placements.map((item) => ({ ...item }))
            : working.placements.map((item) => ({ ...item, zone: "zone-a" })),
        };
      }
      return current;
    });
  }

  const publicListeners = draft.listeners.filter(({ exposure, up }) => exposure === "public" && up);
  const edgePublicListeners = publicListeners.filter(({ namespaceId, port }) => namespaceId === "edge" && port === 443);
  const appPublicListeners = publicListeners.filter(({ namespaceId, port }) => namespaceId === "app" && port === 443);
  const publicIngressChoice: "" | "edge-443-only" | "edge-and-app-443" | "app-443-only" = publicListeners.length === 1 && edgePublicListeners.length === 1
    ? "edge-443-only"
    : publicListeners.length === 2 && edgePublicListeners.length === 1 && appPublicListeners.length === 1
      ? "edge-and-app-443"
      : publicListeners.length === 1 && appPublicListeners.length === 1
        ? "app-443-only"
        : "";
  const namespaceScope = (namespaceId: "app" | "data") => draft.namespaces.find(({ id }) => id === namespaceId)?.addressScope ?? "private";
  const readiness = evaluateNamespacePlatformDraftChecks(draft);
  const sameFields = <Item extends object>(item: Item | undefined, expected: Item) => Boolean(item)
    && Object.entries(expected).every(([key, value]) => item?.[key as keyof Item] === value);
  const pathArtifactChoices = (routeId: "edge-app" | "app-data") => {
    const expectedRoute = namespacePlatformPresets.working.routes.find(({ id }) => id === routeId)!;
    const expectedListener = namespacePlatformPresets.working.listeners.find(({ namespaceId }) => namespaceId === expectedRoute.destinationNamespaceId)!;
    const expectedEndpoint = namespacePlatformPresets.working.serviceEndpoints.find(({ namespaceId }) => namespaceId === expectedRoute.destinationNamespaceId)!;
    const expectedPolicy = namespacePlatformPresets.working.policyRules.find(({ id }) => id === `allow-${routeId}`)!;
    const route = draft.routes.find(({ id }) => id === routeId);
    const listener = draft.listeners.find(({ id }) => id === expectedListener.id);
    const endpoint = draft.serviceEndpoints.find(({ name }) => name === expectedEndpoint.name);
    const policy = draft.policyRules.find(({ id }) => id === expectedPolicy.id);
    return {
      route: !route ? "missing" : sameFields(route, expectedRoute) ? "correct" : "mismatch",
      listener: !listener ? "missing" : sameFields(listener, expectedListener) ? "correct" : "mismatch",
      discovery: !endpoint ? "missing" : sameFields(endpoint, expectedEndpoint) ? "correct" : "mismatch",
      policy: !policy ? "missing" : sameFields(policy, expectedPolicy) ? "correct" : "mismatch",
    } as const;
  };
  const edgeAppChoices = pathArtifactChoices("edge-app");
  const appDataChoices = pathArtifactChoices("app-data");
  const egressRoute = draft.routes.find(({ id }) => id === "app-external");
  const egressChoice = egressRoute?.viaNamespaceId !== "edge"
    ? "direct-public"
    : draft.nat.conntrackEnabled && draft.nat.hook === "postrouting" && draft.nat.returnRouter === "edge"
      ? "edge-nat-conntrack"
      : "edge-without-conntrack";
  const placementsSplit = ["edge", "app", "data"].every((namespaceId) =>
    draft.placements.some((item) => item.namespaceId === namespaceId && item.zone === "zone-b" && item.healthy));
  const capacityChoice = capacityPlans.find(({ limits }) =>
    limits.linkMegabitsPerSecond === draft.peakCapacity.linkMegabitsPerSecond
    && limits.connectionLimit === draft.peakCapacity.connectionLimit
    && limits.queueLimitPackets === draft.peakCapacity.queueLimitPackets);
  const contractReadiness = [
    {
      id: "public-ingress",
      label: t("공개 ingress", "Public ingress"),
      ready: readiness["edge-only-public-443"] && readiness["ingress-policy"],
    },
    {
      id: "private-service-path",
      label: t("사설 service path", "Private service path"),
      ready: readiness["app-private"] && readiness["data-private"] && readiness["edge-to-app-8080"] && readiness["app-to-data-5432"],
    },
    {
      id: "stateful-egress",
      label: t("상태 기반 egress", "Stateful egress"),
      ready: readiness["egress-through-edge-nat-conntrack"],
    },
    {
      id: "failure-capacity-budget",
      label: t("영역 장애 대비", "Zone redundancy"),
      ready: readiness["zone-a-survival"],
    },
  ] as const;

  function assembleEvidence() {
    try {
      setRuntimeFailed(false);
      const nextReceipts = createNamespacePlatformEvidenceBundle();
      const result = evaluateNamespacePlatformEvidenceBundle(nextReceipts);
      setReceipts(nextReceipts);
      setEvidence(result);
      updateCompletion({ evidence: result.passed });
      setFeedback(result.passed
        ? { tone: "success", ko: "일곱 기본 검사를 통과했습니다. 장마다 검사기 버전과 비교값을 기록했습니다.", en: "All Chapter 1–7 reference checkers passed and produced seven versioned records." }
        : { tone: "error", ko: `증거를 받아들이지 않았습니다: ${result.reason}`, en: `Evidence not accepted: ${result.reason}` });
    } catch {
      setRuntimeFailed(true);
      setReceipts([]);
      setEvidence(null);
      updateCompletion({ evidence: false });
      setFeedback({ tone: "error", ko: "선행 검사기 bundle을 실행하지 못했습니다. 증거를 초기화하세요.", en: "The Chapter 1–7 checkers could not run. Reset the evidence." });
    }
  }

  function resetEvidence() {
    setReceipts([]);
    setEvidence(null);
    updateCompletion({ evidence: false });
    setRuntimeFailed(false);
    setFeedback({ tone: "idle", ko: "증거 기록을 비웠습니다. 기준 검사기를 다시 실행하세요.", en: "Evidence records were cleared. Run the reference checkers again." });
  }

  function runActiveScenario() {
    try {
      setRuntimeFailed(false);
      const result = evaluateNamespacePlatformScenario(draft, activeScenario);
      setScenarioResults((current) => ({ ...current, [activeScenario]: result }));
      updateCompletion({ [scenarioCompletionKey[activeScenario]]: result.passed });
      if (result.reason === "capacity-headroom-exceeded" && result.capacity) {
        const label = {
          "edge-bandwidth": ["대역폭", "bandwidth"],
          "edge-queue": ["대기열", "queue"],
          "app-connections": ["동시 연결", "connections"],
        };
        const exceeded = result.capacity.metrics.filter(metric => metric.utilization > 0.7)
          .map(metric => ({ names: label[metric.resource], ratio: `${metric.demand} / ${metric.capacity} (${Math.round(metric.utilization * 100)}%)` }));
        const usage = (index: number) => exceeded.map(({ names, ratio }) => `${names[index]} ${ratio}`).join(", ");
        setFeedback({
          tone: "error",
          ko: `사용률 70%를 넘긴 자원은 ${usage(0)}입니다. 이 자원의 한도를 높이면서 다른 두 자원도 30%씩 비워 둘 수 있는 안을 고르세요.`,
          en: `Above 70% utilization — ${usage(1)}. Raise the limit for each overloaded resource while leaving 30% free on the others.`,
        });
        return;
      }
      setFeedback(result.passed
        ? { tone: "success", ko: `${scenarioTitle(activeScenario, true)} scenario가 모든 경계를 통과했습니다.`, en: `${scenarioTitle(activeScenario, false)} passed every check.` }
        : { tone: "error", ko: `Scenario 차단: ${result.reason}. 최초 blocked stage를 수리하세요.`, en: `Scenario blocked: ${result.reason}. Repair the first blocked stage.` });
    } catch {
      setRuntimeFailed(true);
      setScenarioResults((current) => ({ ...current, [activeScenario]: undefined }));
      updateCompletion({ [scenarioCompletionKey[activeScenario]]: false });
      setFeedback({ tone: "error", ko: "platform 예시를 실행하지 못했습니다. 네트워크 예시를 다시 불러오세요.", en: "The platform scenario could not run. Reload the network example." });
    }
  }

  function selectScenario(scenarioId: NamespacePlatformScenarioId) {
    if (scenarioId === activeScenario) return;
    const hasStoredResult = Boolean(scenarioResults[scenarioId]);
    setActiveScenario(scenarioId);
    setFeedback({
      tone: "idle",
      ko: hasStoredResult
        ? `${scenarioTitle(scenarioId, true)} scenario를 선택했습니다. 저장된 결과를 확인하거나 다시 실행하세요.`
        : `${scenarioTitle(scenarioId, true)} scenario를 선택했습니다. 아직 실행되지 않았습니다. 현재 scenario를 실행하세요.`,
      en: hasStoredResult
        ? `${scenarioTitle(scenarioId, false)} scenario selected. Review the stored result or run it again.`
        : `${scenarioTitle(scenarioId, false)} scenario selected. It has not run yet. Run the current scenario.`,
    });
  }

  return (
    <section
      className="interactive-lab namespace-platform-lab"
      aria-labelledby="namespace-platform-lab-title"
      data-interactive-ready={interactiveReady ? "true" : "false"}
      data-active-scenario={activeScenario}
    >
      <header className="namespace-platform-lab-header">
        <div>
          <p className="concept-check-kicker">REQUIRED STUDIO · VERIFY → ASSEMBLE → RUN</p>
          <h3 id="namespace-platform-lab-title">{t("네 구역으로 나눈 네트워크를 조립하고 시험하세요", "Re-run evidence and verify a four-namespace platform")}</h3>
          <p>{t("직접 조립하거나 네트워크 예시에서 시작하세요. 초당 요청 900건을 처리할 용량을 고르고 네 상황을 각각 시험합니다.", "Start from scratch or use the network example. In either case, choose capacity for 900 rps and test all four scenarios.")}</p>
        </div>
        <strong>{Object.values(completion).filter(Boolean).length} / 5</strong>
      </header>

      {runtimeFailed ? <div className="namespace-platform-runtime-alert" role="alert">{t("브라우저 platform 모델 실행이 중단됐습니다. 현재 작업 공간을 초기화하세요.", "The browser platform model stopped. Reset the current workspace.")}</div> : null}

      <section id="platform-checks" className="namespace-platform-evidence-workspace practice-start" aria-labelledby="namespace-platform-evidence-title">
        <div className="design-scope">
          <span>{t("검사 기록", "Checker records")}</span>
          <progress value={receipts.length} max={7} aria-label={t("검사 기록", "Checker records")} />
        </div>
        <header><div><span>01 · VERSIONED EVIDENCE</span><h4 id="namespace-platform-evidence-title">{t("1~7장 기본 동작 확인", "Directly re-run the Chapter 1–7 reference checkers")}</h4></div><strong>{receipts.length} / 7</strong></header>
        <div className="namespace-platform-action-row">
          <button type="button" className="button button-primary" onClick={assembleEvidence}>{t("7개 검사기 실행", "Run seven checkers")}</button>
          <button type="button" className="button button-ghost" onClick={resetEvidence}>{t("증거 초기화", "Reset evidence")}</button>
        </div>
        <p className="lab-term-help">{t(
          "먼저 앞선 일곱 장의 기본 동작을 확인하세요. 장마다 검사기 버전(v1 등)과 기록의 비교값(fnv1a32)을 보여 줍니다. 비교값이 달라지면 검사 내용이나 결과가 바뀐 것입니다.",
          "Check the seven earlier chapters first. Each record shows a checker version (such as v1) and a fingerprint (fnv1a32). A different fingerprint means the check or its results changed.",
        )}</p>
        <div className="checker-count">
          {chapters.slice(0,7).map((chapter,index) => {
            const verified = receipts.some(receipt => receipt.chapterId === chapter.slug);
            return <span key={chapter.slug} data-lit={verified} title={chapter.title}>
              {verified ? "✓" : "○"} 0{index + 1}
              <span className="sr-only">{chapter.title}</span>
            </span>;
          })}
        </div>
        {receipts.length > 0 && (
          <ol className="platform-records" aria-label={t("장별 검사 기록", "Check records by chapter")}>
            {receipts.map(({ chapterId, adapterRevision, fingerprint }) => (
              <li key={chapterId}>
                <span>{chapters.find(chapter => chapter.slug === chapterId)?.title ?? chapterId}</span>
                <code>{adapterRevision.replace(`${chapterId}/`, "")} · {fingerprint}</code>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="namespace-platform-design-workspace" aria-labelledby="namespace-platform-design-title">
        <header><div><span>02 · PLATFORM REQUIREMENTS</span><h4 id="namespace-platform-design-title">{t("public edge와 private app·data를 나눠 조립", "Assemble a public edge with private app and data")}</h4></div><span>client → edge → app → data</span></header>
        <div className="namespace-platform-preset-row" role="group" aria-label={t("platform 설계 예시", "Platform design examples") }>
          <button type="button" className="button button-ghost" onClick={() => loadPreset("scaffold")}>{t("미완성 설계", "Unfinished design")}</button>
          <button type="button" className="button button-secondary" onClick={() => loadPreset("network")}>{t("네트워크 예시 불러오기", "Load network example")}</button>
        </div>
        <InfrastructureWorkspace
          label={t("namespace platform 아키텍처 작업 공간", "Namespace platform architecture workspace")}
          stage={(
            <>
              <NamespacePlatformView draft={draft} scenarioId={activeScenario} scenario={activeResult} evidence={evidence} />
              <div className="namespace-platform-control-grid">
                <InfrastructureChoiceRail
                  controlId="platform-public-ingress"
                  label={t("공개 요청을 어디서 끝낼까?", "Where should public requests terminate?")}
                  value={publicIngressChoice}
                  options={[
                    { value: "edge-443-only", eyebrow: "EDGE", label: "edge tcp/443 only", detail: t("public listener를 edge에만 유지", "Keep the only public listener at edge") },
                    { value: "edge-and-app-443", eyebrow: "EDGE + APP", label: "edge + app tcp/443", detail: t("app도 공개 경계에 노출", "Expose app at the public boundary too") },
                    { value: "app-443-only", eyebrow: "APP", label: "app tcp/443 only", detail: t("edge를 건너뛰", "Bypass the edge boundary") },
                  ]}
                  onChange={(value) => applyDesignChoice("public-ingress", value)}
                />
                <div className="namespace-platform-paired-controls">
                  <InfrastructureChoiceRail
                    compact
                    controlId="platform-app-exposure"
                    label={t("app address 노출", "App address exposure")}
                    value={namespaceScope("app")}
                    options={[
                      { value: "private", label: "private", detail: "10.30.0.10" },
                      { value: "public", label: "public", detail: t("외부에 직접 노출", "Directly exposed") },
                    ]}
                    onChange={(value) => applyDesignChoice("app-exposure", value)}
                  />
                  <InfrastructureChoiceRail
                    compact
                    controlId="platform-data-exposure"
                    label={t("data address 노출", "Data address exposure")}
                    value={namespaceScope("data")}
                    options={[
                      { value: "private", label: "private", detail: "10.40.0.10" },
                      { value: "public", label: "public", detail: t("외부에 직접 노출", "Directly exposed") },
                    ]}
                    onChange={(value) => applyDesignChoice("data-exposure", value)}
                  />
                </div>
                <div className="namespace-platform-paired-controls">
                  <InfrastructureChoiceRail
                    compact
                    controlId="platform-edge-app-route"
                    label={t("edge → app route", "Edge → app route")}
                    value={edgeAppChoices.route}
                    options={[
                      { value: "correct", label: "route 10.30.0.10", detail: "edge → app" },
                      { value: "mismatch", label: "route 10.30.9.10", detail: t("route만 잘못된 주소로 변경", "Change only the route to a wrong address") },
                      { value: "missing", label: "missing", detail: t("route 없음", "No route") },
                    ]}
                    onChange={(value) => applyDesignChoice("edge-app-route", value)}
                  />
                  <InfrastructureChoiceRail
                    compact
                    controlId="platform-edge-app-listener"
                    label={t("app listener", "App listener")}
                    value={edgeAppChoices.listener}
                    options={[
                      { value: "correct", label: "listen tcp/8080", detail: "app · private · UP" },
                      { value: "mismatch", label: "listen tcp/8443", detail: t("listener만 잘못된 port로 변경", "Change only the listener to a wrong port") },
                      { value: "missing", label: "missing", detail: t("listener 없음", "No listener") },
                    ]}
                    onChange={(value) => applyDesignChoice("edge-app-listener", value)}
                  />
                </div>
                <div className="namespace-platform-paired-controls">
                  <InfrastructureChoiceRail
                    compact
                    controlId="platform-edge-app-discovery"
                    label={t("app service discovery", "App service discovery")}
                    value={edgeAppChoices.discovery}
                    options={[
                      { value: "correct", label: "app.internal:8080", detail: "healthy" },
                      { value: "mismatch", label: "app.internal:8443", detail: t("endpoint만 unhealthy로 변경", "Change only the endpoint to unhealthy") },
                      { value: "missing", label: "missing", detail: t("service endpoint 없음", "No service endpoint") },
                    ]}
                    onChange={(value) => applyDesignChoice("edge-app-discovery", value)}
                  />
                  <InfrastructureChoiceRail
                    compact
                    controlId="platform-edge-app-policy"
                    label={t("edge → app policy", "Edge → app policy")}
                    value={edgeAppChoices.policy}
                    options={[
                      { value: "correct", label: "allow tcp/8080", detail: "edge → app · NEW" },
                      { value: "mismatch", label: "allow tcp/8443", detail: t("policy만 잘못된 port로 변경", "Change only the policy to a wrong port") },
                      { value: "missing", label: "missing", detail: t("allow rule 없음", "No allow rule") },
                    ]}
                    onChange={(value) => applyDesignChoice("edge-app-policy", value)}
                  />
                </div>
                <div className="namespace-platform-paired-controls">
                  <InfrastructureChoiceRail
                    compact
                    controlId="platform-app-data-route"
                    label={t("app → data route", "App → data route")}
                    value={appDataChoices.route}
                    options={[
                      { value: "correct", label: "route 10.40.0.10", detail: "app → data" },
                      { value: "mismatch", label: "route 10.40.9.10", detail: t("route만 잘못된 주소로 변경", "Change only the route to a wrong address") },
                      { value: "missing", label: "missing", detail: t("route 없음", "No route") },
                    ]}
                    onChange={(value) => applyDesignChoice("app-data-route", value)}
                  />
                  <InfrastructureChoiceRail
                    compact
                    controlId="platform-app-data-listener"
                    label={t("data listener", "Data listener")}
                    value={appDataChoices.listener}
                    options={[
                      { value: "correct", label: "listen tcp/5432", detail: "data · private · UP" },
                      { value: "mismatch", label: "listen tcp/3306", detail: t("listener만 잘못된 port로 변경", "Change only the listener to a wrong port") },
                      { value: "missing", label: "missing", detail: t("listener 없음", "No listener") },
                    ]}
                    onChange={(value) => applyDesignChoice("app-data-listener", value)}
                  />
                </div>
                <div className="namespace-platform-paired-controls">
                  <InfrastructureChoiceRail
                    compact
                    controlId="platform-app-data-discovery"
                    label={t("data service discovery", "Data service discovery")}
                    value={appDataChoices.discovery}
                    options={[
                      { value: "correct", label: "data.internal:5432", detail: "healthy" },
                      { value: "mismatch", label: "data.internal:3306", detail: t("endpoint만 unhealthy로 변경", "Change only the endpoint to unhealthy") },
                      { value: "missing", label: "missing", detail: t("service endpoint 없음", "No service endpoint") },
                    ]}
                    onChange={(value) => applyDesignChoice("app-data-discovery", value)}
                  />
                  <InfrastructureChoiceRail
                    compact
                    controlId="platform-app-data-policy"
                    label={t("app → data policy", "App → data policy")}
                    value={appDataChoices.policy}
                    options={[
                      { value: "correct", label: "allow tcp/5432", detail: "app → data · NEW" },
                      { value: "mismatch", label: "allow tcp/3306", detail: t("policy만 잘못된 port로 변경", "Change only the policy to a wrong port") },
                      { value: "missing", label: "missing", detail: t("allow rule 없음", "No allow rule") },
                    ]}
                    onChange={(value) => applyDesignChoice("app-data-policy", value)}
                  />
                </div>
                <InfrastructureChoiceRail
                  controlId="platform-private-egress"
                  label={t("사설 app의 외부 update 경로", "External update path for the private app")}
                  value={egressChoice}
                  options={[
                    { value: "edge-nat-conntrack", eyebrow: "STATEFUL", label: "edge NAT + conntrack", detail: t("반환 경로를 edge에서 역변환", "Reverse the return path at edge") },
                    { value: "edge-without-conntrack", eyebrow: "STATE LOST", label: "edge NAT, no conntrack", detail: t("반환 packet의 역변환 상태 없음", "No reverse-translation state") },
                    { value: "direct-public", eyebrow: "BYPASS", label: "direct public", detail: t("private 경계를 건너뛰", "Bypass the private boundary") },
                  ]}
                  onChange={(value) => applyDesignChoice("private-egress", value)}
                />
                <div className="namespace-platform-paired-controls">
                  <InfrastructureChoiceRail
                    compact
                    controlId="platform-placement"
                    label={t("zone A 실패를 버틸 배치", "Placement that survives Zone A")}
                    value={placementsSplit ? "split-zones" : "zone-a-only"}
                    options={[
                      { value: "split-zones", label: "zone A + B", detail: t("독립 경로 유지", "Keep an independent path") },
                      { value: "zone-a-only", label: "zone A only", detail: t("상관 실패", "Correlated failure") },
                    ]}
                    onChange={(value) => applyDesignChoice("placement", value)}
                  />
                  <p className="lab-term-help">{t(
                    "요청당 12 kB, 연결당 0.2초입니다. 0.5초 동안 초당 1,200개가 들어오고 1,000개가 빠져나갑니다. 대기열에 쌓이는 양은 두 속도의 차이에 시간을 곱해 구하세요.",
                    "Each request transfers 12 kB and holds a connection for 0.2 s. For 0.5 s, 1,200 packets/s arrive and 1,000/s leave. Multiply the difference in rates by the duration to find the queue demand.",
                  )}</p>
                  <InfrastructureChoiceRail
                    compact
                    controlId="platform-capacity"
                    label={t("900 rps 용량 선택 · 각 자원을 30% 이상 비우세요", "Capacity for 900 rps · leave at least 30% free on each resource")}
                    value={capacityChoice?.id ?? ""}
                    options={capacityPlans.map(({ id, limits }) => ({
                      value: id,
                      label: `${id.toUpperCase()} · ${limits.linkMegabitsPerSecond} Mbps`,
                      detail: t(
                        `대기열 ${limits.queueLimitPackets}개 · 동시 연결 ${limits.connectionLimit}개`,
                        `Queue ${limits.queueLimitPackets} packets · ${limits.connectionLimit} connections`,
                      ),
                    }))}
                    onChange={(id) => {
                      const plan = capacityPlans.find(item => item.id === id);
                      if (plan && plan !== capacityChoice) {
                        applyConcreteChange(current => ({ ...current, peakCapacity: { ...plan.limits } }));
                      }
                    }}
                  />
                </div>
              </div>
            </>
          )}
          inspector={(
            <div className="namespace-platform-contract-inspector">
              <span>{t("네트워크 설정", "NETWORK SETTINGS")}</span>
              <strong>{contractReadiness.filter(item => item.ready).length} / {contractReadiness.length}</strong>
              <ul aria-live="polite">
                {contractReadiness.map(({ id, label, ready }) => {
                  const status = ready ? t("준비됨", "ready") : t("준비되지 않음", "not ready");
                  return (
                    <li key={id} data-ready={ready} aria-label={`${label}: ${status}`}>
                      <span>{label}</span>
                      <small>{status}</small>
                    </li>
                  );
                })}
              </ul>
              <p>{t("네트워크 설정은 바로 확인합니다. 용량은 900 rps 실행 결과에서 확인하세요.", "Network checks update immediately. Run 900 rps to check capacity.")}</p>
            </div>
          )}
        />
      </section>

      <section className="namespace-platform-scenario-workspace" aria-labelledby="namespace-platform-scenario-title">
        <header><div><span>03 · FOUR EXECUTABLE SCENARIOS</span><h4 id="namespace-platform-scenario-title">{t("정상 요청부터 최대 부하까지 한 가지씩 시험하기", "Run normal, egress, zone-failure, and peak-load paths separately")}</h4></div><strong>{Number(completion.normal) + Number(completion.egress) + Number(completion.failure) + Number(completion.peak)} / 4</strong></header>
        <p className="lab-term-help">{t(
          "대역폭이나 대기열 크기를 바꾸면 이전 부하 시험 결과는 새 설계에 맞지 않습니다. 설계를 바꿀 때마다 기본 검사 기록은 그대로 두고 네 상황을 다시 실행하세요.",
          "After a bandwidth or queue change, the earlier load test describes the old settings. The seven reference checks stay on file. Run all four scenarios again for the new design.",
        )}</p>
        <div className="namespace-platform-scenario-toolbar" role="group" aria-label={t("platform scenario", "Platform scenarios") }>
          {namespacePlatformScenarioIds.map((scenarioId) => (
            <button type="button" className="button button-ghost" aria-pressed={activeScenario === scenarioId} onClick={() => selectScenario(scenarioId)} key={scenarioId}>
              {scenarioTitle(scenarioId, isKo)} <small>{completion[scenarioCompletionKey[scenarioId]] ? t("✓ 통과", "✓ Passed") : scenarioResults[scenarioId] ? t("수정 필요", "Needs work") : t("실행 전", "Not run")}</small>
            </button>
          ))}
          <button type="button" className="button button-primary" onClick={runActiveScenario}>{t("선택한 상황 실행", "Run current scenario")}</button>
        </div>
      </section>

      <div className={`namespace-platform-feedback${feedback.tone === "success" ? " is-success" : feedback.tone === "error" ? " is-error" : ""}`} role="status" aria-live="polite">
        {isKo ? feedback.ko : feedback.en}
      </div>
    </section>
  );
}

function scenarioTitle(scenarioId: NamespacePlatformScenarioId, isKo: boolean): string {
  return ({
    "normal-request": isKo ? "정상 요청" : "Normal request",
    "private-egress": isKo ? "사설망에서 외부로" : "Private egress",
    "zone-a-failure": isKo ? "A 구역 장애" : "Zone A failure",
    "peak-load": isKo ? "초당 요청 900건" : "900 rps peak",
  } as const)[scenarioId];
}
