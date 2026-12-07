import {
  chapterId,
  getCurriculum,
  type Curriculum,
  type CurriculumChapter,
  type Locale,
} from "../../data/curriculum.ts";

export type ConceptQuestionVersionContract = {
  version: number;
  label: string;
  correctAnswer: string;
  answers: readonly string[];
};

export type ConceptQuestionContract = ConceptQuestionVersionContract & {
  status: "active" | "retired";
};

export const conceptQuestionHistory = {
  "transformer-from-zero/vectors/orientation": {
    1: {
      version: 1,
      label: "브로드캐스팅 방향",
      correctAnswer: "row-column",
      answers: ["row-column", "flat", "error"],
    },
  },
  "transformer-from-zero/vectors/normalization": {
    1: {
      version: 1,
      label: "영벡터 정규화",
      correctAnswer: "undefined",
      answers: ["zero", "undefined", "one"],
    },
  },
  "transformer-from-zero/vectors/tensor-shape": {
    1: {
      version: 1,
      label: "텐서 입력 shape",
      correctAnswer: "2-4-8",
      answers: ["4-8", "2-4-8", "8-4-2"],
    },
  },
  "transformer-from-zero/vectors/broadcast-shape": {
    1: {
      version: 1,
      label: "보정값 브로드캐스팅",
      correctAnswer: "shape-kept",
      answers: ["shape-kept", "shape-expanded", "cannot-add"],
    },
  },
  "transformer-from-zero/vectors/dot-product": {
    1: {
      version: 1,
      label: "직교 벡터 내적",
      correctAnswer: "zero",
      answers: ["zero", "one", "negative"],
    },
  },
  "transformer-from-zero/vectors/attention-context": {
    1: {
      version: 1,
      label: "Attention 컨텍스트 shape",
      correctAnswer: "3-4",
      answers: ["3-4", "3-3", "4-4"],
    },
  },
  "transformer-from-zero/optimization/loss-role": {
    1: {
      version: 1,
      label: "MSE 손실의 역할",
      correctAnswer: "scalar-summary",
      answers: ["scalar-summary", "parameter-vector", "accuracy-label"],
    },
  },
  "transformer-from-zero/optimization/gradient-direction": {
    1: {
      version: 1,
      label: "Gradient 반대 방향",
      correctAnswer: "subtract-gradient",
      answers: ["subtract-gradient", "add-gradient", "ignore-gradient"],
    },
  },
  "transformer-from-zero/optimization/learning-rate": {
    1: {
      version: 1,
      label: "과도한 학습률",
      correctAnswer: "overshoot-diverge",
      answers: ["overshoot-diverge", "always-faster", "changes-minimum"],
    },
  },
  "transformer-from-zero/optimization/gradient-shape": {
    1: {
      version: 1,
      label: "Gradient shape",
      correctAnswer: "same-as-weights",
      answers: ["same-as-weights", "one-scalar", "same-as-batch"],
    },
  },
  "transformer-from-zero/optimization/sse-mse-scale": {
    1: {
      version: 1,
      label: "SSE에서 MSE로의 gradient scale",
      correctAnswer: "divide-by-batch-size",
      answers: ["divide-by-batch-size", "unchanged", "multiply-by-batch-size"],
    },
  },
  "transformer-from-zero/neural-networks/logit-to-probability": {
    1: {
      version: 1,
      label: "Logit에서 확률로",
      correctAnswer: "sigmoid-maps-logit-to-probability",
      answers: [
        "sigmoid-maps-logit-to-probability",
        "threshold-creates-probability",
        "bce-creates-logit",
      ],
    },
  },
  "transformer-from-zero/neural-networks/bce-penalty": {
    1: {
      version: 1,
      label: "BCE와 확신한 오답",
      correctAnswer: "confident-wrong-costs-most",
      answers: [
        "confident-wrong-costs-most",
        "near-threshold-costs-most",
        "same-accuracy-same-loss",
      ],
    },
  },
  "transformer-from-zero/neural-networks/activation-purpose": {
    1: {
      version: 1,
      label: "Hidden activation의 역할",
      correctAnswer: "nonlinearity-bends-boundaries",
      answers: [
        "nonlinearity-bends-boundaries",
        "depth-alone-solves-xor",
        "activation-only-changes-speed",
      ],
    },
  },
  "transformer-from-zero/neural-networks/xor-hidden-features": {
    1: {
      version: 1,
      label: "XOR hidden feature 결합",
      correctAnswer: "combine-hidden-features",
      answers: ["combine-hidden-features", "copy-first-input", "average-labels"],
    },
  },
  "transformer-from-zero/neural-networks/layer-shapes": {
    1: {
      version: 1,
      label: "2→2→1 layer shape",
      correctAnswer: "two-hidden-activations-one-logit",
      answers: [
        "two-hidden-activations-one-logit",
        "batch-becomes-hidden",
        "one-logit-total",
      ],
    },
    2: {
      version: 2,
      label: "W¹ gradient shape",
      correctAnswer: "gradient-matches-first-weights",
      answers: [
        "gradient-matches-first-weights",
        "hidden-activation-gradient",
        "output-delta-shape",
      ],
    },
  },
  "transformer-from-zero/training/epoch-update-count": {
    1: {
      version: 1,
      label: "Epoch당 update 수",
      correctAnswer: "ceil-samples-over-batch",
      answers: ["ceil-samples-over-batch", "one-update-per-epoch", "floor-drop-tail"],
    },
  },
  "transformer-from-zero/training/softmax-axis": {
    1: {
      version: 1,
      label: "Softmax class 축",
      correctAnswer: "classes-within-each-row",
      answers: ["classes-within-each-row", "samples-down-each-column", "whole-batch-global"],
    },
  },
  "transformer-from-zero/training/fused-cross-entropy": {
    1: {
      version: 1,
      label: "Fused cross entropy 계약",
      correctAnswer: "raw-logits-true-label-mean",
      answers: ["raw-logits-true-label-mean", "probabilities-argmax-sum", "thresholded-classes"],
    },
  },
  "transformer-from-zero/training/checkpoint-choice": {
    1: {
      version: 1,
      label: "Generalization checkpoint",
      correctAnswer: "minimum-validation-loss",
      answers: ["minimum-validation-loss", "minimum-training-loss", "last-epoch-always"],
    },
  },
  "transformer-from-zero/training/dropout-mode": {
    1: {
      version: 1,
      label: "Dropout train/eval 모드",
      correctAnswer: "train-random-eval-off",
      answers: ["train-random-eval-off", "random-in-both", "off-in-both"],
    },
  },
  "transformer-from-zero/embeddings/tokenizer-contract": {
    1: {
      version: 1,
      label: "문자열과 토큰의 관계",
      correctAnswer: "tokens-depend-on-tokenizer",
      answers: ["tokens-depend-on-tokenizer", "one-word-one-token", "ids-measure-meaning"],
    },
  },
  "transformer-from-zero/embeddings/lookup-shape": {
    1: {
      version: 1,
      label: "Embedding lookup shape",
      correctAnswer: "ids-bt-to-vectors-btd",
      answers: ["ids-bt-to-vectors-btd", "ids-bt-to-vocabulary-btv", "ids-bt-to-one-vector-d"],
    },
  },
  "transformer-from-zero/embeddings/repeated-gradient": {
    1: {
      version: 1,
      label: "반복 token row gradient",
      correctAnswer: "referenced-rows-sum-contributions",
      answers: ["referenced-rows-sum-contributions", "all-rows-receive-gradient", "duplicates-are-deduplicated"],
    },
  },
  "transformer-from-zero/embeddings/cosine-contract": {
    1: {
      version: 1,
      label: "Cosine similarity 계약",
      correctAnswer: "angle-not-id-or-magnitude",
      answers: ["angle-not-id-or-magnitude", "larger-id-more-similar", "zero-vector-cosine-zero"],
    },
  },
  "transformer-from-zero/embeddings/pooling-order": {
    1: {
      version: 1,
      label: "Masked mean과 순서",
      correctAnswer: "masked-mean-drops-pad-and-order",
      answers: ["masked-mean-drops-pad-and-order", "mean-preserves-order", "pad-must-enter-denominator"],
    },
  },
  "transformer-from-zero/sequences/hidden-shape": {
    1: {
      version: 1,
      label: "Hidden state와 trace shape",
      correctAnswer: "hidden-is-bh-trace-is-bth",
      answers: ["hidden-keeps-entire-sequence", "hidden-is-bh-trace-is-bth", "hidden-is-vocabulary"],
    },
  },
  "transformer-from-zero/sequences/shared-recurrence": {
    1: {
      version: 1,
      label: "시간축 공유 recurrence",
      correctAnswer: "same-cell-updates-ordered-state",
      answers: ["mean-first-then-cell", "sort-before-recurrence", "same-cell-updates-ordered-state"],
    },
  },
  "transformer-from-zero/sequences/temporal-gradient": {
    1: {
      version: 1,
      label: "시간축 gradient 경로",
      correctAnswer: "product-of-local-jacobians",
      answers: ["product-of-local-jacobians", "one-direct-gradient", "forward-zero-means-gradient-zero"],
    },
  },
  "transformer-from-zero/sequences/lstm-cell-update": {
    1: {
      version: 1,
      label: "LSTM cell state update",
      correctAnswer: "forget-carry-plus-input-candidate",
      answers: ["output-overwrites-cell", "forget-carry-plus-input-candidate", "input-gate-copies-raw-input"],
    },
  },
  "transformer-from-zero/sequences/causal-prefix": {
    1: {
      version: 1,
      label: "Causal prefix 계약",
      correctAnswer: "state-uses-current-and-past-only",
      answers: ["state-reads-future-token", "attention-needs-no-position-or-mask", "state-uses-current-and-past-only"],
    },
  },
  "transformer-from-zero/attention/qk-roles": {
    1: {
      version: 1,
      label: "Query와 Key의 역할",
      correctAnswer: "query-compares-keys",
      answers: ["values-rank-keys", "query-compares-keys", "keys-average-queries"],
    },
  },
  "transformer-from-zero/attention/score-shape": {
    1: {
      version: 1,
      label: "Attention score shape",
      correctAnswer: "scores-nq-nk",
      answers: ["scores-dk-dv", "scores-nk-dv", "scores-nq-nk"],
    },
  },
  "transformer-from-zero/attention/softmax-axis": {
    1: {
      version: 1,
      label: "Attention Softmax 축",
      correctAnswer: "keys-within-each-query",
      answers: ["keys-within-each-query", "queries-within-each-key", "all-cells-globally"],
    },
  },
  "transformer-from-zero/attention/value-context": {
    1: {
      version: 1,
      label: "Value 가중합 context",
      correctAnswer: "weights-mix-values",
      answers: ["weights-pick-one-value", "weights-mix-values", "keys-become-context"],
    },
  },
  "transformer-from-zero/attention/attention-boundary": {
    1: {
      version: 1,
      label: "Attention과 Self-Attention 경계",
      correctAnswer: "single-query-cross-attention-first",
      answers: ["all-token-self-attention-now", "multi-head-and-mask-now", "single-query-cross-attention-first"],
    },
  },
  "transformer-from-zero/self-attention/qkv-source": {
    1: {
      version: 1,
      label: "Self-Attention Q/K/V 정보원",
      correctAnswer: "same-x-separate-projections",
      answers: ["separate-sequences-supply-qkv", "same-x-separate-projections", "qkv-are-identical"],
    },
  },
  "transformer-from-zero/self-attention/scaled-score": {
    1: {
      version: 1,
      label: "Scaled dot-product 분모",
      correctAnswer: "divide-by-sqrt-head-dimension",
      answers: ["divide-by-sequence-length", "divide-by-model-width", "divide-by-sqrt-head-dimension"],
    },
  },
  "transformer-from-zero/self-attention/causal-mask": {
    1: {
      version: 1,
      label: "Causal mask 계약",
      correctAnswer: "block-future-logits-before-softmax",
      answers: ["block-future-logits-before-softmax", "zero-future-context-after-merge", "mask-past-and-self"],
    },
  },
  "transformer-from-zero/self-attention/multi-head-contract": {
    1: {
      version: 1,
      label: "Multi-head 분할·병합 계약",
      correctAnswer: "split-features-run-heads-concat",
      answers: ["average-token-axis-before-attention", "split-features-run-heads-concat", "share-one-weight-row-all-heads"],
    },
  },
  "transformer-from-zero/self-attention/position-boundary": {
    1: {
      version: 1,
      label: "Causal mask와 위치 정보 경계",
      correctAnswer: "mask-limits-visibility-position-next",
      answers: ["causal-mask-fully-encodes-position", "attention-output-needs-no-position", "mask-limits-visibility-position-next"],
    },
  },
  "transformer-from-zero/transformer-block/position-input": {
    1: {
      version: 1,
      label: "Transformer 블록의 위치 신호 입력",
      correctAnswer: "add-sinusoidal-once-before-first-block",
      answers: ["mask-alone-encodes-position", "add-sinusoidal-once-before-first-block", "add-position-after-logits"],
    },
  },
  "transformer-from-zero/transformer-block/prenorm-residual": {
    1: {
      version: 1,
      label: "Pre-norm residual 순서",
      correctAnswer: "normalize-run-add-original",
      answers: ["add-before-sublayer", "normalize-run-add-original", "normalize-token-axis"],
    },
  },
  "transformer-from-zero/transformer-block/layernorm-axis": {
    1: {
      version: 1,
      label: "LayerNorm 축",
      correctAnswer: "features-within-token",
      answers: ["tokens-within-feature", "features-within-token", "all-cells-global"],
    },
  },
  "transformer-from-zero/transformer-block/positionwise-ffn": {
    1: {
      version: 1,
      label: "Position-wise FFN 계약",
      correctAnswer: "shared-mlp-each-token-row",
      answers: ["shared-mlp-each-token-row", "mix-token-rows", "one-linear-no-activation"],
    },
  },
  "transformer-from-zero/transformer-block/block-handoff": {
    1: {
      version: 1,
      label: "Transformer 블록 출력 인계",
      correctAnswer: "hidden-state-same-token-model-shape",
      answers: ["flatten-token-axis", "hidden-state-same-token-model-shape", "block-emits-vocabulary-probabilities"],
    },
  },
  "transformer-from-zero/mini-transformer/shifted-target": {
    1: {
      version: 1,
      label: "Next-token shifted target 계약",
      correctAnswer: "prefix-row-predicts-following-token",
      answers: ["prefix-row-predicts-following-token", "row-copies-current-token", "final-row-predicts-first-token"],
    },
  },
  "transformer-from-zero/mini-transformer/lm-head-boundary": {
    1: {
      version: 1,
      label: "Hidden state에서 vocabulary logits로",
      correctAnswer: "final-norm-then-vocabulary-projection",
      answers: ["block-output-is-probability", "final-norm-then-vocabulary-projection", "tokenizer-creates-logits"],
    },
  },
  "transformer-from-zero/mini-transformer/softmax-loss-axis": {
    1: {
      version: 1,
      label: "Language-model Softmax와 loss 축",
      correctAnswer: "vocabulary-axis-per-token-row",
      answers: ["vocabulary-axis-per-token-row", "token-axis-per-vocabulary-column", "single-global-softmax"],
    },
  },
  "transformer-from-zero/mini-transformer/head-update": {
    1: {
      version: 1,
      label: "한 번의 LM-head 학습 update",
      correctAnswer: "subtract-loss-gradient-from-head",
      answers: ["add-loss-gradient-to-head", "subtract-loss-gradient-from-head", "replace-hidden-state-with-label"],
    },
  },
  "transformer-from-zero/mini-transformer/autoregressive-loop": {
    1: {
      version: 1,
      label: "Autoregressive 생성 loop",
      correctAnswer: "append-recompute-stop-on-eos-or-limit",
      answers: ["predict-all-future-tokens-once", "append-recompute-stop-on-eos-or-limit", "remove-prefix-after-each-token"],
    },
  },
  "linux-systems/shell-and-filesystem/absolute-path": {
    1: {
      version: 1,
      label: "절대 경로 시작점",
      correctAnswer: "slash",
      answers: ["slash", "dot", "tilde"],
    },
  },
  "linux-systems/shell-and-filesystem/relative-path": {
    1: {
      version: 1,
      label: "상대 경로 기준",
      correctAnswer: "current-directory",
      answers: ["current-directory", "root-directory", "etc-directory"],
    },
  },
  "linux-systems/shell-and-filesystem/permission-error": {
    1: {
      version: 1,
      label: "보호된 파일 쓰기 권한",
      correctAnswer: "protected-file",
      answers: ["protected-file", "missing-file", "invalid-echo"],
    },
  },
  "linux-systems/shell-and-filesystem/path-after-cd": {
    1: {
      version: 1,
      label: "cd 이후 상대 경로",
      correctAnswer: "new-working-directory",
      answers: ["new-working-directory", "previous-directory", "filesystem-root"],
    },
  },
  "linux-systems/shell-and-filesystem/error-evidence-scope": {
    1: {
      version: 1,
      label: "권한 오류의 증거 범위",
      correctAnswer: "operation-denied-at-path",
      answers: ["operation-denied-at-path", "file-is-corrupt", "command-never-ran"],
    },
  },
  "linux-systems/boot-to-shell/firmware-handoff": {
    1: {
      version: 1,
      label: "펌웨어 다음 인계 대상",
      correctAnswer: "kernel-image",
      answers: ["kernel-image", "shell-history", "pid-list"],
    },
  },
  "linux-systems/boot-to-shell/kernel-userspace-boundary": {
    1: {
      version: 1,
      label: "커널과 사용자 공간 경계",
      correctAnswer: "kernel-only",
      answers: ["kernel-only", "firmware-only", "shell-ready"],
    },
  },
  "linux-systems/boot-to-shell/shell-origin": {
    1: {
      version: 1,
      label: "콘솔 셸 시작 주체",
      correctAnswer: "init-starts-shell",
      answers: ["init-starts-shell", "firmware-clock", "root-directory-name"],
    },
  },
  "linux-systems/boot-to-shell/pid-one": {
    1: {
      version: 1,
      label: "PID 1 프로그램",
      correctAnswer: "init",
      answers: ["init", "firmware", "kernel"],
    },
  },
  "linux-systems/boot-to-shell/first-failed-boundary": {
    1: {
      version: 1,
      label: "rootfs 이후 첫 실패 경계",
      correctAnswer: "init-exec",
      answers: ["init-exec", "firmware-handoff", "kernel-decompression"],
    },
  },
  "linux-systems/processes-and-signals/program-vs-process": {
    1: {
      version: 1,
      label: "프로그램과 프로세스 구분",
      correctAnswer: "same-program-distinct-processes",
      answers: ["same-program-distinct-processes", "one-program-one-pid", "pid-identifies-file"],
    },
  },
  "linux-systems/processes-and-signals/fork-exec-pid": {
    1: {
      version: 1,
      label: "fork와 exec의 PID",
      correctAnswer: "exec-replaces-image-keeps-pid",
      answers: ["exec-replaces-image-keeps-pid", "exec-creates-another-pid", "fork-replaces-shell"],
    },
  },
  "linux-systems/processes-and-signals/stdio-redirection": {
    1: {
      version: 1,
      label: "stdout 리다이렉션 범위",
      correctAnswer: "redirects-stdout-only",
      answers: ["redirects-stdout-only", "redirects-all-three", "changes-program-file"],
    },
  },
  "linux-systems/processes-and-signals/signal-choice": {
    1: {
      version: 1,
      label: "협력적 종료와 강제 종료",
      correctAnswer: "term-before-kill",
      answers: ["term-before-kill", "kill-first", "stop-then-wait"],
    },
  },
  "linux-systems/processes-and-signals/wait-reaps-child": {
    1: {
      version: 1,
      label: "자식 종료 정보 회수",
      correctAnswer: "zombie-until-wait",
      answers: ["zombie-until-wait", "signal-reaps-zombie", "zombie-still-runs"],
    },
  },
  "linux-systems/users-and-permissions/process-credentials": {
    1: {
      version: 1,
      label: "접근 요청의 주체",
      correctAnswer: "effective-uid-and-groups",
      answers: ["effective-uid-and-groups", "terminal-owner", "process-id"],
    },
  },
  "linux-systems/users-and-permissions/permission-class": {
    1: {
      version: 1,
      label: "권한 클래스 선택 순서",
      correctAnswer: "owner-then-group-then-other",
      answers: ["owner-then-group-then-other", "combine-all-classes", "fallback-after-denial"],
    },
  },
  "linux-systems/users-and-permissions/directory-search": {
    1: {
      version: 1,
      label: "디렉터리 경로 탐색",
      correctAnswer: "execute-allows-traversal",
      answers: ["execute-allows-traversal", "read-alone-opens-path", "file-write-opens-parent"],
    },
  },
  "linux-systems/users-and-permissions/delete-boundary": {
    1: {
      version: 1,
      label: "파일 이름 삭제 경계",
      correctAnswer: "parent-write-and-search",
      answers: ["parent-write-and-search", "target-file-write", "target-file-read"],
    },
  },
  "linux-systems/users-and-permissions/least-privilege": {
    1: {
      version: 1,
      label: "최소 권한 정책",
      correctAnswer: "smallest-sufficient-grant",
      answers: ["smallest-sufficient-grant", "chmod-777", "allow-then-audit-later"],
    },
  },
  "linux-systems/memory-and-virtual-addresses/address-translation": {
    1: {
      version: 1,
      label: "가상 주소 번역",
      correctAnswer: "vpn-to-frame-offset-unchanged",
      answers: ["vpn-to-frame-offset-unchanged", "whole-address-becomes-frame", "offset-selects-page-table"],
    },
  },
  "linux-systems/memory-and-virtual-addresses/process-isolation": {
    1: {
      version: 1,
      label: "프로세스별 주소 공간",
      correctAnswer: "same-va-can-map-different-frames",
      answers: ["same-va-can-map-different-frames", "same-va-means-same-frame", "pid-does-not-affect-mapping"],
    },
  },
  "linux-systems/memory-and-virtual-addresses/page-fault": {
    1: {
      version: 1,
      label: "TLB miss와 page fault",
      correctAnswer: "tlb-miss-is-not-page-fault",
      answers: ["tlb-miss-is-not-page-fault", "every-tlb-miss-is-page-fault", "page-fault-always-kills-process"],
    },
  },
  "linux-systems/memory-and-virtual-addresses/region-lifetime": {
    1: {
      version: 1,
      label: "/proc maps와 residency",
      correctAnswer: "maps-shows-vmas-not-residency",
      answers: ["maps-shows-vmas-not-residency", "maps-shows-only-resident-pages", "maps-is-physical-memory-layout"],
    },
  },
  "linux-systems/memory-and-virtual-addresses/copy-on-write": {
    1: {
      version: 1,
      label: "fork 뒤 copy-on-write",
      correctAnswer: "first-write-copies-that-page",
      answers: ["first-write-copies-that-page", "fork-copies-all-pages-eagerly", "write-changes-parent-page"],
    },
  },
  "linux-systems/storage-and-filesystems/path-resolution": {
    1: {
      version: 1,
      label: "경로에서 data block까지",
      correctAnswer: "mount-root-dentry-inode-block",
      answers: ["mount-root-dentry-inode-block", "inode-stores-name-and-path", "path-points-directly-to-block"],
    },
  },
  "linux-systems/storage-and-filesystems/mount-namespace": {
    1: {
      version: 1,
      label: "mount 지점의 namespace",
      correctAnswer: "mounted-root-shadows-underlay",
      answers: ["mounted-root-shadows-underlay", "mount-merges-directories", "mount-deletes-underlay"],
    },
  },
  "linux-systems/storage-and-filesystems/link-lifetime": {
    1: {
      version: 1,
      label: "hard link와 inode 수명",
      correctAnswer: "same-inode-reclaim-after-zero-links-and-opens",
      answers: ["same-inode-reclaim-after-zero-links-and-opens", "hard-link-copies-blocks", "first-unlink-reclaims-data"],
    },
  },
  "linux-systems/storage-and-filesystems/inode-capacity": {
    1: {
      version: 1,
      label: "block과 inode 용량",
      correctAnswer: "free-blocks-zero-free-inodes",
      answers: ["free-blocks-zero-free-inodes", "page-cache-needs-emptying", "touch-needs-data-block-first"],
    },
  },
  "linux-systems/storage-and-filesystems/crash-durability": {
    1: {
      version: 1,
      label: "crash-safe 파일 교체",
      correctAnswer: "fsync-file-rename-fsync-parent",
      answers: ["fsync-file-rename-fsync-parent", "write-visible-means-durable", "rename-alone-persists-everything"],
    },
  },
  "linux-systems/networking-from-a-packet/socket-boundary": {
    1: {
      version: 1,
      label: "fd와 kernel socket 경계",
      correctAnswer: "fd-references-kernel-socket",
      answers: ["fd-references-kernel-socket", "fd-number-crosses-network", "socket-is-remote-file"],
    },
  },
  "linux-systems/networking-from-a-packet/longest-prefix-route": {
    1: {
      version: 1,
      label: "longest-prefix route 선택",
      correctAnswer: "most-specific-prefix",
      answers: ["most-specific-prefix", "first-listed-route", "default-route-wins"],
    },
  },
  "linux-systems/networking-from-a-packet/next-hop-addressing": {
    1: {
      version: 1,
      label: "다음 홉의 link·IP 주소",
      correctAnswer: "gateway-mac-keeps-remote-ip",
      answers: ["gateway-mac-keeps-remote-ip", "remote-mac-directly", "gateway-ip-replaces-destination"],
    },
  },
  "linux-systems/networking-from-a-packet/cumulative-ack": {
    1: {
      version: 1,
      label: "TCP 누적 ACK와 gap",
      correctAnswer: "ack-covers-contiguous-bytes",
      answers: ["ack-covers-contiguous-bytes", "ack-is-packet-count", "ack-means-application-read"],
    },
  },
  "linux-systems/networking-from-a-packet/listener-delivery": {
    1: {
      version: 1,
      label: "listener·accepted fd·recv",
      correctAnswer: "accept-new-fd-recv-confirms-delivery",
      answers: ["accept-new-fd-recv-confirms-delivery", "listener-becomes-connected", "send-return-proves-application"],
    },
  },
  "linux-networking/interfaces-addresses-and-loopback/interface-link-state": {
    1: {
      version: 1,
      label: "interface 존재와 link state",
      correctAnswer: "interface-exists-while-link-down",
      answers: ["interface-exists-while-link-down", "interface-does-not-exist", "address-is-unreachable"],
    },
  },
  "linux-networking/interfaces-addresses-and-loopback/address-prefix": {
    1: {
      version: 1,
      label: "IPv4 address와 prefix의 역할",
      correctAnswer: "address-on-interface-prefix-defines-network",
      answers: ["address-on-interface-prefix-defines-network", "address-is-mac-prefix-is-port", "prefix-turns-link-up"],
    },
  },
  "linux-networking/interfaces-addresses-and-loopback/loopback-scope": {
    1: {
      version: 1,
      label: "loopback의 network view 범위",
      correctAnswer: "loopback-stays-inside-current-network-view",
      answers: ["loopback-stays-inside-current-network-view", "ethernet-default-gateway", "all-hosts-loopback"],
    },
  },
  "linux-networking/interfaces-addresses-and-loopback/localhost-resolution": {
    1: {
      version: 1,
      label: "localhost 이름과 loopback 주소",
      correctAnswer: "localhost-resolves-to-loopback",
      answers: ["localhost-resolves-to-loopback", "localhost-is-interface", "localhost-is-gateway"],
    },
  },
  "linux-networking/interfaces-addresses-and-loopback/observation-scope": {
    1: {
      version: 1,
      label: "interface·address·route 증거 분리",
      correctAnswer: "inspect-link-address-and-route-separately",
      answers: ["inspect-link-address-and-route-separately", "ping-only", "change-dns-first"],
    },
  },
  "linux-networking/subnets-neighbors-and-gateways/same-link-decision": {
    1: { version: 1, label: "같은 링크의 다음 홉", correctAnswer: "arp-destination", answers: ["arp-destination", "use-default", "ask-remote-mac"] },
  },
  "linux-networking/subnets-neighbors-and-gateways/remote-next-hop": {
    1: { version: 1, label: "원격 목적지의 ARP 대상", correctAnswer: "gateway-ip", answers: ["gateway-ip", "remote-ip", "host-ip"] },
  },
  "linux-networking/subnets-neighbors-and-gateways/frame-vs-packet": {
    1: { version: 1, label: "Ethernet과 IP 목적지", correctAnswer: "gateway-mac-remote-ip", answers: ["gateway-mac-remote-ip", "remote-mac-remote-ip", "gateway-mac-gateway-ip"] },
  },
  "linux-networking/subnets-neighbors-and-gateways/neighbor-role": {
    1: { version: 1, label: "이웃 표의 역할", correctAnswer: "next-hop-ip-to-mac", answers: ["next-hop-ip-to-mac", "dns-to-port", "route-to-process"] },
  },
  "linux-networking/subnets-neighbors-and-gateways/missing-default": {
    1: { version: 1, label: "기본 경로가 없을 때의 실패", correctAnswer: "route-selection", answers: ["route-selection", "tcp-ack", "dns-cache"] },
  },
  "linux-networking/routes-and-packet-paths/longest-prefix": { 1: { version: 1, label: "가장 구체적인 경로", correctAnswer: "specific-prefix", answers: ["specific-prefix", "first-route", "lowest-default"] } },
  "linux-networking/routes-and-packet-paths/metric-scope": { 1: { version: 1, label: "경로 metric 비교 범위", correctAnswer: "equal-prefix", answers: ["equal-prefix", "all-routes", "after-arp"] } },
  "linux-networking/routes-and-packet-paths/router-frame": { 1: { version: 1, label: "라우터를 지나 유지되는 목적지", correctAnswer: "ip-destination", answers: ["ip-destination", "ethernet-header", "same-ttl"] } },
  "linux-networking/routes-and-packet-paths/ttl-boundary": { 1: { version: 1, label: "TTL 만료 경계", correctAnswer: "time-exceeded", answers: ["time-exceeded", "tcp-reset", "dns-nxdomain"] } },
  "linux-networking/routes-and-packet-paths/route-evidence": { 1: { version: 1, label: "선택된 경로 증거", correctAnswer: "route-get", answers: ["route-get", "ip-neigh", "ss-listen"] } },
  "linux-networking/sockets-ports-and-tcp/listener-accepted": { 1: { version: 1, label: "listener와 accepted fd", correctAnswer: "listener-remains", answers: ["listener-remains", "listener-converts", "listener-closes"] } },
  "linux-networking/sockets-ports-and-tcp/four-tuple": { 1: { version: 1, label: "TCP 4-tuple", correctAnswer: "src-dst-pairs", answers: ["src-dst-pairs", "port-only", "pid-only"] } },
  "linux-networking/sockets-ports-and-tcp/ack-scope": { 1: { version: 1, label: "TCP ACK 증거 범위", correctAnswer: "peer-kernel-received", answers: ["peer-kernel-received", "app-read", "response-correct"] } },
  "linux-networking/sockets-ports-and-tcp/recv-proof": { 1: { version: 1, label: "application read 증거", correctAnswer: "recv-returns", answers: ["recv-returns", "syn-seen", "arp-entry"] } },
  "linux-networking/sockets-ports-and-tcp/listener-scope": { 1: { version: 1, label: "loopback listener 범위", correctAnswer: "local-loopback", answers: ["local-loopback", "all-interfaces", "remote-subnet"] } },
  "linux-networking/dns-and-service-reachability/dns-proof": { 1: { version: 1, label: "DNS A record 증거", correctAnswer: "name-to-address", answers: ["name-to-address", "service-healthy", "port-listening"] } },
  "linux-networking/dns-and-service-reachability/ttl-role": { 1: { version: 1, label: "DNS TTL 역할", correctAnswer: "cache-lifetime", answers: ["cache-lifetime", "packet-hops", "tcp-timeout"] } },
  "linux-networking/dns-and-service-reachability/resolver-evidence": { 1: { version: 1, label: "application resolver 증거", correctAnswer: "getent", answers: ["getent", "ip-route", "ss"] } },
  "linux-networking/dns-and-service-reachability/refused-boundary": { 1: { version: 1, label: "connection refused 경계", correctAnswer: "listener-boundary", answers: ["listener-boundary", "dns-nxdomain", "no-route"] } },
  "linux-networking/dns-and-service-reachability/full-reachability": { 1: { version: 1, label: "서비스 도달 증거", correctAnswer: "expected-response", answers: ["expected-response", "a-record-only", "arp-only"] } },
  "linux-networking/diagnose-a-linux-network/first-boundary": { 1: { version: 1, label: "첫 실패 경계", correctAnswer: "first-failed-boundary", answers: ["first-failed-boundary", "most-complex-config", "last-log-line"] } },
  "linux-networking/diagnose-a-linux-network/capture-absence": { 1: { version: 1, label: "capture 부재 증거", correctAnswer: "observation-point", answers: ["observation-point", "dns-record", "listener-restart"] } },
  "linux-networking/diagnose-a-linux-network/ping-scope": { 1: { version: 1, label: "ping 증거 범위", correctAnswer: "application-response", answers: ["application-response", "some-ip-return", "icmp-reply"] } },
  "linux-networking/diagnose-a-linux-network/return-evidence": { 1: { version: 1, label: "반환 경로 진단", correctAnswer: "server-reply-route", answers: ["server-reply-route", "client-dns", "source-mac"] } },
  "linux-networking/diagnose-a-linux-network/repair-proof": { 1: { version: 1, label: "복구 완료 증거", correctAnswer: "rerun-end-to-end", answers: ["rerun-end-to-end", "config-saved", "one-command"] } },
  "infrastructure-design/network-namespaces-and-boundaries/namespace-network-view": {
    1: {
      version: 1,
      label: "network namespace가 격리하는 view",
      correctAnswer: "interfaces-routes-neighbors-sockets",
      answers: ["kernel-and-memory", "interfaces-routes-neighbors-sockets", "filesystem-and-users"],
    },
  },
  "infrastructure-design/network-namespaces-and-boundaries/loopback-scope": {
    1: {
      version: 1,
      label: "127.0.0.1의 namespace 범위",
      correctAnswer: "current-namespace-loopback",
      answers: ["host-loopback-always", "all-namespaces-loopback", "current-namespace-loopback"],
    },
  },
  "infrastructure-design/network-namespaces-and-boundaries/socket-ownership": {
    1: {
      version: 1,
      label: "listener socket의 namespace 소유권",
      correctAnswer: "creation-network-namespace",
      answers: ["creation-network-namespace", "port-number-namespace", "host-owns-all-sockets"],
    },
  },
  "infrastructure-design/network-namespaces-and-boundaries/interface-ownership": {
    1: {
      version: 1,
      label: "interface 이동과 소유권",
      correctAnswer: "one-network-namespace-at-a-time",
      answers: ["copied-into-every-namespace", "one-network-namespace-at-a-time", "process-namespace-only"],
    },
  },
  "infrastructure-design/network-namespaces-and-boundaries/observation-scope": {
    1: {
      version: 1,
      label: "namespace 내부 listener 관측",
      correctAnswer: "execute-observer-in-target-namespace",
      answers: ["host-ss-shows-everything", "ping-proves-listener", "execute-observer-in-target-namespace"],
    },
  },
  "infrastructure-design/veth-bridges-and-routing/veth-pair-contract": {
    1: {
      version: 1,
      label: "veth pair의 interface 객체",
      correctAnswer: "two-linked-interface-objects",
      answers: ["one-interface-in-two-namespaces", "two-linked-interface-objects", "bridge-created-automatically"],
    },
  },
  "infrastructure-design/veth-bridges-and-routing/bridge-forwarding-scope": {
    1: {
      version: 1,
      label: "Linux bridge의 forwarding 범위",
      correctAnswer: "same-l2-domain-only",
      answers: ["same-l2-domain-only", "routes-between-any-cidr", "enables-nat-by-default"],
    },
  },
  "infrastructure-design/veth-bridges-and-routing/gateway-reachability": {
    1: {
      version: 1,
      label: "route gateway의 on-link 조건",
      correctAnswer: "gateway-must-be-on-link",
      answers: ["gateway-must-be-on-link", "gateway-may-be-any-address", "destination-must-equal-gateway"],
    },
  },
  "infrastructure-design/veth-bridges-and-routing/router-forwarding": {
    1: {
      version: 1,
      label: "router namespace의 packet 전달 조건",
      correctAnswer: "enable-ip-forwarding",
      answers: ["enable-ip-forwarding", "attach-both-links-to-loopback", "bind-listener-on-router"],
    },
  },
  "infrastructure-design/veth-bridges-and-routing/return-path": {
    1: {
      version: 1,
      label: "왕복 연결의 return route",
      correctAnswer: "reply-needs-route-back",
      answers: ["reply-needs-route-back", "forward-route-is-enough", "tcp-discovers-route-automatically"],
    },
  },
  "infrastructure-design/egress-nat-and-conntrack/nat-after-routing": {
    1: {
      version: 1,
      label: "source NAT와 route lookup 순서",
      correctAnswer: "source-nat-runs-on-selected-egress",
      answers: ["nat-creates-route", "source-nat-runs-on-selected-egress", "conntrack-skips-routing"],
    },
  },
  "infrastructure-design/egress-nat-and-conntrack/snat-vs-masquerade": {
    1: {
      version: 1,
      label: "address lifetime에 맞는 NAT target",
      correctAnswer: "static-snat-dynamic-masquerade",
      answers: ["static-snat-dynamic-masquerade", "snat-always-follows-interface", "both-ignore-address-lifetime"],
    },
  },
  "infrastructure-design/egress-nat-and-conntrack/conntrack-reply-tuple": {
    1: {
      version: 1,
      label: "conntrack reply tuple과 reverse translation",
      correctAnswer: "reply-maps-to-original-private-flow",
      answers: ["remote-knows-private-address", "tcp-creates-private-route", "reply-maps-to-original-private-flow"],
    },
  },
  "infrastructure-design/egress-nat-and-conntrack/nat-not-routing": {
    1: {
      version: 1,
      label: "NAT와 route forwarding 경계",
      correctAnswer: "routing-and-forwarding-remain-required",
      answers: ["nat-enables-forwarding", "routing-and-forwarding-remain-required", "translation-opens-listener"],
    },
  },
  "infrastructure-design/egress-nat-and-conntrack/stateful-return-path": {
    1: {
      version: 1,
      label: "stateful NAT의 return path",
      correctAnswer: "reply-must-cross-original-stateful-router",
      answers: ["reply-must-cross-original-stateful-router", "any-router-can-reverse", "client-route-restores-state"],
    },
  },
  "infrastructure-design/service-discovery-and-load-balancing/dns-ttl-lifecycle": {
    1: {
      version: 1,
      label: "DNS cache와 TTL 경계",
      correctAnswer: "cache-until-expiry-then-refresh",
      answers: ["refresh-on-authority-change", "cache-until-expiry-then-refresh", "cache-forever"],
    },
  },
  "infrastructure-design/service-discovery-and-load-balancing/dns-health-boundary": {
    1: {
      version: 1,
      label: "DNS answer와 service health 경계",
      correctAnswer: "dns-answer-is-address-not-readiness",
      answers: ["dns-answer-is-address-not-readiness", "dns-ttl-is-health-probe", "dns-removes-failed-process"],
    },
  },
  "infrastructure-design/service-discovery-and-load-balancing/health-eligibility": {
    1: {
      version: 1,
      label: "신규 connection의 backend eligibility",
      correctAnswer: "new-connections-use-healthy-nondraining-backends",
      answers: ["all-registered-backends", "affinity-overrides-health", "new-connections-use-healthy-nondraining-backends"],
    },
  },
  "infrastructure-design/service-discovery-and-load-balancing/l4-selection-unit": {
    1: {
      version: 1,
      label: "L4 load balancer의 선택 단위",
      correctAnswer: "l4-balancer-selects-connection-flows",
      answers: ["l4-balancer-selects-connection-flows", "l4-balancer-selects-every-http-request", "dns-selects-every-packet"],
    },
  },
  "infrastructure-design/service-discovery-and-load-balancing/affinity-failure": {
    1: {
      version: 1,
      label: "affinity target이 unhealthy가 된 뒤",
      correctAnswer: "remap-when-sticky-target-ineligible",
      answers: ["keep-target-until-ttl", "remap-when-sticky-target-ineligible", "send-to-all-backends"],
    },
  },
  "infrastructure-design/network-policy-and-firewalls/filter-hook-scope": {
    1: {
      version: 1,
      label: "transit packet과 local packet의 filter hook",
      correctAnswer: "transit-packet-uses-forward-hook",
      answers: ["router-local-input-uses-forward", "transit-packet-uses-forward-hook", "all-ingress-uses-input"],
    },
  },
  "infrastructure-design/network-policy-and-firewalls/default-deny-contract": {
    1: {
      version: 1,
      label: "default-deny와 명시적 allow",
      correctAnswer: "explicit-allow-else-drop",
      answers: ["explicit-allow-else-drop", "accept-then-deny-known-ports", "nat-implies-deny"],
    },
  },
  "infrastructure-design/network-policy-and-firewalls/terminal-verdict-order": {
    1: {
      version: 1,
      label: "ordered rule의 terminal verdict",
      correctAnswer: "first-matching-terminal-verdict-controls-chain",
      answers: ["rule-order-only-affects-counters", "last-rule-always-wins", "first-matching-terminal-verdict-controls-chain"],
    },
  },
  "infrastructure-design/network-policy-and-firewalls/stateful-reply-rule": {
    1: {
      version: 1,
      label: "conntrack state와 reply 허용",
      correctAnswer: "ct-established-allows-mapped-reply",
      answers: ["reply-is-new-to-opposite-port", "ct-established-allows-mapped-reply", "allow-all-ephemeral-ports"],
    },
  },
  "infrastructure-design/network-policy-and-firewalls/firewall-vs-reachability": {
    1: {
      version: 1,
      label: "firewall과 route NAT의 책임 경계",
      correctAnswer: "firewall-does-not-repair-route-or-nat",
      answers: ["firewall-does-not-repair-route-or-nat", "drop-policy-creates-return-route", "accept-policy-enables-forwarding"],
    },
  },
  "infrastructure-design/availability-and-failure-domains/failure-domain-diversity": {
    1: { version: 1, label: "replica와 failure domain 독립성", correctAnswer: "replicas-must-span-failure-domains", answers: ["replica-count-is-enough", "replicas-must-span-failure-domains", "load-balancer-removes-zone-risk"] },
  },
  "infrastructure-design/availability-and-failure-domains/gateway-diversity": {
    1: { version: 1, label: "front door의 failure domain", correctAnswer: "front-door-remains-correlated", answers: ["front-door-remains-correlated", "gateway-size-prevents-outage", "dns-ttl-creates-gateway"] },
  },
  "infrastructure-design/availability-and-failure-domains/failover-budget": {
    1: { version: 1, label: "failover recovery budget", correctAnswer: "bound-recovery-and-request-loss", answers: ["retry-until-success", "hide-loss-from-metric", "bound-recovery-and-request-loss"] },
  },
  "infrastructure-design/availability-and-failure-domains/dependency-budget": {
    1: { version: 1, label: "optional dependency degraded mode", correctAnswer: "optional-dependency-has-degraded-mode", answers: ["make-every-dependency-required", "optional-dependency-has-degraded-mode", "retry-multiplies-availability"] },
  },
  "infrastructure-design/availability-and-failure-domains/availability-math": {
    1: { version: 1, label: "served request 기반 가용성", correctAnswer: "served-over-total-is-99-6", answers: ["served-over-total-is-99-6", "replicas-over-zones-is-150", "failover-seconds-is-percent"] },
  },
  "infrastructure-design/network-observability-and-capacity/observation-scope": {
    1: {
      version: 1,
      label: "관측 명령의 namespace 범위",
      correctAnswer: "probe-in-owning-namespace",
      answers: ["host-output-is-global", "probe-in-owning-namespace", "tool-name-defines-scope"],
    },
  },
  "infrastructure-design/network-observability-and-capacity/counter-window": {
    1: {
      version: 1,
      label: "counter delta와 관측 window",
      correctAnswer: "same-interface-window-delta",
      answers: ["same-interface-window-delta", "absolute-counter-alone", "reset-counter-before-incident"],
    },
  },
  "infrastructure-design/network-observability-and-capacity/capture-absence": {
    1: {
      version: 1,
      label: "빈 packet capture의 증명 범위",
      correctAnswer: "absence-is-scope-and-window-bound",
      answers: ["absence-proves-no-traffic-anywhere", "capture-needs-no-flow-key", "absence-is-scope-and-window-bound"],
    },
  },
  "infrastructure-design/network-observability-and-capacity/limiting-resource": {
    1: {
      version: 1,
      label: "용량 제한 resource 판정",
      correctAnswer: "highest-ratio-crossing-limit",
      answers: ["average-all-utilizations", "highest-ratio-crossing-limit", "largest-capacity-value"],
    },
  },
  "infrastructure-design/network-observability-and-capacity/queue-role": {
    1: {
      version: 1,
      label: "queue가 흡수하는 부하의 범위",
      correctAnswer: "queue-absorbs-bursts-not-sustained-overload",
      answers: ["queue-absorbs-bursts-not-sustained-overload", "queue-adds-link-bandwidth", "queue-removes-connection-limit"],
    },
  },
  "infrastructure-design/assemble-a-namespace-platform/evidence-reexecution": {
    1: {
      version: 1,
      label: "versioned receipt와 current evaluator 재실행",
      correctAnswer: "rerun-current-evaluators",
      answers: ["trust-stored-verdict", "rerun-current-evaluators", "accept-any-newer-timestamp"],
    },
  },
  "infrastructure-design/assemble-a-namespace-platform/public-ingress-boundary": {
    1: {
      version: 1,
      label: "public ingress 최소 허용 경계",
      correctAnswer: "edge-443-only",
      answers: ["edge-443-only", "edge-and-app-443", "app-443-only"],
    },
  },
  "infrastructure-design/assemble-a-namespace-platform/private-egress-state": {
    1: {
      version: 1,
      label: "private app의 stateful egress",
      correctAnswer: "edge-nat-conntrack-return",
      answers: ["assign-app-public-address", "edge-snat-without-state", "edge-nat-conntrack-return"],
    },
  },
  "infrastructure-design/assemble-a-namespace-platform/zone-failure-survival": {
    1: {
      version: 1,
      label: "zone A 상실 후 독립 service path",
      correctAnswer: "independent-zone-b-path",
      answers: ["more-zone-a-replicas", "independent-zone-b-path", "larger-zone-a-edge"],
    },
  },
  "infrastructure-design/assemble-a-namespace-platform/capacity-headroom-contract": {
    1: {
      version: 1,
      label: "900 rps의 resource별 30% headroom",
      correctAnswer: "all-resource-ratios-at-most-0-7",
      answers: ["all-resource-ratios-at-most-0-7", "average-ratio-only", "highest-capacity-number"],
    },
  },
  "linux-systems/assemble-a-tiny-linux/artifact-runtime-boundary": {
    1: {
      version: 1,
      label: "artifact와 runtime 상태 경계",
      correctAnswer: "rootfs-carries-userspace",
      answers: ["rootfs-carries-userspace", "kernel-config-creates-binaries", "runtime-state-persisted-in-image"],
    },
  },
  "linux-systems/assemble-a-tiny-linux/pid-one-service-order": {
    1: {
      version: 1,
      label: "PID 1의 service 시작 순서",
      correctAnswer: "mount-network-then-service",
      answers: ["mount-network-then-service", "service-before-prerequisites", "prompt-proves-service-ready"],
    },
  },
  "linux-systems/assemble-a-tiny-linux/least-privilege-service": {
    1: {
      version: 1,
      label: "service 최소 권한",
      correctAnswer: "group-read-without-world-write",
      answers: ["group-read-without-world-write", "run-service-as-root", "chmod-world-writable"],
    },
  },
  "linux-systems/assemble-a-tiny-linux/readiness-evidence": {
    1: {
      version: 1,
      label: "end-to-end readiness 증거",
      correctAnswer: "probe-each-boundary",
      answers: ["probe-each-boundary", "prompt-proves-all", "tcp-ack-proves-app"],
    },
  },
  "linux-systems/assemble-a-tiny-linux/optional-v86-scope": {
    1: {
      version: 1,
      label: "선택 실제 커널 실험의 검증 범위",
      correctAnswer: "fixed-guest-observation-only",
      answers: ["fixed-guest-observation-only", "v86-builds-student-artifact", "v86-proves-network-path"],
    },
  },
} as const satisfies Record<
  string,
  Readonly<Record<number, ConceptQuestionVersionContract>>
