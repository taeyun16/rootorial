// 주장 장부의 순수한 부분: 명령 출력의 꼴, 주장끼리의 상충, 안정된 id.
// Sillok 의 "확정의 사다리"를 콘텐츠에 옮긴 것이다(docs/fact-ledger.md):
//   관찰(원문, 고치지 않는다) → 추출(소스에서 기계가 뽑는다, 다시 만들 수 있다)
//   → 주장(에이전트·사람이 까닭과 함께 제안한다) → 확정(owner 만, D1).
// 이 파일은 아무것도 들여오지 않는다: Worker(관리자 화면)와 Node(추출·검사 스크립트, 시험)가 함께 쓴다.

export type Bilingual = { ko: string; en: string };

/** 원문: 실제 도구를 돌려 얻은 출력. 한 번 적으면 고치지 않는다(id 가 내용의 해시다). */
export type Observation = {
  id: string;
  /** 어디서 돌렸는가: unkernel(브라우저와 같은 커널), host(Linux 네트워크 namespace), python. */
  environment: string;
  /** 돌린 순서대로. 앞의 것은 준비(setup)이고 마지막 줄이 관찰한 명령이다. */
  setup?: string;
  command: string;
  output: string;
  exitCode?: number;
  capturedBy: string;
  capturedAt: string;
};

/** 기계가 소스에서 뽑은 "이 명령은 이렇게 출력한다"는 주장. */
export type OutputAssertion = {
  id: string;
  command: string;
  output: string[];
  /** 화살표(`명령 → 결과`)로 줄여 적은 것. 열 수는 보지 않는다. */
  summary: boolean;
  file: string;
  line: number;
  chapters: string[];
  origin: "literal" | "model" | "lab";
};

export type ClaimPredicate = "has-value" | "computes" | "at-most" | "has-address" | "supersedes" | "contradicts";

export const CLAIM_PREDICATES: Record<ClaimPredicate, Bilingual> = {
  "has-value": { ko: "값이 이것이다", en: "has this value" },
  computes: { ko: "이 식의 값이다", en: "is what this expression computes" },
  "at-most": { ko: "이 값을 넘지 않는다", en: "never exceeds this value" },
  "has-address": { ko: "이 주소를 가진다", en: "has this address" },
  supersedes: { ko: "다른 주장을 대신한다", en: "replaces another claim" },
  contradicts: { ko: "다른 주장과 어긋난다", en: "conflicts with another claim" },
};

/** 제안: 누가, 무엇을, 왜. 단계(확정·기각)는 여기에 없다. owner 가 D1 에 적는다. */
export type Claim = {
  id: string;
  subject: string;
  predicate: ClaimPredicate;
  value: string;
  /** "global", 커리큘럼 slug, 또는 "curriculum/chapter". */
  scope: string;
  statement: Bilingual;
  reason: string;
  proposedBy: string;
  /** 이 주장을 받치는 관찰. */
  evidence?: string[];
  /** 관찰을 만드는 법. python 은 마지막 식의 값을 출력해야 한다. */
  check?: { kind: "python"; code: string } | { kind: "observation"; observation: string; pattern: string };
  /** 콘텐츠에서 이 주장을 말하는 곳을 찾는 법. 첫 묶음이 그곳이 말하는 값이다. */
  mentions?: { pattern: string; flags?: string; files?: string; measure?: "length" };
  /** supersedes·contradicts 의 상대. */
  object?: string;
};

export type FindingKind =
  | "output-word-not-observed"
  | "output-columns"
  | "output-order"
  | "mention-vs-claim"
  | "claim-vs-claim"
  | "claim-vs-observation"
  | "lab-vs-content";

