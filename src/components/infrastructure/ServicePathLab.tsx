import { useEffect, useState } from "react";
import {
  cloneServicePathDraft,
  evaluateServicePath,
  servicePathPresets,
  type ServicePathDraft,
  type ServicePathFailureReason,
  type ServicePathMode,
} from "../../features/infrastructure/service-discovery";
import { useLocale } from "../../features/localization/localization";
import {
  InfrastructureChoiceRail,
  InfrastructureWorkspace,
} from "./InfrastructureInteractionPrimitives";
import { ServicePathView } from "./ServicePathView";

type Prediction = "" | "cache-then-authority" | "authority-both" | "cache-both" | "stable-then-remap" | "round-robin" | "failed-retained";
type LocalizedMessage = { ko: string; en: string };
type Completion = { dns: boolean; affinity: boolean };

const initialMessage: LocalizedMessage = {
  ko: "resolver 설정에서 TTL을 따르는 방식과 기존 VIP를 유지하는 기간을 고친 뒤, t=159와 t=160의 결과를 예측하세요.",
  en: "Fix how the resolver follows the TTL and how long the old VIP stays up, then predict the results at t=159 and t=160.",
};

function message(ko: string, en: string): LocalizedMessage {
  return { ko, en };
}

function modeCompletionKey(mode: ServicePathMode): keyof Completion {
  return mode === "dns-lifecycle" ? "dns" : "affinity";
}

function scaffoldFor(mode: ServicePathMode): ServicePathDraft {
  return cloneServicePathDraft(servicePathPresets[mode === "dns-lifecycle" ? "dns-scaffold" : "affinity-scaffold"]);
}

