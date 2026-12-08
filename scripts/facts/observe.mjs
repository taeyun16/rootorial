// 관찰: 실제 도구를 돌려 출력을 그대로 적는다. 장부의 맨 아래 층(원문)이다(docs/fact-ledger.md 1절).
// 한 번 적은 관찰은 고치지 않는다. 파일 이름이 내용의 해시라서, 같은 출력은 같은 파일이 되고 다른 출력은 새 파일이 된다.
//
//   node scripts/facts/observe.mjs --kernel [image.erofs]   실습 이미지의 커널(unkernel)에서 모든 실습 단계를 돌린다. Node 24+
//   sudo node scripts/facts/observe.mjs --host               이 Linux 의 네트워크 namespace 에서 탐침 명령을 돌린다(root)
//   node scripts/facts/observe.mjs --python                  주장의 python 검사(check)를 돌린다
//   --dry-run                                               적지 않고 무엇이 새로 생길지만 센다
import { execFileSync, execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { stableId } from "../../src/features/facts/facts.ts";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "../..");
const OUT = join(ROOT, "facts/observations");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const by = process.env.FACTS_CAPTURED_BY ?? "scripts/facts/observe.mjs";
const now = new Date().toISOString();
let written = 0;
let unchanged = 0;

function record({ environment, setup, command, output, exitCode }) {
  const body = { environment, setup: setup || undefined, command, output: output.replace(/\r/g, "").replace(/\s+$/, ""), exitCode };
  const id = stableId(body.environment, body.setup ?? "", body.command, body.output, String(body.exitCode ?? ""));
  const dir = join(OUT, environment.split(" ")[0]);
  const path = join(dir, `${id}.json`);
  if (existsSync(path)) {
    unchanged += 1;
    return id;
  }
  written += 1;
  if (dryRun) console.log(`  new: ${environment.split(" ")[0]} ${command}`);
  if (!dryRun) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(path, `${JSON.stringify({ id, ...body, capturedBy: by, capturedAt: now }, null, 2)}\n`);
  }
  return id;
}

// ── 실습 이미지의 커널 ───────────────────────────────────────────────────────

async function kernel(imageArg) {
  const { createKernel } = await import("unkernel");
  const { kernelLabs } = await import(new URL("../../src/features/linux-runtime/kernel-labs.ts", import.meta.url));
  const imageInfo = JSON.parse(readFileSync(join(ROOT, "src/features/linux-runtime/network-image.json"), "utf8"));
  let image = imageArg;
  if (!image) {
    const parts = join(ROOT, "public/linux", `rootorial-net-${imageInfo.sha256.slice(0, 12)}`);
    const manifest = JSON.parse(readFileSync(join(parts, "manifest.json"), "utf8"));
    image = join(tmpdir(), `rootorial-net-${imageInfo.sha256.slice(0, 12)}.erofs`);
    writeFileSync(image, Buffer.concat(manifest.parts.map((_, index) => readFileSync(join(parts, `${String(index).padStart(3, "0")}.part`)))));
  }
  const PROMPT = "~ ⇒ ";
  const ansi = new RegExp(`${String.fromCharCode(27)}\\[[0-9;?]*[a-zA-Z]`, "g");
  const strip = (text) => text.replace(ansi, "").replace(/\r/g, "");
  for (const lab of Object.values(kernelLabs)) {
    const vm = await createKernel({ distro: resolve(image), cmdline: "console=hvc0 rdinit=/init kw.user=root", memoryMiB: 256 });
    let output = "";
    vm.onOutput((bytes) => { output += Buffer.from(bytes).toString(); });
    const waitForPrompt = async (from, timeoutMs) => {
      const started = Date.now();
      while (Date.now() - started < timeoutMs) {
        const text = strip(output.slice(from));
        if (text.endsWith(PROMPT)) return text;
        await new Promise((done) => setTimeout(done, 25));
      }
      throw new Error(`${lab.id}: no prompt`);
    };
    try {
      await waitForPrompt(0, 30_000);
      const version = (await vm.exec("uname", ["-r"], { user: "root" })).stdout.trim();
      const iproute = (await vm.exec("ip", ["-V"], { user: "root" })).stdout.trim().replace(/^ip utility, /, "").split(",")[0];
      const environment = `unkernel · Linux ${version} · ${iproute} · ${imageInfo.tag}`;
      const setup = await vm.exec("sh", ["-c", `set -e\n${lab.setup}`], { user: "root" });
      if (setup.exitCode !== 0) throw new Error(`${lab.id}: setup exited ${setup.exitCode}`);
      let previous = `# lab ${lab.id}\n${lab.setup.trim()}`;
      for (const step of lab.steps) {
        const from = output.length;
        vm.write(`${step.command}\n`);
        const body = (await waitForPrompt(from, 20_000)).slice(0, -PROMPT.length);
        const printed = body.slice(body.indexOf("\n") + 1);
        record({ environment, setup: previous, command: step.command, output: printed });
        previous = `${previous}\n${step.command}`;
      }
      console.log(`${lab.id}: ${lab.steps.length} steps`);
    } finally {
      try { await vm.stop(); } catch {}
    }
  }
}

