import { useMemo, useRef, useState } from "react";
import { useLocale } from "../../features/localization/localization";
import {
  causalPrefixSecondFixture,
  causalPrefixVisibleFixture,
  kvCacheSecondFixture,
  kvCacheVisibleFixture,
  maximumMatrixError,
  miniTransformerPracticeChallenges,
  rowBoundarySecondFixture,
  rowBoundaryVisibleFixture,
  runCausalPrefixPolicy,
  runKvCachePolicy,
  runRowBoundaryPolicy,
  type CausalPrefixPolicy,
  type CausalPrefixPrediction,
  type KvCachePolicy,
  type KvCachePrediction,
  type MiniTransformerPracticeChallengeId,
  type RowBoundaryPolicy,
  type RowBoundaryPrediction,
} from "../../features/mini-transformer/mini-transformer-practice";
import {
  evaluatePracticeMastery,
  type PracticeAttempt,
  type PracticeCheck,
} from "../../features/practice/practice";
import {
  PracticeChoice,
  PracticeDeck,
  PracticeResultChecks,
} from "../interactive/PracticeDeck";

type Attempts = Partial<Record<
  MiniTransformerPracticeChallengeId,
  PracticeAttempt<MiniTransformerPracticeChallengeId>
>>;

function format(value: number) {
  const normalized = Math.abs(value) < 0.0000005 ? 0 : value;
  return normalized.toFixed(6);
}

function rowText(values: readonly number[]) {
  return `[${values.map(format).join(", ")}]`;
}

