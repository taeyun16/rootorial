import { useId, useState, type ReactNode } from "react";
import { useLocale } from "../../features/localization/localization";
import { binarySample, cosineExample, finiteDifference, layerNormExample, positionExample } from "./formula-model";
import { Plot, type Point } from "./FormulaPlot";
import "./formula-explorers.css";

const fmt = (n: number) => Math.abs(n) < 0.00005 ? "0" : Number(n.toFixed(4)).toString();
const samples = (min: number, max: number, fn: (x: number) => number): Point[] => Array.from({ length: 129 }, (_, i) => { const x = min + (max - min) * i / 128; return [x, fn(x)]; });
function useText() { const { locale } = useLocale(); return (ko: string, en: string) => locale === "ko" ? ko : en; }

function Frame({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const t = useText();
  return <aside className="formula-explorer" data-formula-explorer={id} aria-label={title}>
    <h3>{title}</h3><p className="formula-explorer-note">{t("설명용 예제 · 값을 바꾸면 그림과 숫자가 함께 갱신됩니다. 필수 실습의 채점에는 반영되지 않습니다.", "Explanatory example · Controls update the plot and numbers together. This does not affect required lab grading.")}</p>{children}
  </aside>;
}
function Slider({ label, value, min, max, step = 1, change }: { label: string; value: number; min: number; max: number; step?: number; change: (n: number) => void }) {
  const id = useId();
  return <label className="formula-explorer-control" htmlFor={id}><span>{label}: <strong>{fmt(value)}</strong></span><input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => change(Number(e.target.value))} /></label>;
}
// w ± ε is a multiple of 1/20. Its fourth power divided by 4 needs at most
// ten decimal places. Keep those digits so the displayed subtraction checks out.
const slopeNumber = (value: number) => Number(value.toFixed(10));

export function FiniteDifferenceExplorer() {
  const t = useText();
  const [x, setX] = useState(.6);
  const [epsilon, setEpsilon] = useState(.5);
  const result = finiteDifference(x, epsilon);
  const zoom = epsilon < .2;
  const domain: Point = zoom ? [x - .25, x + .25] : [-2, 2];
  // Keep the same axes for all three small steps at a given w. Even near w = 0
  // the quartic should be visible, and the tangent should extend past the dots.
  const peak = (Math.abs(x) + .25) ** 4 / 4;
  const unit = 10 ** Math.floor(Math.log10(peak));
  const limit = Math.ceil(peak / unit) * unit;
  const reach = zoom ? .25 : Math.max(epsilon, .5);
  return (
    <Frame id="finite-difference" title={t("두 점을 가까이 옮기면 기울기는 어떻게 될까요?", "What happens to the slope as two points get closer?")}>
      <p>{t(
        "두 점을 잇는 직선이 할선입니다. 곡선이 w에서 기울어진 방향을 따라 그은 직선은 접선입니다. 두 선의 차이를 보기 쉽게 여기서는 손실을 L(w) = w⁴/4로 정했습니다.",
        "A secant joins two points on a curve. A tangent follows the slope at one point, w. Here we use the loss L(w) = w⁴/4 to make the difference easier to see.",
      )}</p>
      <p>{t(
        "ε는 w에서 각 점까지의 가로 거리입니다. w를 0.6에 두고 ε를 줄이면서 할선의 기울기가 접선의 기울기 w³에 가까워지는지 확인하세요.",
        "Each point is ε away from w horizontally. Keep w at 0.6 and reduce ε. Does the secant slope approach the tangent slope w³?",
      )}</p>
      <div className="formula-explorer-controls">
        <Slider label="w" value={x} min={-1} max={1} step={.1} change={setX} />
        <Slider label="ε" value={epsilon} min={.05} max={1} step={.05} change={setEpsilon} />
      </div>
      {zoom && <p className="formula-explorer-note">{t(
        "두 점을 구분할 수 있게 w 주변을 확대했습니다. 아래 숫자로 기울기를 비교하세요.",
        "Zoomed in around w to separate the points. Compare the slopes using the numbers below.",
      )}</p>}
      <Plot
        title={t("손실 곡선과 두 점을 잇는 할선, w에서의 접선", "Loss curve with a secant through two points and a tangent at w")}
        xDomain={domain} yDomain={zoom ? [-limit, limit] : [-2, 4]} xLabel="w" yLabel="L(w)"
        series={[
          { name: "L(w)=w⁴/4", points: samples(domain[0], domain[1], w => w ** 4 / 4) },
          { name: t("할선", "Secant"), points: [[x - epsilon, result.left], [x + epsilon, result.right]] },
          { name: t("접선", "Tangent"), dashed: true, points: [[x - reach, result.loss - reach * result.analytic], [x + reach, result.loss + reach * result.analytic]] },
        ]}
        markers={[[x - epsilon, result.left], [x + epsilon, result.right]]}
      />
      <div className="finite-difference-result" role="status">
        <span>L(w−ε) = {slopeNumber(result.left)}</span>
        <span>L(w+ε) = {slopeNumber(result.right)}</span>
        <span>{t("할선의 기울기 = (오른쪽 값 − 왼쪽 값) ÷ 가로 거리", "Secant slope = (right loss − left loss) ÷ horizontal distance")}</span>
        <strong>{slopeNumber(result.right - result.left)} / {slopeNumber(2 * epsilon)} = {slopeNumber(result.numeric)}</strong>
        <span>{t("접선의 기울기", "Tangent slope")} = {slopeNumber(result.analytic)}</span>
        <span>{t("두 기울기의 차이", "Absolute difference")} = {slopeNumber(Math.abs(result.numeric - result.analytic))}</span>
      </div>
    </Frame>
  );
}

