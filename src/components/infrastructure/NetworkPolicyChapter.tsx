import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { withInlineCode } from "../InlineCode";
import { useState } from "react";
import "./network-policy.css";
import {
  INFRASTRUCTURE_CURRICULUM_SLUG,
  infrastructureChaptersEn,
  infrastructureChaptersKo,
} from "../../data/curriculum";
import { canCompleteNetworkPolicyChapter } from "../../features/infrastructure/network-policy";
import { useLocale } from "../../features/localization/localization";
import { kernelLabs } from "../../features/linux-runtime/kernel-labs";
import { RealLinuxTerminal } from "../linux/RealLinuxTerminal";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { NetworkPolicyConceptCheck } from "./NetworkPolicyConceptCheck";
import { NetworkPolicyIncidentLab } from "./NetworkPolicyIncidentLab";
import { NetworkPolicyLab } from "./NetworkPolicyLab";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "reachability-first", label: "정책 전 reachability" },
    { id: "hooks", label: "INPUT·FORWARD·OUTPUT" },
    { id: "default-deny", label: "default-deny 규칙" },
    { id: "rule-order", label: "terminal verdict 순서" },
    { id: "stateful-return", label: "stateful reply" },
    { id: "policy-lab", label: "필수 policy builder" },
    { id: "incidents", label: "네 firewall 사례" },
    { id: "real-linux", label: "선택 실제 커널 실습" },
    { id: "transfer", label: "discovery·LB로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "reachability-first", label: "Reachability before policy" },
    { id: "hooks", label: "INPUT, FORWARD, OUTPUT" },
    { id: "default-deny", label: "The default-deny rule" },
    { id: "rule-order", label: "Terminal-verdict order" },
    { id: "stateful-return", label: "Stateful replies" },
    { id: "policy-lab", label: "Required policy builder" },
    { id: "incidents", label: "Four firewall incidents" },
    { id: "real-linux", label: "Optional real kernel lab" },
    { id: "transfer", label: "Transfer to discovery and LB" },
    { id: "check", label: "Concept check" },
  ],
} as const;