// ── 이 Linux 의 네트워크 namespace ───────────────────────────────────────────

const HOST_SETUP = String.raw`
for ns in rf-host rf-router rf-remote rf-links rf-bare; do ip netns del $ns 2>/dev/null || true; ip netns add $ns; done
# rf-links: 링크 상태마다 하나씩. tap 은 읽는 쪽이 없으면 carrier 가 없다(물리 NIC 에 케이블이 빠진 것과 같은 DOWN·NO-CARRIER).
ip -n rf-links tuntap add tap0 mode tap; ip -n rf-links link set tap0 address 02:00:00:00:00:10; ip -n rf-links link set tap0 up
ip -n rf-links link add eth1 type veth peer name eth1p; ip -n rf-links link set eth1 address 02:00:00:00:00:11; ip -n rf-links link set eth1p address 02:00:00:00:00:13
ip -n rf-links link add veth0 type veth peer name veth0p; ip -n rf-links link set veth0 address 02:00:00:00:00:12; ip -n rf-links link set veth0p address 02:00:00:00:00:14; ip -n rf-links link set veth0 up
ip -n rf-links addr add 10.0.0.2/24 dev tap0
ip netns exec rf-links nft -f - <<'NFT'
table ip nat {
  chain prerouting { type nat hook prerouting priority dstnat; policy accept; }
  chain postrouting { type nat hook postrouting priority srcnat; policy accept; }
}
NFT
ip link add eth0 netns rf-host type veth peer name eth0 netns rf-router
ip link add eth0 netns rf-remote type veth peer name eth1 netns rf-router
ip -n rf-host link set lo up; ip -n rf-router link set lo up; ip -n rf-remote link set lo up
ip -n rf-host link set eth0 address 02:00:00:00:00:02; ip -n rf-router link set eth0 address 02:00:00:00:00:01
ip -n rf-router link set eth1 address 02:00:00:00:01:01; ip -n rf-remote link set eth0 address 02:00:00:00:01:20
ip -n rf-host addr add 10.20.0.2/24 dev eth0; ip -n rf-host link set eth0 up
ip -n rf-router addr add 10.20.0.1/24 dev eth0; ip -n rf-router link set eth0 up
ip -n rf-router addr add 203.0.113.1/24 dev eth1; ip -n rf-router link set eth1 up
ip -n rf-remote addr add 203.0.113.20/24 dev eth0; ip -n rf-remote link set eth0 up
ip -n rf-remote route add default via 203.0.113.1
ip netns exec rf-router sysctl -qw net.ipv4.ip_forward=1
ip -n rf-host route add default via 10.20.0.254 dev eth0 metric 100 onlink
ip -n rf-host route add 203.0.113.0/24 via 10.20.0.1 dev eth0 metric 20
ip -n rf-host route add 198.51.100.0/24 via 10.20.0.1 dev eth0 metric 20
ip -n rf-host route add 198.51.100.0/24 via 10.20.0.1 dev eth0 metric 50
ip -n rf-router link add br0 type bridge; ip -n rf-router link set br0 up
ip -n rf-router link add veth-cli-host type veth peer name veth-cli
ip -n rf-router link set veth-cli-host master br0; ip -n rf-router link set veth-cli-host up; ip -n rf-router link set veth-cli up
ip netns exec rf-router nft -f - <<'NFT'
table ip nat {
  chain postrouting {
    type nat hook postrouting priority srcnat; policy accept;
    ip saddr 10.20.0.0/24 oifname "eth1" snat to 203.0.113.1
  }
}
NFT
mkdir -p /etc/netns/rf-host
printf 'nameserver 10.20.0.1\n' > /etc/netns/rf-host/resolv.conf
printf '127.0.0.1 localhost\n' > /etc/netns/rf-host/hosts
ip netns exec rf-router dnsmasq --no-resolv --no-hosts --listen-address=10.20.0.1 --bind-interfaces --pid-file=/tmp/rf-dnsmasq.pid --address=/api.internal/10.30.0.8 --local-ttl=60 --port=53
serve() {
  for attempt in 1 2 3; do
    setsid -f ip netns exec rf-remote python3 -m http.server "$1" --bind 203.0.113.20 >/dev/null 2>&1 </dev/null
    for i in $(seq 50); do ip netns exec rf-remote ss -lnt | grep -q ":$1 " && return 0; sleep 0.1; done
  done
  echo "http server on $1 did not start" >&2
  return 1
}
serve 8080
serve 8081
`;