>;

export type ConceptQuestionHistoryKey = keyof typeof conceptQuestionHistory;

export const conceptQuestionRegistry = {
  "transformer-from-zero/vectors/orientation": {
    ...conceptQuestionHistory["transformer-from-zero/vectors/orientation"][1],
    status: "active",
  },
  "transformer-from-zero/vectors/normalization": {
    ...conceptQuestionHistory["transformer-from-zero/vectors/normalization"][1],
    status: "active",
  },
  "transformer-from-zero/vectors/tensor-shape": {
    ...conceptQuestionHistory["transformer-from-zero/vectors/tensor-shape"][1],
    status: "active",
  },
  "transformer-from-zero/vectors/broadcast-shape": {
    ...conceptQuestionHistory["transformer-from-zero/vectors/broadcast-shape"][1],
    status: "active",
  },
  "transformer-from-zero/vectors/dot-product": {
    ...conceptQuestionHistory["transformer-from-zero/vectors/dot-product"][1],
    status: "active",
  },
  "transformer-from-zero/vectors/attention-context": {
    ...conceptQuestionHistory["transformer-from-zero/vectors/attention-context"][1],
    status: "retired",
  },
  "transformer-from-zero/optimization/loss-role": {
    ...conceptQuestionHistory["transformer-from-zero/optimization/loss-role"][1],
    status: "active",
  },
  "transformer-from-zero/optimization/gradient-direction": {
    ...conceptQuestionHistory["transformer-from-zero/optimization/gradient-direction"][1],
    status: "active",
  },
  "transformer-from-zero/optimization/learning-rate": {
    ...conceptQuestionHistory["transformer-from-zero/optimization/learning-rate"][1],
    status: "active",
  },
  "transformer-from-zero/optimization/gradient-shape": {
    ...conceptQuestionHistory["transformer-from-zero/optimization/gradient-shape"][1],
    status: "active",
  },
  "transformer-from-zero/optimization/sse-mse-scale": {
    ...conceptQuestionHistory["transformer-from-zero/optimization/sse-mse-scale"][1],
    status: "active",
  },
  "transformer-from-zero/neural-networks/logit-to-probability": {
    ...conceptQuestionHistory["transformer-from-zero/neural-networks/logit-to-probability"][1],
    status: "active",
  },
  "transformer-from-zero/neural-networks/bce-penalty": {
    ...conceptQuestionHistory["transformer-from-zero/neural-networks/bce-penalty"][1],
    status: "active",
  },
  "transformer-from-zero/neural-networks/activation-purpose": {
    ...conceptQuestionHistory["transformer-from-zero/neural-networks/activation-purpose"][1],
    status: "active",
  },
  "transformer-from-zero/neural-networks/xor-hidden-features": {
    ...conceptQuestionHistory["transformer-from-zero/neural-networks/xor-hidden-features"][1],
    status: "active",
  },
  "transformer-from-zero/neural-networks/layer-shapes": {
    ...conceptQuestionHistory["transformer-from-zero/neural-networks/layer-shapes"][2],
    status: "active",
  },
  "transformer-from-zero/training/epoch-update-count": {
    ...conceptQuestionHistory["transformer-from-zero/training/epoch-update-count"][1],
    status: "active",
  },
  "transformer-from-zero/training/softmax-axis": {
    ...conceptQuestionHistory["transformer-from-zero/training/softmax-axis"][1],
    status: "active",
  },
  "transformer-from-zero/training/fused-cross-entropy": {
    ...conceptQuestionHistory["transformer-from-zero/training/fused-cross-entropy"][1],
    status: "active",
  },
  "transformer-from-zero/training/checkpoint-choice": {
    ...conceptQuestionHistory["transformer-from-zero/training/checkpoint-choice"][1],
    status: "active",
  },
  "transformer-from-zero/training/dropout-mode": {
    ...conceptQuestionHistory["transformer-from-zero/training/dropout-mode"][1],
    status: "active",
  },
  "transformer-from-zero/embeddings/tokenizer-contract": {
    ...conceptQuestionHistory["transformer-from-zero/embeddings/tokenizer-contract"][1],
    status: "active",
  },
  "transformer-from-zero/embeddings/lookup-shape": {
    ...conceptQuestionHistory["transformer-from-zero/embeddings/lookup-shape"][1],
    status: "active",
  },
  "transformer-from-zero/embeddings/repeated-gradient": {
    ...conceptQuestionHistory["transformer-from-zero/embeddings/repeated-gradient"][1],
    status: "active",
  },
  "transformer-from-zero/embeddings/cosine-contract": {
    ...conceptQuestionHistory["transformer-from-zero/embeddings/cosine-contract"][1],
    status: "active",
  },
  "transformer-from-zero/embeddings/pooling-order": {
    ...conceptQuestionHistory["transformer-from-zero/embeddings/pooling-order"][1],
    status: "active",
  },
  "transformer-from-zero/sequences/hidden-shape": {
    ...conceptQuestionHistory["transformer-from-zero/sequences/hidden-shape"][1],
    status: "active",
  },
  "transformer-from-zero/sequences/shared-recurrence": {
    ...conceptQuestionHistory["transformer-from-zero/sequences/shared-recurrence"][1],
    status: "active",
  },
  "transformer-from-zero/sequences/temporal-gradient": {
    ...conceptQuestionHistory["transformer-from-zero/sequences/temporal-gradient"][1],
    status: "active",
  },
  "transformer-from-zero/sequences/lstm-cell-update": {
    ...conceptQuestionHistory["transformer-from-zero/sequences/lstm-cell-update"][1],
    status: "active",
  },
  "transformer-from-zero/sequences/causal-prefix": {
    ...conceptQuestionHistory["transformer-from-zero/sequences/causal-prefix"][1],
    status: "active",
  },
  "transformer-from-zero/attention/qk-roles": {
    ...conceptQuestionHistory["transformer-from-zero/attention/qk-roles"][1],
    status: "active",
  },
  "transformer-from-zero/attention/score-shape": {
    ...conceptQuestionHistory["transformer-from-zero/attention/score-shape"][1],
    status: "active",
  },
  "transformer-from-zero/attention/softmax-axis": {
    ...conceptQuestionHistory["transformer-from-zero/attention/softmax-axis"][1],
    status: "active",
  },
  "transformer-from-zero/attention/value-context": {
    ...conceptQuestionHistory["transformer-from-zero/attention/value-context"][1],
    status: "active",
  },
  "transformer-from-zero/attention/attention-boundary": {
    ...conceptQuestionHistory["transformer-from-zero/attention/attention-boundary"][1],
    status: "active",
  },
  "transformer-from-zero/self-attention/qkv-source": {
    ...conceptQuestionHistory["transformer-from-zero/self-attention/qkv-source"][1],
    status: "active",
  },
  "transformer-from-zero/self-attention/scaled-score": {
    ...conceptQuestionHistory["transformer-from-zero/self-attention/scaled-score"][1],
    status: "active",
  },
  "transformer-from-zero/self-attention/causal-mask": {
    ...conceptQuestionHistory["transformer-from-zero/self-attention/causal-mask"][1],
    status: "active",
  },
  "transformer-from-zero/self-attention/multi-head-contract": {
    ...conceptQuestionHistory["transformer-from-zero/self-attention/multi-head-contract"][1],
    status: "active",
  },
  "transformer-from-zero/self-attention/position-boundary": {
    ...conceptQuestionHistory["transformer-from-zero/self-attention/position-boundary"][1],
    status: "active",
  },
  "transformer-from-zero/transformer-block/position-input": {
    ...conceptQuestionHistory["transformer-from-zero/transformer-block/position-input"][1],
    status: "active",
  },
  "transformer-from-zero/transformer-block/prenorm-residual": {
    ...conceptQuestionHistory["transformer-from-zero/transformer-block/prenorm-residual"][1],
    status: "active",
  },
  "transformer-from-zero/transformer-block/layernorm-axis": {
    ...conceptQuestionHistory["transformer-from-zero/transformer-block/layernorm-axis"][1],
    status: "active",
  },
  "transformer-from-zero/transformer-block/positionwise-ffn": {
    ...conceptQuestionHistory["transformer-from-zero/transformer-block/positionwise-ffn"][1],
    status: "active",
  },
  "transformer-from-zero/transformer-block/block-handoff": {
    ...conceptQuestionHistory["transformer-from-zero/transformer-block/block-handoff"][1],
    status: "active",
  },
  "transformer-from-zero/mini-transformer/shifted-target": {
    ...conceptQuestionHistory["transformer-from-zero/mini-transformer/shifted-target"][1],
    status: "active",
  },
  "transformer-from-zero/mini-transformer/lm-head-boundary": {
    ...conceptQuestionHistory["transformer-from-zero/mini-transformer/lm-head-boundary"][1],
    status: "active",
  },
  "transformer-from-zero/mini-transformer/softmax-loss-axis": {
    ...conceptQuestionHistory["transformer-from-zero/mini-transformer/softmax-loss-axis"][1],
    status: "active",
  },
  "transformer-from-zero/mini-transformer/head-update": {
    ...conceptQuestionHistory["transformer-from-zero/mini-transformer/head-update"][1],
    status: "active",
  },
  "transformer-from-zero/mini-transformer/autoregressive-loop": {
    ...conceptQuestionHistory["transformer-from-zero/mini-transformer/autoregressive-loop"][1],
    status: "active",
  },
  "linux-systems/shell-and-filesystem/absolute-path": {
    ...conceptQuestionHistory["linux-systems/shell-and-filesystem/absolute-path"][1],
    status: "active",
  },
  "linux-systems/shell-and-filesystem/relative-path": {
    ...conceptQuestionHistory["linux-systems/shell-and-filesystem/relative-path"][1],
    status: "active",
  },
  "linux-systems/shell-and-filesystem/permission-error": {
    ...conceptQuestionHistory["linux-systems/shell-and-filesystem/permission-error"][1],
    status: "active",
  },
  "linux-systems/shell-and-filesystem/path-after-cd": {
    ...conceptQuestionHistory["linux-systems/shell-and-filesystem/path-after-cd"][1],
    status: "active",
  },
  "linux-systems/shell-and-filesystem/error-evidence-scope": {
    ...conceptQuestionHistory["linux-systems/shell-and-filesystem/error-evidence-scope"][1],
    status: "active",
  },
  "linux-systems/boot-to-shell/firmware-handoff": {
    ...conceptQuestionHistory["linux-systems/boot-to-shell/firmware-handoff"][1],
    status: "active",
  },
  "linux-systems/boot-to-shell/kernel-userspace-boundary": {
    ...conceptQuestionHistory["linux-systems/boot-to-shell/kernel-userspace-boundary"][1],
    status: "active",
  },
  "linux-systems/boot-to-shell/shell-origin": {
    ...conceptQuestionHistory["linux-systems/boot-to-shell/shell-origin"][1],
    status: "active",
  },
  "linux-systems/boot-to-shell/pid-one": {
    ...conceptQuestionHistory["linux-systems/boot-to-shell/pid-one"][1],
    status: "active",
  },
  "linux-systems/boot-to-shell/first-failed-boundary": {
    ...conceptQuestionHistory["linux-systems/boot-to-shell/first-failed-boundary"][1],
    status: "active",
  },
  "linux-systems/processes-and-signals/program-vs-process": {
    ...conceptQuestionHistory["linux-systems/processes-and-signals/program-vs-process"][1],
    status: "active",
  },
  "linux-systems/processes-and-signals/fork-exec-pid": {
    ...conceptQuestionHistory["linux-systems/processes-and-signals/fork-exec-pid"][1],
    status: "active",
  },
  "linux-systems/processes-and-signals/stdio-redirection": {
    ...conceptQuestionHistory["linux-systems/processes-and-signals/stdio-redirection"][1],
    status: "active",
  },
  "linux-systems/processes-and-signals/signal-choice": {
    ...conceptQuestionHistory["linux-systems/processes-and-signals/signal-choice"][1],
    status: "active",
  },
  "linux-systems/processes-and-signals/wait-reaps-child": {
    ...conceptQuestionHistory["linux-systems/processes-and-signals/wait-reaps-child"][1],
    status: "active",
  },
  "linux-systems/users-and-permissions/process-credentials": {
    ...conceptQuestionHistory["linux-systems/users-and-permissions/process-credentials"][1],
    status: "active",
  },
  "linux-systems/users-and-permissions/permission-class": {
    ...conceptQuestionHistory["linux-systems/users-and-permissions/permission-class"][1],
    status: "active",
  },
  "linux-systems/users-and-permissions/directory-search": {
    ...conceptQuestionHistory["linux-systems/users-and-permissions/directory-search"][1],
    status: "active",
  },
  "linux-systems/users-and-permissions/delete-boundary": {
    ...conceptQuestionHistory["linux-systems/users-and-permissions/delete-boundary"][1],
    status: "active",
  },
  "linux-systems/users-and-permissions/least-privilege": {
    ...conceptQuestionHistory["linux-systems/users-and-permissions/least-privilege"][1],
    status: "active",
  },
  "linux-systems/memory-and-virtual-addresses/address-translation": {
    ...conceptQuestionHistory["linux-systems/memory-and-virtual-addresses/address-translation"][1],
    status: "active",
  },
  "linux-systems/memory-and-virtual-addresses/process-isolation": {
    ...conceptQuestionHistory["linux-systems/memory-and-virtual-addresses/process-isolation"][1],
    status: "active",
  },
  "linux-systems/memory-and-virtual-addresses/page-fault": {
    ...conceptQuestionHistory["linux-systems/memory-and-virtual-addresses/page-fault"][1],
    status: "active",
  },
  "linux-systems/memory-and-virtual-addresses/region-lifetime": {
    ...conceptQuestionHistory["linux-systems/memory-and-virtual-addresses/region-lifetime"][1],
    status: "active",
  },
  "linux-systems/memory-and-virtual-addresses/copy-on-write": {
    ...conceptQuestionHistory["linux-systems/memory-and-virtual-addresses/copy-on-write"][1],
    status: "active",
  },
  "linux-systems/storage-and-filesystems/path-resolution": {
    ...conceptQuestionHistory["linux-systems/storage-and-filesystems/path-resolution"][1],
    status: "active",
  },
  "linux-systems/storage-and-filesystems/mount-namespace": {
    ...conceptQuestionHistory["linux-systems/storage-and-filesystems/mount-namespace"][1],
    status: "active",
  },
  "linux-systems/storage-and-filesystems/link-lifetime": {
    ...conceptQuestionHistory["linux-systems/storage-and-filesystems/link-lifetime"][1],
    status: "active",
  },
  "linux-systems/storage-and-filesystems/inode-capacity": {
    ...conceptQuestionHistory["linux-systems/storage-and-filesystems/inode-capacity"][1],
    status: "active",
  },
  "linux-systems/storage-and-filesystems/crash-durability": {
    ...conceptQuestionHistory["linux-systems/storage-and-filesystems/crash-durability"][1],
    status: "active",
  },
  "linux-systems/networking-from-a-packet/socket-boundary": {
    ...conceptQuestionHistory["linux-systems/networking-from-a-packet/socket-boundary"][1],
    status: "active",
  },
  "linux-systems/networking-from-a-packet/longest-prefix-route": {
    ...conceptQuestionHistory["linux-systems/networking-from-a-packet/longest-prefix-route"][1],
    status: "active",
  },
  "linux-systems/networking-from-a-packet/next-hop-addressing": {
    ...conceptQuestionHistory["linux-systems/networking-from-a-packet/next-hop-addressing"][1],
    status: "active",
  },
  "linux-systems/networking-from-a-packet/cumulative-ack": {
    ...conceptQuestionHistory["linux-systems/networking-from-a-packet/cumulative-ack"][1],
    status: "active",
  },
  "linux-systems/networking-from-a-packet/listener-delivery": {
    ...conceptQuestionHistory["linux-systems/networking-from-a-packet/listener-delivery"][1],
    status: "active",
  },
  "linux-networking/interfaces-addresses-and-loopback/interface-link-state": {
    ...conceptQuestionHistory["linux-networking/interfaces-addresses-and-loopback/interface-link-state"][1],
    status: "active",
  },
  "linux-networking/interfaces-addresses-and-loopback/address-prefix": {
    ...conceptQuestionHistory["linux-networking/interfaces-addresses-and-loopback/address-prefix"][1],
    status: "active",
  },
  "linux-networking/interfaces-addresses-and-loopback/loopback-scope": {
    ...conceptQuestionHistory["linux-networking/interfaces-addresses-and-loopback/loopback-scope"][1],
    status: "active",
  },
  "linux-networking/interfaces-addresses-and-loopback/localhost-resolution": {
    ...conceptQuestionHistory["linux-networking/interfaces-addresses-and-loopback/localhost-resolution"][1],
    status: "active",
  },
  "linux-networking/interfaces-addresses-and-loopback/observation-scope": {
    ...conceptQuestionHistory["linux-networking/interfaces-addresses-and-loopback/observation-scope"][1],
    status: "active",
  },
  "linux-networking/subnets-neighbors-and-gateways/same-link-decision": {
    ...conceptQuestionHistory["linux-networking/subnets-neighbors-and-gateways/same-link-decision"][1], status: "active",
  },
  "linux-networking/subnets-neighbors-and-gateways/remote-next-hop": {
    ...conceptQuestionHistory["linux-networking/subnets-neighbors-and-gateways/remote-next-hop"][1], status: "active",
  },
  "linux-networking/subnets-neighbors-and-gateways/frame-vs-packet": {
    ...conceptQuestionHistory["linux-networking/subnets-neighbors-and-gateways/frame-vs-packet"][1], status: "active",
  },
  "linux-networking/subnets-neighbors-and-gateways/neighbor-role": {
    ...conceptQuestionHistory["linux-networking/subnets-neighbors-and-gateways/neighbor-role"][1], status: "active",
  },
  "linux-networking/subnets-neighbors-and-gateways/missing-default": {
    ...conceptQuestionHistory["linux-networking/subnets-neighbors-and-gateways/missing-default"][1], status: "active",
  },
  "linux-networking/routes-and-packet-paths/longest-prefix": { ...conceptQuestionHistory["linux-networking/routes-and-packet-paths/longest-prefix"][1], status: "active" },
  "linux-networking/routes-and-packet-paths/metric-scope": { ...conceptQuestionHistory["linux-networking/routes-and-packet-paths/metric-scope"][1], status: "active" },
  "linux-networking/routes-and-packet-paths/router-frame": { ...conceptQuestionHistory["linux-networking/routes-and-packet-paths/router-frame"][1], status: "active" },
  "linux-networking/routes-and-packet-paths/ttl-boundary": { ...conceptQuestionHistory["linux-networking/routes-and-packet-paths/ttl-boundary"][1], status: "active" },
  "linux-networking/routes-and-packet-paths/route-evidence": { ...conceptQuestionHistory["linux-networking/routes-and-packet-paths/route-evidence"][1], status: "active" },
  "linux-networking/sockets-ports-and-tcp/listener-accepted": { ...conceptQuestionHistory["linux-networking/sockets-ports-and-tcp/listener-accepted"][1], status: "active" },
  "linux-networking/sockets-ports-and-tcp/four-tuple": { ...conceptQuestionHistory["linux-networking/sockets-ports-and-tcp/four-tuple"][1], status: "active" },
  "linux-networking/sockets-ports-and-tcp/ack-scope": { ...conceptQuestionHistory["linux-networking/sockets-ports-and-tcp/ack-scope"][1], status: "active" },
  "linux-networking/sockets-ports-and-tcp/recv-proof": { ...conceptQuestionHistory["linux-networking/sockets-ports-and-tcp/recv-proof"][1], status: "active" },
  "linux-networking/sockets-ports-and-tcp/listener-scope": { ...conceptQuestionHistory["linux-networking/sockets-ports-and-tcp/listener-scope"][1], status: "active" },
  "linux-networking/dns-and-service-reachability/dns-proof": { ...conceptQuestionHistory["linux-networking/dns-and-service-reachability/dns-proof"][1], status: "active" },
  "linux-networking/dns-and-service-reachability/ttl-role": { ...conceptQuestionHistory["linux-networking/dns-and-service-reachability/ttl-role"][1], status: "active" },
  "linux-networking/dns-and-service-reachability/resolver-evidence": { ...conceptQuestionHistory["linux-networking/dns-and-service-reachability/resolver-evidence"][1], status: "active" },
  "linux-networking/dns-and-service-reachability/refused-boundary": { ...conceptQuestionHistory["linux-networking/dns-and-service-reachability/refused-boundary"][1], status: "active" },
  "linux-networking/dns-and-service-reachability/full-reachability": { ...conceptQuestionHistory["linux-networking/dns-and-service-reachability/full-reachability"][1], status: "active" },
  "linux-networking/diagnose-a-linux-network/first-boundary": { ...conceptQuestionHistory["linux-networking/diagnose-a-linux-network/first-boundary"][1], status: "active" },
  "linux-networking/diagnose-a-linux-network/capture-absence": { ...conceptQuestionHistory["linux-networking/diagnose-a-linux-network/capture-absence"][1], status: "active" },
  "linux-networking/diagnose-a-linux-network/ping-scope": { ...conceptQuestionHistory["linux-networking/diagnose-a-linux-network/ping-scope"][1], status: "active" },
  "linux-networking/diagnose-a-linux-network/return-evidence": { ...conceptQuestionHistory["linux-networking/diagnose-a-linux-network/return-evidence"][1], status: "active" },
  "linux-networking/diagnose-a-linux-network/repair-proof": { ...conceptQuestionHistory["linux-networking/diagnose-a-linux-network/repair-proof"][1], status: "active" },
  "infrastructure-design/network-namespaces-and-boundaries/namespace-network-view": {
    ...conceptQuestionHistory["infrastructure-design/network-namespaces-and-boundaries/namespace-network-view"][1],
    status: "active",
  },
  "infrastructure-design/network-namespaces-and-boundaries/loopback-scope": {
    ...conceptQuestionHistory["infrastructure-design/network-namespaces-and-boundaries/loopback-scope"][1],
    status: "active",
  },
  "infrastructure-design/network-namespaces-and-boundaries/socket-ownership": {
    ...conceptQuestionHistory["infrastructure-design/network-namespaces-and-boundaries/socket-ownership"][1],
    status: "active",
  },
  "infrastructure-design/network-namespaces-and-boundaries/interface-ownership": {
    ...conceptQuestionHistory["infrastructure-design/network-namespaces-and-boundaries/interface-ownership"][1],
    status: "active",
  },
  "infrastructure-design/network-namespaces-and-boundaries/observation-scope": {
    ...conceptQuestionHistory["infrastructure-design/network-namespaces-and-boundaries/observation-scope"][1],
    status: "active",
  },
  "infrastructure-design/veth-bridges-and-routing/veth-pair-contract": {
    ...conceptQuestionHistory["infrastructure-design/veth-bridges-and-routing/veth-pair-contract"][1],
    status: "active",
  },
  "infrastructure-design/veth-bridges-and-routing/bridge-forwarding-scope": {
    ...conceptQuestionHistory["infrastructure-design/veth-bridges-and-routing/bridge-forwarding-scope"][1],
    status: "active",
  },
  "infrastructure-design/veth-bridges-and-routing/gateway-reachability": {
    ...conceptQuestionHistory["infrastructure-design/veth-bridges-and-routing/gateway-reachability"][1],
    status: "active",
  },
  "infrastructure-design/veth-bridges-and-routing/router-forwarding": {
    ...conceptQuestionHistory["infrastructure-design/veth-bridges-and-routing/router-forwarding"][1],
    status: "active",
  },
  "infrastructure-design/veth-bridges-and-routing/return-path": {
    ...conceptQuestionHistory["infrastructure-design/veth-bridges-and-routing/return-path"][1],
    status: "active",
  },
  "infrastructure-design/egress-nat-and-conntrack/nat-after-routing": {
    ...conceptQuestionHistory["infrastructure-design/egress-nat-and-conntrack/nat-after-routing"][1],
    status: "active",
  },
  "infrastructure-design/egress-nat-and-conntrack/snat-vs-masquerade": {
    ...conceptQuestionHistory["infrastructure-design/egress-nat-and-conntrack/snat-vs-masquerade"][1],
    status: "active",
  },
  "infrastructure-design/egress-nat-and-conntrack/conntrack-reply-tuple": {
    ...conceptQuestionHistory["infrastructure-design/egress-nat-and-conntrack/conntrack-reply-tuple"][1],
    status: "active",
  },
  "infrastructure-design/egress-nat-and-conntrack/nat-not-routing": {
    ...conceptQuestionHistory["infrastructure-design/egress-nat-and-conntrack/nat-not-routing"][1],
    status: "active",
  },
  "infrastructure-design/egress-nat-and-conntrack/stateful-return-path": {
    ...conceptQuestionHistory["infrastructure-design/egress-nat-and-conntrack/stateful-return-path"][1],
    status: "active",
  },
  "infrastructure-design/service-discovery-and-load-balancing/dns-ttl-lifecycle": {
    ...conceptQuestionHistory["infrastructure-design/service-discovery-and-load-balancing/dns-ttl-lifecycle"][1],
    status: "active",
  },
  "infrastructure-design/service-discovery-and-load-balancing/dns-health-boundary": {
    ...conceptQuestionHistory["infrastructure-design/service-discovery-and-load-balancing/dns-health-boundary"][1],
    status: "active",
  },
  "infrastructure-design/service-discovery-and-load-balancing/health-eligibility": {
    ...conceptQuestionHistory["infrastructure-design/service-discovery-and-load-balancing/health-eligibility"][1],
    status: "active",
  },
  "infrastructure-design/service-discovery-and-load-balancing/l4-selection-unit": {
    ...conceptQuestionHistory["infrastructure-design/service-discovery-and-load-balancing/l4-selection-unit"][1],
    status: "active",
  },
  "infrastructure-design/service-discovery-and-load-balancing/affinity-failure": {
    ...conceptQuestionHistory["infrastructure-design/service-discovery-and-load-balancing/affinity-failure"][1],
    status: "active",
  },
  "infrastructure-design/network-policy-and-firewalls/filter-hook-scope": {
    ...conceptQuestionHistory["infrastructure-design/network-policy-and-firewalls/filter-hook-scope"][1],
    status: "active",
  },
  "infrastructure-design/network-policy-and-firewalls/default-deny-contract": {
    ...conceptQuestionHistory["infrastructure-design/network-policy-and-firewalls/default-deny-contract"][1],
    status: "active",
  },
  "infrastructure-design/network-policy-and-firewalls/terminal-verdict-order": {
    ...conceptQuestionHistory["infrastructure-design/network-policy-and-firewalls/terminal-verdict-order"][1],
    status: "active",
  },
  "infrastructure-design/network-policy-and-firewalls/stateful-reply-rule": {
    ...conceptQuestionHistory["infrastructure-design/network-policy-and-firewalls/stateful-reply-rule"][1],
    status: "active",
  },
  "infrastructure-design/network-policy-and-firewalls/firewall-vs-reachability": {
    ...conceptQuestionHistory["infrastructure-design/network-policy-and-firewalls/firewall-vs-reachability"][1],
    status: "active",
  },
  "infrastructure-design/availability-and-failure-domains/failure-domain-diversity": {
    ...conceptQuestionHistory["infrastructure-design/availability-and-failure-domains/failure-domain-diversity"][1], status: "active",
  },
  "infrastructure-design/availability-and-failure-domains/gateway-diversity": {
    ...conceptQuestionHistory["infrastructure-design/availability-and-failure-domains/gateway-diversity"][1], status: "active",
  },
  "infrastructure-design/availability-and-failure-domains/failover-budget": {
    ...conceptQuestionHistory["infrastructure-design/availability-and-failure-domains/failover-budget"][1], status: "active",
  },
  "infrastructure-design/availability-and-failure-domains/dependency-budget": {
    ...conceptQuestionHistory["infrastructure-design/availability-and-failure-domains/dependency-budget"][1], status: "active",
  },
  "infrastructure-design/availability-and-failure-domains/availability-math": {
    ...conceptQuestionHistory["infrastructure-design/availability-and-failure-domains/availability-math"][1], status: "active",
  },
  "infrastructure-design/network-observability-and-capacity/observation-scope": {
    ...conceptQuestionHistory["infrastructure-design/network-observability-and-capacity/observation-scope"][1],
    status: "active",
  },
  "infrastructure-design/network-observability-and-capacity/counter-window": {
    ...conceptQuestionHistory["infrastructure-design/network-observability-and-capacity/counter-window"][1],
    status: "active",
  },
  "infrastructure-design/network-observability-and-capacity/capture-absence": {
    ...conceptQuestionHistory["infrastructure-design/network-observability-and-capacity/capture-absence"][1],
    status: "active",
  },
  "infrastructure-design/network-observability-and-capacity/limiting-resource": {
    ...conceptQuestionHistory["infrastructure-design/network-observability-and-capacity/limiting-resource"][1],
    status: "active",
  },
  "infrastructure-design/network-observability-and-capacity/queue-role": {
    ...conceptQuestionHistory["infrastructure-design/network-observability-and-capacity/queue-role"][1],
    status: "active",
  },
  "infrastructure-design/assemble-a-namespace-platform/evidence-reexecution": {
    ...conceptQuestionHistory["infrastructure-design/assemble-a-namespace-platform/evidence-reexecution"][1],
    status: "active",
  },
  "infrastructure-design/assemble-a-namespace-platform/public-ingress-boundary": {
    ...conceptQuestionHistory["infrastructure-design/assemble-a-namespace-platform/public-ingress-boundary"][1],
    status: "active",
  },
  "infrastructure-design/assemble-a-namespace-platform/private-egress-state": {
    ...conceptQuestionHistory["infrastructure-design/assemble-a-namespace-platform/private-egress-state"][1],
    status: "active",
  },
  "infrastructure-design/assemble-a-namespace-platform/zone-failure-survival": {
    ...conceptQuestionHistory["infrastructure-design/assemble-a-namespace-platform/zone-failure-survival"][1],
    status: "active",
  },
  "infrastructure-design/assemble-a-namespace-platform/capacity-headroom-contract": {
    ...conceptQuestionHistory["infrastructure-design/assemble-a-namespace-platform/capacity-headroom-contract"][1],
    status: "active",
  },
  "linux-systems/assemble-a-tiny-linux/artifact-runtime-boundary": {
    ...conceptQuestionHistory["linux-systems/assemble-a-tiny-linux/artifact-runtime-boundary"][1],
    status: "active",
  },
  "linux-systems/assemble-a-tiny-linux/pid-one-service-order": {
    ...conceptQuestionHistory["linux-systems/assemble-a-tiny-linux/pid-one-service-order"][1],
    status: "active",
  },
  "linux-systems/assemble-a-tiny-linux/least-privilege-service": {
    ...conceptQuestionHistory["linux-systems/assemble-a-tiny-linux/least-privilege-service"][1],
    status: "active",
  },
  "linux-systems/assemble-a-tiny-linux/readiness-evidence": {
    ...conceptQuestionHistory["linux-systems/assemble-a-tiny-linux/readiness-evidence"][1],
    status: "active",
  },
  "linux-systems/assemble-a-tiny-linux/optional-v86-scope": {
    ...conceptQuestionHistory["linux-systems/assemble-a-tiny-linux/optional-v86-scope"][1],
    status: "active",
  },
} as const satisfies Record<string, ConceptQuestionContract>;