export const FINDING_KINDS: Record<FindingKind, Bilingual> = {
  "output-word-not-observed": { ko: "실제 출력에 없는 낱말", en: "Word the real command never prints" },
  "output-columns": { ko: "열 수가 실제와 다름", en: "Column count differs from the real output" },
  "output-order": { ko: "필드 순서가 실제와 다름", en: "Fields in a different order than the real output" },
  "mention-vs-claim": { ko: "본문이 주장과 다른 값을 말함", en: "Text states a different value than the claim" },
  "claim-vs-claim": { ko: "같은 대상에 대한 주장이 서로 다름", en: "Two claims about the same thing disagree" },
  "claim-vs-observation": { ko: "주장이 관찰과 다름", en: "Claim disagrees with its observation" },
  "lab-vs-content": { ko: "실습과 본문이 다른 장면을 그림", en: "Lab and text describe the scene differently" },
};

export type Finding = {
  id: string;
  kind: FindingKind;
  /** 무엇이 어긋났는지 한 줄로(사람이 읽는다). */
  detail: string;
  /** 어긋난 두 쪽: 소스의 자리, 주장 id, 관찰 id. */
  refs: { assertion?: string; claim?: string; otherClaim?: string; observation?: string; file?: string; line?: number; text?: string };
  chapters: string[];
};

// ── 안정된 id ────────────────────────────────────────────────────────────────

/** 64비트 FNV-1a 두 갈래를 이은 16자리 16진수. 암호용이 아니라 같은 내용이면 같은 id 를 주려는 것이다. */
export function stableId(...parts: readonly string[]): string {
  const text = parts.join("\u0000");
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x5bd1e995;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    a = Math.imul(a ^ code, 0x01000193) >>> 0;
    b = Math.imul(b ^ code, 0x5bd1e995) >>> 0;
    b ^= b >>> 13;
  }
  return a.toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
}

/** 확정한 뒤 주장이 바뀌었는지 알려고 쓴다: 뜻을 바꾸는 필드만 넣는다. */
export function claimDigest(claim: Claim): string {
  return stableId(claim.subject, claim.predicate, claim.value, claim.scope, claim.statement.ko, claim.statement.en, claim.object ?? "");
}

// ── 명령의 종류 ──────────────────────────────────────────────────────────────

const PROMPT = /^\s*(?:[\w.-]*\$|[\w.-]+#)\s+/;

/** 출력을 견줄 명령들. 여기 없는 것(시스템 호출, 설명 문장)은 명령으로 보지 않는다. */
export const KNOWN_TOOLS: ReadonlySet<string> = new Set([
  "ip", "ss", "nft", "tcpdump", "conntrack", "dig", "getent", "curl", "wget", "nc", "ping", "traceroute", "sysctl", "bridge", "tc",
  "cat", "ls", "ps", "mount", "df", "free", "stat", "id", "kill", "lsblk", "findmnt", "uname", "dmesg", "ethtool", "iptables",
]);

/** `a && b`, `a; b` 를 나눈다. 파이프는 나누지 않는다(출력은 마지막 명령의 것이지만 종류는 앞 명령이 정한다). */
export function splitCompound(command: string): string[] {
  return command.split(/\s*(?:&&|;)\s*/).map((part) => part.trim()).filter(Boolean);
}

function unquoteTokens(command: string): string[] {
  const tokens: string[] = [];
  const pattern = /'[^']*'|"[^"]*"|\S+/g;
  for (const match of command.matchAll(pattern)) tokens.push(match[0]);
  return tokens;
}