const HOST_TEARDOWN = String.raw`
kill $(cat /tmp/rf-dnsmasq.pid 2>/dev/null) 2>/dev/null || true
pkill -f 'http.server 808[01] --bind 203.0.113.20' 2>/dev/null || true
for ns in rf-host rf-router rf-remote rf-links rf-bare; do ip netns del $ns 2>/dev/null || true; done
rm -rf /etc/netns/rf-host
`;

/** [어느 namespace 에서, 학습자가 보는 명령, 실제로 돌릴 것(없으면 명령 그대로), 그 전에 바꾼 것(관찰의 setup 에 적는다)] */
const HOST_PROBES = [
  ["rf-host", "ip -br link"],
  ["rf-host", "ip -br addr"],
  ["rf-host", "ip -br -4 addr"],
  ["rf-host", "ip -4 addr show dev eth0"],
  ["rf-host", "ip route show"],
  ["rf-host", "ip -4 route show"],
  ["rf-host", "ip route get 203.0.113.20"],
  ["rf-host", "ip route get 198.51.100.8"],
  ["rf-host", "ip route get fibmatch 198.51.100.8"],
  ["rf-host", "ip route get 10.20.0.44"],
  ["rf-host", "ip neigh show 10.20.0.1", "getent hosts api.internal >/dev/null; ip neigh show 10.20.0.1"],
  ["rf-host", "cat /sys/class/net/eth0/carrier"],
  ["rf-host", "sysctl net.ipv4.ip_forward"],
  ["rf-host", "sysctl net.ipv4.ip_default_ttl"],
  ["rf-host", "getconf PAGESIZE"],
  ["rf-router", "sysctl net.ipv4.ip_forward"],
  ["rf-remote", "ss -lnt", "ss -lnt '( sport = :8080 or sport = :8081 )'"],
  ["rf-remote", "ss -lntp", "ss -lntp '( sport = :8080 )'"],
  ["rf-host", "curl -sS -o /dev/null -w '%{http_code}\\n' http://203.0.113.20:8080/"],
  ["rf-host", "curl -sS http://203.0.113.20:9/", "curl -sS -m 2 http://203.0.113.20:9/"],
  ["rf-host", "curl -sS http://nowhere.internal/", "curl -sS -m 3 http://nowhere.internal/"],
  ["rf-host", "nc -vz 203.0.113.20 8080", "nc -vz -w 2 203.0.113.20 8080"],
  ["rf-host", "nc -vz 203.0.113.20 9", "nc -vz -w 2 203.0.113.20 9"],
  ["rf-host", "getent ahostsv4 api.internal"],
  ["rf-host", "getent hosts api.internal"],
  ["rf-host", "dig +noall +answer api.internal"],
  ["rf-host", "dig api.internal"],
  ["rf-host", "traceroute -n -m 1 203.0.113.20", "traceroute -n -m 1 -w 1 203.0.113.20"],
  ["rf-links", "ip -br link"],
  ["rf-links", "ip -br addr"],
  ["rf-links", "ip link show tap0"],
  ["rf-links", "cat /sys/class/net/tap0/carrier"],
  ["rf-links", "ip -br link show lo"],
  ["rf-links", "ip -br addr show lo"],
  ["rf-links", "ip route get 127.0.0.1", "ip link set lo up; ip route get 127.0.0.1"],
  ["rf-links", "ip route get 192.0.2.1"],
  ["rf-links", "ip route get 10.0.0.9"],
  ["rf-links", "ss -lnt"],
  ["rf-links", "nft add rule ip nat prerouting ip saddr 10.20.0.0/24 snat to 203.0.113.10"],
  ["rf-links", "nft list chain ip nat postrouting"],
  ["rf-bare", "ip -br link"],
  ["rf-bare", "ip -br link show lo"],
  ["rf-bare", "ip route get 127.0.0.1"],
  ["rf-host", "ip route get 203.0.113.20", "ip route del default; ip route del 203.0.113.0/24; ip route get 203.0.113.20; ip route add 203.0.113.0/24 via 10.20.0.1 dev eth0 metric 20; ip route add default via 10.20.0.254 dev eth0 metric 100 onlink", "ip route del default; ip route del 203.0.113.0/24"],
  ["rf-host", "curl -sS -w '\\nHTTP %{http_code}\\n' http://203.0.113.20:8080/health", "curl -sS -o /dev/null -w '\\nHTTP %{http_code}\\n' http://203.0.113.20:8080/health"],
  ["rf-router", "bridge link"],
  ["rf-router", "ip link add veth-client-host type veth peer name veth-client"],
  ["rf-router", "ip link add veth-app-host type veth peer name veth-app"],
  ["rf-router", "nft list chain ip nat postrouting"],
  ["rf-router", "nft list ruleset"],
  ["rf-router", "conntrack -L", "ip netns exec rf-host curl -s -o /dev/null http://203.0.113.20:8080/; conntrack -L 2>&1"],
  ["rf-router", "tcpdump -env -i eth0 'host 203.0.113.20'", "(timeout 3 tcpdump -nenv -c 2 -i eth0 'host 203.0.113.20' 2>/dev/null &) ; sleep 0.7; ip netns exec rf-host curl -s -o /dev/null http://203.0.113.20:8080/; sleep 1.5"],
  ["rf-router", "tcpdump -env -i eth1 'host 203.0.113.20'", "(timeout 3 tcpdump -nenv -c 2 -i eth1 'host 203.0.113.20' 2>/dev/null &) ; sleep 0.7; ip netns exec rf-host curl -s -o /dev/null http://203.0.113.20:8080/; sleep 1.5"],
  ["rf-remote", "tcpdump -nn 'tcp port 8080'", "(timeout 3 tcpdump -nn -c 6 -i eth0 'tcp port 8080' 2>/dev/null &) ; sleep 0.7; ip netns exec rf-host curl -s -o /dev/null http://203.0.113.20:8080/; sleep 1.5"],
  ["rf-remote", "tcpdump -ni eth0 'tcp port 8080'", "(timeout 3 tcpdump -ni eth0 -c 3 'tcp port 8080' 2>/dev/null &) ; sleep 0.7; ip netns exec rf-host curl -s -o /dev/null http://203.0.113.20:8080/; sleep 1.5"],
];

