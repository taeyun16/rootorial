import {
  ArrowCounterClockwiseIcon,
  CaretDownIcon,
  MouseSimpleIcon,
  PauseIcon,
  PlayIcon,
} from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Locale } from "../features/localization/localization";
import { ThreeVectorScene } from "./ThreeVectorScene";
import type { ConceptVector, SceneStatus } from "./ThreeVectorScene";

type ConceptLearningStageProps = {
  locale: Locale;
  variant: "hero" | "lesson";
  activationId?: number;
  nextAction?: ReactNode;
};

const UNIT_TOLERANCE = 0.05;

const stageCopy = {
  ko: {
    title: "벡터를 직접 움직이며 크기와 방향을 확인하세요",
    breadcrumb: "벡터의 기초  ›  1. 벡터 한눈에 보기",
    mode: "실습 모드",
    complete: "값 동기화",
    output: "출력",
    pause: "일시정지",
    play: "움직임 재생",
    static: "정적 장면",
    staticHint: "정적 벡터 값으로 표시 중",
    reset: "초기화",
    drag: "좌표를 탭하거나 방향키로 움직여 보세요",
    dragDot: "흰 점을 끌어 보세요",
    tapPlane: "원하는 위치를 탭해 보세요",
    arrowKeys: "방향키로도 움직일 수 있어요",
    details: "벡터 수치와 Python 코드",
    vector: "벡터 v",
    magnitude: "크기 ‖v‖",
    direction: "방향 θ",
    undefined: "정의되지 않음",
    mission: "60초 미션",
    missionMove: "1/2 · 점을 끌거나 원하는 위치를 탭하세요. 방향키로도 움직일 수 있어요.",
    missionUnit: `2/2 · 점을 초록색 원 위로 옮겨 보세요. 크기가 1.00에서 ${UNIT_TOLERANCE} 이내면 성공이에요.`,
    missionNow: "지금",
    missionDone: (magnitude: string) =>
      `완료! 통과 당시 크기는 ${magnitude}입니다. 크기 ‖v‖는 √(x² + y²)로 계산합니다. 크기가 정확히 1인 벡터를 단위 벡터라고 합니다.`,
  },
  en: {
    title: "Move the vector to inspect its magnitude and direction",
    breadcrumb: "Vector basics  ›  1. See a vector at a glance",
    mode: "Lab mode",
    complete: "Live calculation",
    output: "Output",
    pause: "Pause motion",
    play: "Play motion",
    static: "Static scene",
    staticHint: "Showing a static vector value",
    reset: "Reset",
    drag: "Tap a position or use the arrow keys",
    dragDot: "Drag the white dot",
    tapPlane: "Tap a point on the plane",
    arrowKeys: "You can also use the arrow keys",
    details: "Vector values and Python code",
    vector: "Vector v",
    magnitude: "Magnitude ‖v‖",
    direction: "Direction θ",
    undefined: "undefined",
    mission: "60-second mission",
    missionMove: "1/2 · Drag the dot, tap a position or use the arrow keys to move the vector.",
    missionUnit: `2/2 · Move the point onto the green circle. Aim for 1.00, within ${UNIT_TOLERANCE}.`,
    missionNow: "Now",
    missionDone: (magnitude: string) =>
      `Done! You passed with a magnitude of ${magnitude}. The magnitude is ‖v‖ = √(x² + y²). A unit vector has a magnitude of exactly 1.`,
  },
} as const;

const INITIAL_VECTOR = { x: 1.63, y: 1.15 } satisfies ConceptVector;

type Mission = "idle" | "move" | "unit" | { completedMagnitude: number };

function format(value: number, digits = 2) {
  const rounded = Math.abs(value) < 0.0005 ? 0 : value;
  return rounded.toFixed(digits);
}

