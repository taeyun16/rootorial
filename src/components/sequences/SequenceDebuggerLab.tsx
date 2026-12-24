import { useEffect, useRef, useState } from "react";
import {
  evaluateSequenceRepair,
  sequenceDebuggerScenarioIds,
  sequenceRepairOptions,
  type SequenceDebuggerScenarioId,
  type SequenceRepair,
  type SequenceRepairResult,
} from "../../features/sequences/sequence-model";
import { sequenceRepairView } from "../../features/sequences/sequence-repair-view";
import { useLocale } from "../../features/localization/localization";
import { InteractiveLab } from "../interactive/InteractiveLab";
import { RepairStage } from "../interactive/RepairStage";
import { DirectChoice } from "../interactive/DirectChoice";

const scenarioCopy: Record<SequenceDebuggerScenarioId, {
  title: { ko: string; en: string };
  clue: { ko: string; en: string };
}> = {
  "order-state": {
    title: { ko: "사례 01 · 순서를 바꿔도 final state가 같습니다", en: "Incident 01 · Reordering leaves final state unchanged" },
    clue: {
      ko: "같은 token들이라도 recurrence는 앞 state와 지금 입력을 순서대로 합쳐야 합니다.",
      en: "Even with the same token multiset, recurrence must combine prior state and current input in order.",
    },
  },
  "causal-prefix": {
    title: { ko: "사례 02 · 앞부분의 state가 뒤에 올 token을 이미 알고 있습니다", en: "Incident 02 · A prefix state already knows a future token" },
    clue: {
      ko: "입력 x[t]를 읽은 뒤의 기억 h[t+1]에는 x[0]부터 x[t]까지의 정보만 들어갑니다.",
      en: "After reading x[t], the memory h[t+1] may use only x[0] through x[t].",
    },
  },
  "cell-update": {
    title: { ko: "사례 03 · LSTM cell이 기억과 새 후보를 뒤섞습니다", en: "Incident 03 · The LSTM cell mixes old memory and the new candidate" },
    clue: {
      ko: "forget gate는 이전 cell 쪽에, input gate는 새 후보 쪽에 곱해진 뒤 둘이 더해집니다.",
      en: "The forget gate scales the prior-cell branch; the input gate scales the new-candidate branch; then they add.",
    },
  },
  "output-boundary": {
    title: { ko: "사례 04 · output gate가 오래 남을 cell 기억을 덮어씁니다", en: "Incident 04 · The output gate overwrites long-term cell memory" },
    clue: {
      ko: "output gate는 tanh(c_t)에서 바깥으로 내보낼 hidden만 정하고, cell 자체는 바꾸지 않습니다.",
      en: "The output gate controls only the visible hidden state from tanh(c_t); it does not modify the cell itself.",
    },
  },
};

const repairCopy: Record<SequenceRepair, { ko: string; en: string }> = {
  "ordered-recurrence": { ko: "입력 순서대로 state를 이어 감", en: "recur state in input order" },
  "mean-pooling": { ko: "모든 입력을 먼저 평균", en: "mean-pool every input first" },
  "sorted-recurrence": { ko: "token을 정렬한 뒤 recurrence", en: "sort tokens before recurrence" },
  "prefix-only": { ko: "각 h_t는 현재까지의 prefix만 읽기", en: "let each h_t read only its prefix" },
  "broadcast-final": { ko: "마지막 state를 모든 시점에 복사", en: "broadcast final state to every timestep" },
  "bidirectional-lookahead": { ko: "역방향 state를 causal 출력에 합치기", en: "merge backward lookahead into causal output" },
  "forget-old-plus-input-candidate": { ko: "f_t·c_{t-1} + i_t·g_t", en: "f_t·c_{t-1} + i_t·g_t" },
  "input-old-plus-forget-candidate": { ko: "i_t·c_{t-1} + f_t·g_t", en: "i_t·c_{t-1} + f_t·g_t" },
  "multiply-cell-branches": { ko: "(f_t·c_{t-1}) × (i_t·g_t)", en: "(f_t·c_{t-1}) × (i_t·g_t)" },
  "output-gates-hidden": { ko: "h_t=o_t·tanh(c_t), c_t는 유지", en: "h_t=o_t·tanh(c_t), preserve c_t" },
  "output-overwrites-cell": { ko: "c_t=o_t·tanh(c_t)로 덮어쓰기", en: "overwrite c_t with o_t·tanh(c_t)" },
  "forget-gates-hidden": { ko: "forget gate로 hidden 출력 제어", en: "use the forget gate for hidden output" },
};