function host() {
  if (process.getuid?.() !== 0) throw new Error("--host needs root (network namespaces)");
  const kernelVersion = execSync("uname -r").toString().trim();
  const iproute = execSync("ip -V").toString().trim().replace(/^ip utility, /, "").split(",")[0];
  const environment = `host · Linux ${kernelVersion} · ${iproute}`;
  try {
    execFileSync("bash", ["-c", `set -e\n${HOST_SETUP}`], { stdio: ["ignore", "ignore", "inherit"] });
    for (const [ns, command, actual, before] of HOST_PROBES) {
      let output;
      let exitCode = 0;
      try {
        output = execFileSync("ip", ["netns", "exec", ns, "bash", "-c", `{ ${actual ?? command}\n} 2>&1`], { timeout: 15_000 }).toString();
      } catch (error) {
        output = `${error.stdout ?? ""}`;
        exitCode = error.status ?? 1;
      }
      // 시각, 걸린 시간, 임시 포트, pid 처럼 돌릴 때마다 바뀌는 값은 0 으로 바꿔 적는다. 값의 자리라 꼴을 보는 데는
      // 상관없고, 같은 관찰이 매번 새 파일이 되지 않는다. 바꾼 자리는 docs/fact-ledger.md 1절에 적었다.
      output = output
        .replace(/;; (WHEN|Query time|MSG SIZE).*$/gm, ";; $1: …")
        .replace(/^\d{2}:\d{2}:\d{2}\.\d{6}/gm, "00:00:00.000000")
        .replace(/\b\d+\.\d{3} ms\b/g, "0.000 ms")
        .replace(/\bid:? \d+\b/g, (match) => match.replace(/\d+$/, "0"))
        .replace(/\d+ flow entries/g, "0 flow entries")
        .replace(/: (\d+)\+ /g, ": 0+ ")
        .replace(/cksum 0x[0-9a-f]+ \(incorrect -> 0x[0-9a-f]+\)/g, "cksum 0x0 (incorrect -> 0x0)")
        .replace(/((?:\d{1,3}\.){3}\d{1,3})\.\d{5}\b/g, "$1.0")
        .replace(/(dport|sport)=\d{5}\b/g, "$1=0")
        .replace(/\b(seq|ack|win|val|ecr|sport|cksum) \d+/g, "$1 0")
        .replace(/sport=\d+/g, "sport=0")
        .replace(/\bport \d{5}\b/g, "port 0")
        .replace(/users:\(\("python3",pid=\d+,fd=\d+\)\)/g, 'users:(("python3",pid=0,fd=0))')
        .replace(/^(tcp\s+\d+\s+)\d+/gm, "$1" + "0")
        .replace(/mark=\d+ use=\d+/g, "mark=0 use=1");
      // conntrack 은 흐름을 해시 순서로 늘어놓는다. 줄의 순서는 뜻이 없어 정렬해 둔다.
      if (command.startsWith("conntrack")) output = output.split("\n").sort().join("\n");
      record({ environment, setup: `# namespace ${ns}\n${HOST_SETUP.trim()}${before ? `\n# then, in ${ns}: ${before}` : ""}`, command, output, exitCode });
    }
  } finally {
    execFileSync("bash", ["-c", HOST_TEARDOWN], { stdio: "ignore" });
  }
}

// ── 주장의 python 검사 ───────────────────────────────────────────────────────

async function python() {
  const files = readdirSync(join(ROOT, "facts/claims")).filter((name) => name.endsWith(".json"));
  const version = execSync("python3 -c \"import sys, numpy; print(f'Python {sys.version.split()[0]} · NumPy {numpy.__version__}')\"").toString().trim();
  const environment = `python · ${version}`;
  for (const name of files) {
    for (const claim of JSON.parse(readFileSync(join(ROOT, "facts/claims", name), "utf8")).claims) {
      if (claim.check?.kind !== "python") continue;
      const output = execFileSync("python3", ["-I", "-c", claim.check.code]).toString();
      record({ environment, command: claim.check.code, output });
    }
  }
}

if (args.includes("--kernel")) await kernel(args[args.indexOf("--kernel") + 1]?.startsWith("--") ? undefined : args[args.indexOf("--kernel") + 1]);
if (args.includes("--host")) host();
if (args.includes("--python")) await python();
console.log(`${dryRun ? "would write" : "wrote"} ${written} new observation(s); ${unchanged} already recorded`);
