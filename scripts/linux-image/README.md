# 네트워킹 실습용 게스트 이미지

unkernel 의 기본 Alpine 이미지에는 BusyBox `ip`(netns 없음)만 있고 `nft` 가 없다. 이 폴더는 그 이미지에
`packages.txt` 의 패키지(iproute2, nftables, tcpdump, conntrack-tools, dnsmasq, drill)를 더한 이미지를 만든다.

- `build.sh <출력 폴더>`: 기본 이미지를 받아 체크섬을 확인하고, 커널의 erofs 드라이버로 풀어(`sudo mount`)
  Alpine 컨테이너에서 aarch64 패키지를 설치한 뒤 `kwroot` 라벨의 erofs 로 다시 만든다. docker 와 sudo 가 필요하다.
- `verify.mjs <이미지>`: unkernel 로 부팅해 namespace 셋을 veth 로 잇고, NAT 전에는 응답이 없고 SNAT 뒤에는
  ping 이 통하며 규칙의 카운터가 오르는지 확인한다.
- `.github/workflows/linux-image.yml`: PR 에서는 만들고 검증만, main 에서는 체크섬 이름의 릴리스
  (`linux-image-<sha256 앞 12자>`)에 올린다. 같은 이름이 있으면 건너뛴다.

알아 둘 것(2026-12-07, unkernel 0.3.0 에서 확인):

- 압축하지 않는다. 게스트 커널이 lz4 가 쓰는 여러 페이지 매핑을 못 하고(`vmap: cannot map 4 non-contiguous pages`),
  Alpine 의 mkfs.erofs 에는 zstd 가 없다. 크기는 약 17.5MB 이고 브라우저는 범위 요청으로 필요한 블록만 읽는다.
- 이 커널(unkernel 0.3.0)의 nftables 에 없는 것. 규칙을 넣으면 `Error: Could not process rule: No such file or directory` 가 난다.
  - `masquerade`: NAT 는 `snat to <주소>` 로 한다.
  - `ct` 표현(`ct state established` 등): conntrack 자체(NAT, `conntrack -L`)는 동작하지만 규칙에서 연결 상태를 볼 수 없다.
    방화벽 실습은 응답 방향을 규칙으로 따로 적고, 보통의 커널에서는 `ct state established accept` 가 그 일을 한다고 알려 준다.
  - `inet` 계열 table: `ip` 계열(`nft add table ip filter`)을 쓴다.
  새 unkernel 버전에서 이것들이 생기면 실습을 원래 꼴로 되돌린다(`verify-labs.mjs` 가 바로 알려 준다).
- 패키지는 스크립트 없이(`--no-scripts`) 설치한다. 아키텍처가 달라 컨테이너에서 실행할 수 없기 때문이다.

## 실습 정의와 검증

- 실습은 `src/features/linux-runtime/kernel-labs.ts` 에 있다. 장마다 준비 스크립트(namespace 로 다른 컴퓨터를 만든다)와
  학습자가 누르는 단계, 단계마다 커널이 실제로 내야 하는 출력(`expect`)이 있다. 학습자의 셸이 그 장의 호스트(10.20.0.2)거나
  NAT 장에서는 라우터다.
- `verify-labs.mjs <이미지>` 는 학습자처럼 콘솔에 한 줄씩 쳐서 모든 단계의 출력을 확인한다. PR 이 실습이나 고정한 이미지를
  바꾸면 `linux-image.yml` 의 `labs` job 이 고정한 릴리스 이미지로 돌린다. Node 24 가 필요하다(unkernel 의 요구).
- 사이트는 `network-image.json` 에 고정한 릴리스를 쓴다. `npm run linux:ensure`(빌드의 일부)가 그것을 받아 크기와 sha256 을
  확인한 뒤 `public/linux/rootorial-net-<sha 앞 12자>/` 에 1MiB 조각과 `manifest.json` 으로 나눠 둔다.
  Cloudflare 의 정적 자산은 Range 요청을 무시해서(2026-12-07 운영에서 `Range: bytes=0-9` 가 200 과 파일 전체를 돌려줬다)
  SDK 의 HTTP 디스크를 쓸 수 없다. 브라우저는 `src/components/linux/chunked-image-disk.ts` 로 게스트가 읽는 조각만 받아
  sha256 을 확인한다. 조각은 `public/_headers` 로 1년 캐시한다(경로에 이미지 체크섬이 들어 있어 바뀌면 경로가 바뀐다).
- 이미지를 바꾸는 순서: `packages.txt` 나 `build.sh` 를 고쳐 합친다 → main 에서 새 릴리스가 생긴다 →
  `network-image.json` 의 tag·sha256·size 를 그 릴리스로 바꾸는 PR 을 낸다(`labs` job 이 새 이미지로 실습을 돌린다).