export function NetworkPolicyChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? infrastructureChaptersKo : infrastructureChaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "network-policy-and-firewalls");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [policyCompletion, setPolicyCompletion] = useState({ forward: false, input: false });
  const [incidentsComplete, setIncidentsComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteNetworkPolicyChapter({
    forwardPolicyComplete: policyCompletion.forward,
    inputPolicyComplete: policyCompletion.input,
    incidentsComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell infrastructure-chapter-shell network-policy-chapter-shell">
      <header className="chapter-topbar">
        <Link
          className="wordmark"
          to="/"
          search={isKo ? {} : { lang: "en" }}
          aria-label={t("Rootorial 홈", "Rootorial home")}
        >
          <RootorialMark className="wordmark-mark" />
          <span className="wordmark-name">Rootorial</span>
        </Link>
        <div className="chapter-header-actions">
          <span className="chapter-runtime-status">
            <span className="status-dot" aria-hidden="true" /> {chapter.runtime}
          </span>
          <div className="chapter-progress-label">
            <span>CHAPTER {String(chapterNumber).padStart(2, "0")}</span>
            <div className="mini-progress"><span style={{ width: `${(chapterNumber / chapters.length) * 100}%` }} /></div>
            <span>{chapterNumber} / {chapters.length}</span>
          </div>
          <LanguageSwitcher compact />
          <AuthControls compact />
        </div>
      </header>

      <div className="article-layout">
        <ChapterToc items={[...tocItems[locale]]} />
        <article className="lesson-article">
          <header className="lesson-hero infrastructure-lesson-hero network-policy-lesson-hero">
            <p className="eyebrow">
              {isKo ? "패킷을 통과시킬지 결정하는 규칙" : "Which packets are allowed through?"} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">04</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterStartSlot />
            <p className="lesson-deck">{t(
              "서버에 닿는 경로가 있어도 모든 요청을 받아야 할까요? 허용할 연결을 정하고 방화벽 규칙의 순서를 바꿔 요청과 응답이 각각 어디서 통과하거나 막히는지 확인합니다.",
              "A route reaches the server. Which connections should it accept? Reorder firewall rules and find the decision that allows or blocks each request and reply.",
            )}</p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("router 자신에게 오는 packet은 INPUT hook에서, 지나가는 packet은 FORWARD hook에서 다룰 수 있다.", "Handle packets addressed to the router on the INPUT hook and packets passing through on the FORWARD hook.")}</li>
                <li>{t("필요한 source, destination, protocol, port만 허용하고, base chain의 기본 처리를 거부로 닫을 수 있다.", "Allow only the source, destination, protocol, and port you need, and close the base chain with a default deny.")}</li>
                <li>{t("ordered rule에서 첫 matching terminal verdict가 뒤의 rule 평가를 끝내는 시점을 추적할 수 있다.", "Trace when the first matching terminal verdict ends evaluation of later ordered rules.")}</li>
                <li>{t("NEW 요청과 conntrack의 ESTABLISHED reply를 구분해, reply를 위해 넓은 port 범위를 여는 일을 피할 수 있다.", "Separate a NEW request from its conntrack ESTABLISHED reply and avoid broad reverse-port allows.")}</li>
                <li>{t("nftables counter를 보고 잘못된 hook, 잘못된 rule 순서, reply를 놓친 state 처리, 기본값이 허용인 chain을 구분할 수 있다.", "Use nftables counters to tell a wrong hook, wrong rule order, missing reply state, and an accept-by-default chain apart.")}</li>
              </ul>
            </details>
          </header>
          <ChapterCompassSlot />

          <section className="article-section" id="reachability-first">
            <div className="margin-label">01 — REACHABILITY BEFORE AUTHORIZATION</div>
            <h2>{t("firewall은 연결 가능한 path를 제한하지만 route를 만들지는 않습니다", "A firewall constrains a reachable path; it does not create one")}</h2>
            <p>{withInlineCode(t(
              "route lookup, on-link gateway, IP forwarding, NAT binding과 return path 중 하나라도 실패하면 `accept` rule을 추가해도 packet은 도착하지 않습니다. 이 장은 3장까지 동작을 확인한 topology를 그대로 두고 filter policy만 바꿉니다. 따라서 drop counter가 0일 때는 먼저 packet이 해당 hook까지 도달했는지 확인해야 합니다.",
              "If route lookup, an on-link gateway, IP forwarding, the NAT binding, or the return path fails, adding an `accept` rule cannot deliver the packet. This chapter keeps the topology that worked at the end of Chapter 3 and changes only the filter policy. When a drop counter stays at zero, first ask whether the packet reached that hook at all.",
            ))}</p>
            <div className="network-policy-preflight" role="list" aria-label={t("policy 이전 reachability preflight", "Reachability preflight before policy")}>
              <span role="listitem">✓ route · gateway</span>
              <span role="listitem">✓ ip_forward</span>
              <span role="listitem">✓ NAT · conntrack</span>
              <span role="listitem">✓ return path</span>
            </div>
          </section>

          <section className="article-section" id="hooks">
            <div className="margin-label">02 — FINAL DESTINATION SELECTS THE HOOK</div>
            <h2>{t("interface에 들어왔다는 사실만으로 INPUT packet이 되지는 않습니다", "Arriving on an interface does not by itself make a packet INPUT traffic")}</h2>
            <p>{withInlineCode(t(
              "routing 결정 뒤 destination이 router 자신의 local address이면 INPUT, 다른 namespace나 host로 전달되면 FORWARD입니다. router process가 만든 packet은 OUTPUT을 통과합니다. chain 이름은 임의 문자열일 수 있으므로 실제 의미는 이름이 아니라 base chain의 `hook` 선언에서 읽어야 합니다.",
              "After routing, traffic destined for the router's own local address uses INPUT; traffic forwarded to another namespace or host uses FORWARD. Packets created by a router process use OUTPUT. Chain names are arbitrary strings, so read behavior from the base chain's `hook` declaration rather than its name.",
            ))}</p>
            <div className="network-policy-hook-grid">
              <article><span>INPUT</span><strong>admin → router:22</strong><p>{t("router-local listener가 소비", "consumed by a router-local listener")}</p></article>
              <article><span>FORWARD</span><strong>client → app:8080</strong><p>{t("router를 지나 다른 endpoint로", "transits the router to another endpoint")}</p></article>
              <article><span>OUTPUT</span><strong>router process → DNS</strong><p>{t("local process가 생성", "originated by a local process")}</p></article>
            </div>
          </section>

          <section className="article-section" id="default-deny">
            <div className="margin-label">03 — EXPLICIT ALLOW · FAIL-CLOSED DEFAULT</div>
            <h2>{t("default-deny는 알려진 bad 목록이 아니라 일치하지 않은 traffic의 규칙입니다", "Default deny is a rule for unmatched traffic, not a known-bad list")}</h2>
            <p>{withInlineCode(t(
              "필요한 flow만 source, destination, protocol, port, connection state로 좁혀서 허용하고, base chain의 policy는 drop으로 둡니다. `tcp dport 22 drop`처럼 지금 아는 port만 막고 policy를 accept로 남겨 두면, 새로 생긴 UDP service나 conntrack이 추적하지 않는 packet은 그대로 통과합니다. 그래서 표본 probe가 통과하는지와, 그 밖의 packet이 모두 막히는지를 둘 다 확인해야 합니다.",
              "Narrow required flows by source, destination, protocol, port, and connection state, then set the base-chain policy to drop. Denying only a known port such as `tcp dport 22 drop` while leaving policy accept still permits new UDP services and untracked packets. Check both the sample probes and that everything else is dropped.",
            ))}</p>
            <pre className="network-observation-command" aria-label={t("최소 허용 FORWARD chain 예시", "Least-allow FORWARD chain example")}>{`chain forward {
  type filter hook forward priority filter; policy drop;
  ct state established accept
  ip saddr 10.20.0.2 ip daddr 10.30.0.2 tcp dport 8080 ct state new accept
  counter drop
}`}</pre>
          </section>

          <section className="article-section" id="rule-order">
            <div className="margin-label">04 — ORDERED TERMINAL VERDICTS</div>
            <h2>{t("먼저 match한 drop은 뒤의 더 구체적인 allow에 기회를 주지 않습니다", "An earlier matching drop gives no opportunity to a later, more specific allow")}</h2>
            <p>{t(
              "counter나 log처럼 verdict가 없는 statement는 평가를 계속할 수 있지만 accept와 drop은 현재 chain의 terminal verdict입니다. 이 장은 hook마다 filter base chain을 하나만 쓰고, chain priority와 jump는 다루지 않습니다. 그 대신 rule 세 개의 순서에 집중합니다. 맺어진 연결을 허용하고, 특정한 NEW flow 하나를 허용하고, 나머지를 drop합니다.",
              "Statements without a verdict, such as counters or logs, may continue evaluation, while accept and drop are terminal verdicts for the current chain. This chapter uses one filter base chain per hook—leaving chain priority and jump graphs out of scope—so that you can concentrate on three rules in order: accept established traffic, accept one specific new flow, drop the rest.",
            )}</p>
            <div className="network-invariant-table" role="table" aria-label={t("ordered policy invariant", "Ordered policy conditions")}>
              <div role="row"><strong role="cell">01 · STATE</strong><span role="cell">ct state established accept</span></div>
              <div role="row"><strong role="cell">02 · NEW</strong><span role="cell">exact source → exact service accept</span></div>
              <div role="row"><strong role="cell">03 · FALLBACK</strong><span role="cell">counter drop · base policy drop</span></div>
            </div>
          </section>

          <section className="article-section" id="stateful-return">
            <div className="margin-label">05 — NEW REQUEST · ESTABLISHED REPLY</div>
            <h2>{t("reply port 범위를 여는 대신 기존 connection state를 허용합니다", "Allow existing connection state instead of opening a reply-port range")}</h2>
            <p>{t(
              "client의 NEW SYN이 정확한 service allow를 통과하면 app의 reply tuple은 conntrack에서 같은 flow의 reply direction으로 분류됩니다. reply가 client의 ephemeral port로 간다고 해서 넓은 port 범위를 열 필요는 없습니다. ESTABLISHED rule이 terminal drop보다 앞에 있어야 request와 reply가 함께 완성됩니다. 이 규칙은 추적된 다른 연결과 원래 방향의 established 패킷에도 적용됩니다. 특정 서비스의 응답만 허용하려면 reply 방향과 원래 주소·포트 등도 제한하세요.",
              "Once the client's NEW SYN passes the exact service allow, conntrack classifies the app's reply tuple as the reply direction of that flow. The reply goes to an ephemeral port on the client, but that is no reason to open a wide range of ports. The ESTABLISHED rule must precede the terminal drop so request and reply both complete. It can also match established traffic in the original direction and on other connections. To match only this service’s replies, constrain the direction and the original addresses and ports too.",
            )}</p>
          </section>

          <section className="article-section" id="policy-lab">
            <div className="margin-label">06 — REQUIRED LEAST-ALLOW POLICY LAB</div>
            <h2>{t("FORWARD와 INPUT policy를 각각 최소 허용으로 완성하세요", "Complete FORWARD and INPUT as separate least-allow policies")}</h2>
            <p>{t(
              "각 mode에서 hook, base policy, stateful rule, allow 범위와 terminal order를 조립합니다. 실행 전에는 다섯 probe의 verdict를 숨기고 제출 뒤에만 일치한 rule과 ACCEPT·DROP 결과를 공개합니다. 두 mode를 모두 통과해야 활동이 완료됩니다.",
              "For each mode, assemble the hook, base policy, stateful rule, allow scope, and terminal order. The five probe verdicts stay hidden before execution; only submission reveals matched rules and ACCEPT or DROP outcomes. Both modes must pass to complete the activity.",
            )}</p>
            <NetworkPolicyLab onCompletionChange={setPolicyCompletion} />
          </section>

          <section className="article-section" id="incidents">
            <div className="margin-label">07 — DEBUG FOUR FIREWALL INCIDENTS</div>
            <h2>{t("rule을 더 넓히기 전에 packet이 본 hook과 첫 terminal verdict를 찾습니다", "Find the observed hook and first terminal verdict before widening a rule")}</h2>
            <p>{t(
              "잘못된 hook, deny-before-allow, 빠진 ESTABLISHED rule과 policy accept leak을 같은 검사기로 다시 실행합니다. router INPUT을 불필요하게 열거나 모든 ephemeral port를 허용하는 우회책은 통과하지 않습니다.",
              "Four faults are run again here: a rule on the wrong hook, a drop placed before an allow, a missing ESTABLISHED rule, and a base policy of accept that lets unmatched traffic through. Workarounds that unnecessarily open router INPUT or every ephemeral port do not pass.",
            )}</p>
            <NetworkPolicyIncidentLab onCompletionChange={setIncidentsComplete} />
          </section>

          <section className="article-section" id="real-linux">
            <div className="margin-label">08 — OPTIONAL REAL KERNEL LAB</div>
            <h2>{t("실제 커널에서 forward와 input hook에 최소 허용 정책을 걸어 봅니다", "Put a least-allow policy on the forward and input hooks of a real kernel")}</h2>
            <p>{t("아래 실습은 이 브라우저에서 실제 Linux 커널을 부팅하고, 이 셸을 router로 둔 채 client, app, 외부 호스트를 namespace로 만들어 둡니다. 규칙을 하나씩 더할 때마다 어떤 연결이 열리고 닫히는지, 그리고 router 자신으로 오는 packet은 다른 hook을 지난다는 것을 확인하세요. 챕터 완료 조건에는 들어가지 않습니다.", "The lab below boots a real Linux kernel in this browser, makes this shell the router, and builds the client, the app and an outside host as namespaces. As you add each rule, check which connections open and close, and that packets addressed to the router itself take a different hook. It is not required for chapter completion.")}</p>
            <div className="linux-kernel-section network-kernel-lab"><RealLinuxTerminal locale={locale} lab={kernelLabs["network-policy-and-firewalls"]} fallbackHref="#incidents" /></div>
          </section>

          <section className="article-section" id="transfer">
            <div className="margin-label">09 — TRANSFER TO DISCOVERY · LOAD BALANCING</div>
            <h2>{t("endpoint가 바뀌면, policy가 무엇을 기준으로 허용할지와 바뀌지 않는 진입점도 다시 정해야 합니다", "Changing endpoints force you to rethink policy identity and stable entry points")}</h2>
            <div className="network-transfer-task">
              <strong>{t("전이 과제", "TRANSFER TASK")}</strong>
              <p>{t(
                "app replica가 늘고 주소가 바뀐다고 가정하세요. backend IP를 firewall에 하나씩 손으로 추가하지 않으려면 무엇이 필요할지 적어 보세요. 바뀌지 않는 service 진입점 가운데 무엇을 허용할지, health check traffic과 client traffic을 어떻게 구분할지, 이미 사라진 endpoint를 아직 허용하는 rule을 무엇으로 찾아낼지입니다.",
                "Assume app replicas multiply and addresses change. Instead of manually adding every backend IP to the firewall, identify which stable service entry point to allow, how to separate health-check traffic from client traffic, and what would show you that a rule still allows an endpoint that no longer exists.",
              )}</p>
            </div>
          </section>

          <section className="article-section concept-check" id="check">
            <div className="margin-label">10 — CONCEPT CHECK</div>
            <NetworkPolicyConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
            <div className="network-completion-checklist" role="status" aria-live="polite">
              <span className={policyCompletion.forward ? "is-complete" : undefined}>{policyCompletion.forward ? "✓" : "○"} {t("FORWARD policy 통과", "FORWARD policy passed")}</span>
              <span className={policyCompletion.input ? "is-complete" : undefined}>{policyCompletion.input ? "✓" : "○"} {t("INPUT policy 통과", "INPUT policy passed")}</span>
              <span className={incidentsComplete ? "is-complete" : undefined}>{incidentsComplete ? "✓" : "○"} {t("네 firewall 사례 수리", "Four firewall incidents repaired")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("개념 확인", "Concept check")}</span>
            </div>
            <CompleteChapter
              steps={{ lab: Object.values(policyCompletion).every(Boolean), followUp: incidentsComplete, quiz: conceptsMastered }}
              curriculumSlug={INFRASTRUCTURE_CURRICULUM_SLUG}
              slug="network-policy-and-firewalls"
              canComplete={canComplete}
              lockedMessage={t(
                "FORWARD·INPUT policy, 네 사례와 다섯 개념 확인을 모두 완료하세요.",
                "Complete both FORWARD and INPUT policies, all four incidents, and all five concept checks.",
              )}
            />
          </section>

          <CitationSection
            citations={[
              {
                title: "TCP/IP Illustrated (Stevens, Fall & Stevens)",
                url: "https://www.oreilly.com/library/view/tcpip-illustrated-volume/9780132808200/",
              },
            ]}
          />

          <noscript>{t(
            "policy 활동에는 JavaScript가 필요합니다. 위의 hook, default-deny, stateful reply 설명과 nftables 관찰 명령은 계속 읽을 수 있습니다.",
            "The policy activities require JavaScript. The hook, default-deny, and stateful-reply explanations plus nftables observation commands remain readable.",
          )}</noscript>
        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#hooks",
      topic: ["INPUT과 FORWARD의 차이", "INPUT and FORWARD"],
      example: ["라우터의 관리 화면으로 보내는 패킷은 라우터가 직접 받으므로 INPUT을 거칩니다. 라우터 너머 웹 서버로 가는 패킷은 라우터를 지나므로 FORWARD를 거칩니다.", "A packet for a router’s own management page takes INPUT. A packet passing through the router to a web server beyond it takes FORWARD."],
    },
    prompt: ["라우터가 패킷 5개를 받았습니다. 3개는 라우터 자체가 받고 나머지는 다른 장치로 전달합니다. 각 패킷을 한 번만 센다면 모든 통과 패킷을 세는 FORWARD 카운터는 얼마나 늘어날까요?", "A router receives 5 packets. It consumes 3 locally and forwards the rest to another device. Counting each packet once, how much does a rule matching all FORWARD traffic increment?"],
    answer: 2,
    reasons: [
      ["다른 장치로 전달되는 패킷만 센다.", "Count only packets forwarded to another device."],
      ["라우터에 들어온 패킷은 모두 센다.", "Count every packet arriving at the router."],
    ],
    correct: 0,
    hint: ["라우터가 최종 목적지인 패킷은 어느 경로로 가나요?", "Which path handles packets addressed to the router itself?"],
    explanation: ["라우터가 받는 3개는 INPUT으로 갑니다. FORWARD에는 5 − 3 = 2개가 남습니다.", "The 3 local packets take INPUT, leaving 5 − 3 = 2 for FORWARD."],
  },
  title: ["어느 경로의 카운터가 늘어날까요?", "Which counter increments?"],
  prompt: ["패킷 하나가 라우터에 들어옵니다. 주소 변환은 없고 전달이 켜져 있습니다. 모든 패킷을 세는 FORWARD 규칙의 카운터가 몇 개 늘어날까요?", "One packet enters a router with forwarding enabled and no address translation. By how much does a rule counting every packet in FORWARD increase?"],
  scenarios: [
    { condition: ["목적지는 라우터 자신", "Destination is the router itself"], answer: 0 },
    { condition: ["목적지는 라우터 너머의 서버", "Destination is a server reached through the router"], answer: 1 },
  ],
  example: {
    question: ["라우터에서 실행 중인 프로그램으로 패킷이 배달됩니다. 경로 결정 뒤 어느 체인을 지날까요?", "A packet arrives for a program running on the router. Which chain does it cross after routing?"],
    choices: ["INPUT", "FORWARD"],
    correct: 0,
    hint: ["이 패킷을 다른 장치로 내보내야 하나요, 라우터에서 받아야 하나요?", "Does the packet need to leave for another device or be delivered on the router?"],
    explanation: ["라우터에서 직접 받으면 INPUT을 거칩니다. 다른 장치로 전달하는 패킷은 FORWARD를 거칩니다.", "Local delivery uses INPUT. Packets routed through to another device use FORWARD."],
  },
  commonMistake: {
    values: [1, 0],
    hint: ["라우터로 들어온 모든 패킷이 FORWARD를 거칠까요? 최종 목적지가 라우터라면 어떤 경로로 전달될지 생각하세요.", "Does every arriving packet traverse FORWARD? Consider the delivery path when the router itself is the final destination."],
  },
  hint: ["이 장치에서 처리가 끝나는지 다른 장치로 계속 가는지 구분하세요.", "Check whether delivery ends on the router or continues to another device."],
  explanation: ["A는 라우터가 직접 받으므로 INPUT을 거칩니다. B는 통과 트래픽이라 FORWARD에서 한 번 집계됩니다.", "A is delivered locally through INPUT. B is transit traffic and is counted once in FORWARD."],
} satisfies PredictionTask;
