/** Small chapter illustrations. The surrounding link supplies the accessible course name. */
export function CourseArtwork({ slug }: { slug: string }) {
  const cubes = [
    [40, 58],
    [80, 38],
    [80, 78],
    [120, 58],
    [80, 34],
  ];
  const network = slug === "linux-networking";
  return (
    <svg
      className="course-art"
      aria-hidden="true"
      viewBox="0 0 162 126"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {slug === "transformer-from-zero" ? (
        <>
          <path d="M5 73l75 38 75-38M22 91l58 29 58-29M10 56l70-35 70 35" strokeDasharray="2 6" opacity=".45" />
          {cubes.map(([x, y], i) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
              <path d="M-20 0L0-10 20 0V21L0 31 -20 21Z" fill="white" />
              <path d="M-20 0L0 10V31L-20 21Z" fill="currentColor" opacity=".24" />
              <path d="M0 10L20 0V21L0 31Z" fill="currentColor" />
              <path d="M-20 0L0-10 20 0 0 10Z" fill={i === 4 ? "#ffcc6f" : "white"} />
            </g>
          ))}
          <path d="M124 12v14m-7-7h14M45 19v8m-4-4h8" />
        </>
      ) : slug === "linux-systems" ? (
        <g transform="translate(15 20) rotate(-7 65 42)">
          <rect x="9" y="10" width="122" height="83" rx="12" fill="currentColor" />
          <rect width="122" height="83" rx="12" fill="white" />
          <path d="M0 22H122" />
          {[13, 23, 33].map((x) => (
            <circle key={x} cx={x} cy="11" r="2" fill="currentColor" />
          ))}
          <path d="M15 39l13 10-13 10m23 0h17" strokeWidth="5" />
          <path d="M77 66V43h12l5 6h19v22H77Z" fill="#ffce72" />
          <path d="M77 54h36" />
        </g>
      ) : (
        <>
          <path d="M22 35H81V92H141M22 92H81V35H141" strokeDasharray={network ? "6 6" : undefined} />
          {[
            [22, 35],
            [22, 92],
            [141, 35],
            [141, 92],
          ].map(([x, y]) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
              <rect x="-18" y="-13" width="36" height="26" rx="6" fill="white" />
              <path d="M-10-4h20m-20 8h10" />
            </g>
          ))}
          <circle cx="81" cy="63" r="20" fill="currentColor" />
          <path d="M69 58h24l-5-5m5 15H69l5 5" stroke="white" />
          <circle cx="49" cy="35" r="5" fill="#ffce72" />
        </>
      )}
    </svg>
  );
}
