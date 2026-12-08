// Boots the built image in unkernel and proves what the networking lessons need:
// iproute2 with `ip netns`, a routed path between namespaces, and source NAT with nftables.
//
//   node scripts/linux-image/verify.mjs <image.erofs>      (Node 24+, `unkernel` installed)
import { createKernel } from "unkernel";
import { resolve } from "node:path";

const image = resolve(process.argv[2] ?? "");
const vm = await createKernel({ distro: image });
let consoleText = "";
vm.onOutput((bytes) => { consoleText += Buffer.from(bytes).toString(); });
await new Promise((done) => setTimeout(done, 3000));
console.log("--- console (base messages)\n" + consoleText.split("\n").filter((line) => /kw-|base shell|Welcome|distro|overlay|cannot/i.test(line)).join("\n"));
const lab = `
set -eu
ip -V
nft --version
for ns in client router server; do ip netns add $ns; done
ip link add c0 netns client type veth peer name r0 netns router
ip link add r1 netns router type veth peer name s0 netns server
ip -n client addr add 10.0.1.2/24 dev c0
ip -n router addr add 10.0.1.1/24 dev r0
ip -n router addr add 203.0.113.1/24 dev r1
ip -n server addr add 203.0.113.20/24 dev s0
for pair in client:c0 router:r0 router:r1 server:s0; do ip -n \${pair%%:*} link set \${pair##*:} up; done
for ns in client router server; do ip -n $ns link set lo up; done
ip -n client route add default via 10.0.1.1
ip netns exec router sysctl -q -w net.ipv4.ip_forward=1
echo "--- before NAT: the server has no route back, so the ping must fail"
ip netns exec client ping -c 1 -W 1 203.0.113.20 >/dev/null 2>&1 && echo UNEXPECTED_REPLY || echo no-reply-as-expected
ip netns exec router nft add table ip nat
ip netns exec router nft 'add chain ip nat postrouting { type nat hook postrouting priority srcnat; }'
echo "--- which NAT expressions this kernel accepts"
for rule in "counter" "oifname r1 counter" "masquerade" "snat to 203.0.113.1" "oifname r1 snat to 203.0.113.1"; do
  if ip netns exec router nft add rule ip nat postrouting $rule 2>/tmp/nfterr; then echo "ok: $rule"; else echo "refused: $rule ($(cat /tmp/nfterr | head -1))"; fi
done
ip netns exec router nft flush chain ip nat postrouting
ip netns exec router nft add rule ip nat postrouting oifname r1 counter masquerade 2>/dev/null \
  || ip netns exec router nft add rule ip nat postrouting oifname r1 counter snat to 203.0.113.1
echo "--- after NAT"
ip netns exec client ping -c 2 -W 2 203.0.113.20 | tail -2
ip netns exec router nft list ruleset
ip netns exec router conntrack -L 2>/dev/null | head -3 || true
ip netns list | sort | tr '\\n' ' '
echo
echo LAB_DONE
`;
const probe = await vm.exec("sh", ["-c", "cat /etc/os-release | head -2; cat /usr/lib/kw-distro 2>&1; echo PATH=$PATH; ls -l /sbin/ip /bin/ip /usr/sbin/ip /usr/sbin/nft /sbin/nft 2>&1; mount | head -8"], { user: "root" });
console.log("--- image probe\n" + probe.stdout + probe.stderr);
const result = await vm.exec("sh", ["-c", lab], { user: "root" });
console.log(result.stdout);
if (result.stderr) console.error(result.stderr);
const out = result.stdout;
const checks = [
  ["iproute2 present", /ip utility, iproute2/.test(out)],
  ["nftables present", /nftables v/.test(out)],
  ["no reply before NAT", /no-reply-as-expected/.test(out) && !/UNEXPECTED_REPLY/.test(out)],
  ["ping through NAT", /2 packets transmitted, 2 (packets )?received/.test(out)],
  ["NAT rule counted packets", /counter packets [1-9]\d* bytes \d+ (masquerade|snat to 203\.0\.113\.1)/.test(out)],
  ["script finished", /LAB_DONE/.test(out) && result.exitCode === 0],
];
// DNS for the name-resolution lesson: dnsmasq answers on the router, drill asks from the client.
// The namespaces of the lab above are still there.
const dnsScript = `
ip netns exec router dnsmasq --no-resolv --no-hosts --user=root --listen-address=10.0.1.1 --bind-interfaces \\
  --local=/lab.test/ --host-record=api.lab.test,10.30.0.8,60 --txt-record=api.lab.test,owner=platform --pid-file=/tmp/dnsmasq.pid
echo dnsmasq_exit=$?
sleep 0.5
echo "--- A"; ip netns exec client drill @10.0.1.1 api.lab.test A
echo "--- TXT"; ip netns exec client drill @10.0.1.1 api.lab.test TXT
echo "--- missing name"; ip netns exec client drill @10.0.1.1 nope.lab.test A
echo "--- nslookup"; ip netns exec client nslookup api.lab.test 10.0.1.1
echo DNS_DONE
`;
const dns = await vm.exec("sh", ["-c", dnsScript], { user: "root" });
console.log(dns.stdout);
if (dns.stderr) console.error(dns.stderr);
checks.push(
  ["dnsmasq starts", /dnsmasq_exit=0/.test(dns.stdout)],
  ["drill gets the A record with its TTL", /api\.lab\.test\.\s+\d+\s+IN\s+A\s+10\.30\.0\.8/.test(dns.stdout)],
  ["drill gets the TXT record", /api\.lab\.test\.\s+\d+\s+IN\s+TXT\s+"owner=platform"/.test(dns.stdout)],
  ["a missing name is NXDOMAIN", /rcode: NXDOMAIN/.test(dns.stdout)],
  ["DNS script finished", /DNS_DONE/.test(dns.stdout)],
);
// In GitHub Actions, keep what the tools printed where it can be read without the log (annotations).
if (process.env.GITHUB_ACTIONS) {
  const { statSync } = await import("node:fs");
  const note = (title, text) => console.log(`::notice title=${title}::${text.trim().slice(0, 3500).replaceAll("%", "%25").replaceAll("\r", "").replaceAll("\n", "%0A")}`);
  note("image size", `${statSync(process.argv[2]).size} bytes`);
  note("dns", dns.stdout + (dns.stderr ? `\nSTDERR\n${dns.stderr}` : ""));
}
let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed += 1;
}
try { await vm.stop(); } catch {}
process.exit(failed ? 1 : 0);