export type ConceptQuestionKey = keyof typeof conceptQuestionRegistry;

const vectorQuestions = {
  orientation: conceptQuestionRegistry["transformer-from-zero/vectors/orientation"],
  normalization: conceptQuestionRegistry["transformer-from-zero/vectors/normalization"],
  "tensor-shape": conceptQuestionRegistry["transformer-from-zero/vectors/tensor-shape"],
  "broadcast-shape": conceptQuestionRegistry["transformer-from-zero/vectors/broadcast-shape"],
  "dot-product": conceptQuestionRegistry["transformer-from-zero/vectors/dot-product"],
} as const;

export const optimizationQuestions = {
  "loss-role": conceptQuestionRegistry["transformer-from-zero/optimization/loss-role"],
  "gradient-direction": conceptQuestionRegistry["transformer-from-zero/optimization/gradient-direction"],
  "learning-rate": conceptQuestionRegistry["transformer-from-zero/optimization/learning-rate"],
  "gradient-shape": conceptQuestionRegistry["transformer-from-zero/optimization/gradient-shape"],
  "sse-mse-scale": conceptQuestionRegistry["transformer-from-zero/optimization/sse-mse-scale"],
} as const;

export const neuralNetworkQuestions = {
  "logit-to-probability": conceptQuestionRegistry["transformer-from-zero/neural-networks/logit-to-probability"],
  "bce-penalty": conceptQuestionRegistry["transformer-from-zero/neural-networks/bce-penalty"],
  "activation-purpose": conceptQuestionRegistry["transformer-from-zero/neural-networks/activation-purpose"],
  "xor-hidden-features": conceptQuestionRegistry["transformer-from-zero/neural-networks/xor-hidden-features"],
  "layer-shapes": conceptQuestionRegistry["transformer-from-zero/neural-networks/layer-shapes"],
} as const;