const VALUE_LIKE = /^(?:\d|'|"|\/|\(|-?\d)/;
const ADDRESS_LIKE = /^(?:\d{1,3}\.){3}\d{1,3}|^[0-9a-f:]+:[0-9a-f:]*$|^[\w.-]+\.(?:internal|local|example|test|com|net|org)$/i;

/**
 * 명령을 출력의 꼴을 정하는 부분만 남긴 이름으로 줄인다.
 * `sudo ip netns exec app ip -br link show lo` → `ip -br link`, `ss -lntp '(sport = :8080)'` → `ss -lnpt`.
 */
export function commandClass(rawCommand: string): string {
  let tokens = unquoteTokens(rawCommand.replace(PROMPT, "").trim());
  // 앞에 붙는 것들: sudo, ip netns exec <ns>, nsenter ..., env=val
  for (;;) {
    if (tokens[0] === "sudo") tokens = tokens.slice(1);
    else if (tokens[0] === "ip" && tokens[1] === "netns" && tokens[2] === "exec") tokens = tokens.slice(4);
    else if (tokens[0] === "nsenter") {
      const end = tokens.findIndex((token, index) => index > 0 && !token.startsWith("-"));
      tokens = tokens.slice(end < 0 ? tokens.length : end);
    } else if (tokens[0] && /^\w+=/.test(tokens[0])) tokens = tokens.slice(1);
    else break;
  }
  const tool = tokens[0] ?? "";
  const rest = tokens.slice(1);
  const flags: string[] = [];
  const words: string[] = [];
  const valueFlags: Record<string, readonly string[]> = {
    tcpdump: ["-i", "-c", "-s", "-w", "-r"],
    ip: ["-n", "-netns"],
    ss: [],
    ping: ["-c", "-W", "-w", "-I", "-s"],
    traceroute: ["-m", "-w", "-q", "-p"],
    curl: ["-m", "--max-time", "-o", "-w", "--connect-timeout"],
    nc: ["-w"],
    dig: ["-p"],
    conntrack: ["-p", "-s", "-d", "--src", "--dst", "--sport", "--dport"],
  };
  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index];
    if (token === "|") break;
    if (token.startsWith("+")) {
      flags.push(token);
      continue;
    }
    if (token.startsWith("-") && (!/^-\d/.test(token) || (tool === "ip" && /^-[46]$/.test(token)))) {
      if ((valueFlags[tool] ?? []).includes(token)) {
        index += 1;
        continue;
      }
      flags.push(token);
      continue;
    }
    if (tool === "cat" || tool === "ls" || tool === "stat") {
      words.push(token.replace(/\/(?:eth|veth|lo|br|wlan|egress)[\w-]*(\/|$)/g, "/*$1"));
      continue;
    }
    if (VALUE_LIKE.test(token) || ADDRESS_LIKE.test(token)) break;
    // ip 의 하위 명령과 nft 의 동사는 꼴을 정한다. 장치 이름 등 그 뒤의 인자는 아니다.
    if (tool === "ip" || tool === "nft" || tool === "bridge" || tool === "tc") {
      if (["dev", "to", "from", "via", "master", "lladdr"].includes(token) || (tool !== "nft" && ["table", "chain"].includes(token))) break;
      if (words.length >= (tool === "nft" ? 2 : 3)) break;
      if (tool === "ip" && words.length >= 1 && !["show", "list", "get", "fibmatch", "ls", "addr", "link", "route", "neigh"].includes(token)) break;
      words.push(token);
      continue;
    }
    if (tool === "conntrack" || tool === "dig" || tool === "getent" || tool === "systemctl" || tool === "journalctl") {
      if (words.length === 0 && /^[a-z][\w-]*$/.test(token) && tool !== "dig") words.push(token);
      break;
    }
    break;
  }
  // 한 글자 깃발 묶음은 글자를 정렬한다: -lntp 와 -tlnp 는 같은 출력이다.
  const normalizedFlags = flags.map((flag) =>
    /^-[a-zA-Z]{2,}$/.test(flag) ? `-${[...flag.slice(1)].sort().join("")}` : flag,
  );
  if (!KNOWN_TOOLS.has(tool)) return "";
  if (tool === "curl") return "curl";
  if (tool === "ip") {
    // ip 의 하위 명령 줄임말: addr = address = a, route = r, link = l, neigh = n
    const alias: Record<string, string> = { a: "addr", address: "addr", r: "route", l: "link", n: "neigh", neighbor: "neigh", neighbour: "neigh", list: "show", ls: "show", lst: "show" };
    const sub = words.map((word) => alias[word] ?? word);
    if (sub.length === 1) sub.push("show");
    // -4·-6 은 주소족만 거른다. 출력의 꼴은 같다.
    return ["ip", ...normalizedFlags.filter((flag) => !/^-[46]$/.test(flag)), ...sub].join(" ");
  }
  if (tool === "tcpdump") return ["tcpdump", ...normalizedFlags.filter((flag) => /^-[envvq]+$/.test(flag) || flag === "-nn")].join(" ");
  return [tool, ...normalizedFlags.filter((flag) => !/^--?(?:timeout|max-time|connect-timeout|silent|s)$/.test(flag)), ...words].join(" ").trim();
}

