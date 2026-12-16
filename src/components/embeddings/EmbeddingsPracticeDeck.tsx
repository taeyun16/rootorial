import { useMemo, useRef, useState } from "react";
import {
  aggregateOccurrenceGradients,
  embeddingsPracticeChallenges,
  lookupSecondFixture,
  lookupVisibleFixture,
  runAddressedLookup,
  runUnknownTokenPath,
  scatterSecondFixture,
  scatterVisibleFixture,
  unknownSecondFixture,
  unknownVisibleFixture,
  type EmbeddingsPracticeChallengeId,
  type LookupPolicy,
  type LookupPrediction,
  type ScatterPolicy,
  type ScatterPrediction,
  type UnknownPolicy,
  type UnknownPrediction,
} from "../../features/embeddings/embeddings-practice";
import { lookupEmbeddings } from "../../features/embeddings/embedding-model";
import { useLocale } from "../../features/localization/localization";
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
  EmbeddingsPracticeChallengeId,
  PracticeAttempt<EmbeddingsPracticeChallengeId>
>>;

function formatNumber(value: number) {
  const normalized = Math.abs(value) < 0.00005 ? 0 : value;
  return normalized.toFixed(3);
}

function vectorText(vector: readonly number[]) {
  return `[${vector.map(formatNumber).join(", ")}]`;
}

function rowsText(rows: readonly (readonly number[])[]) {
  return rows.map(vectorText).join(" · ");
}

function idsText(ids: readonly number[]) {
  return `[${ids.join(", ")}]`;
}

function rowsEqual(
  left: readonly (readonly number[])[],
  right: readonly (readonly number[])[],
) {
  return left.length === right.length
    && left.every((row, rowIndex) =>
      row.length === right[rowIndex].length
      && row.every((value, columnIndex) =>
        Math.abs(value - right[rowIndex][columnIndex]) <= 1e-10
      )
    );
}

