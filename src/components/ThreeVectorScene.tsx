import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { VectorPlaneFallback } from "./VectorPlaneFallback";
import type {
  BufferAttribute,
  Line,
  Material,
  Object3D,
  OrthographicCamera,
  Scene,
  WebGLRenderer,
} from "three";

export type ConceptVector = {
  x: number;
  y: number;
};

export type SceneStatus = { motionAvailable: boolean; interactive: boolean; fallback?: boolean };

type ThreeVectorSceneProps = {
  value: ConceptVector;
  playing: boolean;
  locale: "ko" | "en";
  onChange: (value: ConceptVector) => void;
  onUserInteraction: () => void;
  onSceneStatusChange: (status: SceneStatus) => void;
};

type SceneController = {
  update: (value: ConceptVector) => void;
  render: () => void;
  start: () => void;
  stop: () => void;
};

type NavigatorWithConnection = Navigator & {
  connection?: {
    saveData?: boolean;
  };
};

const LIMIT = 2.5;

function clamp(value: number) {
  return Math.max(-LIMIT, Math.min(LIMIT, value));
}

function describeVector(value: ConceptVector, locale: "ko" | "en") {
  const x = value.x.toFixed(2);
  const y = value.y.toFixed(2);
  const magnitude = Math.hypot(Number(x), Number(y)).toFixed(2);
  return locale === "ko"
    ? `벡터 좌표 x ${x}, y ${y}, 크기 ${magnitude}`
    : `Vector coordinates x ${x}, y ${y}, magnitude ${magnitude}`;
}

function disposeScene(scene: Scene, renderer: WebGLRenderer) {
  scene.traverse((object: Object3D) => {
    const resource = object as Object3D & {
      geometry?: { dispose: () => void };
      material?: { dispose: () => void } | Array<{ dispose: () => void }>;
    };

    resource.geometry?.dispose();
    if (Array.isArray(resource.material)) {
      resource.material.forEach((material) => { material.dispose(); });
    } else {
      resource.material?.dispose();
    }
  });
  renderer.dispose();
  renderer.forceContextLoss();
}

