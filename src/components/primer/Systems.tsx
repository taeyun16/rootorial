import { Balancer, Permissions, ReceiveQueue } from "./SystemControls";
import { useState } from "react";
import { chapterExamples, type ChapterExample } from "../../data/chapterExamples";
import { Experiment, Scale, Switch, useText } from "./Experiment";

const icons = {
  shell: "M2 4h20v16H2z M6 8l4 4-4 4m7 0h5",
  folder: "M2 5h8l3 3h9v12H2z M2 11h20",
  file: "M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6m-6 4h4",
  chip: "M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3",
  server: "M2 3h20v7H2z M2 14h20v7H2z M6 6h1m-1 11h1m6-11h5m-5 11h5",
  route: "M2 8h19l-4-4m5 12H3l4 4",
  lock: "M4 10h16v11H4z M7 10V7a5 5 0 0 1 10 0v3 M12 14v3",
  db: "M3 6a9 4 0 1 0 18 0 9 4 0 1 0-18 0v12a9 4 0 0 0 18 0V6 M3 12a9 4 0 0 0 18 0",
  app: "M2 4h20v16H2z M2 9h20M6 6.5h1 M10 6.5h1",
};

function Journey({ example }: { example: ChapterExample }) {
  const t = useText();
  const [choice, setChoice] = useState(0);
  const [step, setStep] = useState<number | null>(null);
  const view = example.views[choice];
  const end = view.stop ?? 2;
  const at = step ?? end;
  const finished = at === end;
  const blocked = view.stop === at;
  const text = (value: readonly [string, string]) => t(...value);
  return (
    <Experiment
      kind="journey"
      challenge={{
        goal: text(example.goal),
        reached: choice === 1 && finished,
        show: () => { setChoice(1); setStep(null); },
        reset: () => { setChoice(0); setStep(null); },
      }}
      question={text(example.question)}
      action={text(example.action)}
      controls={
        <div className="primer-options">
          {example.views.map((v, i) => (
            <button
              key={v.option[1]}
              type="button"
              aria-pressed={choice === i}
              onClick={() => {
                setChoice(i);
                setStep(null);
              }}
            >
              {text(v.option)}
            </button>
          ))}
        </div>
      }
      result={finished ? view.result : view.path[at]}
      explanation={finished ? text(view.note) : text(example.steps[at === 0 ? 0 : 1])}
    >
      <div className="primer-journey">
        <div className="primer-nodes">
          {example.diagram.map((icon, i) => {
            const state = i > at ? "pending" : i === view.stop ? "blocked" : i === at ? "active" : "passed";
            return (
              <button
                type="button"
                key={example.labels[i][1]}
                data-phase={state}
                aria-pressed={at === i}
                disabled={i > end}
                onClick={() => setStep(i)}
              >
                <span>{text(example.labels[i])}</span>
                <i>
                  <svg
                    width="32"
                    height="32"
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  >
                    <path d={icons[icon]} />
                  </svg>
                  {state === "blocked" && <b>×</b>}
                </i>
                <strong>{i > at ? t("대기", "Waiting") : view.path[i]}</strong>
              </button>
            );
          })}
        </div>
        <div className="primer-follow">
          <span data-blocked={blocked}>
            {blocked
              ? t("여기서 멈춤", "Stopped here")
              : finished
                ? t("도착", "Reached")
                : t(`${at + 1}단계`, `Step ${at + 1}`)}
          </span>
          <button type="button" onClick={() => setStep(finished ? 0 : at + 1)}>
            {finished ? t("처음부터 따라가기", "Trace from start") : t("다음 단계", "Next step")} →
          </button>
        </div>
      </div>
    </Experiment>
  );
}