export function EmbeddingsPracticeDeck() {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [activeId, setActiveId] =
    useState<EmbeddingsPracticeChallengeId>("reproduce-addressed-lookup");
  const [attempts, setAttempts] = useState<Attempts>({});
  const [lookupPrediction, setLookupPrediction] =
    useState<LookupPrediction | "">("");
  const [lookupPolicy, setLookupPolicy] =
    useState<LookupPolicy | "">("");
  const [scatterPrediction, setScatterPrediction] =
    useState<ScatterPrediction | "">("");
  const [scatterPolicy, setScatterPolicy] =
    useState<ScatterPolicy | "">("");
  const [unknownPrediction, setUnknownPrediction] =
    useState<UnknownPrediction | "">("");
  const [unknownPolicy, setUnknownPolicy] =
    useState<UnknownPolicy | "">("");
  const firstControlRef = useRef<HTMLDivElement>(null);

  const challenges = useMemo(
    () => embeddingsPracticeChallenges.map((challenge) => {
      const localized = {
        "reproduce-addressed-lookup": {
          skillId: t("재현", "reproduce"),
          label: "E[ids]",
          title: t(
            "새 token ID로 직접 lookup을 재현하세요",
            "Reproduce direct lookup on new token IDs",
          ),
          summary: t(
            "ID와 sequence 길이가 바뀌어도 token 위치마다 출력 행이 하나씩 나옵니다.",
            "Keep one output row per token position while changing both IDs and sequence length.",
          ),
        },
        "diagnose-scatter-cancellation": {
          skillId: t("진단", "diagnose"),
          label: "scatter-add",
          title: t(
            "부분 또는 완전 상쇄되는 반복 token gradient를 진단하세요",
            "Diagnose repeated-token gradients that partially or fully cancel",
          ),
          summary: t(
            "참조된 row가 실제로 바뀌는지 판단하기 전에 모든 occurrence를 누적합니다.",
            "Accumulate every occurrence before deciding whether a referenced row changes.",
          ),
        },
        "transfer-unknown-collision": {
          skillId: t("전이", "transfer"),
          label: t("[UNK] 충돌", "[UNK] collision"),
          title: t(
            "lookup 규칙을 처음 보는 단어로 전이하세요",
            "Transfer lookup rules to unseen words",
          ),
          summary: t(
            "처음 보는 서로 다른 단어들이 [UNK] 행 하나를 함께 써도, token 위치는 그대로 남습니다.",
            "Preserve token positions while observing that distinct unseen words may share one unknown row.",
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
    challengeId: EmbeddingsPracticeChallengeId,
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

  const invalidate = (challengeId: EmbeddingsPracticeChallengeId) => {
    setAttempts((current) => {
      if (!current[challengeId]) return current;
      const next = { ...current };
      delete next[challengeId];
      return next;
    });
  };

  const runReproduce = () => {
    if (!lookupPrediction || !lookupPolicy) return;
    const expectedVisible = lookupEmbeddings(lookupVisibleFixture.ids);
    const expectedSecond = lookupEmbeddings(lookupSecondFixture.ids);
    const visible = runAddressedLookup(lookupVisibleFixture, lookupPolicy);
    const second = runAddressedLookup(lookupSecondFixture, lookupPolicy);
    updateAttempt("reproduce-addressed-lookup", [
      {
        id: "lookup-shape",
        retryControls: ["prediction"],
        label: t(
          "lookup 출력의 shape 예측",
          "Predict the lookup output shape",
        ),
        passed: lookupPrediction === "positions-by-dimension",
        expected: t("token 위치 × D", "token positions × D"),
        actual: {
          "positions-by-dimension": t("token 위치 × D", "token positions × D"),
          "vocabulary-by-dimension": "V × D",
          "single-vector": t("문장당 vector 하나", "one vector per sentence"),
        }[lookupPrediction],
        explanation: t(
          "각 ID는 vocab 전체가 아니라 E의 row 하나를 읽으므로 T개 위치는 [T,D]가 됩니다.",
          "Each ID reads one row of E rather than the whole vocabulary, so T positions produce [T,D].",
        ),
      },
      {
        id: "visible-lookup",
        retryControls: ["rule"],
        label: t("공개 IDs [9,10]", "Visible IDs [9,10]"),
        passed:
          lookupPolicy === "direct-row"
          && rowsEqual(visible.rows, expectedVisible),
        expected: rowsText(expectedVisible),
        actual: `${idsText(visible.shape)} · ${rowsText(visible.rows)}`,
        explanation: t(
          "ID는 표에서 읽을 행 번호입니다. 입력의 맨 앞 번호부터 같은 번호의 행을 복사하세요. 같은 번호가 또 나오면 같은 행을 한 번 더 씁니다.",
          "An ID is a row number. Copy the matching row for each input in order. If the same ID appears again, copy that row again.",
        ),
      },
      {
        id: "second-lookup",
        retryControls: ["rule"],
        label: t("두 번째 IDs [4,7,8]", "Second IDs [4,7,8]"),
        passed:
          lookupPolicy === "direct-row"
          && rowsEqual(second.rows, expectedSecond),
        expected: rowsText(expectedSecond),
        actual: `${idsText(second.shape)} · ${rowsText(second.rows)}`,
        explanation: t(
          "sequence 길이와 ID가 모두 바뀌어도 같은 direct-row 규칙이 세 위치에 적용됩니다.",
          "The same direct-row rule applies to three positions when both sequence length and IDs change.",
        ),
      },
    ]);
  };

  const runDiagnose = () => {
    if (!scatterPrediction || !scatterPolicy) return;
    const expectedVisible = aggregateOccurrenceGradients(
      scatterVisibleFixture,
      "sum-occurrences",
    );
    const expectedSecond = aggregateOccurrenceGradients(
      scatterSecondFixture,
      "sum-occurrences",
    );
    const visible = aggregateOccurrenceGradients(
      scatterVisibleFixture,
      scatterPolicy,
    );
    const second = aggregateOccurrenceGradients(
      scatterSecondFixture,
      scatterPolicy,
    );
    updateAttempt("diagnose-scatter-cancellation", [
      {
        id: "scatter-prediction",
        retryControls: ["prediction"],
        label: t(
          "반복된 두 행의 합친 gradient 예측",
          "Predict the net gradient of both repeated rows",
        ),
        passed: scatterPrediction === "partial-then-zero",
        expected: t(
          "첫 row는 부분 상쇄 · 둘째 row는 0",
          "first row partially cancels · second row is zero",
        ),
        actual: {
          "partial-then-zero": t(
            "부분 상쇄 · 완전 상쇄",
            "partial cancellation · full cancellation",
          ),
          "both-double": t("둘 다 첫 기여의 2배", "both double the first contribution"),
          "last-only": t("둘 다 마지막 기여만", "both keep only the final contribution"),
        }[scatterPrediction],
        explanation: t(
          "반복 횟수만으로 방향을 알 수 없습니다. occurrence별 vector를 더한 뒤에야 net gradient를 판단합니다.",
          "A repeat count does not determine direction. Net gradient is known only after adding every occurrence vector.",
        ),
      },
      {
        id: "visible-scatter",
        retryControls: ["rule"],
        label: t("공개 row 7 · 두 기여", "Visible row 7 · two contributions"),
        passed:
          scatterPolicy === "sum-occurrences"
          && rowsEqual([visible.repeatedGradient], [expectedVisible.repeatedGradient]),
        expected:
          `${expectedVisible.repeatedContributionCount} paths → ${vectorText(expectedVisible.repeatedGradient)}`,
        actual:
          `${visible.repeatedContributionCount} paths → ${vectorText(visible.repeatedGradient)}`,
        explanation: t(
          "같은 행으로 돌아온 두 기여를 한 칸씩 더하세요. 첫 칸은 0.3−0.1=0.2, 둘째 칸은 −0.1+0.2=0.1입니다.",
          "Add the two contributions to the same row, one cell at a time. The first gives 0.3−0.1=0.2 and the second gives −0.1+0.2=0.1.",
        ),
      },
      {
        id: "second-scatter",
        retryControls: ["rule"],
        label: t("두 번째 row 4 · 두 기여", "Second row 4 · two contributions"),
        passed:
          scatterPolicy === "sum-occurrences"
          && rowsEqual([second.repeatedGradient], [expectedSecond.repeatedGradient]),
        expected:
          `${expectedSecond.repeatedContributionCount} paths → ${vectorText(expectedSecond.repeatedGradient)}`,
        actual:
          `${second.repeatedContributionCount} paths → ${vectorText(second.repeatedGradient)}`,
        explanation: t(
          "4번 행은 forward에서 두 번 읽혔지만, 두 기여가 정확히 반대라 상쇄되어 합친 gradient가 [0,0]입니다.",
          "Row 4 was referenced twice in forward, but opposing contributions fully cancel to a net data gradient of [0,0].",
        ),
      },
    ]);
  };

  const runTransfer = () => {
    if (!unknownPrediction || !unknownPolicy) return;
    const expectedVisible = runUnknownTokenPath(
      unknownVisibleFixture,
      "keep-unknown-id",
    );
    const expectedSecond = runUnknownTokenPath(
      unknownSecondFixture,
      "keep-unknown-id",
    );
    const visible = runUnknownTokenPath(unknownVisibleFixture, unknownPolicy);
    const second = runUnknownTokenPath(unknownSecondFixture, unknownPolicy);
    updateAttempt("transfer-unknown-collision", [
      {
        id: "unknown-prediction",
        retryControls: ["prediction"],
        label: t(
          "처음 보는 두 단어가 갈 행 예측",
          "Predict rows for distinct unseen words",
        ),
        passed: unknownPrediction === "shared-unknown-row",
        expected: t("같은 [UNK] row를 위치마다 유지", "keep the same [UNK] row at each position"),
        actual: {
          "shared-unknown-row": t("같은 [UNK] row 공유", "share the same [UNK] row"),
          "separate-unknown-rows": t("철자마다 새 row", "a new row for each spelling"),
          "drop-unknown-words": t("unknown 위치 삭제", "drop unknown positions"),
        }[unknownPrediction],
        explanation: t(
          "whole-word vocab에 없는 철자는 모두 ID 1로 매핑됩니다. 같은 vector라도 두 token 위치는 사라지지 않습니다.",
          "Spellings absent from the whole-word vocabulary all map to ID 1. The two token positions remain even though their vectors match.",
        ),
      },
      {
        id: "visible-unknown",
        retryControls: ["rule"],
        label: t('"river glows" 전이', 'Transfer "river glows"'),
        passed:
          unknownPolicy === "keep-unknown-id"
          && visible.ids.join(",") === expectedVisible.ids.join(",")
          && rowsEqual(visible.rows, expectedVisible.rows),
        expected: `IDs ${idsText(expectedVisible.ids)} · ${rowsText(expectedVisible.rows)}`,
        actual: `IDs ${idsText(visible.ids)} · ${rowsText(visible.rows)}`,
        explanation: t(
          "목록에 없는 두 단어는 모두 ‘모르는 단어’를 뜻하는 [UNK] 번호를 받습니다. 두 자리에서 같은 행을 한 번씩 읽었는지 확인하세요.",
          "Both unfamiliar words get the ID for the unknown token [UNK]. Check that each of the two positions reads that same row.",
        ),
      },
      {
        id: "second-unknown",
        retryControls: ["rule"],
        label: t('"cat comet" 전이', 'Transfer "cat comet"'),
        passed:
          unknownPolicy === "keep-unknown-id"
          && second.ids.join(",") === expectedSecond.ids.join(",")
          && rowsEqual(second.rows, expectedSecond.rows),
        expected: `IDs ${idsText(expectedSecond.ids)} · ${rowsText(expectedSecond.rows)}`,
        actual: `IDs ${idsText(second.ids)} · ${rowsText(second.rows)}`,
        explanation: t(
          "vocab에 있는 cat은 2번 행 그대로이고, 처음 보는 comet만 함께 쓰는 [UNK] 1번 행으로 갑니다.",
          "The known word cat keeps row 2; only the unseen comet maps to the shared [UNK] row 1.",
        ),
      },
    ]);
  };

  const resetCurrent = () => {
    invalidate(activeId);
    if (activeId === "reproduce-addressed-lookup") {
      setLookupPrediction("");
      setLookupPolicy("");
    } else if (activeId === "diagnose-scatter-cancellation") {
      setScatterPrediction("");
      setScatterPolicy("");
    } else {
      setUnknownPrediction("");
      setUnknownPolicy("");
    }
    requestAnimationFrame(() =>
      firstControlRef.current?.querySelector<HTMLElement>("button")?.focus()
    );
  };

  const resetAll = () => {
    setAttempts({});
    setLookupPrediction("");
    setLookupPolicy("");
    setScatterPrediction("");
    setScatterPolicy("");
    setUnknownPrediction("");
    setUnknownPolicy("");
    setActiveId("reproduce-addressed-lookup");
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
      className="embeddings-practice-deck"
      copy={{
        kicker: t(
          "선택 연습 · 독립 수행",
          "OPTIONAL PRACTICE · INDEPENDENT PERFORMANCE",
        ),
        title: t(
          "새 token에서도 lookup과 gradient 경계를 다시 만들 수 있나요?",
          "Can you rebuild lookup and gradients on new tokens?",
        ),
        description: t(
          "필수 embedding 실습과 다른 ID, 반복 gradient, 처음 보는 단어로 재현, 진단, 전이를 해 봅니다. 챕터 완료와는 상관없습니다.",
          "Reproduce, diagnose, and transfer with IDs, per-occurrence gradients, and unseen words that the required embedding lab did not use. This does not affect chapter completion.",
        ),
        challengeNavigation: t(
          "embedding 독립 연습 문제",
          "Embedding independent practice challenges",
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
          "직접 lookup, scatter-add의 상쇄, [UNK] 전이를 모두 마쳤습니다.",
          "You completed the direct-lookup, scatter-add cancellation, and [UNK]-transfer challenges.",
        ),
        incomplete: t(
          "원하는 문제만 풀어도 됩니다. 결과는 각 조작 바로 아래에 나타납니다.",
          "Do the challenges in any order. Results appear right below each set of controls.",
        ),
        resetAll: t(
          "세 문제 모두 초기화",
          "Reset all three challenges",
        ),
        nextIncomplete: t("다음 미완료 문제", "Next incomplete challenge"),
      }}
    >
      {activeId === "reproduce-addressed-lookup" ? (
        <div className="practice-workspace">
          <div
            className="practice-support-code"
            aria-label={t("고정 lookup 예시", "Fixed lookup examples")}
          >
            <span>{t("고정 lookup 예시", "FIXED LOOKUP EXAMPLES")}</span>
            <pre><code>{`rows = learnerLookup(E, ids)

visible: ids=[9,10]
second:  ids=[4,7,8]
E shape: [11,2]`}</code></pre>
            <p>{t(
              "embedding table과 token 순서는 고정됩니다.",
              "The embedding table and token order stay fixed.",
            )}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("직접 채우는 부분", "YOUR PART")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t("lookup 출력의 shape 예측", "Predict the lookup output shape")}
              value={lookupPrediction}
              options={[
                { value: "vocabulary-by-dimension", label: "V × D" },
                { value: "single-vector", label: t("문장당 vector 하나", "one vector per sentence") },
                { value: "positions-by-dimension", label: t("token 위치 × D", "token positions × D") },
              ]}
              onChange={(value) => {
                setLookupPrediction(value);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learnerLookup"
              value={lookupPolicy}
              options={[
                { value: "first-row-for-all", label: "rows[t] = E[ids[0]]" },
                { value: "direct-row", label: "rows[t] = E[ids[t]]" },
                { value: "mean-then-repeat", label: "rows[t] = mean(E[ids])" },
              ]}
              onChange={(value) => {
                setLookupPolicy(value);
                invalidate(activeId);
              }}
            />
          </div>
          <div className="practice-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={!lookupPrediction || !lookupPolicy}
              onClick={runReproduce}
            >
              {t("두 lookup 예시 실행", "Run both lookup examples")}
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={resetCurrent}
            >
              {t("현재 문제 초기화", "Reset current challenge")}
            </button>
          </div>
          <PracticeResultChecks
            attempt={attempts[activeId]}
            labels={resultLabels}
          />
        </div>
      ) : activeId === "diagnose-scatter-cancellation" ? (
        <div className="practice-workspace">
          <div
            className="practice-support-code"
            aria-label={t("위치마다 고정된 gradient", "Fixed per-occurrence gradients")}
          >
            <span>{t("위치마다 고정된 gradient", "FIXED PER-OCCURRENCE GRADIENTS")}</span>
            <pre><code>{`gradE = learnerScatterAdd(ids, upstream)

visible row 7:
[0.3,-0.1] + [-0.1,0.2]

second row 4:
[0.25,-0.3] + [-0.25,0.3]`}</code></pre>
            <p>{t(
              "weight decay 없이 데이터에서 오는 gradient만 계산합니다.",
              "Only the data gradient is computed; weight decay is excluded.",
            )}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("진단 영역", "DIAGNOSIS REGION")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t(
                "반복된 두 행의 합친 gradient 예측",
                "Predict the net gradient of both repeated rows",
              )}
              value={scatterPrediction}
              options={[
                { value: "both-double", label: t("둘 다 첫 기여의 2배", "both double the first contribution") },
                { value: "partial-then-zero", label: t("부분 상쇄 · 완전 상쇄", "partial cancellation · full cancellation") },
                { value: "last-only", label: t("둘 다 마지막 기여만", "both keep only the final contribution") },
              ]}
              onChange={(value) => {
                setScatterPrediction(value);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learnerScatterAdd"
              value={scatterPolicy}
              options={[
                { value: "sum-occurrences", label: "sum every occurrence" },
                { value: "first-occurrence-only", label: "dedupe then keep first" },
                { value: "overwrite-with-last", label: "overwrite with last" },
              ]}
              onChange={(value) => {
                setScatterPolicy(value);
                invalidate(activeId);
              }}
            />
          </div>
          <div className="practice-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={!scatterPrediction || !scatterPolicy}
              onClick={runDiagnose}
            >
              {t("두 scatter-add 규칙 확인", "Run both scatter-add rules")}
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={resetCurrent}
            >
              {t("현재 문제 초기화", "Reset current challenge")}
            </button>
          </div>
          <PracticeResultChecks
            attempt={attempts[activeId]}
            labels={resultLabels}
          />
        </div>
      ) : (
        <div className="practice-workspace">
          <div
            className="practice-support-code"
            aria-label={t("고정 unseen-word 예시", "Fixed unseen-word examples")}
          >
            <span>{t("고정 unseen-word 예시", "FIXED UNSEEN-WORD EXAMPLES")}</span>
            <pre><code>{`pieces = wholeWordTokenizer(text)
ids = learnerUnknownPath(pieces)
rows = E[ids]

visible: "river glows"
second:  "cat comet"`}</code></pre>
            <p>{t(
              "단어 단위 vocab과 [UNK]=1 규칙은 고정입니다.",
              "The whole-word vocabulary and [UNK]=1 rule stay fixed.",
            )}</p>
          </div>
          <div className="practice-learner-controls" ref={firstControlRef}>
            <strong>{t("전이 영역", "TRANSFER REGION")}</strong>
            <PracticeChoice
              controlId="prediction"
              label={t(
                "처음 보는 두 단어가 갈 행 예측",
                "Predict rows for distinct unseen words",
              )}
              value={unknownPrediction}
              options={[
                { value: "shared-unknown-row", label: t("같은 [UNK] row 공유", "share the same [UNK] row") },
                { value: "separate-unknown-rows", label: t("철자마다 새 row", "a new row for each spelling") },
                { value: "drop-unknown-words", label: t("unknown 위치 삭제", "drop unknown positions") },
              ]}
              onChange={(value) => {
                setUnknownPrediction(value);
                invalidate(activeId);
              }}
            />
            <PracticeChoice
              controlId="rule"
              label="learnerUnknownPath"
              value={unknownPolicy}
              options={[
                { value: "invent-spelling-row", label: "invent row from spelling" },
                { value: "drop-unknown-id", label: "drop every [UNK] ID" },
                { value: "keep-unknown-id", label: "tokenize → keep [UNK] ID → E[id]" },
              ]}
              onChange={(value) => {
                setUnknownPolicy(value);
                invalidate(activeId);
              }}
            />
          </div>
          <div className="practice-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={!unknownPrediction || !unknownPolicy}
              onClick={runTransfer}
            >
              {t("두 unseen-word 전이 실행", "Run both unseen-word transfers")}
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={resetCurrent}
            >
              {t("현재 문제 초기화", "Reset current challenge")}
            </button>
          </div>
          <PracticeResultChecks
            attempt={attempts[activeId]}
            labels={resultLabels}
          />
        </div>
      )}
    </PracticeDeck>
  );
}
