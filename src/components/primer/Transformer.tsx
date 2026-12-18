import { useState } from "react";
import { Experiment, Scale, Switch, useText } from "./Experiment";
import { GraphExperiment } from "./Graphs";

function Xor() {
  const t = useText();
  const [pair, setPair] = useState([0, 1]);
  const different = pair[0] !== pair[1];
  return (
    <Experiment
      kind="xor"
      challenge={{
        goal: t("왼쪽만 켜서 불 밝히기", "Light it using only the left switch"),
        reached: pair[0] === 1 && pair[1] === 0,
        show: () => setPair([1, 0]),
        reset: () => setPair([0, 1]),
      }}
      question={t("스위치 두 개로 불을 켜려면?", "When does the light turn on?")}
      action={t(
        "A와 B를 켜고 끄세요. 네 가지 조합 중 결과가 1인 칸을 찾아보세요.",
        "Flip A and B. Find the settings that give 1.",
      )}
      controls={pair.map((n, i) => (
        <Switch
          key={i === 0 ? "A" : "B"}
          active={Boolean(n)}
          onChange={(on) => setPair(i === 0 ? [+on, pair[1]] : [pair[0], +on])}
        >
          {i === 0 ? "A" : "B"} = {n}
        </Switch>
      ))}
      result={`XOR(${pair.join(", ")}) = ${+different}`}
      explanation={
        different
          ? t(
              "한쪽만 켜져서 결과가 1이에요. 불이 켜지는 두 칸은 대각선에 있어요.",
              "Only one input is on. The two combinations that give 1 are diagonally opposite.",
            )
          : t(
              "두 입력이 같아서 결과가 0이에요. 한쪽만 바꿔 보세요.",
              "The inputs match, giving 0. Flip just one of them.",
            )
      }
    >
      <div className="primer-xor">
        {[
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ].map(([a, b]) => (
          <button
            key={a * 2 + b}
            type="button"
            aria-pressed={a === pair[0] && b === pair[1]}
            onClick={() => setPair([a, b])}
          >
            <i data-on={a !== b} />
            <span>
              A {a} · B {b}
            </span>
            <b>{a ^ b}</b>
          </button>
        ))}
      </div>
    </Experiment>
  );
}

function Batches() {
  const t = useText();
  const [size, setSize] = useState(2);
  const samples = [1, 2, 3, 4, 5, 6, 7];
  const count = Math.ceil(samples.length / size);
  const tail = samples.length % size;
  return (
    <Experiment
      kind="batch"
      challenge={{
        goal: t("일곱 장을 세 묶음으로 나누기", "Split seven cards into three batches"),
        reached: count === 3,
        show: () => setSize(3),
        reset: () => setSize(2),
      }}
      question={t("일곱 장을 몇 묶음으로 나눌까요?", "How many batches make a pass?")}
      action={t(
        "한 번에 몇 장씩 읽을지 정해 보세요. 마지막 묶음이 작아도 학습에 써요.",
        "Change how many samples you read together. Even a partial batch counts.",
      )}
      controls={<Scale label={t("묶음 크기", "Batch size")} min={1} max={7} value={size} onChange={setSize} />}
      result={t(`한 바퀴에 ${count}번 갱신`, `${count} update${count === 1 ? "" : "s"} per pass`)}
      explanation={
        tail
          ? t(
              `${size}장씩 ${count - 1}묶음을 만들고 남은 ${tail}장도 한 묶음으로 세요. 한 묶음마다 모델을 한 번 고쳐요.`,
              `${count - 1} full batches plus ${tail} leftover samples in a final batch. Update once per batch.`,
            )
          : t(
              "남은 장이 없어요. 한 묶음씩 읽을 때마다 모델을 한 번 고쳐요.",
              "Nothing left over. The model updates once per batch.",
            )
      }
    >
      <div className="primer-batches">
        {samples
          .filter((n) => (n - 1) % size === 0)
          .map((n) => (
            <div key={n} data-tail={n + size - 1 > 7}>
              {samples.slice(n - 1, n - 1 + size).map((number) => (
                <b key={number}>{number}</b>
              ))}
            </div>
          ))}
      </div>
    </Experiment>
  );
}