export const trainingQuestions = {
  "epoch-update-count": conceptQuestionRegistry["transformer-from-zero/training/epoch-update-count"],
  "softmax-axis": conceptQuestionRegistry["transformer-from-zero/training/softmax-axis"],
  "fused-cross-entropy": conceptQuestionRegistry["transformer-from-zero/training/fused-cross-entropy"],
  "checkpoint-choice": conceptQuestionRegistry["transformer-from-zero/training/checkpoint-choice"],
  "dropout-mode": conceptQuestionRegistry["transformer-from-zero/training/dropout-mode"],
} as const;

export const embeddingQuestions = {
  "tokenizer-contract": conceptQuestionRegistry["transformer-from-zero/embeddings/tokenizer-contract"],
  "lookup-shape": conceptQuestionRegistry["transformer-from-zero/embeddings/lookup-shape"],
  "repeated-gradient": conceptQuestionRegistry["transformer-from-zero/embeddings/repeated-gradient"],
  "cosine-contract": conceptQuestionRegistry["transformer-from-zero/embeddings/cosine-contract"],
  "pooling-order": conceptQuestionRegistry["transformer-from-zero/embeddings/pooling-order"],
} as const;

export const sequenceQuestions = {
  "hidden-shape": conceptQuestionRegistry["transformer-from-zero/sequences/hidden-shape"],
  "shared-recurrence": conceptQuestionRegistry["transformer-from-zero/sequences/shared-recurrence"],
  "temporal-gradient": conceptQuestionRegistry["transformer-from-zero/sequences/temporal-gradient"],
  "lstm-cell-update": conceptQuestionRegistry["transformer-from-zero/sequences/lstm-cell-update"],
  "causal-prefix": conceptQuestionRegistry["transformer-from-zero/sequences/causal-prefix"],
} as const;

