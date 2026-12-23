import { useLocale } from "../features/localization/localization";
import { TransferCheck, type TransferChoice as Choice } from "./interactive/TransferCheck";

type Scenario = {
  review: string;
  reviewExample: string;
  prompt: string;
  choices: [Choice, Choice, Choice];
  solution: string;
  followUp: string;
  followUpChoices: [Choice, Choice, Choice];
  example: string;
};

function scenarios(t: (ko: string, en: string) => string) {
  return {
    training: {
      review: "#transfer",
      reviewExample: t("같은 칸으로 +4와 −1이 오면 +3이 쌓입니다. 서로 다른 칸으로 오면 각각 +4와 −1이 남습니다.", "If +4 and −1 reach the same cell, they add to +3. If they reach different cells, one gets +4 and the other gets −1."),
      prompt: t(
        "한 묶음에서 3번 토큰을 세 번 읽었습니다. 세 위치가 표의 같은 칸에 보낸 기울기는 +2, −5, +3입니다. 한 번에 합치면 이 칸에는 어떤 값이 남을까요?",
        "Token 3 appears three times in a batch. The three positions send gradients of +2, −5 and +3 to the same table cell. What remains when you combine them?",
      ),
      choices: [
        ["last", t("+3 · 마지막 값만 남음", "+3 · keep the last value"), t("같은 칸에 나중에 온 값이 먼저 온 값을 덮어쓸까요?", "Does a later contribution overwrite an earlier one?")],
        ["absolute", t("+10 · 크기만 더함", "+10 · add magnitudes"), t("−5는 나머지 두 값과 같은 방향으로 작용할까요?", "Does −5 act in the same direction as the other two values?")],
        ["cancel", t("0 · 서로 상쇄됨", "0 · contributions cancel"), true],
      ],
      solution: t("한 칸으로 온 세 값을 부호까지 더하면 2 − 5 + 3 = 0입니다. 여러 번 읽은 행에도 합이 0인 칸이 생길 수 있습니다.", "Add all three signed values in the same cell. 2 − 5 + 3 = 0. A row can be read several times and still have a zero gradient here."),
      followUp: t("마지막 +3만 다른 토큰의 행으로 보냈다면 3번 행의 이 칸에는 얼마가 남을까요? 왜 그런가요?", "What if only the final +3 goes to another token’s row? Explain what remains in this cell of row 3."),
      followUpChoices: [
        ["other-row", t("0 · 그대로 상쇄됨", "0 · still cancels"), t("다른 토큰의 행으로 간 +3도 3번 행의 이 칸에 더해질까요?", "Does the +3 sent to another token’s row still reach this cell of row 3?")],
        ["same-row", t("−3 · 같은 행의 두 값만 더함", "−3 · add the two values in this row"), true],
        ["moved-value", t("+3 · 옮긴 값만 남음", "+3 · only the moved value remains"), t("+3은 이 칸을 떠났습니다. 이 칸에 도착한 값은 무엇과 무엇인가요?", "The +3 left this cell. Which values still arrive here?")],
      ],
      example: t("같은 행으로 온 두 값만 합치므로 2 − 5 = −3입니다. +3은 다른 행에 쌓입니다.", "Only two contributions reach this row, so 2 − 5 = −3. The +3 goes to the other row."),
    },
    embeddings: {
      review: "#transfer",
      reviewExample: t("기억이 0일 때 4, 6을 차례로 읽으면 먼저 4가 남고 그다음 4 ÷ 2 + 6 = 8이 됩니다. 순서를 바꾸면 절반이 되는 수는 어느 쪽일까요?", "Start at zero and read 4 then 6. The memory becomes 4, then 4 ÷ 2 + 6 = 8. If you reverse the order, which number gets halved?"),
      prompt: t(
        "두 단어의 값을 [2, 8]과 [8, 2] 순서로 읽습니다. 단순 평균과, 매번 이전 기억을 절반으로 줄인 뒤 새 값을 더하는 방식을 비교하세요. 처음 기억이 0일 때 순서를 구별하는 쪽은?",
        "Read [2, 8] and [8, 2]. Compare the average with a memory that starts at zero and halves its previous value before adding each new number. Which method distinguishes the orders?",
      ),
      choices: [
        ["same-mean", t("기억만 구별한다", "Only the memory does"), true],
        ["both", t("두 방식 모두 구별한다", "Both methods do"), t("평균을 낼 때 2 + 8과 8 + 2의 합이 달라질까요?", "When averaging, does 2 + 8 give a different sum from 8 + 2?")],
        ["neither", t("둘 다 구별하지 못한다", "Neither method does"), t("마지막 계산에서 절반으로 줄어드는 수가 두 순서에서 무엇인지 적어 보세요.", "At the last step, which number gets halved in each order?")],
      ],
      solution: t("평균은 둘 다 5입니다. 기억은 2 ÷ 2 + 8 = 9와 8 ÷ 2 + 2 = 6입니다. 먼저 읽은 수만 한 번 더 작아집니다.", "Both averages are 5. The final memories are 2 ÷ 2 + 8 = 9 and 8 ÷ 2 + 2 = 6. The earlier number gets halved one more time."),
      followUp: t("절반으로 줄이는 단계를 빼고 새 값만 계속 더하면 순서를 구별할 수 있을까요?", "If you skip the halving and just add each new value, can you still distinguish the orders?"),
      followUpChoices: [
        ["keep-halving", t("9와 6 · 구별함", "9 and 6 · distinguishes"), t("그 값은 절반으로 줄이는 단계가 있을 때의 결과입니다. 줄이지 않고 그대로 더하면 어떻게 될까요?", "Those values come from halving. What happens if you add without halving?")],
        ["last-only", t("8과 2 · 마지막 값만 남음", "8 and 2 · only the last value remains"), t("새 값을 더할 때 이전 기억을 버리나요, 그대로 두나요?", "When you add a new value, do you throw away the earlier memory or keep it?")],
        ["both-ten", t("둘 다 10 · 구별하지 못함", "10 for both · cannot distinguish"), true],
      ],
      example: t("2 + 8도 8 + 2도 10입니다. 먼저 온 수의 영향이 그대로라 순서가 사라집니다.", "Both 2 + 8 and 8 + 2 give 10. Earlier values keep their full weight, so order is lost."),
    },
    sequences: {
      review: "#transfer",
      reviewExample: t("첫 단어에서 네 번째 단어까지 1 → 2 → 3 → 4로 가면 화살표가 세 개입니다. 1 → 4로 바로 가면 하나입니다.", "From the first word to the fourth, count three arrows in 1 → 2 → 3 → 4. A direct link 1 → 4 has one arrow."),
      prompt: t(
        "두 번째 단어까지 읽은 기억을 여섯 번째 단어에서 참고합니다. 한 단어씩 기억을 넘기는 방식과 이전 모든 단어를 직접 볼 수 있는 어텐션에서 각각 몇 번 건너갈까요?",
        "At word six, you need information from word two. Count the links between the two positions for a memory passed one word at a time and for attention that can read any earlier word directly.",
      ),
      choices: [
        ["count-words", t("순차 전달 5번 · 직접 참조 1번", "Sequential 5 · direct 1"), t("2에서 3으로 이동해야 첫 전달입니다. 출발점 자체도 한 번으로 셌나요?", "The first link runs from 2 to 3. Did you also count the starting point?")],
        ["four-hops", t("순차 전달 4번 · 직접 참조 1번", "Sequential 4 · direct 1"), true],
        ["both-four", t("순차 전달 4번 · 직접 참조 4번", "Sequential 4 · direct 4"), t("여섯 번째 단어가 두 번째 단어를 직접 읽을 때 중간 단어를 거쳐야 할까요?", "When word six reads word two directly, must it pass through the words in between?")],
      ],
      solution: t("2 → 3 → 4 → 5 → 6에는 화살표가 네 개입니다. 어텐션에서는 여섯 번째 단어가 두 번째 단어를 한 번에 참고합니다. 여기서는 정보가 거치는 연결 수를 셉니다.", "The path 2 → 3 → 4 → 5 → 6 has four links. Attention can read word two directly from word six in one link. We are counting links on the information path."),
      followUp: t("도착점만 일곱 번째 단어로 옮기면 어떤 경로가 길어질까요?", "Move the destination to word seven. Which path gets longer?"),
      followUpChoices: [
        ["five-one", t("순차 전달 5번 · 직접 참조 1번", "Sequential 5 · direct 1"), true],
        ["five-five", t("순차 전달 5번 · 직접 참조 5번", "Sequential 5 · direct 5"), t("어텐션은 중간 단어를 거치지 않고 읽습니다. 도착점이 멀어지면 직접 참조도 길어질까요?", "Attention skips the words in between. Does a farther destination lengthen a direct link?")],
        ["four-one", t("순차 전달 4번 · 직접 참조 1번", "Sequential 4 · direct 1"), t("도착점이 한 칸 멀어졌습니다. 2에서 7까지 화살표를 다시 세어 보세요.", "The destination moved one word further. Count the arrows from 2 to 7 again.")],
      ],
      example: t("순차 전달은 7 − 2 = 5번입니다. 일곱 번째 단어도 두 번째를 직접 읽을 수 있어 어텐션 경로는 한 번입니다.", "The sequential path now takes 7 − 2 = 5 links. Word seven can still read word two in one attention link."),
    },
    attention: {
      review: "#routing",
      reviewExample: t("질문 하나가 단서 두 개를 비교하고, 각 값이 숫자 세 개라면 점수는 두 개입니다. 두 값을 같은 자리끼리 섞으면 숫자 세 개가 남습니다.", "One query compares two keys, giving two scores. Each value holds three numbers. Mixing the values coordinate by coordinate leaves three numbers."),
      prompt: t(
        "질문 3개가 각각 단서 5개에 점수를 줍니다. 단서마다 가져올 값은 숫자 2개입니다. 점수 표와, 값을 섞어 만든 결과 표의 크기를 차례로 고르세요. 표기는 행 × 열입니다.",
        "Each of 3 queries scores 5 keys. Each key has a value with 2 numbers. Choose the sizes of the score table and the weighted output table, in rows × columns.",
      ),
      choices: [
        ["value-width", "3 × 5 → 3 × 2", true],
        ["copy-scores", "3 × 5 → 3 × 5", t("각 질문이 나눠 주는 비율의 개수와 섞어서 가져오는 숫자의 개수는 같을까요?", "Does a query return one number per weight or one per coordinate of a value?")],
        ["key-rows", "5 × 3 → 5 × 2", t("결과의 한 행이 누구의 답인지 생각하세요. 질문과 단서 중 어느 쪽이 답을 받나요?", "Each row holds one answer. Does a query or a key receive that answer?")],
      ],
      solution: t("질문마다 한 행입니다. 한 행에서 점수 5개로 비율을 구한 뒤 값의 첫째 숫자끼리, 둘째 숫자끼리 각각 섞습니다. 그래서 3 × 5에서 3 × 2가 됩니다.", "Each query gets a row. Its five scores determine weights. Combine the first coordinates and the second coordinates separately. That takes 3 × 5 to 3 × 2."),
      followUp: t("가져올 값만 숫자 네 개씩으로 늘리면 두 표가 각각 어떻게 바뀔까요?", "If each value now has four numbers, what happens to each table?"),
      followUpChoices: [
        ["scores-follow", "3 × 4 → 3 × 4", t("점수는 질문과 단서의 쌍마다 하나입니다. 질문이나 단서의 개수가 바뀌었나요?", "There is one score for each query–key pair. Did the number of queries or keys change?")],
        ["four-wide", "3 × 5 → 3 × 4", true],
        ["unchanged", "3 × 5 → 3 × 2", t("결과의 한 행에는 값의 좌표가 하나씩 섞여 들어갑니다. 값이 숫자 네 개라면 한 행에는 몇 개가 남을까요?", "Each output row mixes every coordinate of the values. With four numbers per value, how many remain in a row?")],
      ],
      example: t("질문과 단서 수는 같아 점수는 3 × 5 그대로입니다. 결과만 네 좌표씩 담아 3 × 4가 됩니다.", "The score table stays 3 × 5 because the counts of queries and keys are unchanged. Four coordinates per answer make the output 3 × 4."),
    },
    "self-attention": {
      review: "#heads",
      reviewExample: t("두 헤드가 [2]와 [5]를 내면 이어 붙인 행은 [2, 5]입니다. 원래 행 [1, 0]을 더하면 [3, 5]가 됩니다.", "Two heads return [2] and [5]. Joining them gives [2, 5]. Adding the original row [1, 0] gives [3, 5]."),
      prompt: t(
        "한 단어의 원래 행은 [2, 0, 1, 3]입니다. 두 헤드가 각각 [1, −2]와 [0, 4]를 내놓았습니다. 두 결과를 순서대로 이어 붙이고, 다른 변환 없이 원래 행에 더하면?",
        "A word starts with [2, 0, 1, 3]. Two heads return [1, −2] and [0, 4]. Join the results in order and add them to the original row without any further transformation. What do you get?",
      ),
      choices: [
        ["heads-only", "[1, −2, 0, 4]", t("두 결과를 이어 붙인 뒤에도 원래 행을 더하는 단계가 남아 있습니다.", "After joining the two results, which row do you still need to add?")],
        ["reverse-heads", "[2, 4, 2, 1]", t("첫 번째 헤드의 숫자가 앞 두 칸에 들어갔나요?", "Did the first head fill the first two positions?")],
        ["add-input", "[3, −2, 1, 7]", true],
      ],
      solution: t("이어 붙인 행은 [1, −2, 0, 4]입니다. 원래 행과 같은 자리끼리 더하면 [2+1, 0−2, 1+0, 3+4]가 됩니다.", "The joined row is [1, −2, 0, 4]. Add matching coordinates of the original row to get [2+1, 0−2, 1+0, 3+4]."),
      followUp: t("두 헤드의 출력은 그대로 두고, 잔차 경로로 더하는 행만 모두 0으로 바꾸면 결과는 무엇이고 왜 그럴까요?", "Keep both head outputs fixed. What if only the row added along the residual path contained zeros? Explain the result."),
      followUpChoices: [
        ["heads-unchanged", "[1, −2, 0, 4]", true],
        ["all-zero", "[0, 0, 0, 0]", t("0을 더하면 더해진 쪽의 값이 사라질까요?", "Does adding zero erase the numbers it is added to?")],
        ["old-input", "[3, −2, 1, 7]", t("그 값은 원래 행 [2, 0, 1, 3]을 더한 결과입니다. 이번에 더하는 원래 행은 무엇인가요?", "That result adds the old row [2, 0, 1, 3]. Which original row do you add this time?")],
      ],
      example: t("각 자리에 0을 더하면 이어 붙인 [1, −2, 0, 4]가 그대로 남습니다.", "Adding zero to each coordinate leaves the joined row [1, −2, 0, 4] unchanged."),
    },
    "transformer-block": {
      review: "#transfer",
      reviewExample: t("토큰 두 개를 각각 숫자 세 개로 표현해도 후보가 일곱 개라면 한 행마다 점수 일곱 개가 필요합니다. 점수 표는 2행 7열입니다.", "Take two tokens with three features each. Seven candidates require seven scores per row, so the score table has two rows and seven columns."),
      prompt: t(
        "블록이 단어 5개를 한 행씩, 각 행에 숫자 4개씩 담아 내보냅니다. 각 행에서 다음 단어 후보를 6개에서 9개로 늘렸습니다. 출력층이 만들어야 할 점수 표의 크기는?",
        "A block returns 5 word rows with 4 numbers each. The list of next-word candidates grows from 6 to 9 for every row. What size score table should the output layer produce?",
      ),
      choices: [
        ["block-width", "5 × 4", t("네 개는 블록에서 나온 숫자 수입니다. 후보마다 점수 하나씩을 주려면 몇 칸이 필요할까요?", "Four is the width leaving the block. How many slots give every candidate its own score?")],
        ["nine-columns", "5 × 9", true],
        ["one-row", "1 × 9", t("다음 단어를 고를 때 읽는 마지막 행과 전체 문장을 학습할 때 계산하는 행을 구분하세요.", "Distinguish the last row used for generation from all rows scored when training on the sentence.")],
      ],
      solution: t("입력의 다섯 행은 유지하고 한 행에 후보 아홉 개의 점수를 담습니다. 출력층이 만드는 점수는 5 × 9 = 45개입니다.", "Keep all five input rows and score nine candidates in each. The output layer produces 5 × 9 = 45 scores."),
      followUp: t("후보는 아홉 개 그대로 두고 단어 하나를 붙이면 전체 점수는 몇 개가 될까요?", "Keep nine candidates and append one word. How many scores are there across all rows now?"),
      followUpChoices: [
        ["more-columns", t("60개 · 6 × 10", "60 · 6 × 10"), t("후보 수는 아홉 개 그대로입니다. 단어 수가 바꾸는 쪽은 행인가요, 열인가요?", "The candidate count stays at nine. Does the number of words change rows or columns?")],
        ["same-rows", t("45개 · 5 × 9", "45 · 5 × 9"), t("단어 하나를 붙이면 그 단어의 행에서도 다음 단어 점수를 계산합니다.", "The appended word gets its own row of next-word scores too.")],
        ["six-rows", t("54개 · 6 × 9", "54 · 6 × 9"), true],
      ],
      example: t("행이 하나 늘어 6 × 9 = 54개입니다. 후보가 늘면 열이, 단어가 늘면 행이 늘어납니다.", "One more row gives 6 × 9 = 54. More candidates add columns. More input words add rows."),
    },
    "mini-transformer": {
      review: "#transfer",
      reviewExample: t("KV 캐시는 앞에서 계산한 단서와 값을 저장합니다. X Y 뒤에 Z만 붙일 때 X와 Y는 미래의 Z를 볼 수 없으므로 두 자리의 계산을 다시 쓸 수 있습니다.", "A KV cache saves earlier keys and values. When you append Z to X Y, neither X nor Y can see the future Z. Both cached positions remain valid."),
      prompt: t(
        "미래를 가리는 두 층짜리 모델이 A B C를 읽었습니다. 같은 모델로 A B D를 다시 읽습니다. 앞에서부터 어느 단어까지 이미 계산한 단서와 값(K, V)을 모든 층에서 그대로 써도 될까요?",
        "A two-layer model that masks future words reads A B C. Now the same model reads A B D. How much of the earlier sequence can safely reuse its keys and values (K, V) in every layer?",
      ),
      choices: [
        ["shared-prefix", t("A와 B까지", "A and B"), true],
        ["reuse-all", t("세 자리 모두", "All three positions"), t("세 번째 자리는 같아도 그 자리에 들어온 단어까지 같을까요?", "The third position is the same, but is the word at that position unchanged?")],
        ["rebuild-all", t("첫 자리부터 다시 계산", "Recompute from the start"), t("미래를 가리면 첫 두 자리를 계산할 때 세 번째 단어가 보이나요?", "Can either of the first two positions see the third word through the causal mask?")],
      ],
      solution: t("A와 B는 같은 위치에서 같은 앞부분만 읽습니다. 따라서 두 자리의 K와 V를 다시 쓸 수 있습니다. 세 번째는 C 대신 D가 들어왔으므로 새로 계산해야 합니다.", "A and B see the same prefix at the same positions. Their keys and values can be reused. The third position must be recomputed because D replaced C."),
      followUp: t("이번에는 A B C를 A D C로 바꿉니다. 마지막 C가 같아도 어디까지만 재사용할 수 있을까요?", "Now change A B C to A D C. The last C stayed the same. Which part can still be reused across all layers?"),
      followUpChoices: [
        ["keep-last", t("A와 마지막 C", "A and the final C"), t("마지막 C의 단어는 같지만 C는 앞의 D를 읽습니다. 첫 층을 지난 C의 값도 같을까요?", "The final word is still C, but it now reads D. Is C’s value after the first layer still the same?")],
        ["first-only", t("A까지만", "Only A"), true],
        ["none", t("처음부터 모두 다시 계산", "Recompute everything"), t("A는 뒤에 오는 D를 볼 수 없습니다. A의 계산이 달라질 수 있나요?", "A cannot see the later D. Can A’s computation change?")],
      ],
      example: t("A까지만 안전합니다. 마지막 C는 앞에서 읽는 단어가 B에서 D로 달라져 다음 층으로 넘기는 값도 달라질 수 있습니다.", "Only A is safe across all layers. The final C now reads D instead of B, so its output into the next layer can change."),
    },
  } satisfies Record<string, Scenario>;
}

export function AppliedTransferCheck({ chapterSlug }: { chapterSlug: keyof ReturnType<typeof scenarios> }) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const task: Scenario = scenarios(t)[chapterSlug];
  const [correctAnswer, answerLabel] = task.choices.find(([, , hint]) => hint === true) ?? [];
  if (!correctAnswer) throw new Error("Missing transfer answer");
  return (
    <TransferCheck
      question={{
        id: "transfer-" + chapterSlug,
        index: "01",
        prompt: task.prompt,
        options: task.choices.map(([value, label]) => ({ value, label })),
        correctAnswer,
        answerLabel,
        correctFeedback: task.solution,
        incorrectFeedback: task.solution,
        hints: Object.fromEntries(task.choices.map(([value, , hint]) => [value, hint === true ? undefined : hint])),
        review: { href: task.review, example: task.reviewExample, label: t("관련 예제 다시 보기", "Review the related example") },
      }}
      followUp={{ prompt: task.followUp, choices: task.followUpChoices, example: task.example }}
    />
  );
}