function Lookup() {
  const t = useText();
  const [id, setId] = useState(0);
  const words = ["cat", "sat", "dog"];
  const rows = [
    [2, 1],
    [0, 3],
    [1, 4],
  ];
  return (
    <Experiment
      kind="lookup"
      challenge={{
        goal: t("[1, 4]를 꺼내는 단어 찾기", "Find the word that returns [1, 4]"),
        reached: id === 2,
        show: () => setId(2),
        reset: () => setId(0),
      }}
      question={t("단어가 숫자로 바뀌는 순간", "How does a word become numbers?")}
      action={t(
        "단어를 누르세요. 같은 번호가 붙은 줄에서 숫자 두 개를 꺼냅니다.",
        "Pick a word. Read the two numbers from the row with the same ID.",
      )}
      result={`${words[id]} → [${rows[id].join(", ")}]`}
      explanation={t(
        `번호는 0부터 세요. ${words[id]}의 번호 ${id}는 표의 ${id + 1}번째 줄을 가리켜요.`,
        `IDs start at zero. ID ${id} for “${words[id]}” points to row ${id + 1}.`,
      )}
    >
      <div className="primer-lookup">
        <div>
          <span>{t("단어", "Word")}</span>
          <span>{t("번호", "ID")}</span>
          <span>{t("벡터", "Vector")}</span>
        </div>
        {words.map((word, i) => (
          <button key={word} type="button" aria-pressed={id === i} onClick={() => setId(i)}>
            <strong>{word}</strong>
            <span>{i}</span>
            <span>
              {rows[i].map((n) => (
                <b key={n}>{n}</b>
              ))}
            </span>
          </button>
        ))}
      </div>
    </Experiment>
  );
}

function Order() {
  const t = useText();
  const [reverse, setReverse] = useState(false);
  const [a, b] = reverse ? [4, 2] : [2, 4];
  return (
    <Experiment
      kind="sequence"
      challenge={{
        goal: t("두 수로 결과 4 만들기", "Make the result 4"),
        reached: reverse,
        show: () => setReverse(true),
        reset: () => setReverse(false),
      }}
      question={t("같은 두 수를 거꾸로 읽으면?", "What if we reverse the order?")}
      action={t(
        "앞의 수는 절반만 기억하고 뒤의 수는 그대로 더해요. 순서를 뒤집어 보세요.",
        "Keep half the first number, then add the second. Try reversing them.",
      )}
      controls={
        <button type="button" className="primer-change" onClick={() => setReverse(!reverse)}>
          ⇄ {t("순서 뒤집기", "Reverse order")}
        </button>
      }
      result={`${a} ÷ 2 + ${b} = ${a / 2 + b}`}
      explanation={t(
        `먼저 읽은 ${a}에서 ${a / 2}만 남아요. 나중에 읽은 ${b}가 결과에 그대로 들어가요.`,
        `Only ${a / 2} of the first number remains. The later ${b} contributes in full.`,
      )}
    >
      <div className="primer-order">
        <div>
          <span>{t("먼저", "First")}</span>
          <strong>{a}</strong>
          <small>÷ 2</small>
          <b>{a / 2}</b>
        </div>
        <span>+</span>
        <div>
          <span>{t("나중", "Last")}</span>
          <strong>{b}</strong>
          <small>× 1</small>
          <b>{b}</b>
        </div>
        <span>=</span>
        <strong>{a / 2 + b}</strong>
      </div>
    </Experiment>
  );
}