export const attentionQuestions = {
  "qk-roles": conceptQuestionRegistry["transformer-from-zero/attention/qk-roles"],
  "score-shape": conceptQuestionRegistry["transformer-from-zero/attention/score-shape"],
  "softmax-axis": conceptQuestionRegistry["transformer-from-zero/attention/softmax-axis"],
  "value-context": conceptQuestionRegistry["transformer-from-zero/attention/value-context"],
  "attention-boundary": conceptQuestionRegistry["transformer-from-zero/attention/attention-boundary"],
} as const;

export const selfAttentionQuestions = {
  "qkv-source": conceptQuestionRegistry["transformer-from-zero/self-attention/qkv-source"],
  "scaled-score": conceptQuestionRegistry["transformer-from-zero/self-attention/scaled-score"],
  "causal-mask": conceptQuestionRegistry["transformer-from-zero/self-attention/causal-mask"],
  "multi-head-contract": conceptQuestionRegistry["transformer-from-zero/self-attention/multi-head-contract"],
  "position-boundary": conceptQuestionRegistry["transformer-from-zero/self-attention/position-boundary"],
} as const;

export const transformerBlockQuestions = {
  "position-input": conceptQuestionRegistry["transformer-from-zero/transformer-block/position-input"],
  "prenorm-residual": conceptQuestionRegistry["transformer-from-zero/transformer-block/prenorm-residual"],
  "layernorm-axis": conceptQuestionRegistry["transformer-from-zero/transformer-block/layernorm-axis"],
  "positionwise-ffn": conceptQuestionRegistry["transformer-from-zero/transformer-block/positionwise-ffn"],
  "block-handoff": conceptQuestionRegistry["transformer-from-zero/transformer-block/block-handoff"],
} as const;

