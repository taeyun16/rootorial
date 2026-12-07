# 네트워킹 실습용 게스트 이미지

unkernel 의 기본 Alpine 이미지에는 BusyBox `ip`(netns 없음)만 있고 `nft` 가 없다. 이 폴더는 그 이미지에
`packages.txt` 의 패키지(iproute2, nftables, tcpdump, conntrack-tools)를 더한 이미지를 만든다.

- `build.sh <출력 폴더>`: 기본 이미지를 받아 체크섬을 확인하고, 커널의 erofs 드라이버로 풀어(`sudo mount`)
  Alpine 컨테이너에서 aarch64 패키지를 설치한 뒤 `kwroot` 라벨의 erofs 로 다시 만든다. docker 와 sudo 가 필요하다.
- `verify.mjs <이미지>`: unkernel 로 부팅해 namespace 셋을 veth 로 잇고, NAT 전에는 응답이 없고 SNAT 뒤에는
  ping 이 통하며 규칙의 카운터가 오르는지 확인한다.
- `.github/workflows/linux-image.yml`: PR 에서는 만들고 검증만, main 에서는 체크섬 이름의 릴리스
  (`linux-image-<sha256 앞 12자>`)에 올린다. 같은 이름이 있으면 건너뛴다.

알아 둘 것(2026-12-07, unkernel 0.3.0 에서 확인):

- 압축하지 않는다. 게스트 커널이 lz4 가 쓰는 여러 페이지 매핑을 못 하고(`vmap: cannot map 4 non-contiguous pages`),
  Alpine 의 mkfs.erofs 에는 zstd 가 없다. 크기는 약 17.5MB 이고 브라우저는 범위 요청으로 필요한 블록만 읽는다.
- `masquerade` 는 이 커널에 없다(`No such file or directory`). NAT 는 `snat to <주소>` 로 한다.
- 패키지는 스크립트 없이(`--no-scripts`) 설치한다. 아키텍처가 달라 컨테이너에서 실행할 수 없기 때문이다.
