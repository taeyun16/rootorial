import type { AdvancedChapterConfig } from "../../features/linux-networking/advanced-networking";
import { useLocale } from "../../features/localization/localization";
import { ConceptCheckRenderer } from "../interactive/ConceptCheckRenderer";

export function AdvancedNetworkConceptCheck({ config, onMasteryChange }: { config: AdvancedChapterConfig; onMasteryChange: (mastered: boolean) => void }) {
  const { locale } = useLocale();
  const questions = config.questions.map((question, index) => ({
    id: question.id,
    index: String(index + 1).padStart(2, "0"),
    prompt: question.prompt[locale],
    options: question.options.map((candidate) => ({ value: candidate.value, label: candidate.label[locale] })),
    correctAnswer: question.correctAnswer,
    answerLabel: `${locale === "ko" ? "정답" : "Answer"}: ${question.options.find((candidate) => candidate.value === question.correctAnswer)?.label[locale]}`,
    correctFeedback: question.explanation[locale],
    incorrectFeedback: question.explanation[locale],
  }));
  return <ConceptCheckRenderer questions={questions} onMasteryChange={onMasteryChange} copy={{ kicker: "CHECK WHAT THE EVIDENCE PROVES", title: locale === "ko" ? "관찰한 사실보다 더 많이 추론하지 마세요" : "Do not conclude more than the output proves", description: locale === "ko" ? `다섯 질문으로 ${config.number}장의 핵심 경계를 점검합니다.` : `Five questions check the main ideas of chapter ${config.number}.`, correct: locale === "ko" ? "정확합니다" : "Correct", incorrect: locale === "ko" ? "다시 확인하세요" : "Check again", checkAnswers: locale === "ko" ? "답 확인하기" : "Check answers", completed: locale === "ko" ? "개념 확인 완료" : "Concept check complete", retry: locale === "ko" ? "실행 그림을 다시 확인한 뒤 수정하세요." : "Go back to the figure above, then revise your answers.", idle: locale === "ko" ? "다섯 답을 선택하세요." : "Choose all five answers." }} />;
}