function Memory() {
  const t = useText();
  const [write, setWrite] = useState(false);
  const [byte, setByte] = useState(24);
  const hex = (n: number) => "0x" + n.toString(16).padStart(3, "0");
  return (
    <Experiment
      kind="memory"
      challenge={{
        goal: t("자식만 새 메모리 칸 F12에 쓰기", "Let only the child write to F12"),
        reached: write,
        show: () => setWrite(true),
        reset: () => { setWrite(false); setByte(24); },
      }}
      question={t("처음 쓸 때 무엇이 복사될까요?", "What changes on the first write?")}
      action={t(
        "부모와 자식이 같은 메모리를 읽고 있어요. 자식이 값을 쓰게 해 보세요.",
        "Parent and child read the same memory. Let the child write to it.",
      )}
      controls={
        <>
          <Switch active={write} onChange={setWrite}>
            {t("자식이 쓰기", "Child writes")}
          </Switch>
          <Scale
            label={t("페이지 안의 위치", "Offset")}
            min={0}
            max={4095}
            value={byte}
            onChange={setByte}
            format={hex}
          />
        </>
      }
      result={hex(0x4000 + byte) + " → " + hex((write ? 0xc000 : 0x7000) + byte)}
      explanation={
        write
          ? t(
              "자식은 복사본 F12를 쓰고 부모는 F7을 계속 읽어요. 주소 끝 세 자리는 같아요.",
              "The child writes to copy F12. The parent keeps F7. The last three hex digits stay the same.",
            )
          : t(
              "두 프로세스 모두 물리 메모리의 같은 칸 F7을 읽어요. 한 페이지는 4 KiB예요.",
              "Both processes read frame F7. Each page is 4 KiB.",
            )
      }
    >
      <div className="primer-memory" data-copy={write}>
        <span>{t("부모", "Parent")}</span>
        <span>{t("자식", "Child")}</span>
        <svg aria-hidden="true" viewBox="0 0 300 74">
          <path d="M75 0V73" stroke="#1c8b73" strokeWidth="3" />
          <path
            d={write ? "M225 0V73" : "M225 0V16Q225 35 206 35H106Q87 35 87 54V73"}
            stroke="#644ee9"
            fill="none"
            strokeWidth="3"
          />
        </svg>
        <b>F7</b>
        <b>{write ? "F12" : t("빈 칸", "Free")}</b>
      </div>
    </Experiment>
  );
}

function Segment() {
  const t = useText();
  const [limit, setLimit] = useState(1000);
  const count = Math.ceil(2000 / limit);
  const parts = Array.from({ length: count }, (_, i) => ({
    start: i * limit,
    length: Math.min(limit, 2000 - i * limit),
  }));
  return (
    <Experiment
      kind="segments"
      challenge={{
        goal: t("2,000바이트를 세 조각으로 나누기", "Split 2,000 bytes into three segments"),
        reached: count === 3,
        show: () => setLimit(700),
        reset: () => setLimit(1000),
      }}
      question={t("2,000바이트를 몇 조각으로 보낼까요?", "How many segments for 2,000 bytes?")}
      action={t(
        "한 조각에 넣을 수 있는 최대 데이터 양을 줄여 보세요.",
        "Lower the maximum amount of data in one TCP segment.",
      )}
      controls={
        <Scale
          label={t("최대 크기", "Max payload")}
          min={500}
          max={1400}
          value={limit}
          step={100}
          onChange={setLimit}
          format={(n) => n + " B"}
        />
      }
      result={t(`총 ${count}조각`, `${count} segments`)}
      explanation={t(
        "앞에서부터 가득 채워요. 모든 조각의 데이터를 더하면 여전히 2,000바이트예요.",
        "Fill each segment in order. The payloads still add up to 2,000 bytes.",
      )}
    >
      <div className="primer-parts">
        <span>2,000 B</span>
        <div>
          {parts.map((part) => (
            <i key={part.start} style={{ flex: part.length }} />
          ))}
        </div>
        <strong>{parts.map((p) => p.length).join(" + ")}</strong>
      </div>
    </Experiment>
  );
}