export const miniTransformerQuestions = {
  "shifted-target": conceptQuestionRegistry["transformer-from-zero/mini-transformer/shifted-target"],
  "lm-head-boundary": conceptQuestionRegistry["transformer-from-zero/mini-transformer/lm-head-boundary"],
  "softmax-loss-axis": conceptQuestionRegistry["transformer-from-zero/mini-transformer/softmax-loss-axis"],
  "head-update": conceptQuestionRegistry["transformer-from-zero/mini-transformer/head-update"],
  "autoregressive-loop": conceptQuestionRegistry["transformer-from-zero/mini-transformer/autoregressive-loop"],
} as const;

const linuxShellQuestions = {
  "absolute-path": conceptQuestionRegistry["linux-systems/shell-and-filesystem/absolute-path"],
  "relative-path": conceptQuestionRegistry["linux-systems/shell-and-filesystem/relative-path"],
  "permission-error": conceptQuestionRegistry["linux-systems/shell-and-filesystem/permission-error"],
  "path-after-cd": conceptQuestionRegistry["linux-systems/shell-and-filesystem/path-after-cd"],
  "error-evidence-scope": conceptQuestionRegistry["linux-systems/shell-and-filesystem/error-evidence-scope"],
} as const;

const linuxBootQuestions = {
  "firmware-handoff": conceptQuestionRegistry["linux-systems/boot-to-shell/firmware-handoff"],
  "kernel-userspace-boundary": conceptQuestionRegistry["linux-systems/boot-to-shell/kernel-userspace-boundary"],
  "shell-origin": conceptQuestionRegistry["linux-systems/boot-to-shell/shell-origin"],
  "pid-one": conceptQuestionRegistry["linux-systems/boot-to-shell/pid-one"],
  "first-failed-boundary": conceptQuestionRegistry["linux-systems/boot-to-shell/first-failed-boundary"],
} as const;