function Weights({ attention }: { attention: boolean }) {
  const t = useText();
  const [second, setSecond] = useState(false);
  const first = attention ? (second ? 20 : 80) : second ? 10 : 60;
  const words = attention ? ["Mina", "Seoul"] : ["cat", "sat"];
  const options = attention ? [t("누가?", "Who?"), t("어디로?", "Where?")] : ["the", "the cat"];
  return (
    <Experiment
      kind={attention ? "scores" : "tokens"}
      challenge={{
        goal: attention ? t("Seoul에 80% 모으기", "Give Seoul 80%") : t("sat의 확률을 90%로 높이기", "Raise the probability of sat to 90%"),
        reached: second,
        show: () => setSecond(true),
        reset: () => setSecond(false),
      }}
      question={
        attention
          ? t("질문이 바뀌면 어디를 볼까요?", "Which word matters for this question?")
          : t("다음에 올 단어는?", "Which word comes next?")
      }
      action={
        attention
          ? t(
              "질문을 바꿔 보세요. 두 단어 중 어느 쪽을 더 참고하는지 막대 길이로 나타냈어요.",
              "Switch questions. A longer bar means more attention goes to that word.",
            )
          : t(
              "문장을 한 단어 더 보여 주세요. 다음 단어의 예상 확률이 어떻게 달라지나요?",
              "Give the model one more word. How do its next-word probabilities change?",
            )
      }
      controls={
        <div className="primer-options">
          {options.map((option, i) => (
            <button
              type="button"
              key={option}
              aria-pressed={second === (i === 1)}
              onClick={() => setSecond(i === 1)}
            >
              {option}
            </button>
          ))}
        </div>
      }
      result={`${words[+second]} · ${Math.max(first, 100 - first)}%`}
      explanation={
        attention
          ? t(
              `이 예시에서는 ${second ? "장소를 물어 Seoul" : "사람을 물어 Mina"}에 가중치의 80%가 모여요.`,
              `In this example the ${second ? "place" : "person"} query gives ${words[+second]} 80% of the weight.`,
            )
          : t(
              "두 후보만 둔 예시예요. 앞에서 읽은 단어에 따라 더 그럴듯한 후보가 바뀌어요.",
              "In this two-candidate example the context changes which word is more likely.",
            )
      }
    >
      <div className="primer-bars">
        <strong>
          {attention ? (
            <>
              <mark data-on={!second}>Mina</mark> went to <mark data-on={second}>Seoul</mark>.
            </>
          ) : (
            <>
              {second ? "the cat" : "the"} <mark data-on="true">?</mark>
            </>
          )}
        </strong>
        {words.map((word, i) => (
          <div key={word}>
            <span>{word}</span>
            <i>
              <i style={{ width: (i ? 100 - first : first) + "%" }} />
            </i>
            <b>{i ? 100 - first : first}%</b>
          </div>
        ))}
      </div>
    </Experiment>
  );
}

