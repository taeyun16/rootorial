import { useId, type ReactNode } from "react";
import { buildNatVisualState } from "../../features/infrastructure/egress-nat-visual";
import type {
  NatFlowDraft,
  NatFlowEvaluation,
  NatFlowStage,
} from "../../features/infrastructure/egress-nat";
import { useLocale } from "../../features/localization/localization";

export function NatConntrackView({
  draft,
  evaluation,
  nodeControls,
}: {
  draft: NatFlowDraft;
  evaluation: NatFlowEvaluation | null;
  nodeControls?: {
    client?: ReactNode;
    router?: ReactNode;
    external?: ReactNode;
  };
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const topologyTitleId = useId();
  const topologyDescriptionId = useId();
  const visual = buildNatVisualState(draft, evaluation);
  const reached = (id: NatFlowStage["id"]) => visual.stages.some(stage => stage.id === id && stage.status === "passed");
  const pending = evaluation ? t("도달하지 않음", "Not reached") : t("실행 전", "Before run");
  const forward = visual.stages.filter(({ direction }) => direction === "forward");
  const reply = visual.stages.filter(({ direction }) => direction === "return");
  const statusLabel = evaluation
    ? evaluation.passed
      ? t("왕복 translation 연결", "Round-trip translation connected")
      : t("처음 실패한 곳 표시", "First failure shown")
    : t("실행 전 — 결과 숨김", "Before execution — result hidden");

  return (
    <section
      className="nat-flow-visualization"
      data-testid="nat-conntrack-visualization"
      data-nat-mode={visual.mode}
      data-grade-state={visual.gradeState}
      data-topology-state={visual.topologyState}
      data-translation-state={visual.translationState}
      data-return-state={visual.returnState}
      aria-labelledby="nat-flow-visual-title"
    >
      <header className="nat-visual-header">
        <div>
          <span>LIVE PACKET STATE</span>
          <h4 id="nat-flow-visual-title">{t(
            "private tuple → source translation → conntrack reply",
            "Private tuple → source translation → conntrack reply",
          )}</h4>
        </div>
        <strong>{statusLabel}</strong>
      </header>

      <div
        className="nat-topology-map"
        role="group"
        aria-labelledby={topologyTitleId}
        aria-describedby={topologyDescriptionId}
      >
        <span className="sr-only" id={topologyTitleId}>{t(
          "private client, NAT router, 바깥 service의 연결 지도",
          "Private client, NAT router, and external service topology map",
        )}</span>
        <span className="sr-only" id={topologyDescriptionId}>{t(
          "클라이언트에서 NAT 라우터를 거쳐 서비스로 향하는 요청과 선택한 응답 경로",
          "Request via the NAT router to the service and the selected return path",
        )}</span>
        <NatNode
          id="private-client"
          eyebrow="PRIVATE NETNS"
          title="client"
          address={visual.nodes[0].address}
          state={visual.nodes[0].state}
          rows={[
            "eth0 · veth · 10.20.0.2/24",
            draft.privateRoute ? "default route → 10.20.0.1" : t("기본 경로 없음", "No default route"),
            "socket · 10.20.0.2:41000",
          ]}
          controls={nodeControls?.client}
        />
        <NatConnector label={t("변환 전 출발지", "original source")} />
        <NatNode
          id="nat-router"
          eyebrow="ROUTER NETNS"
          title={draft.mode === "snat" ? "SNAT gateway" : "MASQUERADE gateway"}
          address={visual.nodes[1].address}
          state={visual.nodes[1].state}
          rows={[
            `ip_forward=${draft.forwarding ? "1" : "0"}`,
            `${draft.natHook} · ${visual.translationState}`,
            visual.conntrack
              ? `conntrack · ${visual.conntrack.state}`
              : evaluation ? t("conntrack · 변환 기록 없음", "conntrack · no NAT binding") : t("conntrack · 실행 전 비공개", "conntrack · hidden before run"),
          ]}
          controls={nodeControls?.router}
        />
        <NatConnector label={t("변환 후 출발지", "translated source")} />
        <NatNode
          id="external-service"
          eyebrow="UPSTREAM"
          title="external service"
          address={visual.nodes[2].address}
          state={visual.nodes[2].state}
          rows={[
            `listener · ${draft.externalListener ? "LISTEN" : "CLOSED"}`,
            t("reply destination = 보이는 source", "reply destination = visible source"),
            draft.returnRouter === "same-router"
              ? t("return → 같은 NAT router", "return → same NAT router")
              : t("return → 다른 router", "return → different router"),
          ]}
          controls={nodeControls?.external}
        />
      </div>

      <div className="nat-direction"><b>{draft.mode.toUpperCase()}</b>
        <span>{draft.natHook} → {draft.returnRouter}</span>
        <strong>{visual.returnState}</strong>
      </div>
      <div className="nat-tuple-ledger" aria-label={t("packet tuple 변환 ledger", "Packet tuples, step by step")}>
        <div><span>ORIGINAL</span><code>{visual.tupleLedger.original}</code></div>
        <div><span>TRANSLATED</span><code>{reached("source-translation") ? visual.tupleLedger.translated : pending}</code></div>
        <div><span>REPLY</span><code>{reached("external-listener") ? visual.tupleLedger.reply : pending}</code></div>
        <div><span>RESTORED</span><code>{reached("reverse-translation") ? visual.tupleLedger.restored : pending}</code></div>
      </div>

      <div className="nat-path-grid">
        <NatPath title={t("FORWARD · private request", "FORWARD · private request")} stages={forward} t={t} />
        <NatPath title={t("RETURN · external reply", "RETURN · external reply")} stages={reply} t={t} />
      </div>
    </section>
  );
}

function NatNode({
  id,
  eyebrow,
  title,
  address,
  state,
  rows,
  controls,
}: {
  id: string;
  eyebrow: string;
  title: string;
  address: string;
  state: "ready" | "attention";
  rows: string[];
  controls?: ReactNode;
}) {
  return (
    <article
      id={id === "private-client" ? "nat-client-settings" : undefined}
      className="nat-node"
      data-node-id={id}
      data-node-state={state}
    >
      <span>{eyebrow}</span>
      <strong>{title}</strong>
      <code>{address}</code>
      <ul>{rows.map((row) => <li key={row}>{row}</li>)}</ul>
      {controls ? <div className="nat-node-controls">{controls}</div> : null}
    </article>
  );
}

function NatConnector({ label }: { label: string }) {
  return (
    <div className="nat-connector" aria-hidden="true">
      <svg viewBox="0 0 120 28" focusable="false">
        <path d="M4 9h100" />
        <path d="m98 4 10 5-10 5" />
        <path d="M108 20H8" />
        <path d="m14 15-10 5 10 5" />
      </svg>
      <span>{label}</span>
    </div>
  );
}

const stageLabels: Record<NatFlowStage["id"], { ko: string; en: string }> = {
  "client-route": { ko: "client private route", en: "client private route" },
  "client-veth": { ko: "client veth pair", en: "client veth pair" },
  "router-forwarding": { ko: "router IP forwarding", en: "router IP forwarding" },
  "source-translation": { ko: "postrouting source translation", en: "postrouting source translation" },
  "external-listener": { ko: "external 198.51.100.20:443", en: "external 198.51.100.20:443" },
  "reply-to-translated-source": { ko: "reply가 변환 후 출발지로 돌아옴", en: "reply routed to the translated source" },
  "conntrack-lookup": { ko: "같은 router conntrack lookup", en: "same-router conntrack lookup" },
  "reverse-translation": { ko: "reverse source translation", en: "reverse source translation" },
  "private-return-route": { ko: "private subnet return route", en: "private-subnet return route" },
  "client-receives-reply": { ko: "client socket이 reply 수신", en: "client socket receives reply" },
};

function NatPath({
  title,
  stages,
  t,
}: {
  title: string;
  stages: NatFlowStage[];
  t: (ko: string, en: string) => string;
}) {
  return (
    <section>
      <h5>{title}</h5>
      <ol>
        {stages.map((stage, index) => (
          <li key={stage.id} data-flow-stage={stage.id} data-stage-status={stage.status}>
            <span>{String(index + 1).padStart(2, "0")} {t(stageLabels[stage.id].ko, stageLabels[stage.id].en)}</span>
            <strong>{stage.status === "passed" ? t("통과", "passed") : stage.status === "blocked" ? t("차단", "blocked") : t("미실행", "not run")}</strong>
          </li>
        ))}
      </ol>
    </section>
  );
}
