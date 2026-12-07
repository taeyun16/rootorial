import { useLocale } from "../features/localization/localization";
import "../styles/learning-path.css";

const terms = [
  { english: "invariant", ko: "변경 후에도 지킬 조건", definitionKo: "설정을 바꾼 뒤에도 유지되어야 하는 규칙입니다. 예를 들어 행렬의 곱셈에 필요한 축 크기입니다.", definitionEn: "A rule that must still hold after a change, such as compatible matrix dimensions." },
  { english: "challenge / debugger", ko: "실습 과제 / 원인 찾기", definitionKo: "과제에서는 결과를 예측하고 실행합니다. 원인 찾기에서는 잘못된 설정을 찾아 고친 뒤 다시 확인합니다. 필수 여부는 각 활동의 안내를 따릅니다.", definitionEn: "A task asks you to predict and run. A debugging exercise asks you to locate, repair, and recheck a broken setting. Each activity states whether it is required." },
] as const;

export function LearningLabGlossary() {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  return (
    <details className="learning-lab-glossary">
      <summary>{isKo ? "실습 안내 용어 풀이" : "Terms used in exercise instructions"}</summary>
      <dl>
        {terms.map((term) => (
          <div key={term.english}>
            <dt>{isKo ? term.ko : term.english}{isKo ? <span> ({term.english})</span> : null}</dt>
            <dd>{isKo ? term.definitionKo : term.definitionEn}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