function Mask() {
  const t = useText();
  const [causal, setCausal] = useState(true);
  const [row, setRow] = useState(1);
  const words = ["the", "cat", "sat"];
  const available = causal ? row + 1 : 3;
  return (
    <Experiment
      kind="mask"
      challenge={{
        goal: t("cat에서 sat도 볼 수 있게 하기", "Let cat see sat"),
        reached: row === 1 && !causal,
        show: () => { setRow(1); setCausal(false); },
        reset: () => { setRow(1); setCausal(true); },
      }}
      question={t("지금 읽는 단어는 어디까지 볼 수 있을까요?", "How far can a word see?")}
      action={t(
        "행을 고른 뒤 미래 가리기를 켜고 꺼 보세요. 점이 찍힌 칸만 참고할 수 있어요.",
        "Choose a row, then toggle the mask. Only the dots can be read.",
      )}
      controls={
        <Switch active={causal} onChange={setCausal}>
          {t("미래 가리기", "Hide future words")}
        </Switch>
      }
      result={`${words[row]} → ${words.slice(0, available).join(" · ")}`}
      explanation={
        causal
          ? t(
              `자기 자신까지 ${available}개를 볼 수 있어요. 뒤에 오는 단어는 가중치가 0이에요.`,
              `This row sees ${available} word(s), including itself. Later words have zero weight.`,
            )
          : t(
              "가리기를 끄면 어느 행에서나 세 단어 모두 참고할 수 있어요.",
              "Each row can now use all three words.",
            )
      }
    >
      <div className="primer-mask">
        <div>
          <span />
          {words.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        {words.map((word, i) => (
          <button key={word} type="button" aria-label={word} aria-pressed={i === row} onClick={() => setRow(i)}>
            <span>{word}</span>
            {words.map((w, j) => (
              <b key={w} data-blocked={causal && j > i}>
                {causal && j > i ? "×" : "●"}
              </b>
            ))}
          </button>
        ))}
      </div>
    </Experiment>
  );
}

function Residual() {
  const t = useText();
  const [skip, setSkip] = useState(false);
  const [delta, setDelta] = useState(1);
  return (
    <Experiment
      kind="skip"
      challenge={{
        goal: t("원래 입력 3을 더해 4 만들기", "Add the original 3 to get 4"),
        reached: skip && delta === 1,
        show: () => { setSkip(true); setDelta(1); },
        reset: () => { setSkip(false); setDelta(1); },
      }}
      question={t("변환한 값에 입력을 더한다면?", "What does a shortcut add?")}
      action={t(
        "변화량을 바꾸고 잔차 연결을 켜 보세요. 입력 3이 지름길로도 전달돼요.",
        "Change the branch output, then turn on the shortcut to add the input 3.",
      )}
      controls={
        <>
          <Scale label={t("변화량", "Change")} min={-2} max={2} value={delta} onChange={setDelta} />
          <Switch active={skip} onChange={setSkip}>
            {t("잔차 연결", "Residual connection")}
          </Switch>
        </>
      }
      result={skip ? `3 + (${delta}) = ${3 + delta}` : `F(3) = ${delta}`}
      explanation={
        skip
          ? t(
              "원래 입력을 더하므로 변화량이 0일 때도 3이 남아요.",
              "The original 3 survives even when the change is zero.",
            )
          : t("지금은 가운데 변환을 거친 값만 출력해요.", "Only the transformed value reaches the output.")
      }
    >
      <svg className="primer-skip" viewBox="0 0 320 150" aria-hidden="true">
        <path
          d="M36 99V28H280V99"
          fill="none"
          stroke={skip ? "#008568" : "#a6a9b7"}
          strokeWidth="3"
          strokeDasharray={skip ? undefined : "5 7"}
        />
        <text x="160" y="18" fill="#0b725d">
          {skip ? "+ 3" : t("연결 꺼짐", "Off")}
        </text>
        <path d="M36 100H280" stroke="#5545bc" strokeWidth="3" />
        {["3", `F(3) = ${delta}`, String(skip ? 3 + delta : delta)].map((n, i) => (
          <g key={["input", "branch", "out"][i]} transform={`translate(${[36, 160, 280][i]} 100)`}>
            <rect
              x={i === 1 ? -55 : -27}
              y="-24"
              width={i === 1 ? 110 : 54}
              height="48"
              rx="12"
              fill={i === 2 ? "#5140ba" : "#e2dffc"}
            />
            <text y="6" fill={i === 2 ? "white" : "#37317d"}>
              {n}
            </text>
          </g>
        ))}
      </svg>
    </Experiment>
  );
}

export function TransformerExperiment({ slug }: { slug: string }) {
  switch (slug) {
    case "vectors":
    case "optimization":
      return <GraphExperiment vector={slug === "vectors"} />;
    case "neural-networks":
      return <Xor />;
    case "training":
      return <Batches />;
    case "embeddings":
      return <Lookup />;
    case "sequences":
      return <Order />;
    case "attention":
    case "mini-transformer":
      return <Weights attention={slug === "attention"} />;
    case "self-attention":
      return <Mask />;
    case "transformer-block":
      return <Residual />;
    default:
      return null;
  }
}