export function SigmoidBceExplorer() {
  const t = useText(); const [z, setZ] = useState(0); const [label, setLabel] = useState(1); const result = binarySample(z, label);
  return <Frame id="sigmoid-bce" title={t("한 표본의 z → 확률 → BCE", "One sample: z → probability → BCE")}>
    <div className="formula-explorer-controls"><Slider label="z" value={z} min={-6} max={6} step={.1} change={setZ}/><Slider label={t("정답 y", "Label y")} value={label} min={0} max={1} change={setLabel}/></div>
    <p>{t("두 그림의 검은 점은 같은 z를 가리킵니다. y는 손실 곡선을 바꾸지만 sigmoid 자체를 바꾸지는 않습니다. 로그는 자연로그입니다.", "Both black dots use the same z. Changing y changes the loss curve, but not sigmoid itself. The logarithm is natural log.")}</p>
    <Plot title="p=σ(z)" xDomain={[-6,6]} yDomain={[0,1]} xLabel="z" yLabel="p" series={[{name:"σ(z)",points:samples(-6,6,(v)=>binarySample(v,label).probability)}]} markers={[[z,result.probability]]}/>
    <Plot title={`BCE(y=${label}, σ(z))`} xDomain={[-6,6]} yDomain={[0,6.1]} xLabel="z" yLabel="BCE" series={[{name:`BCE(y=${label}, σ(z))`,points:samples(-6,6,(v)=>binarySample(v,label).loss)}]} markers={[[z,result.loss]]}/>
    <p role="status">z={fmt(z)} → p={fmt(result.probability)} → BCE={fmt(result.loss)}<br/>∂L/∂z = p−y = <strong>{fmt(result.gradient)}</strong></p>
  </Frame>;
}

