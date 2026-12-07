import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CLAIM_PREDICATES,
  FINDING_KINDS,
  type FactDecision,
  type ItemStatus,
  type LedgerClaim,
  type LedgerFinding,
  type LedgerObservation,
  type ReviewItem,
  findingDigest,
} from "../features/facts/facts";
import type { FactLedgerView } from "../features/facts/facts.functions";
import { AuthControls } from "./AuthControls";
import { RootorialMark } from "./RootorialMark";

const statusLabels: Record<ItemStatus, string> = { candidate: "제안", confirmed: "확정", rejected: "기각", stale: "바뀐 뒤 다시 볼 것" };
const findingVerdictLabels: Record<ItemStatus, string> = { candidate: "안 봄", confirmed: "실제 문제", rejected: "문제 아님", stale: "바뀐 뒤 다시 볼 것" };
const failureLabels: Record<string, string> = {
  unauthorized: "관리자 계정으로 다시 로그인해 주세요.",
  forbidden: "이 계정에는 관리자 권한이 없습니다.",
  unavailable: "데이터베이스가 연결되지 않아 저장하지 못했습니다.",
  "unknown-item": "장부가 바뀌었습니다. 새로 고친 뒤 다시 정해 주세요.",
  conflict: "다른 곳에서 먼저 정했습니다. 지금 상태를 불러왔습니다.",
  "nothing-to-undo": "되돌릴 것이 없습니다.",
};

type Ready = Extract<FactLedgerView, { available: true }>;
type Queue = "pending" | "claims" | "findings";

/** 같은 자리에서 같은 값을 두 번 말할 수 있다(한국어·영어 선택지). 몇 번째인지를 붙여 key 를 하나로 만든다. */
function withOccurrenceKeys<T>(items: readonly T[], keyOf: (item: T) => string) {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const base = keyOf(item);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { key: count === 1 ? base : `${base}#${count}`, item };
  });
}

function ObservationBlock({ observation }: { observation: LedgerObservation | undefined }) {
  if (!observation) return <p className="fact-muted">관찰을 찾지 못했습니다.</p>;
  return (
    <figure className="fact-observation">
      <figcaption>{observation.environment}{observation.exitCode ? ` · 종료 코드 ${observation.exitCode}` : ""}</figcaption>
      <pre><code>{`$ ${observation.command}\n${observation.output}`}</code></pre>
    </figure>
  );
}

function ClaimBody({ claim, observations }: { claim: LedgerClaim; observations: Map<string, LedgerObservation> }) {
  const evidence = [...new Set([...(claim.evidence ?? []), ...(claim.observed ? [claim.observed.observation] : [])])];
  return (
    <>
      <p className="fact-kicker">주장 · {claim.scope} · {CLAIM_PREDICATES[claim.predicate].ko}</p>
      <h2>{claim.statement.ko}</h2>
      <p className="fact-muted">{claim.statement.en}</p>
      <dl className="fact-fields">
        <div><dt>대상</dt><dd><code>{claim.subject}</code></dd></div>
        <div><dt>값</dt><dd><code>{claim.value}</code>{claim.observed ? <> · 관찰한 값 <code>{claim.observed.value ?? "(없음)"}</code></> : null}</dd></div>
        <div><dt>제안</dt><dd>{claim.proposedBy} · {claim.reason}</dd></div>
        <div><dt>본문이 말하는 곳</dt><dd>{claim.mentionCount === 0 ? "찾지 못함" : `${claim.mentionCount}곳, 어긋남 ${claim.mentions.filter((mention) => !mention.agrees).length}곳`}</dd></div>
      </dl>
      {claim.mentions.length > 0 && (
        <ul className="fact-mentions">
          {withOccurrenceKeys(claim.mentions.slice(0, 8), (mention) => `${mention.file}:${mention.line}:${mention.said}`).map(({ key, item: mention }) => (
            <li key={key} data-agrees={mention.agrees}>
              <code>{mention.file}:{mention.line}</code> <span>{mention.agrees ? "맞음" : "어긋남"}</span> <code>{mention.said}</code>
            </li>
          ))}
        </ul>
      )}
      {evidence.map((id) => <ObservationBlock key={id} observation={observations.get(id)} />)}
    </>
  );
}