// ── 출력의 꼴 ────────────────────────────────────────────────────────────────

export type Token = { kind: "word" | "value"; text: string };

const VALUE_PATTERNS: readonly RegExp[] = [
  /^(?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2})?(?:[.:]\d+|[.:]\*)?[,:]?$/, // 주소, 주소/길이, 주소:포트, 주소.포트(tcpdump)
  /^(?:[0-9a-f]{2}:){5}[0-9a-f]{2},?$/i, // MAC
  /^\*:\*$|^\[::\]:\*?$|^\[?::\]?:[\d*]+$/, // ss 의 와일드카드
  /^-?\d+(?:\.\d+)?(?:ms|s|K|M|G|KiB|MiB|GiB|%|b|bytes)?[,:;)]*$/i, // 수와 단위
  /^0x[0-9a-f]+[,)]*$/i, // 16진수
  /^[\d:]+$/, // seq 범위
  /^\d{2}:\d{2}:\d{2}(?:\.\d+)?$/, // tcpdump 의 시각
  /^\d+:\d+,?$/,
  /^\(?[\d.]+\)?[,:]?$/,
  /^".*"$|^'.*'$/, // 따옴표
  /^\{.*\}$/, // JSON 본문
  /^users:\(.*\)$/, // ss -p
  /^\w+=\d+$/, // key=number (conntrack 의 sport=…, id=…)
  /^\w+=(?:\d{1,3}\.){3}\d{1,3}$/, // key=address (conntrack)
  /^(?:eth|veth|lo|br|wlan|egress|ens|enp)[\w@-]*[,:]?$/, // 장치 이름
  /^[\w-]+(?:\.[\w-]+)+\.?$/, // 도메인 이름
];

/** 실제 출력과 견줄 수 있게 한 줄을 낱말(그대로 둔다)과 값(무엇이든 될 수 있다)으로 나눈다. */
export function tokenize(line: string): Token[] {
  const tokens: Token[] = [];
  for (const raw of line.trim().split(/\s+/)) {
    if (!raw) continue;
    // <LOOPBACK,UP,LOWER_UP> 는 깃발 하나하나가 낱말이다.
    const flagList = raw.match(/^<([A-Z_,-]*)>$/);
    if (flagList) {
      tokens.push({ kind: "value", text: "<flags>" });
      for (const flag of flagList[1].split(",").filter(Boolean)) tokens.push({ kind: "word", text: flag });
      continue;
    }
    const bracket = raw.match(/^\[([^\]]*)\],?$/);
    if (bracket) {
      tokens.push({ kind: "value", text: "[…]" });
      continue;
    }
    if (VALUE_PATTERNS.some((pattern) => pattern.test(raw))) {
      tokens.push({ kind: "value", text: raw });
      continue;
    }
    // key=value 의 key 는 낱말이다(conntrack 의 src=, dport=)
    const keyValue = raw.match(/^([a-z_]+)=.+$/i);
    if (keyValue) {
      tokens.push({ kind: "word", text: `${keyValue[1]}=` });
      continue;
    }
    tokens.push({ kind: "word", text: raw.replace(/[,;:]+$/, "") });
  }
  return tokens;
}

