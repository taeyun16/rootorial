import { useEffect, useState } from "react";
import {
  embeddingDebuggerScenarioIds,
  evaluateEmbeddingRepair,
  type EmbeddingDebuggerScenarioId,
  type EmbeddingRepair,
  type EmbeddingRepairResult,
} from "../../features/embeddings/embedding-model";
import { embeddingRepairView } from "../../features/embeddings/embedding-repair-view";
import { useLocale } from "../../features/localization/localization";
import { InteractiveLab } from "../interactive/InteractiveLab";
import { RepairStage } from "../interactive/RepairStage";
import { DirectChoice } from "../interactive/DirectChoice";

const scenarioCopy: Record<EmbeddingDebuggerScenarioId, {
  title: { ko: string; en: string };
  clue: { ko: string; en: string };
  options: readonly EmbeddingRepair[];
}> = {
  "lookup-contract": {
    title: { ko: "사례 01 · lookup 뒤 음수 좌표가 사라졌습니다", en: "Incident 01 · Negative coordinates vanished after lookup" },
    clue: {
      ko: "ID 4는 E의 4번 행을 그대로 골라야 합니다. embedding의 차원은 class 확률이 아닙니다.",
      en: "ID 4 must select row 4 of E unchanged. Embedding dimensions are not class probabilities.",
    },
    options: ["direct-lookup", "softmax-row", "average-table"],
  },
  "gradient-aggregation": {
    title: { ko: "사례 02 · 두 번 나온 cat의 update가 한 번뿐입니다", en: "Incident 02 · Repeated cat updated only once" },
    clue: {
      ko: "ID [2,2,5]에서는 token이 나올 때마다 같은 upstream gradient가 도착합니다.",
      en: "For IDs [2,2,5], the same upstream gradient arrives from every occurrence.",
    },
    options: ["sum-occurrences", "dedupe-occurrences", "update-all-rows"],
  },
  "cosine-scale": {
    title: { ko: "사례 03 · 후보를 7배 했더니 더 비슷해졌습니다", en: "Incident 03 · Scaling a candidate by seven made it more similar" },
    clue: {
      ko: "retrieval score가 방향을 비교한다면 후보의 양의 scale에 불변이어야 합니다.",
      en: "If retrieval compares direction, its score must not change when the candidate is scaled by a positive factor.",
    },
    options: ["cosine-normalized", "raw-dot", "query-only-normalized"],
  },
  "masked-pooling": {
    title: { ko: "사례 04 · PAD 두 개를 붙이자 문장 vector가 줄었습니다", en: "Incident 04 · Two PAD tokens shrank the sentence vector" },
    clue: {
      ko: "masked mean은 PAD를 합과 분모 모두에서 제외하고 실제 token 수로 나눠야 합니다.",
      en: "A masked mean must exclude PAD from both sum and denominator, then divide by the real-token count.",
    },
    options: ["mask-pad", "include-pad", "sum-only"],
  },
};

const repairCopy: Record<EmbeddingRepair, { ko: string; en: string }> = {
  "direct-lookup": { ko: "E[id] row를 그대로 반환", en: "return E[id] unchanged" },
  "softmax-row": { ko: "embedding 차원에 softmax", en: "softmax over embedding dimensions" },
  "average-table": { ko: "vocab table 전체 평균", en: "average the full vocabulary table" },
  "sum-occurrences": { ko: "나온 횟수만큼의 기여를 행별로 합산", en: "sum occurrence contributions by row" },
  "dedupe-occurrences": { ko: "서로 다른 ID마다 한 번만 update", en: "update once per unique ID" },
  "update-all-rows": { ko: "vocab의 모든 행을 update", en: "update every vocabulary row" },
  "cosine-normalized": { ko: "두 vector의 norm으로 나눈 cosine", en: "cosine divided by both vector norms" },
  "raw-dot": { ko: "정규화하지 않은 내적", en: "raw dot product" },
  "query-only-normalized": { ko: "query만 정규화한 내적", en: "dot with only the query normalized" },
  "mask-pad": { ko: "PAD를 mask하고 실제 token만 평균", en: "PAD mask + real-token mean" },
  "include-pad": { ko: "PAD까지 넣은 전체 길이로 평균", en: "mean over the full padded length" },
  "sum-only": { ko: "평균 없이 vector 합만", en: "vector sum without a mean" },
};

function vector(value: readonly number[] | undefined) {
  return value ? `[${value.map((item) => item.toFixed(3)).join(", ")}]` : "—";
}

function metric(value: number | undefined) {
  return value === undefined ? "—" : value.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
}