function Availability() {
  const t = useText();
  const [zones, setZones] = useState(["A", "A", "A"]);
  const [failed, setFailed] = useState(false);
  const count = zones.filter((zone) => !failed || zone === "B").length;
  return (
    <Experiment
      kind="zones"
      challenge={{
        goal: t("A 구역이 멈춰도 두 대 유지하기", "Keep two servers running when zone A fails"),
        reached: failed && count === 2,
        show: () => { setZones(["A", "B", "B"]); setFailed(true); },
        reset: () => { setZones(["A", "A", "A"]); setFailed(false); },
      }}
      question={t("한 구역이 멈춰도 서버가 남을까요?", "Can any server survive a zone failure?")}
      action={t(
        "서버를 누르면 다른 구역으로 옮겨요. 몇 대를 옮긴 뒤 A 구역의 전원을 꺼 보세요.",
        "Select a server to move it to the other zone. Then turn off zone A.",
      )}
      controls={
        <Switch active={failed} onChange={setFailed}>
          {t("A 구역 전원 끄기", "Power off zone A")}
        </Switch>
      }
      result={t(`${count} / 3대 작동 중`, `${count} / 3 running`)}
      explanation={
        failed
          ? t(
              `A에 있던 ${3 - count}대가 멈췄어요. 서버가 살아 있어도 공통으로 쓰는 장치가 멀쩡한지 확인해야 해요.`,
              `${3 - count} in A stopped. Surviving servers still need their shared dependencies.`,
            )
          : t(
              "같은 구역에 있는 서버는 전원을 함께 써요. 구역이 멈추면 모두 꺼져요.",
              "Servers in one zone share power. A zone failure takes them down together.",
            )
      }
    >
      <div className="primer-zones">
        {["A", "B"].map((zone) => (
          <span key={zone} data-off={zone === "A" && failed}>
            {zone} · {zone === "A" && failed ? t("꺼짐", "Off") : t("켜짐", "On")}
          </span>
        ))}
        {zones.map((zone, i) => (
          <button
            key={["one", "two", "three"][i]}
            type="button"
            data-off={zone === "A" && failed}
            style={{ gridColumn: zone === "A" ? 1 : 2, gridRow: i + 2 }}
            aria-label={t(
              `서버 ${i + 1}, ${zone} 구역. 다른 구역으로 이동`,
              `Server ${i + 1} in ${zone}. Move to other zone`,
            )}
            onClick={() => setZones(zones.map((z, j) => (j !== i ? z : z === "A" ? "B" : "A")))}
          >
            {zone === "B" ? "← " : ""}
            {t("서버", "Server")} {i + 1}
            {zone === "A" ? " →" : ""}
          </button>
        ))}
      </div>
    </Experiment>
  );
}

function Capacity() {
  const t = useText();
  const [rate, setRate] = useState(120);
  const [queue, setQueue] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const next = Math.max(0, queue + rate - 100);
  return (
    <Experiment
      kind="queue"
      challenge={{
        goal: t("한 번 진행한 뒤 다음 대기를 0건으로 줄이기", "Advance time and get the next queue down to zero"),
        reached: elapsed > 0 && next === 0 && rate < 100,
        show: () => { setQueue(20); setElapsed(1); setRate(80); },
        reset: () => { setQueue(0); setElapsed(0); setRate(120); },
      }}
      question={t("기다리는 요청을 줄이려면?", "How can you drain the queue?")}
      action={t(
        "서버는 초당 100건을 처리해요. 1초씩 보내다가 유입량을 100 아래로 낮춰 보세요.",
        "The server handles 100 per second. Advance time, then lower arrivals below 100.",
      )}
      controls={
        <>
          <Scale
            label={t("초당 요청", "Arrivals/s")}
            min={50}
            max={150}
            step={10}
            value={rate}
            onChange={setRate}
          />
          <button
            type="button"
            className="primer-change"
            onClick={() => {
              setElapsed(elapsed + 1);
              setQueue(next);
            }}
          >
            {t("1초 진행", "Advance 1 s")} →
          </button>
          <button
            type="button"
            className="primer-reset"
            disabled={!elapsed}
            onClick={() => {
              setQueue(0);
              setElapsed(0);
              setRate(120);
            }}
          >
            {t("처음으로", "Reset")}
          </button>
        </>
      }
      result={t(`다음 1초 뒤 ${next}건 대기`, `${next} queued after 1 s`)}
      explanation={t(
        `이미 기다리는 ${queue}건에 새로 ${rate}건이 들어와요. 그중 ${Math.min(queue + rate, 100)}건을 처리할 수 있어요.`,
        `${rate} new requests join ${queue} waiting. The server can handle ${Math.min(queue + rate, 100)} of them.`,
      )}
    >
      <div className="primer-bars">
        <strong>{t(`${elapsed}초 경과`, `${elapsed} s elapsed`)}</strong>
        {[queue, next].map((n, i) => (
          <div key={i ? "next" : "now"}>
            <span>{i ? t("1초 뒤", "Next") : t("현재", "Now")}</span>
            <i>
              <i style={{ width: (100 * n) / Math.max(queue, next, 100) + "%" }} />
            </i>
            <b>{n}</b>
          </div>
        ))}
      </div>
    </Experiment>
  );
}

export function SystemExperiment({ slug }: { slug: string }) {
  switch (slug) {
    case "service-discovery-and-load-balancing":
      return <Balancer />;
    case "sockets-ports-and-tcp":
      return <ReceiveQueue />;
    case "users-and-permissions":
      return <Permissions />;
    case "memory-and-virtual-addresses":
      return <Memory />;
    case "networking-from-a-packet":
      return <Segment />;
    case "availability-and-failure-domains":
      return <Availability />;
    case "network-observability-and-capacity":
      return <Capacity />;
    default:
      return chapterExamples[slug] ? <Journey example={chapterExamples[slug]} /> : null;
  }
}