function FindingBody({ finding, observations }: { finding: LedgerFinding; observations: Map<string, LedgerObservation> }) {
  return (
    <>
      <p className="fact-kicker">발견 · {FINDING_KINDS[finding.kind].ko}{finding.chapters.length ? ` · ${finding.chapters.join(", ")}` : ""}</p>
      <h2>{finding.detail}</h2>
      {finding.refs.file && <p><code>{finding.refs.file}{finding.refs.line ? `:${finding.refs.line}` : ""}</code></p>}
      {finding.refs.text && <pre className="fact-source"><code>{finding.refs.text}</code></pre>}
      {finding.known && <p className="fact-muted">알려진 발견으로 적어 둔 까닭: {finding.known}</p>}
      {finding.refs.observation && <ObservationBlock observation={observations.get(finding.refs.observation)} />}
    </>
  );
}

export function AdminFactLedger({ initialData }: { initialData: FactLedgerView }) {
  const [data, setData] = useState(initialData);
  const [queue, setQueue] = useState<Queue>("pending");
  const [cursor, setCursor] = useState(0);
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  const ready = data.available ? (data as Ready) : null;
  const observations = useMemo(() => new Map((ready?.ledger.observations ?? []).map((observation) => [observation.id, observation])), [ready]);
  const claims = useMemo(() => new Map((ready?.ledger.claims ?? []).map((claim) => [claim.id, claim])), [ready]);
  const findings = useMemo(() => new Map((ready?.ledger.findings ?? []).map((finding) => [finding.id, finding])), [ready]);
  const visible = useMemo(() => {
    const items = ready?.items ?? [];
    if (queue === "claims") return items.filter((item) => item.kind === "claim");
    if (queue === "findings") return items.filter((item) => item.kind === "finding");
    return items.filter((item) => item.status === "candidate" || item.status === "stale");
  }, [ready, queue]);
  const current: ReviewItem | undefined = visible[Math.min(cursor, Math.max(0, visible.length - 1))];

  const reload = useCallback(async () => {
    const { getFactLedger } = await import("../features/facts/facts.functions");
    setData(await getFactLedger());
  }, []);

  const replaceDecision = useCallback((item: ReviewItem, decision: FactDecision | null | undefined) => {
    setData((previous) => {
      if (!previous.available) return previous;
      const items = previous.items.map((entry) => {
        if (entry.kind !== item.kind || entry.id !== item.id) return entry;
        const status: ItemStatus = !decision ? "candidate" : decision.digest !== entry.digest ? "stale" : decision.verdict;
        return { ...entry, decision: decision ?? null, version: decision?.version ?? 0, status };
      });
      return { ...previous, items };
    });
  }, []);

  const decide = useCallback(async (verdict: "confirmed" | "rejected") => {
    if (!current || saving) return;
    setSaving(true);
    setNotice("");
    try {
      const { decideFact } = await import("../features/facts/facts.functions");
      const result = await decideFact({ data: { itemKind: current.kind, itemId: current.id, digest: current.digest, verdict, note: note || null, expectedVersion: current.version } });
      if (!result.ok) {
        setNotice(failureLabels[result.reason] ?? "저장하지 못했습니다.");
        if (result.reason === "conflict") replaceDecision(current, result.current);
        if (result.reason === "unknown-item") await reload();
        return;
      }
      replaceDecision(current, result.decision);
      setNote("");
      // 대기열에서는 정한 것이 빠지므로 같은 자리가 다음 것이다. 목록에서는 한 칸 넘긴다.
      if (queue !== "pending") setCursor((value) => Math.min(value + 1, visible.length - 1));
    } catch {
      setNotice("저장하지 못했습니다. 연결을 확인해 주세요.");
    } finally {
      setSaving(false);
    }
  }, [current, note, queue, reload, replaceDecision, saving, visible.length]);

  const undo = useCallback(async () => {
    if (!current || saving) return;
    setSaving(true);
    setNotice("");
    try {
      const { undoFactDecision } = await import("../features/facts/facts.functions");
      const result = await undoFactDecision({ data: { itemKind: current.kind, itemId: current.id, expectedVersion: current.version } });
      if (!result.ok) {
        setNotice(failureLabels[result.reason] ?? "되돌리지 못했습니다.");
        if (result.reason === "conflict") replaceDecision(current, result.current);
        return;
      }
      replaceDecision(current, result.decision);
    } catch {
      setNotice("되돌리지 못했습니다. 연결을 확인해 주세요.");
    } finally {
      setSaving(false);
    }
  }, [current, replaceDecision, saving]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "y") void decide("confirmed");
      else if (key === "n") void decide("rejected");
      else if (key === "s") setCursor((value) => (visible.length ? (value + 1) % visible.length : 0));
      else if (key === "u") void undo();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [decide, undo, visible.length]);

  if (!ready) {
    return (
      <main className="admin-access-state">
        <RootorialMark className="admin-access-mark" />
        <p className="eyebrow">FACT LEDGER</p>
        <h1>{data.available ? "" : data.reason === "unauthorized" ? "관리자 계정으로 로그인해 주세요" : "관리자 권한이 필요합니다"}</h1>
        <p>{data.available ? "" : data.message}</p>
        <div className="admin-access-actions"><AuthControls /><Link className="button button-secondary" to="/">홈으로 돌아가기</Link></div>
      </main>
    );
  }

  const { ledger, accuracy } = ready;
  const counts = ready.items.reduce<Record<string, number>>((tally, item) => {
    const key = `${item.kind}:${item.status}`;
    tally[key] = (tally[key] ?? 0) + 1;
    return tally;
  }, {});
  const claim = current?.kind === "claim" ? claims.get(current.id) : undefined;
  const finding = current?.kind === "finding" ? findings.get(current.id) : undefined;
  const labels = current?.kind === "finding" ? findingVerdictLabels : statusLabels;

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <Link className="wordmark" to="/"><RootorialMark className="wordmark-mark" /><span className="wordmark-name">Rootorial</span></Link>
        <div><Link className="admin-nav-link" to="/admin">관리자 콘솔</Link><span className="admin-badge">ADMIN</span><AuthControls compact /></div>
      </header>
      <main className="admin-main fact-ledger">
        <section className="admin-title-row">
          <div>
            <p className="eyebrow">FACT LEDGER</p>
            <h1>주장 장부</h1>
            <p>콘텐츠가 말하는 사실을 실제 도구의 출력(관찰)과 견줍니다. 기계와 에이전트는 제안까지만 하고, 확정은 여기서 owner 가 합니다.</p>
          </div>
        </section>

        {!ready.decisionsAvailable && <p className="fact-warning" role="status">확정 기록(D1)을 읽지 못했습니다. 장부는 볼 수 있지만 지금은 정할 수 없습니다. 마이그레이션 0011 이 운영 D1 에 적용됐는지 확인해 주세요.</p>}

        <section className="admin-metrics fact-metrics" aria-label="장부 요약">
          {[
            ["관찰", ledger.counts.observations, "실제 커널·namespace·Python"],
            ["출력 주장", ledger.counts.assertions, `관찰로 덮인 것 ${ledger.counts.covered}`],
            ["주장", ledger.counts.claims, `확정 ${counts["claim:confirmed"] ?? 0} · 기각 ${counts["claim:rejected"] ?? 0}`],
            ["발견", ledger.counts.findings, `실제 문제 ${counts["finding:confirmed"] ?? 0} · 문제 아님 ${counts["finding:rejected"] ?? 0}`],
            ["볼 것", (counts["claim:candidate"] ?? 0) + (counts["claim:stale"] ?? 0) + (counts["finding:candidate"] ?? 0) + (counts["finding:stale"] ?? 0), "제안·바뀐 것"],
          ].map(([label, value, detail]) => <article key={label}><span>{label}</span><strong>{Number(value).toLocaleString("ko-KR")}</strong><small>{detail}</small></article>)}
        </section>

        <section className="admin-panel fact-review" aria-labelledby="fact-review-title">
          <div className="admin-panel-heading">
            <div><p className="eyebrow">ONE AT A TIME</p><h2 id="fact-review-title">하나씩 보기</h2></div>
            <fieldset className="fact-queue">
              <legend className="sr-only">볼 목록</legend>
              {([["pending", "볼 것"], ["claims", "주장 전체"], ["findings", "발견 전체"]] as const).map(([value, label]) => (
                <button key={value} type="button" className="button button-secondary" aria-pressed={queue === value} onClick={() => { setQueue(value); setCursor(0); }}>{label}</button>
              ))}
            </fieldset>
          </div>
          {!current ? (
            <p className="fact-muted">볼 것이 없습니다.</p>
          ) : (
            <article className="fact-card" data-kind={current.kind}>
              <p className="fact-position">{Math.min(cursor, visible.length - 1) + 1} / {visible.length} · <span className="fact-status" data-status={current.status}>{labels[current.status]}</span>{current.decision?.note ? ` · 메모: ${current.decision.note}` : ""}</p>
              {claim && <ClaimBody claim={claim} observations={observations} />}
              {finding && <FindingBody finding={finding} observations={observations} />}
              <label className="fact-note">메모(선택, 1,000자까지)<textarea ref={noteRef} value={note} maxLength={1000} onChange={(event) => setNote(event.target.value)} rows={2} /></label>
              <div className="fact-actions">
                <button type="button" className="button" disabled={saving || !ready.decisionsAvailable} onClick={() => void decide("confirmed")}>{current.kind === "claim" ? "맞다" : "실제 문제다"} <kbd>Y</kbd></button>
                <button type="button" className="button button-secondary" disabled={saving || !ready.decisionsAvailable} onClick={() => void decide("rejected")}>{current.kind === "claim" ? "아니다" : "문제 아니다"} <kbd>N</kbd></button>
                <button type="button" className="button button-secondary" disabled={visible.length < 2} onClick={() => setCursor((value) => (value + 1) % visible.length)}>건너뛰기 <kbd>S</kbd></button>
                <button type="button" className="button button-secondary" disabled={saving || !current.decision} onClick={() => void undo()}>되돌리기 <kbd>U</kbd></button>
              </div>
              {notice && <p className="fact-notice" role="status">{notice}</p>}
            </article>
          )}
        </section>

        <section className="admin-insights fact-insights">
          <article className="admin-panel fact-table-panel">
            <p className="eyebrow">PROPOSAL ACCURACY</p>
            <h2>제안이 얼마나 맞았나</h2>
            <p className="fact-muted">owner 가 정한 것만 셉니다. 묶어서 받아들이는 단추는 두지 않았습니다: 하나씩 정해야 이 숫자가 뜻을 가집니다.</p>
            <table>
              <thead><tr><th scope="col">누가·무엇</th><th scope="col">맞음</th><th scope="col">아님</th><th scope="col">안 봄</th></tr></thead>
              <tbody>
                {accuracy.claims.map((row) => <tr key={`c:${row.key}`}><th scope="row">주장 · {row.key}</th><td>{row.confirmed}</td><td>{row.rejected}</td><td>{row.pending}</td></tr>)}
                {accuracy.findings.map((row) => <tr key={`f:${row.key}`}><th scope="row">발견 · {FINDING_KINDS[row.key as keyof typeof FINDING_KINDS]?.ko ?? row.key}</th><td>{row.confirmed}</td><td>{row.rejected}</td><td>{row.pending}</td></tr>)}
              </tbody>
            </table>
          </article>
          <article className="admin-panel fact-table-panel">
            <p className="eyebrow">COVERAGE</p>
            <h2>관찰이 덮는 명령</h2>
            <table>
              <thead><tr><th scope="col">명령의 종류</th><th scope="col">본문</th><th scope="col">관찰</th></tr></thead>
              <tbody>
                {ledger.coverage.map((row) => <tr key={row.commandClass} data-uncovered={row.observations === 0}><th scope="row"><code>{row.commandClass}</code></th><td>{row.assertions}</td><td>{row.observations}</td></tr>)}
              </tbody>
            </table>
          </article>
        </section>

        <section className="admin-panel fact-table-panel" aria-labelledby="fact-findings-title">
          <p className="eyebrow">FINDINGS</p>
          <h2 id="fact-findings-title">발견 목록</h2>
          <table>
            <thead><tr><th scope="col">종류</th><th scope="col">무엇</th><th scope="col">어디</th><th scope="col">판단</th></tr></thead>
            <tbody>
              {ledger.findings.map((item) => {
                const review = ready.items.find((entry) => entry.kind === "finding" && entry.id === item.id);
                return (
                  <tr key={item.id} data-digest={findingDigest(item)}>
                    <td>{FINDING_KINDS[item.kind].ko}</td>
                    <td>{item.detail}</td>
                    <td><code>{item.refs.file ?? item.refs.claim}{item.refs.line ? `:${item.refs.line}` : ""}</code></td>
                    <td>{findingVerdictLabels[review?.status ?? "candidate"]}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}