export function wordsOf(line: string): string[] {
  return tokenize(line).filter((token) => token.kind === "word").map((token) => token.text);
}

function isSubsequence(needle: readonly string[], haystack: readonly string[]): boolean {
  let at = 0;
  for (const item of haystack) {
    if (item === needle[at]) at += 1;
    if (at === needle.length) return true;
  }
  return needle.length === 0;
}

export type ObservedShape = {
  commandClass: string;
  vocabulary: ReadonlySet<string>;
  lines: readonly string[][];
  /** 모든 줄의 낱말·값 개수가 같으면 표다(ss, ip -br). */
  columns: number | null;
  observations: readonly string[];
};

/** 출력 줄 가운데 꼴을 볼 것: 비어 있지 않고, 머리줄·안내가 아닌 것. */
function shapeLines(output: string): string[] {
  return output
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .filter((line) => line.trim() && !line.trim().startsWith("#"));
}

export function observedShapes(observations: readonly Observation[]): Map<string, ObservedShape> {
  const byClass = new Map<string, { vocabulary: Set<string>; lines: string[][]; widths: Set<number>; ids: string[] }>();
  for (const observation of observations) {
    const parts = splitCompound(observation.command);
    if (parts.length !== 1) continue;
    const name = commandClass(parts[0]);
    const entry = byClass.get(name) ?? { vocabulary: new Set<string>(), lines: [], widths: new Set<number>(), ids: [] };
    entry.ids.push(observation.id);
    for (const line of shapeLines(observation.output)) {
      const tokens = tokenize(line);
      const words = tokens.filter((token) => token.kind === "word").map((token) => token.text);
      for (const word of words) entry.vocabulary.add(word);
      entry.lines.push(words);
      // 머리줄(State Recv-Q …)은 열 수를 세지 않는다: 값이 하나도 없는 줄이다.
      if (tokens.some((token) => token.kind === "value")) entry.widths.add(line.trim().split(/\s+/).length);
    }
    byClass.set(name, entry);
  }
  const shapes = new Map<string, ObservedShape>();
  for (const [name, entry] of byClass) {
    const tabular = TABULAR.has(name) && entry.widths.size === 1 ? [...entry.widths][0] : null;
    shapes.set(name, { commandClass: name, vocabulary: entry.vocabulary, lines: entry.lines, columns: tabular, observations: entry.ids });
  }
  return shapes;
}

/** 줄마다 열이 정해진 출력. 여기 있는 것만 열 수를 본다(나머지는 줄여 적어도 된다). */
export const TABULAR: ReadonlySet<string> = new Set(["ip -br link show", "ss -lnt", "ss -lnpt", "ss -nt", "ss -npt", "ss -ant", "ss -lnu"]);

export type OutputProblem = { kind: Extract<FindingKind, "output-word-not-observed" | "output-columns" | "output-order">; line: string; detail: string; observation: string };

/**
 * 콘텐츠가 보여 주는 출력 한 줄을 같은 종류의 실제 출력과 견준다.
 * 값(주소·수·이름)은 보지 않는다. 장면마다 다르기 때문이다. 낱말(키워드, 깃발, 상태 이름)과 그 순서, 표라면 열 수를 본다.
 */