function resultFeedback(
  scenario: SequenceDebuggerScenarioId,
  result: SequenceRepairResult,
  locale: "ko" | "en",
) {
  const isKo = locale === "ko";
  if (result.correct) {
    if (scenario === "order-state") {
      return isKo
        ? "token을 원래 순서대로 한 번씩 실행해 같은 multiset의 순서 반전이 다른 final state를 만듭니다."
        : "Running tokens once in their original order makes a reversed version of the same multiset produce a different final state.";
    }
    if (scenario === "causal-prefix") {
      return isKo
        ? "뒷부분을 바꿔도 이미 계산한 앞부분의 state가 그대로입니다. 앞부분이 미래를 보지 않게 되었습니다."
        : "Changing a future suffix leaves an already-computed prefix state unchanged, restoring the causal boundary.";
    }
    if (scenario === "cell-update") {
      return isKo
        ? "이전 cell 기억과 새 후보가 서로 다른 gate를 통과한 뒤 덧셈으로 합쳐집니다."
        : "Prior cell memory and the new candidate pass through separate gates, then combine by addition.";
    }
    return isKo
      ? "output gate는 바깥으로 나가는 hidden만 가리고, cell의 기억은 다음 시점으로 그대로 넘깁니다."
      : "The output gate masks only the exposed hidden state while cell memory continues to the next timestep.";
  }
  if (result.reason === "repair-not-applicable") {
    return isKo
      ? "이 수리는 다른 sequence 경계를 다룹니다. 사례의 조건과 직접 연결된 계산을 선택하세요."
      : "This repair targets a different sequence boundary. Choose the computation tied directly to this incident's condition.";
  }
  if (result.reason === "order-erased") {
    return isKo
      ? "평균은 교환법칙 때문에 token multiset만 남기고 위치 순서를 지웁니다. state를 timestep마다 갱신하세요."
      : "A commutative mean keeps the token multiset but erases positional order. Update state at every timestep.";
  }
  if (result.reason === "order-canonicalized") {
    return isKo
      ? "정렬은 입력의 실제 순서를 임의의 정렬 순서로 바꿉니다. 원래 index 순서를 보존하세요."
      : "Sorting replaces the input's real order with an arbitrary sorted order. Preserve original indices.";
  }
  if (result.reason === "future-leakage") {
    return isKo
      ? "앞부분의 state가 아직 오지 않은 뒷부분에 따라 바뀌었습니다. 한 방향으로만 읽는 계산에서 미래로부터 오는 경로를 없애세요."
      : "The prefix state changed with an unseen suffix. Remove the future path from the one-way causal trace.";
  }
  if (result.reason === "cell-branch-swapped") {
    return isKo
      ? "input gate와 forget gate가 곱해지는 자리가 뒤바뀌었습니다. forget은 c_{t-1}에, input은 새 후보에 곱합니다."
      : "The input and forget branches are swapped. Forget controls c_{t-1}; input controls the new candidate.";
  }
  if (result.reason === "cell-branches-multiplied") {
    return isKo
      ? "두 branch를 곱하면 어느 하나가 작을 때 기억과 새 입력이 함께 사라집니다. gated branch들은 더합니다."
      : "Multiplying the branches erases both memory and new input when either is small. Add the gated branches.";
  }
  if (result.reason === "cell-overwritten-by-output") {
    return isKo
      ? "output gate가 cell까지 덮어써 장기 경로를 끊었습니다. c_t와 외부 h_t를 분리하세요."
      : "The output gate overwrote the cell and broke the long path. Keep c_t separate from exposed h_t.";
  }
  if (result.reason === "wrong-hidden-gate") {
    return isKo
      ? "forget gate는 cell의 이전 기억을 조절합니다. 바깥으로 나가는 hidden에는 output gate를 쓰세요."
      : "The forget gate controls prior cell memory. Use the output gate for the exposed hidden state.";
  }
  return isKo
    ? "실행 결과가 이 사례의 sequence 조건을 복구하지 못했습니다."
    : "The computed result did not restore this incident's sequence condition.";
}