export function ThreeVectorScene({
  value,
  playing,
  locale,
  onChange,
  onUserInteraction,
  onSceneStatusChange,
}: ThreeVectorSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<SceneController | null>(null);
  const valueRef = useRef(value);
  const playingRef = useRef(playing);
  const onChangeRef = useRef(onChange);
  const onUserInteractionRef = useRef(onUserInteraction);
  const onSceneStatusChangeRef = useRef(onSceneStatusChange);
  const localeRef = useRef(locale);
  const [ready, setReady] = useState(false);
  const [fallback, setFallback] = useState<"save-data" | "unavailable" | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const instructionsId = useId();

  useEffect(() => {
    valueRef.current = value;
    controllerRef.current?.update(value);
    controllerRef.current?.render();
  }, [value]);

  useEffect(() => {
    playingRef.current = playing;
    if (playing) controllerRef.current?.start();
    else controllerRef.current?.stop();
    controllerRef.current?.render();
  }, [playing]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onUserInteractionRef.current = onUserInteraction;
  }, [onUserInteraction]);

  useEffect(() => {
    onSceneStatusChangeRef.current = onSceneStatusChange;
  }, [onSceneStatusChange]);

  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const connection = (navigator as NavigatorWithConnection).connection;
    if (connection?.saveData) {
      setFallback("save-data");
      onSceneStatusChangeRef.current({ motionAvailable: false, interactive: true, fallback: true });
      return;
    }

    let cancelled = false;
    let frameId = 0;
    let renderer: WebGLRenderer | null = null;
    let scene: Scene | null = null;
    let camera: OrthographicCamera | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let intersectionObserver: IntersectionObserver | null = null;
    let visible = true;
    let documentVisible = !document.hidden;
    let dragging = false;
    let lastUiUpdate = 0;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    void import("three")
      .then((THREE) => {
        if (cancelled) return;

        try {
          renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: "high-performance",
          });
        } catch {
          setFallback("unavailable");
          onSceneStatusChangeRef.current({ motionAvailable: false, interactive: true, fallback: true });
          return;
        }

        renderer.setClearColor(0x000000, 0);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        scene = new THREE.Scene();
        // One scene unit is one graph unit in both directions, even on narrow screens.
        camera = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.1, 30);
        camera.position.set(0, 0, 8);
        const grid = new THREE.GridHelper(24, 48, 0x949eba, 0xcfd6ec);
        grid.rotation.x = Math.PI / 2;
        grid.position.z = -0.08;
        const gridMaterial = grid.material as Material;
        gridMaterial.opacity = 0.72;
        gridMaterial.transparent = true;
        scene.add(grid);

        const axisMaterial = new THREE.LineBasicMaterial({
          color: 0x707c99,
          opacity: 0.72,
          transparent: true,
        });
        const xAxis = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-12, 0, 0.02),
            new THREE.Vector3(12, 0, 0.02),
          ]),
          axisMaterial,
        );
        const yAxis = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, -12, 0.02),
            new THREE.Vector3(0, 12, 0.02),
          ]),
          axisMaterial,
        );
        scene.add(xAxis, yAxis);

        const target = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.02, 128),
          new THREE.MeshBasicMaterial({ color: 0x00816a }));
        target.position.z = 0.03;
        scene.add(target);
        const ink = new THREE.MeshBasicMaterial({ color: 0x5041cf });
        const shaft = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.078), ink);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.155, 0.35, 24), ink);
        const origin = new THREE.Mesh(new THREE.CircleGeometry(0.09, 32), ink);
        origin.position.z = 0.09;
        const endpoint = new THREE.Mesh(new THREE.CircleGeometry(0.118, 40),
          new THREE.MeshBasicMaterial({ color: 0xffffff }));
        const halo = new THREE.Mesh(new THREE.RingGeometry(0.115, 0.19, 48), ink);
        const handle = new THREE.Mesh(new THREE.RingGeometry(0.19, 0.31, 48),
          new THREE.MeshBasicMaterial({ color: 0x5645ec, opacity: 0.18, transparent: true }));
        scene.add(shaft, tip, origin, endpoint, halo, handle);

        function guideLine() {
          const geometry = new THREE.BufferGeometry();
          geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
          const material = new THREE.LineDashedMaterial({
            color: 0x5041cf,
            dashSize: 0.09,
            gapSize: 0.07,
            opacity: 0.5,
            transparent: true,
          });
          const line = new THREE.Line(geometry, material);
          line.computeLineDistances();
          scene?.add(line);
          return line;
        }

        const xGuide = guideLine();
        const yGuide = guideLine();

        function setLine(line: Line, start: [number, number], end: [number, number]) {
          const position = line.geometry.getAttribute("position") as BufferAttribute;
          position.setXYZ(0, start[0], start[1], 0.035);
          position.setXYZ(1, end[0], end[1], 0.035);
          position.needsUpdate = true;
          line.computeLineDistances();
        }

        function update(next: ConceptVector) {
          const safe = { x: clamp(next.x), y: clamp(next.y) };
          const length = Math.hypot(safe.x, safe.y);
          const angle = Math.atan2(safe.y, safe.x);
          shaft.scale.x = length;
          shaft.rotation.z = angle;
          shaft.position.set(safe.x / 2, safe.y / 2, 0.06);
          tip.visible = length > 0.52;
          tip.rotation.z = angle - Math.PI / 2;
          tip.position.set(safe.x - 0.34 * Math.cos(angle), safe.y - 0.34 * Math.sin(angle), 0.08);
          for (const part of [endpoint, halo, handle]) part.position.set(safe.x, safe.y, 0.26);
          setLine(xGuide, [safe.x, 0], [safe.x, safe.y]);
          setLine(yGuide, [0, safe.y], [safe.x, safe.y]);
        }

        function render() {
          if (!renderer || !scene || !camera) return;
          renderer.render(scene, camera);
        }

        update(valueRef.current);

        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
        const hit = new THREE.Vector3();

        function updateFromPointer(event: PointerEvent) {
          if (!camera) return;
          const bounds = canvas!.getBoundingClientRect();
          pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
          pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          if (!raycaster.ray.intersectPlane(dragPlane, hit)) return;

          const next = { x: clamp(hit.x), y: clamp(hit.y) };
          valueRef.current = next;
          update(next);
          render();
          onChangeRef.current(next);
        }

        const handlePointerDown = (event: PointerEvent) => {
          dragging = true;
          canvas.setPointerCapture(event.pointerId);
          onUserInteractionRef.current();
          updateFromPointer(event);
        };
        const handlePointerMove = (event: PointerEvent) => {
          if (dragging) updateFromPointer(event);
        };
        const handlePointerUp = (event: PointerEvent) => {
          dragging = false;
          if (canvas.hasPointerCapture(event.pointerId)) {
            canvas.releasePointerCapture(event.pointerId);
          }
          setAnnouncement(describeVector(valueRef.current, localeRef.current));
        };

        canvas.addEventListener("pointerdown", handlePointerDown);
        canvas.addEventListener("pointermove", handlePointerMove);
        canvas.addEventListener("pointerup", handlePointerUp);
        canvas.addEventListener("pointercancel", handlePointerUp);

        const resize = () => {
          if (!renderer || !camera) return;
          const { width, height } = canvas.getBoundingClientRect();
          if (width === 0 || height === 0) return;
          renderer.setSize(width, height, false);
          const shortSide = Math.min(width, height);
          camera.right = (width / shortSide) * 3;
          camera.left = -camera.right;
          camera.top = (height / shortSide) * 3;
          camera.bottom = -camera.top;
          camera.updateProjectionMatrix();
          render();
        };

        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(canvas);

        if (typeof IntersectionObserver !== "undefined") {
          intersectionObserver = new IntersectionObserver(([entry]) => {
            visible = entry?.isIntersecting ?? true;
            if (visible) scheduleLoop();
            else stopLoop();
          }, { rootMargin: "120px" });
          intersectionObserver.observe(canvas);
        }

        const handleVisibility = () => {
          documentVisible = !document.hidden;
          if (documentVisible) scheduleLoop();
          else stopLoop();
        };
        document.addEventListener("visibilitychange", handleVisibility);

        const startedAt = performance.now();
        function stopLoop() {
          if (!frameId) return;
          window.cancelAnimationFrame(frameId);
          frameId = 0;
        }

        function scheduleLoop() {
          if (
            frameId
            || cancelled
            || !playingRef.current
            || reducedMotion.matches
            || !visible
            || !documentVisible
          ) return;
          frameId = window.requestAnimationFrame(tick);
        }

        function tick(time: number) {
          frameId = 0;
          if (
            !renderer
            || !scene
            || !camera
            || !playingRef.current
            || reducedMotion.matches
            || !visible
            || !documentVisible
          ) return;

          if (!dragging) {
            const elapsed = (time - startedAt) / 1000;
            const next = {
              x: 1.63 + Math.cos(elapsed * 0.62) * 0.42,
              y: 1.15 + Math.sin(elapsed * 0.74) * 0.28,
            };
            valueRef.current = next;
            update(next);
            if (time - lastUiUpdate > 90) {
              lastUiUpdate = time;
              onChangeRef.current(next);
            }
          }

          render();
          scheduleLoop();
        }

        controllerRef.current = { update, render, start: scheduleLoop, stop: stopLoop };
        resize();
        setReady(true);
        render();
        onSceneStatusChangeRef.current({
          motionAvailable: !reducedMotion.matches,
          interactive: true,
        });
        scheduleLoop();

        const handleReducedMotion = () => {
          if (reducedMotion.matches) {
            stopLoop();
            render();
            onSceneStatusChangeRef.current({ motionAvailable: false, interactive: true });
          } else {
            onSceneStatusChangeRef.current({ motionAvailable: true, interactive: true });
            scheduleLoop();
          }
        };
        reducedMotion.addEventListener("change", handleReducedMotion);

        const cleanup = () => {
          canvas.removeEventListener("pointerdown", handlePointerDown);
          canvas.removeEventListener("pointermove", handlePointerMove);
          canvas.removeEventListener("pointerup", handlePointerUp);
          canvas.removeEventListener("pointercancel", handlePointerUp);
          document.removeEventListener("visibilitychange", handleVisibility);
          reducedMotion.removeEventListener("change", handleReducedMotion);
        };

        Object.assign(canvas, { __rootorialThreeCleanup: cleanup });
      })
      .catch(() => {
        if (!cancelled) {
          setFallback("unavailable");
          onSceneStatusChangeRef.current({ motionAvailable: false, interactive: true, fallback: true });
        }
      });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      const canvasWithCleanup = canvas as HTMLCanvasElement & {
        __rootorialThreeCleanup?: () => void;
      };
      canvasWithCleanup.__rootorialThreeCleanup?.();
      delete canvasWithCleanup.__rootorialThreeCleanup;
      controllerRef.current = null;
      if (scene && renderer) disposeScene(scene, renderer);
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLCanvasElement | SVGSVGElement>) {
    const step = event.shiftKey ? 0.5 : 0.1;
    let next = value;
    if (event.key === "ArrowLeft") next = { ...value, x: clamp(value.x - step) };
    else if (event.key === "ArrowRight") next = { ...value, x: clamp(value.x + step) };
    else if (event.key === "ArrowDown") next = { ...value, y: clamp(value.y - step) };
    else if (event.key === "ArrowUp") next = { ...value, y: clamp(value.y + step) };
    else return;

    event.preventDefault();
    onUserInteraction();
    onChange(next);
    setAnnouncement(describeVector(next, locale));
  }

  if (fallback) {
    return <VectorPlaneFallback value={value} locale={locale} reason={fallback}
      onKeyDown={handleKeyDown} announcement={announcement} onChange={(next) => {
        onUserInteraction();
        onChange(next);
        setAnnouncement(describeVector(next, locale));
      }} />;
  }

  return (
    <>
      <canvas
        ref={canvasRef}
        className="three-vector-canvas"
        data-ready={ready ? "true" : "false"}
        tabIndex={0}
        role="application"
        aria-describedby={instructionsId}
        aria-label={
          locale === "ko"
            ? "키보드로 조작하는 벡터 좌표 평면"
            : "Keyboard-controlled vector plane"
        }
        onKeyDown={handleKeyDown}
      />
      <span className="sr-only" id={instructionsId}>
        {locale === "ko"
          ? "끝점을 드래그하거나 방향키로 움직일 수 있습니다. Shift와 방향키를 함께 누르면 더 크게 이동합니다."
          : "Drag the endpoint or use the arrow keys. Hold Shift with an arrow key for a larger step."}
      </span>
      <span className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</span>
    </>
  );
}