export function CosineExplorer() {
  const t = useText(); const [angle, setAngle] = useState(60); const [magnitude, setMagnitude] = useState(2); const result = cosineExample(angle,magnitude); const id = useId();
  const px = (x:number)=>180+x*45; const py = (y:number)=>180-y*45;
  return <Frame id="cosine-angle" title={t("길이와 각도를 따로 바꿔 보기", "Change length and angle separately")}>
    <div className="formula-explorer-controls"><Slider label="θ (°)" value={angle} min={0} max={180} change={setAngle}/><Slider label="‖b‖" value={magnitude} min={0} max={3} step={.1} change={setMagnitude}/></div>
    <p>{t("a=[1,0]을 고정한 2D 예제입니다. b의 양의 길이를 바꿔도 cosine은 유지됩니다. 길이가 0이면 각도와 cosine은 정의되지 않습니다.", "A 2D example with fixed a=[1,0]. A positive change in b’s length preserves cosine. At zero length, its angle and cosine are undefined.")}</p>
    <svg className="formula-explorer-angle" viewBox="0 0 360 245" role="img" aria-labelledby={id}><title id={id}>{t("두 벡터의 방향. 좌표와 cosine은 아래에 표시됩니다.", "Directions of two vectors; coordinates and cosine are listed below.")}</title><defs><marker id={`${id}-arrow`} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto-start-reverse"><path d="M0,0 L6,3 L0,6 Z" fill="context-stroke"/></marker></defs><g className="formula-explorer-axis"><line x1="20" y1="180" x2="340" y2="180"/><line x1="180" y1="20" x2="180" y2="225"/>{[-3,-1,0,1,3].map(n=><text key={n} x={px(n)} y="202" textAnchor="middle">{n}</text>)}<text x="187" y="47">3</text><text x="330" y="172">x</text><text x="190" y="20">y</text></g><line className="formula-series formula-series-0" x1="180" y1="180" x2="225" y2="180" markerEnd={`url(#${id}-arrow)`}/><text x="228" y="171">a</text>{magnitude>0&&<><path d={`M210,180 A30,30 0 0,0 ${px(Math.cos(angle*Math.PI/180)*2/3)},${py(Math.sin(angle*Math.PI/180)*2/3)}`} fill="none" stroke="currentColor"/><line className="formula-series formula-series-1" x1="180" y1="180" x2={px(result.b[0])} y2={py(result.b[1])} markerEnd={`url(#${id}-arrow)`}/><text x={px(result.b[0])+6} y={py(result.b[1])-8}>b</text></>}</svg>
    <p role="status">a=[1,0] · b=[{result.b.map(fmt).join(", ")}] · a·b={fmt(result.dot)}<br/>cos(a,b) = <strong>{result.cosine===null?t("정의되지 않음 (분모 0)","undefined (zero denominator)"): `${fmt(result.dot)} / (1 × ${fmt(magnitude)}) = ${fmt(result.cosine)}`}</strong></p>
  </Frame>;
}

export function PositionWaveExplorer() {
  const t = useText(); const [position,setPosition]=useState(8); const [pair,setPair]=useState(0); const result=positionExample(position,pair);
  return <Frame id="position-wave" title={t("단어 위치를 두 개의 숫자로 읽기", "Read a word position as a pair of numbers")}>
    <p>{t(
      "t는 0부터 세는 단어 위치입니다. 한 위치에 숫자 8개(d=8)를 두 개씩 묶어 저장합니다. i는 네 쌍 중 어떤 쌍을 볼지 고르는 번호입니다.",
      "t counts word positions from zero. Each position has eight numbers (d=8), grouped into four pairs. i selects one of those pairs.",
    )}</p>
    <div className="formula-explorer-controls"><Slider label="t" value={position} min={0} max={64} change={setPosition}/><Slider label="i (d=8)" value={pair} min={0} max={3} change={setPair}/></div>
    <p>{t("t를 움직이면 두 검은 점이 그 위치의 값(sin, cos)을 보여 줍니다. i를 높이면 같은 거리에서 파형이 더 천천히 변합니다.", "Move t to read the two values (sin and cos) at the black dots. Increase i to see slower waves over the same distance.")}</p>
    <Plot title={t("선택 차원 쌍의 sin과 cos 파형", "Sin and cos waves for the selected dimension pair")} xDomain={[0,64]} yDomain={[-1,1]} xLabel="t" yLabel="P" series={[{name:`P[t,${2*pair}] · sin`,points:samples(0,64,(v)=>positionExample(v,pair).sin)},{name:`P[t,${2*pair+1}] · cos`,dashed:true,points:samples(0,64,(v)=>positionExample(v,pair).cos)}]} markers={[[position,result.sin],[position,result.cos]]}/>
    <p role="status">10000^(2i/d)={fmt(result.denominator)} · {t("주기", "Period")}= {fmt(result.wavelength)}<br/>t={position} → P[t,{2*pair}]={fmt(result.sin)} · P[t,{2*pair+1}]={fmt(result.cos)}</p>
  </Frame>;
}