export function checkOutputLine(line: string, shapes: readonly ObservedShape[], summary: boolean): OutputProblem | null {
  if (!line.trim() || line.trim().startsWith("#")) return null;
  // 화면이 상태에 따라 채우는 줄(`${…}`)은 소스만 보고 판단하지 않는다.
  if (line.includes("${")) return null;
  if (shapes.length === 0) return null;
  const tokens = tokenize(line);
  const words = tokens.filter((token) => token.kind === "word").map((token) => token.text);
  const vocabulary = new Set(shapes.flatMap((shape) => [...shape.vocabulary]));
  // `명령 → 결과` 로 줄인 것이 출력의 낱말을 하나도 쓰지 않으면 출력이 아니라 풀이다("no listener").
  if (summary && !words.some((word) => vocabulary.has(word))) return null;
  const unknown = words.filter((word) => !vocabulary.has(word));
  const observation = shapes[0].observations[0];
  if (unknown.length > 0) {
    return { kind: "output-word-not-observed", line, detail: `${shapes.map((shape) => shape.commandClass).join(" / ")}: ${unknown.join(", ")}`, observation };
  }
  if (summary) return null;
  const columnsKnown = shapes.find((shape) => shape.columns !== null);
  const fields = line.trim().split(/\s+/).length;
  if (columnsKnown && shapes.length === 1 && fields !== columnsKnown.columns) {
    return { kind: "output-columns", line, detail: `${columnsKnown.commandClass}: ${fields} ≠ ${columnsKnown.columns}`, observation: columnsKnown.observations[0] };
  }
  const ordered = shapes.some((shape) => shape.lines.some((observed) => isSubsequence(words, observed)));
  if (!ordered && words.length > 1) {
    return { kind: "output-order", line, detail: `${shapes.map((shape) => shape.commandClass).join(" / ")}: ${words.join(" ")}`, observation };
  }
  return null;
}

/** 출력 주장 하나를 검사한다. 관찰이 없는 종류는 null(덮지 못함)로 알린다. */
export function checkAssertion(assertion: OutputAssertion, shapes: ReadonlyMap<string, ObservedShape>): { covered: boolean; problems: OutputProblem[] } {
  const classes = splitCompound(assertion.command).map(commandClass).filter(Boolean);
  if (classes.length === 0) return { covered: false, problems: [] };
  const known = classes.map((name) => shapes.get(name)).filter((shape): shape is ObservedShape => Boolean(shape));
  if (known.length === 0 || known.length < classes.length) return { covered: false, problems: [] };
  const problems: OutputProblem[] = [];
  for (const line of assertion.output) {
    const problem = checkOutputLine(line, known, assertion.summary);
    if (problem) problems.push(problem);
  }
  return { covered: true, problems };
}

// ── 주장과 그것을 말하는 곳 ─────────────────────────────────────────────────

export type Mention = { claim: string; file: string; line: number; said: string; text: string; chapters: string[] };

export function normalizeValue(value: string): string {
  const trimmed = value.trim().replace(/−/g, "-").replace(/,(?=\d{3}\b)/g, "");
  const number = Number(trimmed);
  if (trimmed !== "" && Number.isFinite(number)) return String(Number(number.toPrecision(12)));
  return trimmed.replace(/\s+/g, " ").toLowerCase();
}

export function sameValue(a: string, b: string, tolerance = 0): boolean {
  const left = Number(normalizeValue(a));
  const right = Number(normalizeValue(b));
  if (Number.isFinite(left) && Number.isFinite(right)) return Math.abs(left - right) <= tolerance + 1e-12;
  return normalizeValue(a) === normalizeValue(b);
}

/** 주장의 mentions 규칙으로 한 문자열 안에서 그 주장을 말하는 곳들을 찾는다. */
export function mentionsIn(claim: Claim, text: string): string[] {
  if (!claim.mentions) return [];
  const flags = new Set([...(claim.mentions.flags ?? ""), "g"]);
  const pattern = new RegExp(claim.mentions.pattern, [...flags].join(""));
  const said: string[] = [];
  for (const match of text.matchAll(pattern)) {
    const value = match[1] ?? match[0];
    said.push(claim.mentions.measure === "length" ? `${value} (${value.length})` : value);
  }
  return said;
}

/** 본문이 말한 값이 주장과 맞는가. at-most 는 길이·크기가 값을 넘지 않으면 맞다. */
export function mentionAgrees(claim: Claim, said: string): boolean {
  if (claim.predicate === "at-most") {
    const measured = claim.mentions?.measure === "length" ? Number(said.match(/\((\d+)\)$/)?.[1]) : Number(normalizeValue(said));
    return Number.isFinite(measured) && measured <= Number(claim.value);
  }
  return sameValue(said, claim.value, decimalTolerance(said));
}