export function SequenceDebuggerLab({
  onCompletionChange,
}: {
  onCompletionChange?: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [answers, setAnswers] = useState<Partial<Record<SequenceDebuggerScenarioId, SequenceRepair>>>({});
  const [results, setResults] = useState<Partial<Record<SequenceDebuggerScenarioId, SequenceRepairResult>>>({});
  const [runtimeError, setRuntimeError] = useState(false);
  const firstChoiceRef = useRef<HTMLDivElement>(null);
  const focusFirstAfterRecovery = useRef(false);
  const solved = sequenceDebuggerScenarioIds.filter((scenario) => results[scenario]?.correct).length;
  const complete = solved === sequenceDebuggerScenarioIds.length;

  useEffect(() => {
    onCompletionChange?.(complete);
  }, [complete, onCompletionChange]);

  useEffect(() => {
    if (!runtimeError && focusFirstAfterRecovery.current) {
      focusFirstAfterRecovery.current = false;
      firstChoiceRef.current?.querySelector("button")?.focus();
    }
  }, [runtimeError]);

  function chooseRepair(scenario: SequenceDebuggerScenarioId, repair: SequenceRepair) {
    setAnswers((current) => ({ ...current, [scenario]: repair }));
    setResults((current) => {
      const next = { ...current };
      delete next[scenario];
      return next;
    });
    setRuntimeError(false);
  }

  function runRepair(scenario: SequenceDebuggerScenarioId) {
    const repair = answers[scenario];
    if (!repair) return;
    try {
      setResults((current) => ({
        ...current,
        [scenario]: evaluateSequenceRepair(scenario, repair),
      }));
      setRuntimeError(false);
    } catch {
      setRuntimeError(true);
    }
  }

  function resetScenario(scenario: SequenceDebuggerScenarioId) {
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
    setRuntimeError(false);
  }

  function resetAll() {
    setAnswers({});
    setResults({});
    setRuntimeError(false);
  }

  function recoverFromRuntimeError() {
    focusFirstAfterRecovery.current = true;
    resetAll();
  }

  return (
    <InteractiveLab
      className="sequences-debugger-lab figure-first"
      kicker={t("별도 활동 · SEQUENCE RULE DEBUGGER", "SEPARATE ACTIVITY · SEQUENCE RULE DEBUGGER")}
      title={t("계산해 보며 sequence 규칙 네 가지를 되살리세요", "Restore four sequence rules by computing them")}
      description={t(
        "고칠 때마다 순서에 따른 차이, 앞부분이 미래를 모르는지, LSTM cell update, 출력을 실제 수치로 다시 계산합니다.",
        "Every repair recomputes order sensitivity, causal prefixes, the LSTM cell update, or what the output gate exposes.",
      )}
      actions={(
        <button type="button" className="button button-ghost" onClick={resetAll}>
          {t("debugger 전체 초기화", "Reset debugger")}
        </button>
      )}
    >
      <div
        className="sequences-debug-progress"
        data-interactive-ready="true"
      >
        <div>
          <span>{t("복구한 규칙", "RULES RESTORED")}</span>
          <strong>{solved} / {sequenceDebuggerScenarioIds.length}</strong>
        </div>
        <span>{complete
          ? t("모든 sequence 규칙이 검사를 통과했습니다.", "Every sequence rule passed its check.")
          : t("틀린 답을 고르면 state 경로가 어디서 왜 끊겼는지 바로 알려 줍니다.", "A wrong fix immediately shows where the state path broke and why.")}</span>
      </div>

      {runtimeError ? (
        <div className="sequences-runtime-fallback" role="alert">
          <strong>{t("브라우저에서 디버거를 실행하지 못했습니다", "The debugger failed to run in the browser")}</strong>
          <p>{t(
            "규칙을 끝까지 계산하지 못했습니다. 처음 상태로 되돌린 뒤 다시 실행하세요.",
            "The rule computation did not finish. Return to the initial state and run it again.",
          )}</p>
          <button type="button" className="button button-ghost" onClick={recoverFromRuntimeError}>
            {t("안전하게 초기화", "Reset safely")}
          </button>
        </div>
      ) : null}

      <div className="sequences-debug-grid">
        {sequenceDebuggerScenarioIds.map((scenario, index) => {
          const copy = scenarioCopy[scenario];
          const answer = answers[scenario] ?? "";
          const result = results[scenario];
          const feedbackId = `${scenario}-sequence-feedback`;
          return (
            <fieldset
              className={`sequences-debug-card${result ? result.correct ? " is-correct" : " is-incorrect" : ""}`}
              aria-describedby={feedbackId}
              key={scenario}
            >
              <legend>{copy.title[locale]}</legend>
              <RepairStage
                panels={sequenceRepairView(scenario, result, t)}
                correct={result?.correct}
                clue={copy.clue[locale]}
                verdict={result?.correct ? t("규칙 복구", "Rule restored") : t("결함이 남아 있습니다", "Failure remains")}
                message={result ? resultFeedback(scenario, result, locale) : ""}
                feedbackId={feedbackId}
                feedbackClassName="sequences-debug-feedback"
              />
              <DirectChoice
                compact
                groupRef={index === 0 ? firstChoiceRef : undefined}
                label={t("실행할 수리", "Repair to run")}
                ariaLabel={t(`${index + 1}번 sequence 사례 수리`, `Repair for sequence incident ${index + 1}`)}
                value={answer}
                options={sequenceRepairOptions[scenario].map((repair) => ({ value: repair, label: repairCopy[repair][locale] }))}
                onChange={(repair) => chooseRepair(scenario, repair)}
              />
              <div className="sequences-debug-actions">
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={!answer}
                  onClick={() => runRepair(scenario)}
                >
                  {t("수리 적용·규칙 확인", "Apply repair and run rule")}
                </button>
                <button
                  type="button"
                  className="button button-ghost"
                  aria-label={t(`${index + 1}번 sequence 사례 초기화`, `Reset sequence incident ${index + 1}`)}
                  onClick={() => resetScenario(scenario)}
                >
                  {t("사례 초기화", "Reset incident")}
                </button>
              </div>
            </fieldset>
          );
        })}
      </div>
    </InteractiveLab>
  );
}