function resultFeedback(
  result: EmbeddingRepairResult,
  scenario: EmbeddingDebuggerScenarioId,
  locale: "ko" | "en",
) {
  const isKo = locale === "ko";
  if (result.correct) {
    if (scenario === "lookup-contract") {
      return isKo
        ? `lookup ${vector(result.metrics.output)}가 E[4] ${vector(result.metrics.expected)}와 정확히 같습니다.`
        : `Lookup ${vector(result.metrics.output)} exactly matches E[4] ${vector(result.metrics.expected)}.`;
    }
    if (scenario === "gradient-aggregation") {
      return isKo
        ? `바뀐 행=${result.metrics.changedRows?.join(",")}; 두 번 나온 행의 이동 ${metric(result.metrics.repeatedDelta)}는 한 번 나온 행 ${metric(result.metrics.singleDelta)}의 2배입니다.`
        : `Changed rows=${result.metrics.changedRows?.join(",")}; repeated-row movement ${metric(result.metrics.repeatedDelta)} is 2× single-row movement ${metric(result.metrics.singleDelta)}.`;
    }
    if (scenario === "cosine-scale") {
      return isKo
        ? `원래 score ${metric(result.metrics.score)}와 7배 후보 score ${metric(result.metrics.scaledScore)}가 같습니다.`
        : `Original score ${metric(result.metrics.score)} equals the 7× candidate score ${metric(result.metrics.scaledScore)}.`;
    }
    return isKo
      ? `PAD 전 ${vector(result.metrics.basePool)}와 PAD 후 ${vector(result.metrics.paddedPool)}가 같습니다.`
      : `Before PAD ${vector(result.metrics.basePool)} equals after PAD ${vector(result.metrics.paddedPool)}.`;
  }
  if (result.reason === "row-transformed") {
    return isKo
      ? `softmax output ${vector(result.metrics.output)}는 원래 row ${vector(result.metrics.expected)}를 확률처럼 왜곡했습니다. 좌표는 음수여도 됩니다.`
      : `Softmax output ${vector(result.metrics.output)} distorts original row ${vector(result.metrics.expected)} as if dimensions were probabilities. Coordinates may be negative.`;
  }
  if (result.reason === "row-averaged") {
    return isKo
      ? `table 전체의 평균 ${vector(result.metrics.output)}는 ID 4의 행 ${vector(result.metrics.expected)}가 아닙니다.`
      : `Table mean ${vector(result.metrics.output)} is not ID 4's row ${vector(result.metrics.expected)}.`;
  }
  if (result.reason === "repeat-deduplicated") {
    return isKo
      ? `반복 row 이동 ${metric(result.metrics.repeatedDelta)}와 단일 row ${metric(result.metrics.singleDelta)}가 같아 occurrence 하나가 사라졌습니다.`
      : `Repeated-row movement ${metric(result.metrics.repeatedDelta)} equals single-row movement ${metric(result.metrics.singleDelta)}, so one occurrence vanished.`;
  }
  if (result.reason === "unreferenced-rows-updated") {
    return isKo
      ? `바뀐 행이 ${result.metrics.changedRows?.length}개입니다. 데이터에서 오는 gradient는 forward가 읽은 2번과 5번 행만 받아야 합니다.`
      : `${result.metrics.changedRows?.length} rows changed. Only rows 2 and 5 read in forward should receive data gradients.`;
  }
  if (result.reason === "magnitude-leak") {
    return isKo
      ? `후보 7배 전후 score가 ${metric(result.metrics.score)} → ${metric(result.metrics.scaledScore)}로 바뀌었습니다. 두 norm을 모두 나누세요.`
      : `The score changed from ${metric(result.metrics.score)} to ${metric(result.metrics.scaledScore)} after 7× scaling. Divide by both norms.`;
  }
  if (result.reason === "padding-shrunk-mean") {
    return isKo
      ? `PAD 전 ${vector(result.metrics.basePool)}가 PAD 후 ${vector(result.metrics.paddedPool)}로 줄었습니다. PAD를 분모에서도 빼세요.`
      : `Before-PAD ${vector(result.metrics.basePool)} shrank to ${vector(result.metrics.paddedPool)}. Remove PAD from the denominator too.`;
  }
  return isKo
    ? `합 ${vector(result.metrics.basePool)}는 padding이 늘어도 그대로지만, 기대한 평균 ${vector(result.metrics.expected)}가 아닙니다.`
    : `Sum ${vector(result.metrics.basePool)} is padding-invariant but is not expected mean ${vector(result.metrics.expected)}.`;
}