export function ServicePathLab({
  onCompletionChange,
}: {
  onCompletionChange: (completion: Completion) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [draft, setDraft] = useState<ServicePathDraft>(() => scaffoldFor("dns-lifecycle"));
  const [prediction, setPrediction] = useState<Prediction>("");
  const [evaluation, setEvaluation] = useState<ReturnType<typeof evaluateServicePath> | null>(null);
  const [completed, setCompleted] = useState<Completion>({ dns: false, affinity: false });
  const [feedback, setFeedback] = useState<LocalizedMessage>(initialMessage);
  const [interactiveReady, setInteractiveReady] = useState(false);

  useEffect(() => setInteractiveReady(true), []);

  useEffect(() => {
    onCompletionChange(completed);
  }, [completed, onCompletionChange]);

  function setModeCompletion(mode: ServicePathMode, complete: boolean) {
    const key = modeCompletionKey(mode);
    setCompleted((current) => current[key] === complete
      ? current
      : { ...current, [key]: complete });
  }

  function invalidate(nextFeedback: LocalizedMessage, mode = draft.mode) {
    setEvaluation(null);
    setPrediction("");
    setModeCompletion(mode, false);
    setFeedback(nextFeedback);
  }

  function changePrediction(value: Exclude<Prediction, "">) {
    setPrediction(value);
    setEvaluation(null);
    setModeCompletion(draft.mode, false);
    setFeedback(message(
      "예측이 바뀌었습니다. 현재 service path를 다시 실행하세요.",
      "Prediction changed. Re-run the current service path.",
    ));
  }

  function applyScaffold(mode: ServicePathMode) {
    setDraft(scaffoldFor(mode));
    invalidate(mode === "dns-lifecycle"
      ? message("미완성 DNS 설정을 불러왔습니다. TTL에 따른 cache 동작과 기존 VIP를 유지하는 기간을 고치세요.", "DNS scaffold loaded. Repair the TTL cache and old-VIP drain window.")
      : message("미완성 health·affinity 설정을 불러왔습니다. 후보 집합과, backend가 실패했을 때 다시 연결하는 동작을 고치세요.", "Health and affinity scaffold loaded. Repair the candidate set and failure remap."), mode);
  }

  function setField<K extends keyof ServicePathDraft>(field: K, value: ServicePathDraft[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
    invalidate(message("service state가 바뀌었습니다. 결과를 다시 예측하고 실행하세요.", "Service state changed. Predict and run the result again."));
  }

  const reasonLabel = (reason: ServicePathFailureReason): LocalizedMessage => ({
    connected: message("service path 연결", "service path connected"),
    "refreshed-before-expiry": message("fresh cache를 TTL 전에 버림", "fresh cache discarded before TTL"),
    "expired-cache-reused": message("TTL 만료 cache를 계속 사용", "expired cache reused"),
    "old-vip-retired-before-ttl": message("기존 VIP가 cache 만료 전에 종료", "old VIP retired before cache expiry"),
    "vip-unavailable": message("resolved VIP listener 없음", "resolved VIP listener unavailable"),
    "no-healthy-backend": message("healthy backend 없음", "no healthy backend"),
    "unhealthy-backend-selected": message("unhealthy backend가 후보 set에 포함", "unhealthy backend included in the candidate set"),
    "affinity-broken": message("같은 client affinity가 유지되지 않음", "same-client affinity is not stable"),
    "ineligible-affinity-retained": message("unhealthy sticky target을 계속 사용", "unhealthy sticky target retained"),
    "listener-missing": message("선택 backend listener 없음", "selected backend listener missing"),
  }[reason]);

  function runServicePath() {
    if (!prediction) {
      setFeedback(message("먼저 실행 결과를 예측하세요.", "Predict the execution result first."));
      return;
    }
    try {
      const result = evaluateServicePath(draft);
      setEvaluation(result);
      const expectedPrediction = draft.mode === "dns-lifecycle" ? "cache-then-authority" : "stable-then-remap";
      const passed = result.passed && prediction === expectedPrediction;
      setModeCompletion(draft.mode, passed);
      if (passed) {
        setFeedback(draft.mode === "dns-lifecycle"
          ? message("DNS 통과 — t=159에는 아직 유효한 cache를, t=160에는 authority의 새 답을 쓰고, 기존 VIP는 TTL 동안 유지됩니다.", "DNS passed — t=159 still uses the valid cache, t=160 uses the new answer from the authority, and the old VIP stays up through the TTL.")
          : message("health·affinity 통과 — 새 flow는 healthy한 backend로만 가고, 고정돼 있던 backend가 실패하면 다른 backend로 다시 연결됩니다.", "Health and affinity passed — new flows use only the healthy set and remap after the sticky target fails."));
      } else if (result.passed) {
        setFeedback(message("state는 통과했습니다. TTL 경계 또는 failure remap 예측을 다시 확인하세요.", "The state passed. Recheck the TTL-boundary or failure-remap prediction."));
      } else {
        const reason = reasonLabel(result.reason);
        setFeedback(message(`실행 결과: ${reason.ko}. 현재 map의 최초 blocked state를 수리하세요.`, `Execution result: ${reason.en}. Repair the first blocked state in the live map.`));
      }
    } catch {
      setEvaluation(null);
      setModeCompletion(draft.mode, false);
      setFeedback(message("브라우저 service-path model을 실행하지 못했습니다. 현재 mode를 초기화하세요.", "The browser service-path model failed. Reset the current mode."));
    }
  }

  const evidence = draft.mode === "dns-lifecycle"
    ? `resolver$ cache api.internal → ${draft.cachedAddress} cached_at=${draft.cacheStoredAtSeconds} ttl=${draft.ttlSeconds}\n` +
      `authority$ api.internal A ${draft.authorityAddress}\n` +
      `edge-old$ listener retirement → t=${draft.oldVipRetirementSeconds}\n` +
      `edge-new$ ss -lnt → ${draft.vipListenerUp ? `${draft.authorityAddress}:8080 LISTEN` : "no listener"}`
    : `edge$ membership policy → ${draft.membershipPolicy}\n` +
      `edge$ algorithm → ${draft.algorithm}\n` +
      `health$ app-a=UP app-b=DOWN app-c=UP\n` +
      `affinity$ failed target → ${draft.affinityFailurePolicy}`;

  return (
    <section className="interactive-lab service-path-lab" aria-labelledby="service-path-lab-title" data-interactive-ready={interactiveReady ? "true" : "false"} data-active-mode={draft.mode}>
      <div className="service-lab-header">
        <div><p className="concept-check-kicker">REQUIRED LAB · RESOLVE AND SELECT</p><h3 id="service-path-lab-title">{t("주소가 바뀌거나 서버가 멈추면 요청은 어디로 갈까요?", "Assemble DNS TTL handoff and health-aware affinity")}</h3><p>{t("먼저 DNS가 이전 주소를 언제까지 기억하는지 확인하세요. 다음에는 기존 서버가 멈췄을 때 요청을 받을 서버를 골라 보세요.", "Repair the live control-plane state in both modes, then execute the result.")}</p></div>
        <strong>{Number(completed.dns) + Number(completed.affinity)} / 2</strong>
      </div>
      <div className="service-mode-toolbar" role="group" aria-label={t("service-path mode와 초기화", "Service-path mode and reset")}>
        <button type="button" className="button button-ghost" aria-pressed={draft.mode === "dns-lifecycle"} onClick={() => applyScaffold("dns-lifecycle")}>DNS TTL MODE {completed.dns ? "✓" : ""}</button>
        <button type="button" className="button button-ghost" aria-pressed={draft.mode === "health-affinity"} onClick={() => applyScaffold("health-affinity")}>HEALTH + AFFINITY {completed.affinity ? "✓" : ""}</button>
        <button type="button" className="button button-ghost" onClick={() => applyScaffold(draft.mode)}>{t("현재 mode 초기화", "Reset current mode")}</button>
      </div>

      <InfrastructureWorkspace
        label={t("service path 직접 조작 작업 공간", "Direct service-path workspace")}
        stage={(
          <ServicePathView
            evaluation={evaluation}
            draft={draft}
            onResolverPolicyChange={(value) => setField("resolverPolicy", value)}
            onOldVipRetirementChange={(value) => setField("oldVipRetirementSeconds", value)}
            onVipListenerChange={(value) => setField("vipListenerUp", value)}
            onMembershipPolicyChange={(value) => setField("membershipPolicy", value)}
            onAlgorithmChange={(value) => setField("algorithm", value)}
            onAffinityFailurePolicyChange={(value) => setField("affinityFailurePolicy", value)}
          />
        )}
        inspector={(
          <div className="service-command-evidence">
            <span>{t("현재 control-plane 증거", "Current control-plane evidence")}</span>
            <p>{draft.mode === "dns-lifecycle"
              ? t("timeline과 VIP 상태를 직접 바꾸면 이 증거가 즉시 갱신됩니다.", "The evidence updates as you directly change the timeline and VIP state.")
              : t("backend pool과 affinity 동작을 직접 바꾸면 이 증거가 즉시 갱신됩니다.", "The evidence updates as you directly change the backend pool and affinity behavior.")}</p>
            <pre>{evidence}</pre>
          </div>
        )}
      />
      <div className="service-run-row">
        <InfrastructureChoiceRail<Exclude<Prediction, "">>
          controlId="service-path-prediction"
          label={draft.mode === "dns-lifecycle"
            ? t("159초와 160초에는 각각 어디서 답을 얻을까요?", "Where will the answers come from at 159s and 160s?")
            : t("실행 전 결과 예측", "Predict the result before execution")}
          value={prediction}
          options={draft.mode === "dns-lifecycle" ? [
            { value: "cache-then-authority", label: t("159초에는 저장된 답, 160초에는 새로 조회", "Cached at 159s, fresh lookup at 160s") },
            { value: "authority-both", label: t("두 번 모두 새로 조회", "Fresh lookup both times") },
            { value: "cache-both", label: t("두 번 모두 저장된 답", "Cached both times") },
          ] : [
            { value: "stable-then-remap", label: t("같은 target → healthy target 재매핑", "same target → remap to a healthy target") },
            { value: "round-robin", label: t("매 connection마다 순환", "rotate every connection") },
            { value: "failed-retained", label: t("실패한 sticky target 유지", "retain the failed sticky target") },
          ]}
          onChange={changePrediction}
        />
        <button type="button" className="button button-primary" onClick={runServicePath}>{t("DNS·connection path 실행", "Run DNS and connection path")}</button>
      </div>
      <div className={`service-feedback${evaluation?.passed && ((draft.mode === "dns-lifecycle" && prediction === "cache-then-authority") || (draft.mode === "health-affinity" && prediction === "stable-then-remap")) ? " is-success" : evaluation ? " is-error" : ""}`} role="status" aria-live="polite">{feedback[locale]}</div>
    </section>
  );
}