export function LayerNormExplorer() {
  const t = useText();
  const [last, setLast] = useState(1);
  const [constant, setConstant] = useState(false);
  const [gamma, setGamma] = useState(1);
  const [beta, setBeta] = useState(0);
  const values = constant ? [last, last, last, last] : [1, 1, 2, last];
  const result = layerNormExample(values, gamma, beta);
  const stages = [values, result.centered, result.normalized, result.output];
  const names = [t("입력", "Input"), t("평균 빼기", "Center"), t("나누기", "Divide"), t("최종 값", "Output")];
  const bound = Math.ceil(Math.max(6, ...stages.flat().map(Math.abs)));
  return <Frame id="layernorm-stages" title={t("the의 숫자 네 개로 정규화하기", "Normalize the four numbers for “the”")}>
    <p>{t("처음 값은 실습의 첫 행과 같습니다. 여기서는 네 자리에 같은 γ와 β를 씁니다. 실제 학습에서는 자리마다 달라질 수 있습니다. ε은 0.00001로 고정합니다.", "Start with the first row from the lab. Here γ and β are shared across the four entries. Training can give each entry its own values. ε is fixed at 0.00001.")}</p>
    <div className="formula-explorer-controls"><Slider label={constant?t("모든 숫자","All features x"):t("마지막 숫자", "Last number")} value={last} min={-5} max={5} step={.5} change={setLast}/><Slider label="γ" value={gamma} min={-2} max={2} step={.25} change={setGamma}/><Slider label="β" value={beta} min={-2} max={2} step={.25} change={setBeta}/></div>
    <label className="formula-explorer-toggle"><input type="checkbox" checked={constant} onChange={e=>setConstant(e.target.checked)}/>{t("모든 숫자를 같게 만들기 (분산 0)","Make all features equal (zero variance)")}</label>
    <Plot title={t("네 숫자가 각 단계에서 변하는 과정입니다. 아래 표에서 반올림한 값을 확인하세요.","Follow the four entries through each stage. The table shows rounded values.")} xDomain={[0,3]} xTicks={[0, 1, 2, 3]} yDomain={[-bound,bound]} xLabel={t("feature 번호","Feature index")} yLabel={t("값","Value")} series={stages.map((stage,index)=>({name:names[index],points:stage.map((value,i)=>[i,value] as Point),dashed:index>1}))}/>
    <p role="status">[{values.join(", ")}] · {t("평균", "Mean")} μ={fmt(result.mean)} · {t("분산", "Variance")} σ²={fmt(result.variance)} · γ={fmt(gamma)} · β={fmt(beta)}{constant&&<> · {t("정규화 값은 0, 최종 값은 β입니다.","Normalized values are zero; final values equal β.")}</>}</p>
    <div className="formula-explorer-table"><table><caption>{t("동일 계산에서 얻은 feature별 값","Per-feature values from the same calculation")}</caption><thead><tr><th scope="col">{t("단계","Stage")}</th>{[0,1,2,3].map(i=><th scope="col" key={i}>x[{i}]</th>)}</tr></thead><tbody>{stages.map((stage,i)=><tr key={names[i]}><th scope="row">{names[i]}</th>{stage.map((value,j)=><td key={j}>{fmt(value)}</td>)}</tr>)}</tbody></table></div>
  </Frame>;
}