export function MiniTransformerPracticeDeck() {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [activeId, setActiveId] =
    useState<MiniTransformerPracticeChallengeId>(
      "reproduce-causal-prefix",
    );
  const [attempts, setAttempts] = useState<Attempts>({});
  const [prefixPrediction, setPrefixPrediction] =
    useState<CausalPrefixPrediction | "">("");
  const [prefixPolicy, setPrefixPolicy] =
    useState<CausalPrefixPolicy | "">("");
  const [rowPrediction, setRowPrediction] =
    useState<RowBoundaryPrediction | "">("");
  const [rowPolicy, setRowPolicy] =
    useState<RowBoundaryPolicy | "">("");
  const [cachePrediction, setCachePrediction] =
    useState<KvCachePrediction | "">("");
  const [cachePolicy, setCachePolicy] =
    useState<KvCachePolicy | "">("");
  const firstControlRef = useRef<HTMLDivElement>(null);

  const challenges = useMemo(
    () => miniTransformerPracticeChallenges.map((challenge) => {
      const localized = {
        "reproduce-causal-prefix": {
          skillId: t("재현", "reproduce"),
          title: t(
            "새 token ID로, 뒤에 token이 붙어도 앞부분 결과가 그대로인지 재현하세요",
            "Reproduce causal-prefix consistency on new token IDs",
          ),
          summary: t(
            "뒤에 token을 더 붙여도, 이미 계산한 앞부분의 logit 행은 모두 같아야 합니다.",
            "Append a suffix and keep every already-computed prefix logit row unchanged.",
          ),
        },
        "diagnose-train-generate-rows": {
          skillId: t("진단", "diagnose"),
          title: t(
            "학습과 생성이 각각 어느 행을 읽는지 구분하세요",
            "Diagnose the rows read by training and generation",
          ),
          summary: t(
            "학습의 loss는 한 칸 민 모든 행을 쓰고, 생성은 지금 prefix의 마지막 행만 읽습니다.",
            "Training loss uses every shifted row; generation reads only the current prefix's final row.",
          ),
        },
        "transfer-kv-cache": {
          skillId: t("전이", "transfer"),
          title: t(
            "prefix 전체를 다시 계산하던 attention을 KV cache로 바꿔 보세요",
            "Turn full-prefix attention into an incremental KV cache",
          ),
          summary: t(
            "지난 key와 value를 함께 쌓아 두면, 마지막 token의 context가 전체를 다시 계산한 값과 같다는 것을 보입니다.",
            "Accumulate past keys and values together so each last-token context matches full recomputation.",
          ),
        },
      }[challenge.id];
      return { ...challenge, ...localized };
    }),
    [isKo],
  );
  const mastery = useMemo(
    () => evaluatePracticeMastery(challenges, attempts),
    [attempts, challenges],
  );

  const resultLabels = {
    idle: t(
      "예측과 선택 영역을 채운 뒤 실행하세요.",
      "Make a prediction, set the controls, then run.",
    ),
    passed: t(
      "이 문제의 증거가 완성되었습니다.",
      "This challenge is complete.",
    ),
    failed: t(
      "첫 실패 규칙을 확인하고 같은 문제를 다시 실행하세요.",
      "Inspect the first failed rule, then run the same challenge again.",
    ),
    expected: t("기대 규칙", "EXPECTED"),
    actual: t("실제 결과", "ACTUAL"),
    firstFailed: t("먼저 고칠 규칙", "FIX THIS RULE FIRST"),
  };

  const updateAttempt = (
    challengeId: MiniTransformerPracticeChallengeId,
    checks: readonly PracticeCheck[],
  ) => {
    setAttempts((current) => ({
      ...current,
      [challengeId]: {
        challengeId,
        passed: checks.every(({ passed }) => passed),
        checks,
      },
    }));
  };

  const invalidate = (challengeId: MiniTransformerPracticeChallengeId) => {
    setAttempts((current) => {
      if (!current[challengeId]) return current;
      const next = { ...current };
      delete next[challengeId];
      return next;
    });
  };

  const runPrefix = () => {
    if (!prefixPrediction || !prefixPolicy) return;
    const visible = runCausalPrefixPolicy(
      causalPrefixVisibleFixture,
      prefixPolicy,
    );
    const second = runCausalPrefixPolicy(
      causalPrefixSecondFixture,
      prefixPolicy,
    );
    const visibleError = maximumMatrixError(
      visible.actual,
      visible.expected,
    );
    const secondError = maximumMatrixError(
      second.actual,
      second.expected,
    );
    updateAttempt("reproduce-causal-prefix", [
      {
        id: "prefix-prediction",
        retryControls: ["prediction"],
        label: t(
          "causal suffix 결과 예측",
          "Predict the causal suffix result",
        ),
        passed:
          prefixPrediction === "suffix-cannot-change-prefix-rows",
        expected: t(
          "기존 prefix logit row는 모두 동일",
          "every prior prefix logit row stays fixed",
        ),
        actual: {
          "suffix-cannot-change-prefix-rows": t(
            "기존 prefix logit row는 모두 동일",
            "every prior prefix logit row stays fixed",
          ),
          "suffix-rewrites-every-row": t(
            "suffix가 모든 기존 row를 다시 씀",
            "the suffix rewrites every prior row",
          ),
          "only-first-row-stays-fixed": t(
            "첫 row만 동일",
            "only the first row stays fixed",
          ),
        }[prefixPrediction],
        explanation: t(
          "causal mask가 있으면 행 t는 t 뒤의 token을 읽을 수 없습니다.",
          "Under a causal mask, row t cannot read any token after t.",
        ),
      },
      {
        id: "visible-prefix",
        retryControls: ["rule"],
        label: t(
          "공개 [BOS,the,cat] + [sat,.]",
          "Visible [BOS,the,cat] + [sat,.]",
        ),
        passed:
          prefixPolicy === "compare-matching-prefix-rows"
          && visibleError <= 1e-9,
        expected: "max prefix-logit error=0.000000",
        actual:
          `max prefix-logit error=${format(visibleError)} · last prefix row=${rowText(visible.actual.at(-1) ?? [])}`,
        explanation: t(
          "문장 뒤에 단어를 붙이기 전과 후의 첫 행끼리, 둘째 행끼리 비교하세요. 마지막 행끼리 비교하면 서로 다른 단어를 비교할 수 있습니다.",
          "Compare row one before and after appending a word, then row two, and so on. Comparing the last rows can pair different words.",
        ),
      },
      {
        id: "second-prefix",
        retryControls: ["rule"],
        label: t(
          "두 번째 [BOS,mat,the] + [cat,.]",
          "Second [BOS,mat,the] + [cat,.]",
        ),
        passed:
          prefixPolicy === "compare-matching-prefix-rows"
          && secondError <= 1e-9,
        expected: "max prefix-logit error=0.000000",
        actual:
          `max prefix-logit error=${format(secondError)} · last prefix row=${rowText(second.actual.at(-1) ?? [])}`,
        explanation: t(
          "token 값이 달라도 동일 위치의 causal-prefix 규칙은 유지되어야 합니다.",
          "Changing token values must preserve the same-position causal-prefix rule.",
        ),
      },
    ]);
  };

  const runRows = () => {
    if (!rowPrediction || !rowPolicy) return;
    const visible = runRowBoundaryPolicy(
      rowBoundaryVisibleFixture,
      rowPolicy,
    );
    const second = runRowBoundaryPolicy(
      rowBoundarySecondFixture,
      rowPolicy,
    );
    const visibleLossError = Math.abs(
      visible.actualLoss - visible.expectedLoss,
    );
    const secondLossError = Math.abs(
      second.actualLoss - second.expectedLoss,
    );
    updateAttempt("diagnose-train-generate-rows", [
      {
        id: "row-prediction",
        retryControls: ["prediction"],
        label: t(
          "training·generation row 경계 예측",
          "Predict which rows training and generation read",
        ),
        passed:
          rowPrediction === "train-all-rows-generate-last-row",
        expected: t(
          "training=모든 shifted row · generation=마지막 row",
          "training=all shifted rows · generation=last row",
        ),
        actual: {
          "train-all-rows-generate-last-row": t(
            "training=모든 shifted row · generation=마지막 row",
            "training=all shifted rows · generation=last row",
          ),
          "train-last-row-generate-last-row": t(
            "training과 generation 모두 마지막 row",
            "training and generation both use the last row",
          ),
          "train-all-rows-generate-average-row": t(
            "training=모든 row · generation=평균 row",
            "training=all rows · generation=average row",
          ),
        }[rowPrediction],
        explanation: t(
          "teacher forcing으로 한꺼번에 구하는 loss와 한 token씩 생성하는 loop는, 같은 logits에서 서로 다른 행을 읽습니다.",
          "Parallel teacher-forced loss and the one-token generation controller read different rows from the same logits.",
        ),
      },
      {
        id: "visible-row-boundary",
        retryControls: ["rule"],
        label: t(
          "공개 T=3·V=4 logits",
          "Visible T=3, V=4 logits",
        ),
        passed:
          rowPolicy === "separate-training-and-generation"
          && visibleLossError <= 1e-9
          && visible.actualTokenId === visible.expectedTokenId,
        expected:
          `loss error=0.000000 · next token=${visible.expectedTokenId}`,
        actual:
          `loss error=${format(visibleLossError)} · next token=${visible.actualTokenId}`,
        explanation: t(
          "학습할 때는 각 행에 다음 단어 정답이 있습니다. 새 단어 하나를 고를 때는 지금까지의 문장을 모두 읽은 마지막 행에서 가장 높은 점수를 찾으세요.",
          "Each training row has a next-word target. To generate one new word, look for the highest score in the last row, which has seen the full prefix.",
        ),
      },
      {
        id: "second-row-boundary",
        retryControls: ["rule"],
        label: t(
          "두 번째 T=4·V=3 logits",
          "Second T=4, V=3 logits",
        ),
        passed:
          rowPolicy === "separate-training-and-generation"
          && secondLossError <= 1e-9
          && second.actualTokenId === second.expectedTokenId,
        expected:
          `loss error=0.000000 · next token=${second.expectedTokenId}`,
        actual:
          `loss error=${format(secondLossError)} · next token=${second.actualTokenId}`,
        explanation: t(
          "T와 V가 바뀌어도 학습이 쓰는 행과 생성이 읽는 행은 바뀌지 않습니다.",
          "Changing T and V does not change which rows training uses or which row generation reads.",
        ),
      },
    ]);
  };

  const runCache = () => {
    if (!cachePrediction || !cachePolicy) return;
    const visible = runKvCachePolicy(
      kvCacheVisibleFixture,
      cachePolicy,
    );
    const second = runKvCachePolicy(
      kvCacheSecondFixture,
      cachePolicy,
    );
    const visibleError = maximumMatrixError(
      visible.actual,
      visible.expected,
    );
    const secondError = maximumMatrixError(
      second.actual,
      second.expected,
    );
    updateAttempt("transfer-kv-cache", [
      {
        id: "cache-prediction",
        retryControls: ["prediction"],
        label: t(
          "KV cache 의미 예측",
          "Predict what the KV cache must keep",
        ),
        passed:
          cachePrediction === "cache-kv-preserves-context",
        expected: t(
          "과거 K/V를 함께 보존하면 context가 동일",
          "preserving past K and V keeps contexts identical",
        ),
        actual: {
          "cache-kv-preserves-context": t(
            "과거 K/V를 함께 보존하면 context가 동일",
            "preserving past K and V keeps contexts identical",
          ),
          "cache-values-with-current-key-is-enough": t(
            "V만 누적하고 현재 K를 재사용해도 충분",
            "accumulating V with the current K is enough",
          ),
          "newest-kv-replaces-history": t(
            "최신 K/V가 과거 cache를 대체",
            "the newest K/V replaces cache history",
          ),
        }[cachePrediction],
        explanation: t(
          "cache는 attention의 과거 key/value 관계를 보존하며 결과 의미를 바꾸는 근사가 아닙니다.",
          "A cache keeps past keys and values so attention gives the same result; it is not an approximation that changes the output.",
        ),
      },
      {
        id: "visible-cache",
        retryControls: ["rule"],
        label: t(
          "공개 T=3 incremental cache",
          "Visible T=3 incremental cache",
        ),
        passed:
          cachePolicy === "append-keys-and-values"
          && visibleError <= 1e-9,
        expected:
          `max context error=0.000000 · last=${rowText(visible.expected.at(-1) ?? [])}`,
        actual:
          `max context error=${format(visibleError)} · last=${rowText(visible.actual.at(-1) ?? [])}`,
        explanation: t(
          "새 단어가 들어오면 그 단어의 키와 값을 기존 목록 끝에 함께 붙입니다. 새 질문이 앞의 단어들도 계속 볼 수 있게 두 목록이 모두 남아 있는지 확인하세요.",
          "Append the new word’s key and value to the two saved lists. Check that both lists still contain earlier words so the new query can read them.",
        ),
      },
      {
        id: "second-cache",
        retryControls: ["rule"],
        label: t(
          "두 번째 T=4 incremental cache",
          "Second T=4 incremental cache",
        ),
        passed:
          cachePolicy === "append-keys-and-values"
          && secondError <= 1e-9,
        expected:
          `max context error=0.000000 · last=${rowText(second.expected.at(-1) ?? [])}`,
        actual:
          `max context error=${format(secondError)} · last=${rowText(second.actual.at(-1) ?? [])}`,
        explanation: t(
          "길이와 값이 달라도, 전체를 다시 계산한 결과와 cache를 쓴 결과의 마지막 context가 같아야 합니다.",
          "A different length and values must still produce the same contexts under full recomputation and incremental caching.",
        ),
      },
    ]);
  };

  const resetCurrent = () => {
    invalidate(activeId);
    if (activeId === "reproduce-causal-prefix") {
      setPrefixPrediction("");
      setPrefixPolicy("");
    } else if (activeId === "diagnose-train-generate-rows") {
      setRowPrediction("");
      setRowPolicy("");
    } else {
      setCachePrediction("");
      setCachePolicy("");
    }
    requestAnimationFrame(() =>
      firstControlRef.current?.querySelector<HTMLElement>("button")?.focus()
    );
  };

  const resetAll = () => {
    setAttempts({});
    setPrefixPrediction("");
    setPrefixPolicy("");
    setRowPrediction("");
    setRowPolicy("");
    setCachePrediction("");
    setCachePolicy("");
    setActiveId("reproduce-causal-prefix");
    requestAnimationFrame(() =>
      firstControlRef.current?.querySelector<HTMLElement>("button")?.focus()
    );
  };

  return (
    <PracticeDeck
      challenges={challenges}
      activeId={activeId}
      attempts={attempts}
      mastery={mastery}
      onSelect={setActiveId}
      onResetAll={resetAll}
      className="mini-transformer-practice-deck"
      copy={{
        kicker: t(
          "선택 연습 · 독립 수행",
          "OPTIONAL PRACTICE · INDEPENDENT PERFORMANCE",
        ),
        title: t(
          "안내가 없는 곳에서도 Mini Transformer의 state 흐름을 지킬 수 있나요?",
          "Can you keep the Mini Transformer's state flow straight without the guided lab?",
        ),
        description: t(
          "필수 실습(block 하나, loss, 생성)과 다른 prefix, 행, cache 예시로 재현, 진단, 전이를 해 봅니다. 챕터 완료와는 상관없습니다.",
          "Reproduce, diagnose, and transfer on new prefix, row, and cache examples that the required labs (one block, loss, generation) did not use. This does not affect chapter completion.",
        ),
        challengeNavigation: t(
          "Mini Transformer 독립 연습 문제",
          "Mini Transformer independent practice challenges",
        ),
        levelLabels: {
          "single-boundary": t("한 단계", "One step"),
          "multi-boundary": t("여러 단계", "Several steps"),
          transfer: t("전이", "Transfer"),
        },
        evidenceTitle: t(
          "독립 수행 증거",
          "Challenge progress",
        ),
        evidenceDescription: t(
          "이 브라우저 세션에서만 유지되며 챕터 완료 조건을 바꾸지 않습니다.",
          "Kept only in this browser session; it does not affect chapter completion.",
        ),
        complete: t(
          "앞부분이 그대로인지, 어느 행을 읽는지, KV cache가 같은 값을 내는지를 모두 확인했습니다.",
          "You completed the causal-prefix, row-readout, and KV-cache challenges.",
        ),
        incomplete: t(
          "원하는 문제만 풀어도 됩니다. 결과는 각 조작 바로 아래에 나타납니다.",
          "Do the challenges in any order. Results appear right below each set of controls.",
        ),
        nextIncomplete: t("다음 미완료 문제", "Next incomplete challenge"),
        resetAll: t("세 문제 모두 초기화", "Reset all three challenges"),
      }}
    >
      {activeId === "reproduce-causal-prefix" ? (
        <div className="practice-workspace">
          <div className="practice-support-code" aria-label={t("고정 causal-prefix 예시", "Fixed causal-prefix examples")}>
            <span>{t("고정 causal-prefix 예시", "FIXED CAUSAL-PREFIX EXAMPLES")}</span>
            <pre><code>{`short = forward(prefix).logits
long  = forward(prefix + suffix).logits

learnerPrefixRead(short, long)
visible and second: new token IDs`}</code></pre>
            <p>{t(
              "token ID, position, block, final LN, LM head는 고정이고, 비교할 행만 고릅니다.",
              "Token IDs, position, block, final LN, and LM head stay fixed; you choose only which rows are read.",
            )}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("직접 채우는 부분", "YOUR PART")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t("causal suffix 결과 예측", "Predict the causal suffix result")}
              value={prefixPrediction}
              options={[
                { value: "suffix-cannot-change-prefix-rows", label: t("기존 prefix row는 모두 동일", "every prior prefix row stays fixed") },
                { value: "suffix-rewrites-every-row", label: t("suffix가 모든 row를 변경", "the suffix changes every row") },
                { value: "only-first-row-stays-fixed", label: t("첫 row만 동일", "only the first row stays fixed") },
              ]}
              onChange={(value) => {
                setPrefixPrediction(value as CausalPrefixPrediction);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learnerPrefixRead"
              value={prefixPolicy}
              options={[
                { value: "reuse-full-last-row", label: "short[t] ↔ long[-1]" },
                { value: "compare-matching-prefix-rows", label: "short[t] ↔ long[t]" },
                { value: "offset-prefix-rows", label: "short[t] ↔ long[t+1]" },
              ]}
              onChange={(value) => {
                setPrefixPolicy(value as CausalPrefixPolicy);
                invalidate(activeId);
              }}
            />
            <div className="practice-run-actions">
              <button type="button" className="button button-primary" disabled={!prefixPrediction || !prefixPolicy} onClick={runPrefix}>
                {t("두 causal prefix 예시 실행", "Run both causal-prefix examples")}
              </button>
              <button type="button" className="button button-secondary" onClick={resetCurrent}>
                {t("현재 문제 초기화", "Reset current challenge")}
              </button>
            </div>
          </div>
          <PracticeResultChecks attempt={attempts[activeId]} labels={resultLabels} />
        </div>
      ) : activeId === "diagnose-train-generate-rows" ? (
        <div className="practice-workspace">
          <div className="practice-support-code" aria-label={t("고정 row-read 예시", "Fixed row-read examples")}>
            <span>{t("고정 row-read 예시", "FIXED ROW-READ EXAMPLES")}</span>
            <pre><code>{`logits: [T, V]
loss = CE(logits[t], shifted_target[t])
next = argmax(logits[last])

learnerRowBoundary(logits, targets)`}</code></pre>
            <p>{t(
              "logits와 한 칸 민 target은 고정이고, 학습과 생성이 읽는 행만 고릅니다.",
              "Logits and shifted targets stay fixed; only the rows that training and generation read are yours to choose.",
            )}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("직접 채우는 부분", "YOUR PART")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t("학습과 생성이 읽는 행 예측", "Predict which rows training and generation read")}
              value={rowPrediction}
              options={[
                { value: "train-last-row-generate-last-row", label: t("둘 다 마지막 row", "both use the last row") },
                { value: "train-all-rows-generate-average-row", label: t("generation=평균 row", "generation=average row") },
                { value: "train-all-rows-generate-last-row", label: t("training=모든 row · generation=마지막 row", "training=all rows · generation=last row") },
              ]}
              onChange={(value) => {
                setRowPrediction(value as RowBoundaryPrediction);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learnerRowBoundary"
              value={rowPolicy}
              options={[
                { value: "last-row-for-both", label: "CE(last row repeated) · argmax(last row)" },
                { value: "average-row-for-generation", label: "CE(all rows) · argmax(mean rows)" },
                { value: "separate-training-and-generation", label: "CE(all rows) · argmax(last row)" },
              ]}
              onChange={(value) => {
                setRowPolicy(value as RowBoundaryPolicy);
                invalidate(activeId);
              }}
            />
            <div className="practice-run-actions">
              <button type="button" className="button button-primary" disabled={!rowPrediction || !rowPolicy} onClick={runRows}>
                {t("두 row-read 예시 실행", "Run both row-read examples")}
              </button>
              <button type="button" className="button button-secondary" onClick={resetCurrent}>
                {t("현재 문제 초기화", "Reset current challenge")}
              </button>
            </div>
          </div>
          <PracticeResultChecks attempt={attempts[activeId]} labels={resultLabels} />
        </div>
      ) : (
        <div className="practice-workspace">
          <div className="practice-support-code" aria-label={t("고정 KV-cache 예시", "Fixed KV-cache examples")}>
            <span>{t("고정 KV-cache 예시", "FIXED KV-CACHE EXAMPLES")}</span>
            <pre><code>{`for each new token t:
  q_t, k_t, v_t = fixed projections
  learnerKvCache.append(k_t, v_t)
  context_t = attention(q_t, cached_K, cached_V)

compare with full causal recompute`}</code></pre>
            <p>{t(
              "Q/K/V와 scaled attention은 고정이고, cache에 무엇을 남길지만 고릅니다.",
              "Q/K/V and scaled attention stay fixed; only the cache-retention policy is yours to choose.",
            )}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("직접 채우는 부분", "YOUR PART")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t("KV cache 의미 예측", "Predict what the KV cache must keep")}
              value={cachePrediction}
              options={[
                { value: "cache-values-with-current-key-is-enough", label: t("V만 누적해도 동일", "accumulating only V is enough") },
                { value: "cache-kv-preserves-context", label: t("과거 K/V를 함께 보존하면 동일", "preserve past K/V together") },
                { value: "newest-kv-replaces-history", label: t("최신 K/V가 과거를 대체", "newest K/V replaces history") },
              ]}
              onChange={(value) => {
                setCachePrediction(value as KvCachePrediction);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learnerKvCache"
              value={cachePolicy}
              options={[
                { value: "append-keys-and-values", label: "append(K_t) · append(V_t)" },
                { value: "append-values-current-key", label: "repeat(K_t) · append(V_t)" },
                { value: "drop-past-cache", label: "K=[K_t] · V=[V_t]" },
              ]}
              onChange={(value) => {
                setCachePolicy(value as KvCachePolicy);
                invalidate(activeId);
              }}
            />
            <div className="practice-run-actions">
              <button type="button" className="button button-primary" disabled={!cachePrediction || !cachePolicy} onClick={runCache}>
                {t("두 KV-cache 예시 실행", "Run both KV-cache examples")}
              </button>
              <button type="button" className="button button-secondary" onClick={resetCurrent}>
                {t("현재 문제 초기화", "Reset current challenge")}
              </button>
            </div>
          </div>
          <PracticeResultChecks attempt={attempts[activeId]} labels={resultLabels} />
        </div>
      )}
    </PracticeDeck>
  );
}