export const linuxProcessQuestions = {
  "program-vs-process": conceptQuestionRegistry["linux-systems/processes-and-signals/program-vs-process"],
  "fork-exec-pid": conceptQuestionRegistry["linux-systems/processes-and-signals/fork-exec-pid"],
  "stdio-redirection": conceptQuestionRegistry["linux-systems/processes-and-signals/stdio-redirection"],
  "signal-choice": conceptQuestionRegistry["linux-systems/processes-and-signals/signal-choice"],
  "wait-reaps-child": conceptQuestionRegistry["linux-systems/processes-and-signals/wait-reaps-child"],
} as const;

export const linuxPermissionQuestions = {
  "process-credentials": conceptQuestionRegistry["linux-systems/users-and-permissions/process-credentials"],
  "permission-class": conceptQuestionRegistry["linux-systems/users-and-permissions/permission-class"],
  "directory-search": conceptQuestionRegistry["linux-systems/users-and-permissions/directory-search"],
  "delete-boundary": conceptQuestionRegistry["linux-systems/users-and-permissions/delete-boundary"],
  "least-privilege": conceptQuestionRegistry["linux-systems/users-and-permissions/least-privilege"],
} as const;

export const linuxMemoryQuestions = {
  "address-translation": conceptQuestionRegistry["linux-systems/memory-and-virtual-addresses/address-translation"],
  "process-isolation": conceptQuestionRegistry["linux-systems/memory-and-virtual-addresses/process-isolation"],
  "page-fault": conceptQuestionRegistry["linux-systems/memory-and-virtual-addresses/page-fault"],
  "region-lifetime": conceptQuestionRegistry["linux-systems/memory-and-virtual-addresses/region-lifetime"],
  "copy-on-write": conceptQuestionRegistry["linux-systems/memory-and-virtual-addresses/copy-on-write"],
} as const;

export const linuxStorageQuestions = {
  "path-resolution": conceptQuestionRegistry["linux-systems/storage-and-filesystems/path-resolution"],
  "mount-namespace": conceptQuestionRegistry["linux-systems/storage-and-filesystems/mount-namespace"],
  "link-lifetime": conceptQuestionRegistry["linux-systems/storage-and-filesystems/link-lifetime"],
  "inode-capacity": conceptQuestionRegistry["linux-systems/storage-and-filesystems/inode-capacity"],
  "crash-durability": conceptQuestionRegistry["linux-systems/storage-and-filesystems/crash-durability"],
} as const;

export const linuxNetworkingQuestions = {
  "socket-boundary": conceptQuestionRegistry["linux-systems/networking-from-a-packet/socket-boundary"],
  "longest-prefix-route": conceptQuestionRegistry["linux-systems/networking-from-a-packet/longest-prefix-route"],
  "next-hop-addressing": conceptQuestionRegistry["linux-systems/networking-from-a-packet/next-hop-addressing"],
  "cumulative-ack": conceptQuestionRegistry["linux-systems/networking-from-a-packet/cumulative-ack"],
  "listener-delivery": conceptQuestionRegistry["linux-systems/networking-from-a-packet/listener-delivery"],
} as const;

export const linuxNetworkInterfacesQuestions = {
  "interface-link-state": conceptQuestionRegistry["linux-networking/interfaces-addresses-and-loopback/interface-link-state"],
  "address-prefix": conceptQuestionRegistry["linux-networking/interfaces-addresses-and-loopback/address-prefix"],
  "loopback-scope": conceptQuestionRegistry["linux-networking/interfaces-addresses-and-loopback/loopback-scope"],
  "localhost-resolution": conceptQuestionRegistry["linux-networking/interfaces-addresses-and-loopback/localhost-resolution"],
  "observation-scope": conceptQuestionRegistry["linux-networking/interfaces-addresses-and-loopback/observation-scope"],
} as const;

export const linuxNetworkSubnetsQuestions = {
  "same-link-decision": conceptQuestionRegistry["linux-networking/subnets-neighbors-and-gateways/same-link-decision"],
  "remote-next-hop": conceptQuestionRegistry["linux-networking/subnets-neighbors-and-gateways/remote-next-hop"],
  "frame-vs-packet": conceptQuestionRegistry["linux-networking/subnets-neighbors-and-gateways/frame-vs-packet"],
  "neighbor-role": conceptQuestionRegistry["linux-networking/subnets-neighbors-and-gateways/neighbor-role"],
  "missing-default": conceptQuestionRegistry["linux-networking/subnets-neighbors-and-gateways/missing-default"],
} as const;

export const linuxNetworkRoutesQuestions = {
  "longest-prefix": conceptQuestionRegistry["linux-networking/routes-and-packet-paths/longest-prefix"], "metric-scope": conceptQuestionRegistry["linux-networking/routes-and-packet-paths/metric-scope"], "router-frame": conceptQuestionRegistry["linux-networking/routes-and-packet-paths/router-frame"], "ttl-boundary": conceptQuestionRegistry["linux-networking/routes-and-packet-paths/ttl-boundary"], "route-evidence": conceptQuestionRegistry["linux-networking/routes-and-packet-paths/route-evidence"],
} as const;
export const linuxNetworkSocketsQuestions = {
  "listener-accepted": conceptQuestionRegistry["linux-networking/sockets-ports-and-tcp/listener-accepted"], "four-tuple": conceptQuestionRegistry["linux-networking/sockets-ports-and-tcp/four-tuple"], "ack-scope": conceptQuestionRegistry["linux-networking/sockets-ports-and-tcp/ack-scope"], "recv-proof": conceptQuestionRegistry["linux-networking/sockets-ports-and-tcp/recv-proof"], "listener-scope": conceptQuestionRegistry["linux-networking/sockets-ports-and-tcp/listener-scope"],
} as const;
export const linuxNetworkDnsQuestions = {
  "dns-proof": conceptQuestionRegistry["linux-networking/dns-and-service-reachability/dns-proof"], "ttl-role": conceptQuestionRegistry["linux-networking/dns-and-service-reachability/ttl-role"], "resolver-evidence": conceptQuestionRegistry["linux-networking/dns-and-service-reachability/resolver-evidence"], "refused-boundary": conceptQuestionRegistry["linux-networking/dns-and-service-reachability/refused-boundary"], "full-reachability": conceptQuestionRegistry["linux-networking/dns-and-service-reachability/full-reachability"],
} as const;
export const linuxNetworkDiagnosisQuestions = {
  "first-boundary": conceptQuestionRegistry["linux-networking/diagnose-a-linux-network/first-boundary"], "capture-absence": conceptQuestionRegistry["linux-networking/diagnose-a-linux-network/capture-absence"], "ping-scope": conceptQuestionRegistry["linux-networking/diagnose-a-linux-network/ping-scope"], "return-evidence": conceptQuestionRegistry["linux-networking/diagnose-a-linux-network/return-evidence"], "repair-proof": conceptQuestionRegistry["linux-networking/diagnose-a-linux-network/repair-proof"],
} as const;

