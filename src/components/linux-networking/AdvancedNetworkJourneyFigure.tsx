import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { useEffect, useId, useState } from "react";
import type { AdvancedChapterConfig } from "../../features/linux-networking/advanced-networking";
import { ChapterContractVisualization } from "../../features/chapters/visualization-registry";
import { canExecuteSequentialPhase, hasMasteredSequentialEvidence } from "../../features/chapters/sequential-execution";
import { useLocale } from "../../features/localization/localization";
import { ExecutableFigure } from "../interactive/ExecutableFigure";
import { DirectChoiceGroup } from "../interactive/DirectChoiceGroup";
import "./advanced-networking.css";

export function AdvancedNetworkJourneyFigure({ config, onMasteryChange }: { config: AdvancedChapterConfig; onMasteryChange?: (mastered: boolean) => void }) {
  const { locale } = useLocale();
  const phases = config.figure.phases;
  const [phaseId, setPhaseId] = useState(phases[0].id);
  const [visited, setVisited] = useState<Set<string>>(() => new Set([phases[0].id]));
  const [prediction, setPrediction] = useState("");
  const phase = phases.find((candidate) => candidate.id === phaseId) ?? phases[0];
  const predictionCopy = {
    "routes-and-packet-paths": {
      question: { ko: "목적지에 맞는 경로를 가장 먼저 결정하는 것은?", en: "What decides the path for a destination first?" },
      correct: "route",
      hint: { ko: "이웃 표와 포트는 경로 표의 후보를 비교할 때 쓰는 값일까요?", en: "Which field distinguishes matching entries in the routing table?" },
      task: {
        prompt: { ko: "03단계에서 선택된 /24 경로의 metric이 90으로 바뀐다면 새로 선택될 경로의 metric은 얼마일까요?", en: "Suppose the winning /24 metric in step 03 changes to 90. What metric would the newly selected route have?" },
        answer: "80",
        hint: { ko: "01단계에서 198.51.100.0/24 두 줄을 찾고 같은 길이끼리 더 작은 값을 고르세요.", en: "Find both 198.51.100.0/24 rows in step 01. Compare the smaller metric at equal prefix length." },
        explanation: { ko: "기존 대체 경로의 80이 새 값 90보다 작습니다.", en: "The other route wins because 80 is lower than 90." },
      },
      options: [
        { value: "neighbor", ko: "이웃 표의 첫 번째 MAC", en: "The first MAC in the neighbor table" },
        { value: "route", ko: "프리픽스가 가장 구체적인 route", en: "The route with the most specific prefix" },
        { value: "port", ko: "목적지 TCP port", en: "The destination TCP port" },
      ],
    },
    "sockets-ports-and-tcp": {
      question: { ko: "application이 byte를 읽었다는 마지막 증거는?", en: "What is the final proof that the application read the bytes?" },
      correct: "recv",
      hint: { ko: "LISTEN은 대기 상태, ACK는 커널 수신을 보여 줍니다. 프로그램이 읽은 양은 어디에 나올까요?", en: "LISTEN shows a waiting socket and ACK shows kernel receipt. Which call reports bytes read by the application?" },
      task: {
        prompt: { ko: "06단계에서 프로그램이 대기 중인 데이터 중 2바이트만 읽었다면 몇 바이트가 남을까요? 새 데이터는 오지 않습니다.", en: "In step 06, suppose the program reads only 2 bytes from the queue. How many bytes remain if none arrive?" },
        answer: "3",
        hint: { ko: "04단계에서 보낸 길이를 찾아 실제로 읽은 양만 빼세요. ACK 번호는 길이와 다릅니다.", en: "Find the length sent in step 04 and subtract the bytes read. The ACK number is a sequence position." },
        explanation: { ko: "5바이트가 대기 중이므로 2바이트를 읽으면 3바이트가 남습니다.", en: "Reading 2 of the 5 queued bytes leaves 3." },
      },
      options: [
        { value: "ack", ko: "peer의 TCP ACK", en: "A TCP ACK from the peer" },
        { value: "listen", ko: "LISTEN socket 존재", en: "A listening socket exists" },
        { value: "recv", ko: "accepted socket의 recv 반환", en: "recv returns on the accepted socket" },
      ],
    },
    "dns-and-service-reachability": {
      question: { ko: "서비스 도달 검증에서 DNS 응답 다음 경계는?", en: "Which boundary follows a DNS answer in service verification?" },
      correct: "connect",
      hint: { ko: "이름을 주소로 바꾼 후 그 주소에서 서비스를 쓸 수 있는지 어떻게 검사할까요?", en: "The name has resolved. How can you test access to the service at that address?" },
      task: {
        prompt: { ko: "03단계에서 다시 조회하지 않고 7초가 지나면 캐시 유효 시간은 몇 초 남을까요?", en: "Seven seconds after step 03, without refreshing the entry, how many seconds of cache life remain?" },
        answer: "11",
        hint: { ko: "02단계의 원래 TTL과 03단계의 남은 시간을 구분하세요.", en: "Use the remaining time in step 03, not the original TTL from step 02." },
        explanation: { ko: "남은 18초에서 7초가 지나면 11초입니다.", en: "The entry had 18 seconds left. After 7 seconds it has 11." },
      },
      options: [
        { value: "healthy", ko: "즉시 application 정상 판단", en: "Immediately declare the application healthy" },
        { value: "connect", ko: "선택된 주소로 route와 TCP connect", en: "Route and TCP connect to the selected address" },
        { value: "arp-name", ko: "hostname 자체의 MAC 조회", en: "Resolve a MAC for the hostname itself" },
      ],
    },
    "diagnose-a-linux-network": {
      question: { ko: "진단 명령을 실행하기 전에 먼저 고정할 것은?", en: "What should be fixed before running diagnostic commands?" },
      correct: "scope",
      hint: { ko: "한 로그나 재시작으로 어느 호스트에서 어떤 요청이 실패했는지 알 수 있을까요?", en: "Can one log line or a restart identify which request failed on which host?" },
      task: {
        prompt: { ko: "03단계에서 연결을 요청한 클라이언트의 출발지 포트는 무엇인가요?", en: "Which source port identifies the client initiating the connection in step 03?" },
        answer: "49152",
        hint: { ko: "첫 SYN에서 > 왼쪽 주소 뒤의 숫자를 확인하세요. 서버가 듣는 포트와 구별하세요.", en: "Look after the address to the left of > in the first SYN. Distinguish it from the server listening port." },
        explanation: { ko: "클라이언트의 49152에서 서버의 8080으로 요청이 나갑니다.", en: "The request goes from client port 49152 to server port 8080." },
      },
      options: [
        { value: "restart", ko: "전체 네트워크 재시작", en: "Restart the whole network" },
        { value: "last-log", ko: "마지막 로그 한 줄", en: "The final log line" },
        { value: "scope", ko: "증상 범위와 관측 위치", en: "Symptom scope and observation point" },
      ],
    },
  } as const;
  const ttlSeconds = (step: typeof phase) => Number.parseInt(step.facts.find(fact => fact.label.en.startsWith("TTL"))?.value ?? "0", 10);
  const predictionSpec = predictionCopy[config.slug];
  const predictionCorrect = prediction === predictionSpec.correct;
  const executedCount = predictionCorrect ? visited.size : 0;
  const [response, setResponse] = useState("");
  const [checked, setChecked] = useState(false);
  const task = predictionSpec.task;
  const executed = hasMasteredSequentialEvidence({
    predictionCorrect,
    visitedCount: visited.size,
    phaseCount: phases.length,
  });
  const mastered = executed && checked && response.trim() === task.answer;
  const markerId = `journey-arrow-${useId().replace(/:/g, "")}`;
  const nodeById = new Map(config.figure.nodes.map((node) => [node.id, node]));

  useEffect(() => onMasteryChange?.(mastered), [mastered, onMasteryChange]);

  function nodeDetail(id: string, detail: string): string {
    if (id === "remote" && phase.routeLookup) return phase.routeLookup.destination;
    if (config.slug === "sockets-ports-and-tcp" && id === "server-app" && !visited.has("accept")) return "listen fd 3";
    if (config.slug === "dns-and-service-reachability") {
      if (id === "endpoint" && !visited.has("dns-answer")) return locale === "ko" ? "DNS 응답 대기" : "Awaiting DNS answer";
      if (id === "service" && !visited.has("response")) return locale === "ko" ? "응답 관찰 전" : "Response not observed";
    }
    return detail;
  }

  function choose(next: string) {
    const nextIndex = phases.findIndex((candidate) => candidate.id === next);
    if (!canExecuteSequentialPhase({ phaseIndex: nextIndex, visitedCount: visited.size, predictionCorrect })) return;
    setPhaseId(next);
    setVisited((current) => new Set([...current, next]));
  }

  function reset() {
    setPhaseId(phases[0].id);
    setVisited(new Set([phases[0].id]));
    setPrediction("");
    setChecked(false);
    setResponse("");
  }

  return (
    <ExecutableFigure
      className={`advanced-network-figure advanced-network-figure-${config.slug}`}
      testId={`${config.slug}-figure`}
      kicker={config.figure.kicker}
      title={config.figure.title[locale]}
      description={config.figure.description[locale]}
      figureAttributes={{ "data-phase": phase.id, "data-mastered": mastered, "data-chapter": config.slug }}
      footer={<span>{mastered ? locale === "ko" ? "실행과 출력 해석을 마쳤습니다." : "Execution and interpretation complete." : `${executedCount} / ${phases.length} ${locale === "ko" ? "상태 실행" : "states executed"}`}</span>}
    >
      <div className="network-figure-prediction" data-result={!prediction ? "pending" : predictionCorrect ? "correct" : "retry"}>
        <DirectChoiceGroup
          label={predictionSpec.question[locale]}
          value={prediction}
          options={predictionSpec.options.map((option) => ({
            value: option.value,
            label: option[locale],
          }))}
          onChange={(value) => {
            if (value !== prediction) {
              setResponse("");
              setChecked(false);
            }
            setPrediction(value);
          }}
          controlId={`${config.slug}-prediction`}
        />
        <p role="status">
          {prediction === ""
            ? locale === "ko" ? "예측을 선택하면 첫 실행 단계가 열립니다." : "Choose a prediction to unlock the first execution step."
            : predictionCorrect
              ? locale === "ko" ? "예측이 맞았습니다. 증거를 순서대로 실행하세요." : "Prediction confirmed. Execute the evidence in order."
              : predictionSpec.hint[locale]}
        </p>
        {predictionCorrect && <div className="network-trace-progress">
          <span>{locale === "ko" ? "관찰한 단계" : "Observed steps"} · {visited.size} / {phases.length}</span>
          <progress value={visited.size} max={phases.length} aria-label={locale === "ko" ? "관찰한 단계" : "Observed steps"} />
        </div>}
      </div>
      <div className="advanced-command-rail" role="toolbar" onKeyDown={(event) => {
        const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled")];
        const index = buttons.indexOf(event.target as HTMLButtonElement);
        if (index === -1) return;
        const moves: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: buttons.length - 1 };
        if (!(event.key in moves)) return;
        event.preventDefault();
        buttons[moves[event.key]]?.focus();
      }} aria-label={locale === "ko" ? "실행할 네트워크 관찰 단계" : "Network observation steps to execute"}>
        {phases.map((candidate, index) => <button key={candidate.id} type="button" className={predictionCorrect && candidate.id === phase.id ? "is-active" : predictionCorrect && visited.has(candidate.id) ? "is-visited" : undefined} aria-current={predictionCorrect && candidate.id === phase.id ? "step" : undefined} disabled={!canExecuteSequentialPhase({ phaseIndex: index, visitedCount: visited.size, predictionCorrect })} onClick={() => choose(candidate.id)}><span>{String(index + 1).padStart(2, "0")}</span>{candidate.label[locale]}</button>)}
        <button className="advanced-reset" type="button" onClick={reset} aria-label={locale === "ko" ? "실습 초기화" : "Reset lab"}><ArrowCounterClockwiseIcon /></button>
      </div>

      {predictionCorrect ? <>
      <div className="journey-reading" aria-live="polite">
        <header><b>{String(phases.indexOf(phase) + 1).padStart(2, "0")} / {phases.length}</b>
          <code>{phase.command}</code></header>
        {config.slug === "sockets-ports-and-tcp" && ["send","ack","recv"].includes(phase.id) &&
          <div className="tcp-payload"><strong>{phase.id === "recv" ? "recv · fd 4" : phase.id === "ack" ? "ACK · TCP" : "send · fd 7"}</strong>
            {Array.from("GET /").map((char) => <span key={char} data-read={phase.id === "recv"}>{char === " " ? "␣" : char}</span>)}
          </div>}
        {config.slug === "dns-and-service-reachability" && ["dns-answer","cache-hit"].includes(phase.id) &&
          <div className="dns-time"><strong>TTL</strong>
            <meter min={0} max={ttlSeconds(phases[1])} value={ttlSeconds(phase)} aria-label="TTL" />
            <b>{ttlSeconds(phase)} s</b>
          </div>}
        {config.slug === "diagnose-a-linux-network" &&
          <div className="diagnosis-tape">{phases.map(item => <span key={item.id} data-lit={visited.has(item.id)}>
            {visited.has(item.id) ? "✓ " : "○ "}{item.label[locale]}</span>)}</div>}
        {config.slug === "routes-and-packet-paths" && <div className="route-hop">
          {phase.activeNodes.map(id => <span key={id}>{nodeById.get(id)?.label[locale]}</span>)}
        </div>}
        <div className="advanced-decision"><span>{phase.label[locale]}</span><strong>{phase.decision[locale]}</strong></div>
      </div>
      <div className="edge-cards">
        {config.figure.edges.map(edge => {
          const from = nodeById.get(edge.from);
          const to = nodeById.get(edge.to);
          if (!from || !to) return null;
          const active = phase.activeEdges.includes(edge.id);
          return <div key={edge.id} data-link={edge.id} data-lit={active}>
            <div><b>{from.label[locale]}</b><small>{nodeDetail(from.id, from.detail)}</small></div>
            <strong>{active && "● "}{edge.label[locale]}</strong>
            <div><b>{to.label[locale]}</b><small>{nodeDetail(to.id, to.detail)}</small></div>
          </div>;
        })}
      </div>
      <p className="advanced-network-scroll-hint">{locale === "ko" ? "그림을 옆으로 밀면 오른쪽 단계까지 볼 수 있습니다." : "Swipe the figure sideways to see the steps on the right."}</p>
      <div className="advanced-network-canvas">
        <svg viewBox="0 0 960 310" role="img" aria-label={`${config.figure.title[locale]} · ${phase.decision[locale]}`}>
          <defs><marker id={markerId} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" /></marker></defs>
          {config.figure.edges.map((candidate) => {
            const from = nodeById.get(candidate.from)!;
            const to = nodeById.get(candidate.to)!;
            const active = phase.activeEdges.includes(candidate.id);
            return <g key={candidate.id} className={`journey-edge${active ? " is-active" : ""}`} data-edge-id={candidate.id}>
              <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} markerEnd={`url(#${markerId})`} />
              <text x={(from.x + to.x) / 2} y={(from.y + to.y) / 2 - 12} textAnchor="middle">{candidate.label[locale]}</text>
              {active ? <circle className="journey-packet" cx={(from.x + to.x) / 2} cy={(from.y + to.y) / 2} r="8" /> : null}
            </g>;
          })}
          {config.figure.nodes.map((candidate) => {
            const active = phase.activeNodes.includes(candidate.id);
            return <g key={candidate.id} transform={`translate(${candidate.x - 72} ${candidate.y - 42})`} className={`journey-node journey-node-${candidate.kind}${active ? " is-active" : ""}`} data-node-id={candidate.id}>
              <rect width="144" height="84" rx="18" />
              <circle cx="18" cy="18" r="5" />
              <text className="journey-node-label" x="72" y="37" textAnchor="middle">{candidate.label[locale]}</text>
              <text className="journey-node-detail" x="72" y="59" textAnchor="middle">{nodeDetail(candidate.id, candidate.detail)}</text>
            </g>;
          })}
        </svg>
      </div>

      <ChapterContractVisualization
        chapterId={`linux-networking/${config.slug}`}
        config={config}
        locale={locale}
        phaseId={phase.id}
        visited={visited}
      />

      <div className="advanced-facts">{phase.facts.map((item) => <div key={`${item.label.en}-${item.value}`}><small>{item.label[locale]}</small><strong>{item.value}</strong></div>)}</div>
      <div className="advanced-terminal"><div><span>$</span><code>{phase.command}</code></div>{phase.output.map((line) => <pre key={line}>{line}</pre>)}</div>
        {executed && (
          <form className="network-output-check" onSubmit={(event) => {
            event.preventDefault();
            setChecked(true);
          }}>
            <label>
              <strong>{locale === "ko" ? "필수 · 출력에서 근거 찾기" : "Required · Interpret the output"}</strong>
              {task.prompt[locale]}
              <input inputMode="numeric" value={response} required onChange={(event) => {
                setResponse(event.target.value);
                setChecked(false);
              }} />
            </label>
            <button className="button button-primary" disabled={!response.trim()} type="submit">
              {locale === "ko" ? "답 확인" : "Check result"}
            </button>
            <p role="status">{checked && (mastered
              ? (locale === "ko" ? "맞았습니다. " : "Correct. ") + task.explanation[locale]
              : task.hint[locale])}</p>
          </form>
        )}
      </> : <div className="network-evidence-locked" role="status">{locale === "ko" ? "예측을 확정하기 전에는 경로, 결과, 명령 출력을 숨깁니다." : "The path, the result, and the command output stay hidden until you choose the right prediction."}</div>}
    </ExecutableFigure>
  );
}
