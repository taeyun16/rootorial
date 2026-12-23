import { term, type ChapterTerm } from "./chapterTerms.ts";
import type { Locale } from "./curriculum";

export const transformerLearningGuideSlugs = [
  "vectors",
  "optimization",
  "neural-networks",
  "training",
  "embeddings",
  "sequences",
  "attention",
  "self-attention",
  "transformer-block",
  "mini-transformer",
] as const;

export type TransformerLearningGuideSlug = typeof transformerLearningGuideSlugs[number];

type LocalizedText = Record<Locale, string>;

export type TransformerKeyTerm = ChapterTerm;

export type TransformerLearningGuide = {
  phaseIndex: number;
  transformerRole: LocalizedText;
  coreActions: Array<{ href: string; label: LocalizedText }>;
  optionalPath: LocalizedText;
  terms: TransformerKeyTerm[];
};

export const transformerLearningPhases = [
  { ko: "기초 계산", en: "Foundations" },
  { ko: "표현과 순서", en: "Representation" },
  { ko: "Attention", en: "Attention" },
  { ko: "조립과 생성", en: "Assembly" },
] as const;

const text = (ko: string, en: string): LocalizedText => ({ ko, en });
export const transformerLearningGuides: Record<TransformerLearningGuideSlug, TransformerLearningGuide> = {
  vectors: {
    phaseIndex: 0,
    transformerRole: text(
      "문장을 작은 조각으로 나누고 각 조각을 숫자 한 줄로 나타냅니다. 나중에는 이 줄들을 쌓아 표를 만들고, 두 줄의 숫자를 짝지어 곱한 뒤 더해 관계를 점수로 나타냅니다.",
      "Represent each piece of a sentence as a row of numbers. Later you will stack the rows into a table and score how two rows relate by multiplying matching entries and adding the products.",
    ),
    coreActions: [
      { href: "#orientation", label: text("배열 구조 맞히기 3개", "Three Shape Detective tasks") },
      { href: "#tensor-shape", label: text("배열 축 조립하기 3개", "Three Axis Builder operations") },
      { href: "#check", label: text("핵심 확인 5문제", "Five core questions") },
    ],
    optionalPath: text(
      "Python 코드 셀과 나머지 탐색기는 이해를 넓히는 선택 실험입니다.",
      "Python cells and the remaining explorers are optional experiments for deeper intuition.",
    ),
    terms: [
      term("벡터", "vector", "순서가 있는 숫자 묶음으로 하나의 상태나 방향을 표현합니다.", "An ordered group of numbers representing one state or direction."),
      term("배열 구조", "shape", "각 축에 몇 개의 항목이 있는지 적은 배열의 구조입니다.", "The structure of an array, written as the size of each axis."),
      term("차원", "dimension", "벡터를 구성하는 숫자의 개수입니다.", "The number of values that make up a vector."),
      term("축", "axis", "배열을 읽거나 합치거나 줄일 때 기준이 되는 방향입니다.", "A direction used to read, combine, or reduce an array."),
      term("내적", "dot product", "두 벡터의 대응 값을 곱해 더한 값으로 정렬 정도를 요약합니다.", "A sum of pairwise products that summarizes vector alignment."),
    ],
  },
  optimization: {
    phaseIndex: 0,
    transformerRole: text(
      "Transformer도 loss를 계산하고 같은 gradient update로 embedding, Attention, FFN 파라미터를 바꿉니다.",
      "A Transformer uses the same loss-and-gradient update to change embedding, Attention, and FFN parameters.",
    ),
    coreActions: [
      { href: "#descent", label: text("학습률을 조정해 손실 줄이기", "Learning-rate repair lab") },
      { href: "#check", label: text("핵심 확인 5문제", "Five core questions") },
    ],
    optionalPath: text("잘못된 업데이트의 원인 찾기와 Python 재현은 필요할 때 펼쳐 보는 선택 실습입니다.", "Diagnosing broken updates and reproducing them in Python are optional exercises to open when needed."),
    terms: [
      term("기울기", "gradient", "가중치를 어느 쪽으로 바꾸면 손실이 가장 빨리 커지는지 알려 줍니다.", "The direction in which loss rises fastest as parameters move."),
      term("학습률", "learning rate", "기울기를 이용해 가중치를 한 번에 얼마나 바꿀지 정하는 값입니다.", "The step size applied to the gradient in one update."),
      term("잔차", "residual", "예측값에서 정답을 뺀 오차입니다.", "The error obtained by subtracting the target from a prediction."),
      term("평균제곱오차", "MSE", "각 오차를 제곱한 뒤 평균을 낸 손실입니다. 오차가 −1과 1이면 평균제곱오차는 1입니다.", "One loss value formed by averaging squared residuals."),
      term("변화 기록", "trace", "업데이트가 진행되며 파라미터와 손실이 바뀌는 기록입니다.", "A record of how parameters and loss change across updates."),
    ],
  },
  "neural-networks": {
    phaseIndex: 0,
    transformerRole: text(
      "여기서 조립한 hidden feature와 두 번의 선형 변환, 그 사이를 되짚는 gradient 경로는 Transformer 블록의 FFN에서도 다시 나타납니다.",
      "Hidden features, stacked linear transforms, and the gradient path back through them return inside each Transformer block's FFN.",
    ),
    coreActions: [
      { href: "#xor-lab", label: text("XOR을 분류하는 신경망 조립하기", "XOR assembly lab") },
      { href: "#backprop-lab", label: text("은닉층까지 기울기 되짚기", "Hidden backprop lab") },
      { href: "#check", label: text("핵심 확인 5문제", "Five core questions") },
    ],
    optionalPath: text("신경망의 잘못된 연결 찾기와 Python 재구성은 선택 실습입니다.", "Diagnosing broken network connections and rebuilding them in Python are optional exercises."),
    terms: [
      term("분류 점수", "logit", "확률로 바꾸기 전 모델이 만든 점수입니다.", "An unrestricted model score before conversion to a probability."),
      term("시그모이드", "sigmoid", "분류 점수 하나를 0과 1 사이의 확률로 바꾸는 함수입니다.", "A function that squashes one logit into a probability between zero and one."),
      term("이진 교차 엔트로피", "BCE", "두 가지 중 정답 쪽에 낮은 확률을 줄수록 커지는 벌점입니다.", "A loss that penalizes low probability assigned to the binary target."),
      term("가중합에 상수를 더하는 변환", "affine transform", "입력마다 가중치를 곱해 더한 뒤, 따로 정한 값인 편향을 더합니다.", "A weighted input followed by an added bias."),
      term("은닉층 특징", "hidden feature", "다음 층이 더 쉽게 판단하도록 중간 층이 만든 표현입니다.", "An intermediate representation that makes the next decision easier."),
      term("연쇄법칙", "chain rule", "여러 계산을 거칠 때 각 단계의 변화율을 곱해 처음 입력이 결과에 미치는 영향을 구합니다.", "The rule that sends an upstream gradient backward by multiplying each node's local derivative."),
    ],
  },
  training: {
    phaseIndex: 0,
    transformerRole: text(
      "여러 token과 vocabulary 후보를 batch로 학습할 때도 여기의 stable Softmax, cross entropy, Adam 상태를 그대로 씁니다.",
      "Training over many tokens and vocabulary candidates reuses stable softmax, cross entropy, and Adam state from this chapter.",
    ),
    coreActions: [
      { href: "#batch-lab", label: text("작은 데이터 묶음으로 가중치 갱신하기", "Mini-batch update lab") },
      { href: "#check", label: text("핵심 확인 5문제", "Five core questions") },
    ],
    optionalPath: text("훈련 규칙의 오류 찾기, NumPy로 재현하기, 일반화 비교는 선택 실습입니다.", "Diagnosing training-rule errors, NumPy reproductions, and generalization comparisons are optional."),
    terms: [
      term("작은 학습 묶음", "mini-batch", "가중치를 한 번 바꿀 때 함께 쓰는 표본들입니다.", "A small group of examples processed together for one update."),
      term("교차 엔트로피", "cross entropy", "정답에 낮은 확률을 줄수록 커지는 벌점입니다.", "A rule that turns target-class probability into a loss."),
      term("전체 데이터 한 바퀴", "epoch", "훈련 데이터 전체를 한 번 사용한 단위입니다.", "One complete pass over the training data."),
      term("안정적인 소프트맥스", "stable softmax", "가장 큰 점수를 모든 점수에서 먼저 빼고 계산해, 수가 너무 커지지 않도록 합니다.", "Softmax after subtracting the largest logit to avoid overflow."),
      term("Adam", "Adam", "최근 기울기와 그 제곱을 각각 평균 내어 가중치마다 조절할 크기를 정하는 방법입니다.", "An optimizer that keeps gradient moving averages to adapt each parameter's step."),
    ],
  },
  embeddings: {
    phaseIndex: 1,
    transformerRole: text(
      "이 장부터 문장이 실제 token ID와 벡터 행렬이 됩니다. 이 행렬 X가 다음 장부터 모든 sequence 계산의 입력입니다.",
      "Here a sentence becomes real token IDs and a vector matrix X, the input to every sequence computation that follows.",
    ),
    coreActions: [
      { href: "#lookup-lab", label: text("토큰 번호로 임베딩 행 가져오기", "Embedding lookup lab") },
      { href: "#check", label: text("핵심 확인 5문제", "Five core questions") },
    ],
    optionalPath: text("임베딩 계산의 오류 찾기와 Python 검증은 선택 실습입니다.", "Diagnosing embedding errors and checking them in Python are optional exercises."),
    terms: [
      term("토큰", "token", "모델이 한 단위로 읽도록 문자열을 나눈 조각입니다.", "A piece of text treated as one model input unit."),
      term("토큰 번호", "token ID", "각 조각이 단어 목록의 어느 행에 있는지 알려 주는 번호입니다.", "An integer index that identifies a token in the vocabulary."),
      term("행 가져오기", "lookup", "토큰 번호로 임베딩 표의 한 행을 가져오는 연산입니다.", "Fetching one row of an embedding table by token ID."),
      term("같은 행에 모아 더하기", "scatter-add", "같은 토큰이 반복되면 각 위치에서 계산한 기울기를 그 토큰의 행에 더합니다.", "Accumulating gradients into the same row when a token repeats."),
      term("채운 칸을 제외한 평균", "masked mean", "길이를 맞추기 위해 채운 칸(PAD)을 제외하고 실제 토큰의 벡터만 평균 냅니다.", "Pooling that averages real token vectors while excluding PAD positions."),
    ],
  },
  sequences: {
    phaseIndex: 1,
    transformerRole: text(
      "RNN의 긴 정보 경로를 직접 본 뒤, Attention이 모든 token을 짧은 경로로 읽어야 하는 이유를 준비합니다.",
      "After tracing the RNN's long information path, you are ready to see why Attention gives every token a shorter read path.",
    ),
    coreActions: [
      { href: "#memory-lab", label: text("입력 순서와 기억 비교하기", "Order-and-memory lab") },
      { href: "#check", label: text("핵심 확인 5문제", "Five core questions") },
    ],
    optionalPath: text("시간별 기울기, LSTM의 기억 조절, 오류 찾기, Python 재현은 선택 심화입니다.", "Temporal gradients, LSTM gates, debugging, and Python are optional deep dives."),
    terms: [
      term("은닉 상태", "hidden state", "지금까지 읽은 입력을 고정 폭 벡터로 요약한 기억입니다.", "A fixed-width memory summarizing the prefix read so far."),
      term("지금까지 읽은 부분", "prefix", "문장 처음부터 현재 위치까지의 토큰을 뜻합니다.", "The tokens that have appeared up to the current position."),
      term("시간 순서대로 펼치기", "unroll", "같은 계산을 입력 하나마다 한 번씩 적용하는 모습을 시간 순서대로 그립니다.", "The same recurrent computation drawn out across time steps."),
      term("기억이 전달되는 경로", "recurrent path", "앞에서 읽은 내용이 매 단계의 기억을 거쳐 뒤로 전달되는 경로입니다.", "The chain through which past information travels to the present state."),
      term("기억을 조절하는 문", "LSTM gate", "기억을 쓰고, 지우고, 읽는 양을 조절하는 값입니다.", "A value controlling how much memory is written, erased, or read."),
    ],
  },
  attention: {
    phaseIndex: 2,
    transformerRole: text(
      "Encoder–decoder cross-attention으로 Q·K·V 역할을 분리해 본 뒤, 다음 장에서 같은 sequence가 세 역할을 모두 만드는 Self-Attention으로 이동합니다.",
      "Cross-attention separates Q, K, and V roles; next, Self-Attention lets one sequence create all three roles.",
    ),
    coreActions: [
      { href: "#attention-lab", label: text("질문에 따라 가져올 정보 고르기", "Attention routing lab") },
      { href: "#check", label: text("핵심 확인 5문제", "Five core questions") },
    ],
    optionalPath: text("정보 선택의 오류 찾기, 원인과 결과 비교, Python 재현은 선택 실습입니다.", "Diagnosing routing errors, comparing causes and effects, and reproducing results in Python are optional."),
    terms: [
      term("질문", "query", "지금 어떤 정보를 찾는지 나타내는 벡터입니다.", "A vector describing what information is being requested."),
      term("키", "key", "질문과 비교해 어느 단어에 주목할지 정할 때 쓰는 벡터입니다.", "A vector used to compare what each source item can offer."),
      term("값", "value", "선택된 정도만큼 실제로 가져와 섞을 내용 벡터입니다.", "The content vector actually retrieved and mixed by the learned weights."),
      term("관련성 점수", "attention score", "질문과 키가 얼마나 잘 맞는지 두 벡터의 내적으로 나타낸 점수입니다.", "A raw relevance score between a query and a key."),
      term("가중치를 반영해 섞은 결과", "context", "각 단어의 값에 해당 비율을 곱한 뒤 모두 더한 결과입니다.", "The weighted sum of values produced by attention weights."),
    ],
  },
  "self-attention": {
    phaseIndex: 2,
    transformerRole: text(
      "같은 token 행렬에서 Q·K·V를 만들고 causal mask와 multi-head를 적용합니다. 이것이 decoder block에서 token끼리 정보를 섞는 핵심 연산입니다.",
      "One token matrix creates Q, K, and V, then applies causal masking and multiple heads—the decoder block's core mixing operation.",
    ),
    coreActions: [
      { href: "#self-attention-lab", label: text("① Q·K·V 만들기, ③ 미래 가리기, ⑤ 헤드 합치기 · ② 점수 조절과 ④ 빈칸 가리기는 선택", "1 Project Q, K, V · 3 Mask future tokens · 5 Join heads. Tasks 2 (scaling) and 4 (padding) are optional.") },
      { href: "#check", label: text("핵심 확인 5문제", "Five core questions") },
    ],
    optionalPath: text("선택 표시가 있는 과제 2개, 오류 찾기, NumPy 재현은 완료 조건에 포함되지 않습니다.", "The two exercises marked optional, the debugging, and the NumPy reproductions do not count toward completion."),
    terms: [
      term("문장 안의 관계 읽기", "self-attention", "같은 문장에서 질문과 키, 값을 만들어 각 토큰이 어디에 주목할지 계산합니다.", "Attention where the same sequence supplies queries, keys, and values."),
      term("미래 가리기", "causal mask", "현재 토큰이 뒤에 나올 답을 미리 읽지 못하도록 가리는 규칙입니다.", "A rule that blocks each token from reading future positions."),
      term("투영", "projection", "입력 표에 역할별 가중치 표를 곱해 질문(Q), 키(K), 값(V)을 만듭니다.", "A learned transform that maps X into distinct Q, K, and V matrices."),
      term("점수 크기 조절", "scaling", "내적을 헤드 폭의 제곱근으로 나눠 가장 큰 점수에 비율이 지나치게 쏠리는 것을 줄입니다.", "Dividing scores by the square root of d_k to prevent overly sharp softmax."),
      term("어텐션 헤드", "attention head", "질문과 키를 비교하고 값을 섞는 계산 한 갈래입니다. 여러 갈래를 나란히 실행합니다.", "One parallel attention branch reading relationships in its own projected space."),
    ],
  },
  "transformer-block": {
    phaseIndex: 3,
    transformerRole: text(
      "Self-Attention을 position, LayerNorm, residual, FFN과 묶어, shape를 바꾸지 않는 decoder block 하나를 완성합니다.",
      "Position, LayerNorm, residual paths, and an FFN wrap Self-Attention into one shape-preserving decoder block.",
    ),
    coreActions: [
      { href: "#transformer-block-lab", label: text("② 한 행의 값 맞추기(LayerNorm), ④ 행별 변환(FFN), ⑤ 원래 행에 더해 전달", "2 Normalize one row (LayerNorm) · 4 Transform each row (FFN) · 5 Add the update back") },
      { href: "#check", label: text("핵심 확인 5문제", "Five core questions") },
    ],
    optionalPath: text("선택 표시가 있는 과제 2개, 오류 찾기, NumPy 계산 기록은 완료 조건에 포함되지 않습니다.", "The two exercises marked optional, the debugging, and the NumPy reproductions do not count toward completion."),
    terms: [
      term("행 안에서 정규화", "LayerNorm", "토큰 하나를 나타내는 한 줄 안에서 평균과 퍼짐을 구해 값의 크기를 맞춥니다.", "Normalization across one token's features to stabilize scale."),
      term("행별 변환", "position-wise FFN", "각 토큰의 행에 같은 신경망을 따로 적용합니다.", "The same two-layer MLP applied independently to every token row."),
      term("위치 정보", "position signal", "토큰이 놓인 순서를 알려 주는 숫자 묶음입니다. 각 토큰의 벡터에 더합니다.", "Order information added with the same width as token embeddings."),
      term("계산 전 정규화", "pre-norm", "어텐션이나 행별 변환에 입력을 넣기 전에 한 행씩 정규화하는 방식입니다.", "A layout that applies LayerNorm before each sublayer."),
      term("원래 값을 더하는 경로", "residual path", "계산 전의 값을 계산 결과에 다시 더해 원래 정보도 다음 단계에 전달합니다.", "A skip path that adds the original stream back to preserve information and gradients."),
    ],
  },
  "mini-transformer": {
    phaseIndex: 3,
    transformerRole: text(
      "앞의 모든 부품을 tokenizer부터 next-token loss와 autoregressive decode까지 한 실행 경로로 닫습니다.",
      "Every previous component closes into one runnable path from tokenization to next-token loss and autoregressive decoding.",
    ),
    coreActions: [
      { href: "#mini-transformer-lab", label: text("③ 인과 블록, ④ 어휘 점수 계산, ⑤ 토큰 생성", "3 Causal block · 4 Vocabulary scores · 5 Generate tokens") },
      { href: "#check", label: text("핵심 확인 5문제", "Five core questions") },
    ],
    optionalPath: text("선택 표시가 있는 과제 2개, 오류 찾기, Python 단계별 검증은 완료 조건에 포함되지 않습니다.", "The two exercises marked optional, the debugging, and the Python checks do not count toward completion."),
    terms: [
      term("인과 블록", "causal block", "각 자리가 그 자리까지 나온 토큰만 읽도록 미래를 가리는 계산 단계입니다.", "A block that hides future tokens so each position can only read up to itself."),
      term("다음 토큰 점수 계산", "language-model head", "지금까지 읽은 내용을 바탕으로 다음 토큰 후보마다 점수를 매깁니다.", "The final projection from hidden states to vocabulary-sized logits."),
      term("문장 시작과 끝 표시", "BOS / EOS", "각각 문장이 시작하고 끝나는 위치를 알려 주는 특별한 토큰입니다.", "Special tokens that mark the beginning and end of a sequence."),
      term("한 칸 옮긴 정답", "shifted target", "각 위치에서 바로 다음 토큰을 예측하도록 정답 줄을 한 칸 당깁니다.", "Targets shifted so each input position predicts the next token."),
      term("실제 앞 단어로 학습하기", "teacher forcing", "학습할 때 실제 앞 토큰들을 보여 주고 다음 토큰을 예측하게 합니다.", "Training with the true previous tokens so next-token losses can be computed in parallel."),
      term("한 토큰씩 이어 쓰기", "autoregressive decoding", "방금 만든 토큰을 입력 끝에 붙여 다음 토큰을 하나씩 생성합니다.", "Repeatedly appending the generated token to the prefix to produce the next one."),
    ],
  },
};

