export function ConceptHintExample({ example, ko }: { example: string; ko: boolean }) {
  return (
    <details className="concept-hint-example">
      <summary>{ko ? "예제로 한 걸음 더" : "Try a small example"}</summary>
      <p>{example}</p>
    </details>
  );
}