export const linuxTinySystemQuestions = {
  "artifact-runtime-boundary": conceptQuestionRegistry["linux-systems/assemble-a-tiny-linux/artifact-runtime-boundary"],
  "pid-one-service-order": conceptQuestionRegistry["linux-systems/assemble-a-tiny-linux/pid-one-service-order"],
  "least-privilege-service": conceptQuestionRegistry["linux-systems/assemble-a-tiny-linux/least-privilege-service"],
  "readiness-evidence": conceptQuestionRegistry["linux-systems/assemble-a-tiny-linux/readiness-evidence"],
  "optional-v86-scope": conceptQuestionRegistry["linux-systems/assemble-a-tiny-linux/optional-v86-scope"],
} as const;

export const infrastructureNamespaceQuestions = {
  "namespace-network-view": conceptQuestionRegistry["infrastructure-design/network-namespaces-and-boundaries/namespace-network-view"],
  "loopback-scope": conceptQuestionRegistry["infrastructure-design/network-namespaces-and-boundaries/loopback-scope"],
  "socket-ownership": conceptQuestionRegistry["infrastructure-design/network-namespaces-and-boundaries/socket-ownership"],
  "interface-ownership": conceptQuestionRegistry["infrastructure-design/network-namespaces-and-boundaries/interface-ownership"],
  "observation-scope": conceptQuestionRegistry["infrastructure-design/network-namespaces-and-boundaries/observation-scope"],
} as const;

export const infrastructureVethRoutingQuestions = {
  "veth-pair-contract": conceptQuestionRegistry["infrastructure-design/veth-bridges-and-routing/veth-pair-contract"],
  "bridge-forwarding-scope": conceptQuestionRegistry["infrastructure-design/veth-bridges-and-routing/bridge-forwarding-scope"],
  "gateway-reachability": conceptQuestionRegistry["infrastructure-design/veth-bridges-and-routing/gateway-reachability"],
  "router-forwarding": conceptQuestionRegistry["infrastructure-design/veth-bridges-and-routing/router-forwarding"],
  "return-path": conceptQuestionRegistry["infrastructure-design/veth-bridges-and-routing/return-path"],
} as const;

export const infrastructureEgressNatQuestions = {
  "nat-after-routing": conceptQuestionRegistry["infrastructure-design/egress-nat-and-conntrack/nat-after-routing"],
  "snat-vs-masquerade": conceptQuestionRegistry["infrastructure-design/egress-nat-and-conntrack/snat-vs-masquerade"],
  "conntrack-reply-tuple": conceptQuestionRegistry["infrastructure-design/egress-nat-and-conntrack/conntrack-reply-tuple"],
  "nat-not-routing": conceptQuestionRegistry["infrastructure-design/egress-nat-and-conntrack/nat-not-routing"],
  "stateful-return-path": conceptQuestionRegistry["infrastructure-design/egress-nat-and-conntrack/stateful-return-path"],
} as const;

export const infrastructureServiceDiscoveryQuestions = {
  "dns-ttl-lifecycle": conceptQuestionRegistry["infrastructure-design/service-discovery-and-load-balancing/dns-ttl-lifecycle"],
  "dns-health-boundary": conceptQuestionRegistry["infrastructure-design/service-discovery-and-load-balancing/dns-health-boundary"],
  "health-eligibility": conceptQuestionRegistry["infrastructure-design/service-discovery-and-load-balancing/health-eligibility"],
  "l4-selection-unit": conceptQuestionRegistry["infrastructure-design/service-discovery-and-load-balancing/l4-selection-unit"],
  "affinity-failure": conceptQuestionRegistry["infrastructure-design/service-discovery-and-load-balancing/affinity-failure"],
} as const;

export const infrastructureNetworkPolicyQuestions = {
  "filter-hook-scope": conceptQuestionRegistry["infrastructure-design/network-policy-and-firewalls/filter-hook-scope"],
  "default-deny-contract": conceptQuestionRegistry["infrastructure-design/network-policy-and-firewalls/default-deny-contract"],
  "terminal-verdict-order": conceptQuestionRegistry["infrastructure-design/network-policy-and-firewalls/terminal-verdict-order"],
  "stateful-reply-rule": conceptQuestionRegistry["infrastructure-design/network-policy-and-firewalls/stateful-reply-rule"],
  "firewall-vs-reachability": conceptQuestionRegistry["infrastructure-design/network-policy-and-firewalls/firewall-vs-reachability"],
} as const;

export const infrastructureAvailabilityQuestions = {
  "failure-domain-diversity": conceptQuestionRegistry["infrastructure-design/availability-and-failure-domains/failure-domain-diversity"],
  "gateway-diversity": conceptQuestionRegistry["infrastructure-design/availability-and-failure-domains/gateway-diversity"],
  "failover-budget": conceptQuestionRegistry["infrastructure-design/availability-and-failure-domains/failover-budget"],
  "dependency-budget": conceptQuestionRegistry["infrastructure-design/availability-and-failure-domains/dependency-budget"],
  "availability-math": conceptQuestionRegistry["infrastructure-design/availability-and-failure-domains/availability-math"],
} as const;

export const infrastructureNetworkObservabilityQuestions = {
  "observation-scope": conceptQuestionRegistry["infrastructure-design/network-observability-and-capacity/observation-scope"],
  "counter-window": conceptQuestionRegistry["infrastructure-design/network-observability-and-capacity/counter-window"],
  "capture-absence": conceptQuestionRegistry["infrastructure-design/network-observability-and-capacity/capture-absence"],
  "limiting-resource": conceptQuestionRegistry["infrastructure-design/network-observability-and-capacity/limiting-resource"],
  "queue-role": conceptQuestionRegistry["infrastructure-design/network-observability-and-capacity/queue-role"],
} as const;

export const infrastructureNamespacePlatformQuestions = {
  "evidence-reexecution": conceptQuestionRegistry["infrastructure-design/assemble-a-namespace-platform/evidence-reexecution"],
  "public-ingress-boundary": conceptQuestionRegistry["infrastructure-design/assemble-a-namespace-platform/public-ingress-boundary"],
  "private-egress-state": conceptQuestionRegistry["infrastructure-design/assemble-a-namespace-platform/private-egress-state"],
  "zone-failure-survival": conceptQuestionRegistry["infrastructure-design/assemble-a-namespace-platform/zone-failure-survival"],
  "capacity-headroom-contract": conceptQuestionRegistry["infrastructure-design/assemble-a-namespace-platform/capacity-headroom-contract"],
} as const;

export type ChapterRegistration = {
  questions: Readonly<Record<string, ConceptQuestionContract & { status: "active" }>>;
};

export const chapterRegistry = {
  "transformer-from-zero/vectors": {
    questions: vectorQuestions,
  },
  "transformer-from-zero/optimization": {
    questions: optimizationQuestions,
  },
  "transformer-from-zero/neural-networks": {
    questions: neuralNetworkQuestions,
  },
  "transformer-from-zero/training": {
    questions: trainingQuestions,
  },
  "transformer-from-zero/embeddings": {
    questions: embeddingQuestions,
  },
  "transformer-from-zero/sequences": {
    questions: sequenceQuestions,
  },
  "transformer-from-zero/attention": {
    questions: attentionQuestions,
  },
  "transformer-from-zero/self-attention": {
    questions: selfAttentionQuestions,
  },
  "transformer-from-zero/transformer-block": {
    questions: transformerBlockQuestions,
  },
  "transformer-from-zero/mini-transformer": {
    questions: miniTransformerQuestions,
  },
  "linux-systems/shell-and-filesystem": {
    questions: linuxShellQuestions,
  },
  "linux-systems/boot-to-shell": {
    questions: linuxBootQuestions,
  },
  "linux-systems/processes-and-signals": {
    questions: linuxProcessQuestions,
  },
  "linux-systems/users-and-permissions": {
    questions: linuxPermissionQuestions,
  },
  "linux-systems/memory-and-virtual-addresses": {
    questions: linuxMemoryQuestions,
  },
  "linux-systems/storage-and-filesystems": {
    questions: linuxStorageQuestions,
  },
  "linux-systems/networking-from-a-packet": {
    questions: linuxNetworkingQuestions,
  },
  "linux-systems/assemble-a-tiny-linux": {
    questions: linuxTinySystemQuestions,
  },
  "linux-networking/interfaces-addresses-and-loopback": {
    questions: linuxNetworkInterfacesQuestions,
  },
  "linux-networking/subnets-neighbors-and-gateways": {
    questions: linuxNetworkSubnetsQuestions,
  },
  "linux-networking/routes-and-packet-paths": { questions: linuxNetworkRoutesQuestions },
  "linux-networking/sockets-ports-and-tcp": { questions: linuxNetworkSocketsQuestions },
  "linux-networking/dns-and-service-reachability": { questions: linuxNetworkDnsQuestions },
  "linux-networking/diagnose-a-linux-network": { questions: linuxNetworkDiagnosisQuestions },
  "infrastructure-design/network-namespaces-and-boundaries": {
    questions: infrastructureNamespaceQuestions,
  },
  "infrastructure-design/veth-bridges-and-routing": {
    questions: infrastructureVethRoutingQuestions,
  },
  "infrastructure-design/egress-nat-and-conntrack": {
    questions: infrastructureEgressNatQuestions,
  },
  "infrastructure-design/service-discovery-and-load-balancing": {
    questions: infrastructureServiceDiscoveryQuestions,
  },
  "infrastructure-design/network-policy-and-firewalls": {
    questions: infrastructureNetworkPolicyQuestions,
  },
  "infrastructure-design/availability-and-failure-domains": {
    questions: infrastructureAvailabilityQuestions,
  },
  "infrastructure-design/network-observability-and-capacity": {
    questions: infrastructureNetworkObservabilityQuestions,
  },
  "infrastructure-design/assemble-a-namespace-platform": {
    questions: infrastructureNamespacePlatformQuestions,
  },
} as const satisfies Record<string, ChapterRegistration>;

export type RegisteredChapterId = keyof typeof chapterRegistry;

export const registeredChapterIds = Object.freeze(
  Object.keys(chapterRegistry) as RegisteredChapterId[],
);

export function isRegisteredChapterId(value: string): value is RegisteredChapterId {
  return Object.hasOwn(chapterRegistry, value);
}

export function getChapterRegistration(
  curriculumSlug: string,
  chapterSlug: string,
): ChapterRegistration | undefined {
  const id = chapterId(curriculumSlug, chapterSlug);
  return isRegisteredChapterId(id) ? chapterRegistry[id] : undefined;
}

export type PublishedChapter = {
  curriculum: Curriculum;
  chapter: CurriculumChapter;
  registration: ChapterRegistration;
};

export function getPublishedChapter(
  curriculumSlug: string,
  chapterSlug: string,
  locale: Locale = "ko",
): PublishedChapter | undefined {
  const curriculum = getCurriculum(curriculumSlug);
  const canonicalChapter = curriculum?.chapters.ko.find(
    (chapter) => chapter.slug === chapterSlug,
  );
  const chapter = curriculum?.chapters[locale].find(
    (candidate) => candidate.slug === chapterSlug,
  );
  const registration = getChapterRegistration(curriculumSlug, chapterSlug);

  if (
    !curriculum ||
    curriculum.status === "planned" ||
    !canonicalChapter ||
    canonicalChapter.status !== "available" ||
    !chapter ||
    !registration
  ) {
    return undefined;
  }

  return { curriculum, chapter, registration };
}

export function conceptQuestionKey(
  curriculumSlug: string,
  chapterSlug: string,
  questionId: string,
) {
  return `${curriculumSlug}/${chapterSlug}/${questionId}`;
}

export function getConceptQuestionCatalogEntry(
  curriculumSlug: string,
  chapterSlug: string,
  questionId: string,
): ConceptQuestionContract | undefined {
  const key = conceptQuestionKey(curriculumSlug, chapterSlug, questionId);
  return Object.hasOwn(conceptQuestionRegistry, key)
    ? conceptQuestionRegistry[key as ConceptQuestionKey]
    : undefined;
}

export function getConceptQuestionVersionEntry(
  curriculumSlug: string,
  chapterSlug: string,
  questionId: string,
  version: number,
): ConceptQuestionVersionContract | undefined {
  const key = conceptQuestionKey(curriculumSlug, chapterSlug, questionId);
  if (!Object.hasOwn(conceptQuestionHistory, key)) return undefined;
  const versions = conceptQuestionHistory[
    key as ConceptQuestionHistoryKey
  ] as Readonly<Record<number, ConceptQuestionVersionContract>>;
  return versions[version];
}

export function getConceptQuestion(
  curriculumSlug: string,
  chapterSlug: string,
  questionId: string,
): (ConceptQuestionContract & { status: "active" }) | undefined {
  const registration = getChapterRegistration(curriculumSlug, chapterSlug);
  const question = registration?.questions[questionId];
  return question?.status === "active" ? question : undefined;
}

export function getConceptQuestionLabel(
  curriculumSlug: string,
  chapterSlug: string,
  questionId: string,
  version?: number,
) {
  if (version !== undefined) {
    return getConceptQuestionVersionEntry(
      curriculumSlug,
      chapterSlug,
      questionId,
      version,
    )?.label ?? questionId;
  }
  return getConceptQuestionCatalogEntry(curriculumSlug, chapterSlug, questionId)?.label
    ?? questionId;
}