export function ConceptLearningStage({
  locale,
  variant,
  activationId = 0,
  nextAction,
}: ConceptLearningStageProps) {
  const t = stageCopy[locale];
  const stageRef = useRef<HTMLElement>(null);
  const [vector, setVector] = useState<ConceptVector>(INITIAL_VECTOR);
  const [playing, setPlaying] = useState(() => variant === "hero");
  const [showDetails, setShowDetails] = useState(false);
  const hero = variant === "hero";
  const hideDetails = hero && !showDetails;
  const [mission, setMission] = useState<Mission>("idle");
  const missionStep = typeof mission === "string" ? mission : "done";
  const [sceneStatus, setSceneStatus] = useState<SceneStatus>({
    motionAvailable: true,
    interactive: true,
  });
  const { motionAvailable, interactive: sceneInteractive } = sceneStatus;
  const moveInstruction = sceneStatus.fallback ? `1/2 · ${t.tapPlane}. ${t.arrowKeys}.` : t.missionMove;
  const displayedVector = useMemo(
    () => ({ x: Number(format(vector.x)), y: Number(format(vector.y)) }),
    [vector],
  );
  const metrics = useMemo(() => {
    const magnitude = Math.hypot(displayedVector.x, displayedVector.y);
    if (magnitude === 0) return { magnitude, direction: null };
    const rawDirection = Math.atan2(displayedVector.y, displayedVector.x) * (180 / Math.PI);
    const direction = rawDirection < 0 ? rawDirection + 360 : rawDirection;
    return { magnitude, direction };
  }, [displayedVector]);

  useEffect(() => {
    if (mission === "unit" && Math.abs(metrics.magnitude - 1) <= UNIT_TOLERANCE) {
      setMission({ completedMagnitude: metrics.magnitude });
    }
  }, [metrics.magnitude, mission]);

  useEffect(() => {
    if (activationId < 1) return;
    // The preview asks the learner to move the vector, so hold the demo motion still.
    setPlaying(false);
    setMission("move");

    const shouldReveal = variant === "hero"
      && window.matchMedia("(max-width: 1100px)").matches;
    if (shouldReveal) {
      stageRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
    }

    window.requestAnimationFrame(() => {
      stageRef.current
        ?.querySelector<HTMLElement>(".three-vector-canvas, .three-vector-fallback")
        ?.focus({ preventScroll: true });
    });
  }, [activationId, variant]);

  function reset() {
    setPlaying(false);
    setVector(INITIAL_VECTOR);
    stageRef.current
      ?.querySelector<HTMLElement>(".three-vector-canvas, .three-vector-fallback")
      ?.focus({ preventScroll: true });
  }

  function handleUserInteraction() {
    setPlaying(false);
    setMission((current) => (current === "move" ? "unit" : current));
  }

  function handleSceneStatus(status: typeof sceneStatus) {
    setSceneStatus(status);
    if (!status.motionAvailable) setPlaying(false);
  }

  return (
    <section
      ref={stageRef}
      id={variant === "hero" ? "hero-learning-preview" : "chapter-learning-preview"}
      className={`concept-learning-stage concept-learning-stage-${variant}${mission === "idle" ? "" : " is-guided"}`}
      data-mission={missionStep}
      data-testid="rootorial-learning-scene"
      aria-labelledby={`${variant}-concept-stage-title`}
    >
      <div className="concept-stage-kicker" aria-hidden="true">
        <span>LIVE CONCEPT LAB</span>
        <span>VECTOR · 01 / 08</span>
      </div>
      <h2
        id={`${variant}-concept-stage-title`}
        className={variant === "hero" ? "sr-only" : "concept-stage-title"}
      >
        {t.title}
      </h2>

      <div className="concept-stage-frame">
        <div className="concept-stage-main">
          {!hero ? (
            <header className="concept-stage-toolbar">
              <span>{t.breadcrumb}</span>
              <span className="concept-stage-live"><i aria-hidden="true" />{t.mode}</span>
            </header>
          ) : mission === "idle" ? (
            <header className="concept-stage-prompt">
              <div>
                <strong>{sceneStatus.fallback ? t.tapPlane : t.dragDot}</strong>
                <span>{t.arrowKeys}</span>
              </div>
              <b>{t.magnitude} = {format(metrics.magnitude)}</b>
            </header>
          ) : null}

          {mission === "idle" ? null : (
            <div className={`concept-stage-mission is-${missionStep}`}>
              <strong>{t.mission}</strong>
              <span>{t.missionNow} ‖v‖ = {format(metrics.magnitude)}</span>
              <div className="concept-stage-messages">
                {/* Reserve the tallest translation at this width so a captured drag stays on the same plane. */}
                <p aria-hidden="true">{moveInstruction}</p>
                <p aria-hidden="true">{t.missionUnit}</p>
                <p aria-hidden="true">{t.missionDone("1.00")}</p>
                <p role="status">
                  {mission === "move" ? moveInstruction : mission === "unit" ? t.missionUnit
                    : t.missionDone(format(mission.completedMagnitude))}
                </p>
              </div>
            </div>
          )}

          <div className="concept-stage-scene">
            <ThreeVectorScene
              value={vector}
              playing={playing}
              locale={locale}
              onChange={setVector}
              onUserInteraction={handleUserInteraction}
              onSceneStatusChange={handleSceneStatus}
            />
            <div className="concept-stage-coordinate" aria-hidden="true" hidden={hero}>
              <span>(x, y)</span>
              <strong>{format(displayedVector.x)}, {format(displayedVector.y)}</strong>
            </div>
            {!sceneStatus.fallback && <>
              <svg className="vector-scale" aria-hidden="true" viewBox="-3 -3 6 6">
                {[-2, -1, 1, 2].map(n => <g key={n}>
                  <text x={n} y=".32">{n}</text>
                  <text x="-.32" y={-n + .08}>{n}</text>
                </g>)}
                <text x="2.76" y=".28">x</text><text x="-.3" y="-2.66">y</text>
              </svg>
              {hero && <span className="vector-target" aria-hidden="true">
                {locale === "ko" ? "목표 길이 1" : "Target length 1"}
              </span>}
            </>}
          </div>

          {missionStep === "done" && nextAction && (
            <div className="concept-stage-next">
              <strong><span aria-hidden="true">✓</span> {locale === "ko" ? "60초 미션 완료" : "60-second mission complete"}</strong>
              {nextAction}
            </div>
          )}
          <div className="concept-stage-controls">
            <button
              type="button"
              disabled={!motionAvailable}
              onClick={() => setPlaying((current) => !current)}
            >
              {playing ? <PauseIcon aria-hidden="true" weight="fill" /> : <PlayIcon aria-hidden="true" weight="fill" />}
              {!motionAvailable ? t.static : (playing ? t.pause : t.play)}
            </button>
            <button type="button" onClick={reset} disabled={!sceneInteractive}>
              <ArrowCounterClockwiseIcon aria-hidden="true" />
              {t.reset}
            </button>
            {hero ? (
              <button
                type="button"
                className="concept-stage-disclosure"
                aria-expanded={showDetails}
                aria-controls="hero-vector-metrics hero-vector-code"
                onClick={() => setShowDetails((open) => !open)}
              >
                {t.details} <CaretDownIcon aria-hidden="true" />
              </button>
            ) : (
              <span className="concept-stage-drag-hint">
                {sceneInteractive ? <MouseSimpleIcon aria-hidden="true" /> : null}
                {sceneInteractive ? t.drag : t.staticHint}
              </span>
            )}
          </div>

          <dl className="concept-stage-metrics" id={hero ? "hero-vector-metrics" : undefined} hidden={hideDetails}>
            <div>
              <dt>{t.vector}</dt>
              <dd>[{format(displayedVector.x)}, {format(displayedVector.y)}]</dd>
            </div>
            <div>
              <dt>{t.magnitude}</dt>
              <dd>{format(metrics.magnitude)}</dd>
            </div>
            <div>
              <dt>{t.direction}</dt>
              <dd>{metrics.direction === null ? t.undefined : `${format(metrics.direction, 1)}°`}</dd>
            </div>
          </dl>
        </div>

        <aside className="concept-stage-code" id={hero ? "hero-vector-code" : undefined} hidden={hideDetails}
          aria-label={locale === "ko" ? "Python 코드와 출력" : "Python code and output"}>
          <header>
            <span>Python</span>
            <span><i aria-hidden="true" />{t.complete}</span>
          </header>
          <ol aria-label={locale === "ko" ? "벡터 계산 코드" : "Vector calculation code"}>
            <li><span className="code-keyword">import</span> numpy <span className="code-keyword">as</span> np</li>
            <li>v = np.array([{format(displayedVector.x)}, {format(displayedVector.y)}])</li>
            <li>norm = np.linalg.norm(v) <span className="code-comment"># {locale === "ko" ? "크기" : "magnitude"}</span></li>
            <li>angle = np.arctan2(v[1], v[0])</li>
            <li>angle = np.degrees(angle) % 360</li>
            <li>angle if norm else np.nan <span className="code-comment"># {locale === "ko" ? "방향" : "direction"}</span></li>
            <li>v <span className="code-comment"># {locale === "ko" ? "벡터" : "vector"}</span></li>
          </ol>
          <div className="concept-stage-output" aria-live="off">
            <strong>{t.output}</strong>
            <code>{format(metrics.magnitude, 12)}</code>
            <code>{metrics.direction === null ? "nan" : format(metrics.direction, 12)}</code>
            <code>array([{format(displayedVector.x)}, {format(displayedVector.y)}])</code>
          </div>
        </aside>
      </div>
    </section>
  );
}