/** 소수 자릿수만큼의 반올림은 같은 값으로 본다: 본문의 0.7616 은 0.761594 와 같다. */
export function decimalTolerance(said: string): number {
  const decimals = normalizeValue(said).split(".")[1]?.length ?? 0;
  return decimals === 0 ? 0 : 0.5 * 10 ** -decimals;
}

export function scopeContains(scope: string, chapters: readonly string[]): boolean {
  if (scope === "global") return true;
  if (chapters.length === 0) return false;
  return chapters.every((chapter) => chapter === scope || chapter.startsWith(`${scope}/`));
}

export function claimConflicts(claims: readonly Claim[]): Finding[] {
  const findings: Finding[] = [];
  const byKey = new Map<string, Claim[]>();
  for (const claim of claims) {
    if (claim.predicate === "supersedes" || claim.predicate === "contradicts") continue;
    const key = `${claim.subject}\u0000${claim.predicate}\u0000${claim.scope}`;
    byKey.set(key, [...(byKey.get(key) ?? []), claim]);
  }
  const superseded = new Set(claims.filter((claim) => claim.predicate === "supersedes" && claim.object).map((claim) => claim.object as string));
  for (const group of byKey.values()) {
    const live = group.filter((claim) => !superseded.has(claim.id));
    for (let i = 0; i < live.length; i += 1) {
      for (let j = i + 1; j < live.length; j += 1) {
        if (sameValue(live[i].value, live[j].value)) continue;
        findings.push({
          id: stableId("claim-vs-claim", live[i].id, live[j].id),
          kind: "claim-vs-claim",
          detail: `${live[i].subject}: ${live[i].value} ≠ ${live[j].value}`,
          refs: { claim: live[i].id, otherClaim: live[j].id },
          chapters: [],
        });
      }
    }
  }
  return findings;
}

// ── 확정(owner, D1)과 장부를 합친다 ─────────────────────────────────────────

export type ItemKind = "claim" | "finding";
export type Verdict = "confirmed" | "rejected";
export type FactDecision = {
  itemKind: ItemKind;
  itemId: string;
  digest: string;
  verdict: Verdict;
  note: string | null;
  version: number;
  decidedByUserId: string;
  decidedAt: number;
};

export type DecisionInput = { itemKind: ItemKind; itemId: string; digest: string; verdict: Verdict | "cleared"; note: string | null; expectedVersion: number };

/** 관리자 화면에서 오는 값을 믿지 않는다: 꼴과 길이를 본다. */
export function validateDecisionInput(value: unknown): DecisionInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid fact decision");
  const { itemKind, itemId, digest, verdict, note, expectedVersion } = value as Record<string, unknown>;
  if (itemKind !== "claim" && itemKind !== "finding") throw new Error("Invalid fact decision kind");
  if (typeof itemId !== "string" || !/^[a-z0-9][a-z0-9/._-]{0,159}$/.test(itemId)) throw new Error("Invalid fact decision item");
  if (typeof digest !== "string" || !/^[0-9a-f]{16}$/.test(digest)) throw new Error("Invalid fact decision digest");
  if (verdict !== "confirmed" && verdict !== "rejected" && verdict !== "cleared") throw new Error("Invalid fact decision verdict");
  if (note !== null && note !== undefined && (typeof note !== "string" || note.length > 1000)) throw new Error("Invalid fact decision note");
  if (typeof expectedVersion !== "number" || !Number.isSafeInteger(expectedVersion) || expectedVersion < 0) throw new Error("Invalid fact decision version");
  const trimmed = typeof note === "string" ? note.trim() : "";
  return { itemKind, itemId, digest, verdict, note: trimmed ? trimmed : null, expectedVersion };
}