export function EmbeddingDebuggerLab({
  onCompletionChange,
}: {
  onCompletionChange?: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [answers, setAnswers] = useState<Partial<Record<EmbeddingDebuggerScenarioId, EmbeddingRepair>>>({});
  const [results, setResults] = useState<Partial<Record<EmbeddingDebuggerScenarioId, EmbeddingRepairResult>>>({});
  const [runtimeError, setRuntimeError] = useState("");
  const solved = embeddingDebuggerScenarioIds.filter((scenario) => results[scenario]?.correct).length;
  const complete = solved === embeddingDebuggerScenarioIds.length;

  useEffect(() => {
    onCompletionChange?.(complete);
  }, [complete, onCompletionChange]);

  function changeAnswer(scenario: EmbeddingDebuggerScenarioId, repair: EmbeddingRepair) {
    setAnswers((current) => ({ ...current, [scenario]: repair }));
    setResults((current) => {
      const next = { ...current };
      delete next[scenario];
      return next;
    });
    setRuntimeError("");
  }

  function runRepair(scenario: EmbeddingDebuggerScenarioId) {
    const repair = answers[scenario];
    if (!repair) return;
    try {
      setResults((current) => ({
        ...current,
        [scenario]: evaluateEmbeddingRepair(scenario, repair),
      }));
      setRuntimeError("");
    } catch {
      setRuntimeError(t(
        "결정적 embedding 규칙 확인에 실패했습니다. debugger를 초기화한 뒤 다시 시도하세요.",
        "The embedding rule check failed to run. Reset the debugger and try again.",
      ));
    }
  }

  function resetScenario(scenario: EmbeddingDebuggerScenarioId) {
    setAnswers((current) => {
      const next = { ...current };
      delete next[scenario];
      return next;
    });
    setResults((current) => {
      const next = { ...current };
      delete next[scenario];
      return next;
    });
  }

  function resetAll() {
    setAnswers({});
    setResults({});
    setRuntimeError("");
  }

  return (
    <InteractiveLab
      className="embeddings-debugger-lab figure-first"
      kicker={t("별도 활동 · EMBEDDING RULE DEBUGGER", "SEPARATE ACTIVITY · EMBEDDING RULE DEBUGGER")}
      title={t("계산 결과로 네 embedding 규칙을 복구하세요", "Restore four embedding rules from computed results")}
      description={t(
        "고칠 때마다 꺼낸 행, gradient로 바뀐 양, 유사도, pooling 결과를 실제로 다시 계산합니다. 이름이 아니라 조건으로 확인합니다.",
        "Every repair recomputes the actual rows, gradient changes, similarity, and pooled vectors. The computed result decides success, not the label.",
      )}
      actions={(
        <button type="button" className="button button-ghost" onClick={resetAll}>
          {t("debugger 전체 초기화", "Reset debugger")}
        </button>
      )}
    >
      <div className="embeddings-debug-progress" role="status" aria-live="polite" data-interactive-ready="true">
        <div>
          <span>{t("복구한 규칙", "RULES RESTORED")}</span>
          <strong>{solved} / {embeddingDebuggerScenarioIds.length}</strong>
        </div>
        <span>{complete
          ? t("모든 embedding 규칙이 검사를 통과했습니다.", "Every embedding rule passed its check.")
          : t("틀린 답을 고르면 어느 vector가 왜 틀렸는지 바로 알려 줍니다.", "A wrong fix immediately shows which vectors broke and why.")}</span>
      </div>

      {runtimeError ? <p className="embeddings-runtime-fallback" role="alert">{runtimeError}</p> : null}

      <div className="embeddings-debug-grid">
        {embeddingDebuggerScenarioIds.map((scenario, index) => {
          const copy = scenarioCopy[scenario];
          const answer = answers[scenario] ?? "";
          const result = results[scenario];
          const feedbackId = `${scenario}-embeddings-feedback`;
          return (
            <fieldset
              className={`embeddings-debug-card${result ? result.correct ? " is-correct" : " is-incorrect" : ""}`}
              aria-describedby={feedbackId}
              key={scenario}
            >
              <legend>{copy.title[locale]}</legend>
              <RepairStage
                panels={embeddingRepairView(scenario, result, t)}
                correct={result?.correct}
                clue={copy.clue[locale]}
                verdict={result?.correct ? t("복구 완료", "Restored") : t("아직 깨짐", "Still broken")}
                message={result ? resultFeedback(result, scenario, locale) : ""}
                feedbackId={feedbackId}
                feedbackClassName="embeddings-debug-feedback"
              />
              <DirectChoice
                compact
                label={t("실행할 수리", "Repair to run")}
                ariaLabel={t(`${index + 1}번 사례 수리`, `Repair for incident ${index + 1}`)}
                value={answer}
                options={copy.options.map((option) => ({ value: option, label: repairCopy[option][locale] }))}
                onChange={(repair) => changeAnswer(scenario, repair)}
              />
              <div className="embeddings-debug-actions">
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={!answer}
                  onClick={() => runRepair(scenario)}
                >
                  {t("규칙 확인", "Run check")}
                </button>
                <button type="button" className="button button-ghost" onClick={() => resetScenario(scenario)}>
                  {t(`사례 ${index + 1} 초기화`, `Reset incident ${index + 1}`)}
                </button>
              </div>
            </fieldset>
          );
        })}
      </div>
    </InteractiveLab>
  );
}