// Current-chapter review links remain usable when another chapter is unpublished.
export const foundationPrerequisites: Record<TransformerLearningGuideSlug, {
  carry: LocalizedText;
  review: Array<{ href: string; label: LocalizedText }>;
}> = {
  vectors: {
    carry: text("행과 열은 숫자를 가로와 세로로 읽는 기준입니다. 모양을 나타낼 때는 행 수를 먼저 적습니다.", "A row runs across and a column runs down. Read the row count first in a two-axis shape."),
    review: [
      { href: "#orientation", label: text("(3,)과 (1, 3)의 차이", "Compare (3,) with (1, 3)") },
    ],
  },
  optimization: {
    carry: text("내적은 입력 한 줄을 예측값 하나로 바꿉니다. 예측 오차에서 구한 손실로 가중치를 바꾸기 전과 후를 비교하세요.", "A dot product turns one row into a prediction. Compare the loss from prediction errors before and after changing the weights."),
    review: [
      { href: "#gradient", label: text("학습률에 따른 1걸음과 12걸음 뒤의 손실 비교하기", "Compare loss after 1 and 12 steps at different learning rates") },
      { href: "#predict", label: text("내적으로 예측값 구하기", "Predict with a dot product") },
    ],
  },
  "neural-networks": {
    carry: text("내적으로 구한 점수는 음수일 수도 있습니다. 점수를 먼저 확률로 바꾼 다음 기준값과 비교해 분류합니다.", "A dot product can give a negative score. Convert it to a probability before comparing it with a classification threshold."),
    review: [
      { href: "#logit", label: text("점수 0이 확률 0.5가 되는 과정", "From a score of 0 to a probability of 0.5") },
      { href: "#hidden", label: text("중간 점수를 바꿔 XOR 비교하기", "Compare XOR with and without a hidden activation") },
      { href: "#backprop-lab", label: text("은닉층까지 기울기 따라가기", "Trace gradients to the hidden layer") },
    ],
  },
  training: {
    carry: text("분류 점수가 여러 개면 먼저 표본 한 개의 점수들을 확률로 바꿉니다. 그다음 여러 표본의 벌점을 평균 냅니다.", "Convert scores to probabilities within each sample first. Then average the penalties across samples."),
    review: [
      { href: "#softmax-ce", label: text("한 표본의 점수를 바꿔 평균 벌점 비교하기", "Change one score and compare mean losses") },
    ],
  },
  embeddings: {
    carry: text("행 번호를 알면 표에서 숫자 한 줄을 가져올 수 있습니다. 토큰 번호는 그 줄을 찾는 데 쓰는 주소입니다.", "A row number selects one line of a table. A token ID tells you which row of numbers to retrieve."),
    review: [
      { href: "#lookup", label: text("토큰 번호를 바꿔 같은 행 두 번 읽기", "Change a token ID to read the same row twice") },
    ],
  },
  sequences: {
    carry: text("토큰마다 표에서 한 줄을 가져온 뒤 순서대로 읽습니다. 다음 계산은 새 입력과 직전까지의 기억을 함께 씁니다.", "Look up a row for each token and read the rows in order. Each step combines the new input with the memory so far."),
    review: [
      { href: "#recurrence", label: text("순서를 뒤집어 마지막 기억 비교하기", "Reverse the inputs and compare final memories") },
    ],
  },
  attention: {
    carry: text("내적으로 두 벡터를 비교하면 점수 하나가 나옵니다. 여러 단어의 점수를 더해서 1이 되는 비율로 바꿔 각 단어의 내용을 섞습니다.", "Each dot product compares two vectors. Convert the scores into weights that sum to one, then use them to mix the words’ values."),
    review: [
      { href: "#routing", label: text("질문과 값을 바꿔 결과의 첫 칸 계산하기", "Change the query and values to calculate the first output") },
    ],
  },
  "self-attention": {
    carry: text("행과 열의 같은 자리끼리 곱해 더하면 표의 한 칸이 됩니다. 같은 입력 행에 서로 다른 가중치를 적용해 세 역할을 만듭니다.", "Multiply matching entries of a row and a column and add to get one cell. Different weights turn one input row into three roles."),
    review: [
      { href: "#projections", label: text("미래를 가리고 한 단어의 Q·K·V 확인하기", "Hide future words and inspect one token’s Q, K and V") },
    ],
  },
  "transformer-block": {
    carry: text("평균은 합을 개수로 나눈 값입니다. 각 값이 평균에서 얼마나 떨어졌는지 보면 한 행 안의 숫자가 얼마나 퍼졌는지 알 수 있습니다.", "The mean is the sum divided by the count. Distances from the mean tell you how spread out a row’s numbers are."),
    review: [
      { href: "#layernorm", label: text("[1, 1, 2, 1]의 평균과 분산 구하기", "Find the mean and variance of [1, 1, 2, 1]") },
    ],
  },
  "mini-transformer": {
    carry: text("미래 가리기는 현재 위치까지의 단어만 읽게 합니다. 정답은 그 바로 다음 단어이므로 입력 줄과 정답 줄이 한 칸 어긋납니다.", "A causal mask allows each position to see only words up to itself. The target is the next word, so the two rows are offset by one."),
    review: [
      { href: "#shift", label: text("입력과 정답을 한 칸씩 비교하기", "Compare inputs and targets one column at a time") },
    ],
  },
};