/** 발견의 내용이 바뀌면(같은 자리의 다른 문장) 예전 판정은 낡은 것이다. */
export function findingDigest(finding: Pick<Finding, "kind" | "detail" | "refs">): string {
  return stableId(finding.kind, finding.detail, finding.refs.text ?? "", finding.refs.file ?? "");
}

export type LedgerClaim = Omit<Claim, "check" | "mentions"> & {
  file: string;
  digest: string;
  observed: { observation: string; value: string | null } | null;
  mentions: { file: string; line: number; said: string; agrees: boolean; chapters: string[] }[];
  mentionCount: number;
};
export type LedgerFinding = Finding & { known: string | null };
export type LedgerObservation = Pick<Observation, "id" | "environment" | "command" | "output" | "exitCode" | "capturedAt"> & { commandClass: string };
export type Ledger = {
  counts: { observations: number; assertions: number; covered: number; claims: number; findings: number; literals: number };
  coverage: { commandClass: string; assertions: number; observations: number }[];
  observations: LedgerObservation[];
  assertions: (OutputAssertion & { classes: string[]; covered: boolean; problems: number })[];
  claims: LedgerClaim[];
  findings: LedgerFinding[];
};

export type ItemStatus = "candidate" | "confirmed" | "rejected" | "stale";

export function itemStatus(digest: string, decision: FactDecision | undefined): ItemStatus {
  if (!decision) return "candidate";
  if (decision.digest !== digest) return "stale";
  return decision.verdict;
}

export type ReviewItem = {
  kind: ItemKind;
  id: string;
  digest: string;
  status: ItemStatus;
  version: number;
  decision: FactDecision | null;
};

export function reviewItems(ledger: Pick<Ledger, "claims" | "findings">, decisions: readonly FactDecision[]): ReviewItem[] {
  const byKey = new Map(decisions.map((decision) => [`${decision.itemKind}:${decision.itemId}`, decision]));
  const item = (kind: ItemKind, id: string, digest: string): ReviewItem => {
    const decision = byKey.get(`${kind}:${id}`);
    return { kind, id, digest, status: itemStatus(digest, decision), version: decision?.version ?? 0, decision: decision ?? null };
  };
  return [
    ...ledger.claims.map((claim) => item("claim", claim.id, claim.digest)),
    ...ledger.findings.map((finding) => item("finding", finding.id, findingDigest(finding))),
  ];
}

/**
 * 제안이 얼마나 맞았는가(Sillok 의 "제안은 확정과 따로 두어 잰다").
 * 주장은 제안한 쪽마다, 발견은 종류마다 owner 가 맞다·아니다 한 것을 센다. 아직 안 본 것은 세지 않는다.
 */
export function proposalAccuracy(ledger: Pick<Ledger, "claims" | "findings">, items: readonly ReviewItem[]) {
  const status = new Map(items.map((item) => [`${item.kind}:${item.id}`, item.status]));
  const tally = (groups: Map<string, ItemStatus[]>) =>
    [...groups].map(([key, values]) => ({
      key,
      confirmed: values.filter((value) => value === "confirmed").length,
      rejected: values.filter((value) => value === "rejected").length,
      pending: values.filter((value) => value === "candidate" || value === "stale").length,
    })).sort((a, b) => a.key.localeCompare(b.key));
  const claims = new Map<string, ItemStatus[]>();
  for (const claim of ledger.claims) claims.set(claim.proposedBy, [...(claims.get(claim.proposedBy) ?? []), status.get(`claim:${claim.id}`) ?? "candidate"]);
  const findings = new Map<string, ItemStatus[]>();
  for (const finding of ledger.findings) findings.set(finding.kind, [...(findings.get(finding.kind) ?? []), status.get(`finding:${finding.id}`) ?? "candidate"]);
  return { claims: tally(claims), findings: tally(findings) };
}
