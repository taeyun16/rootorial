// Ignore floating-point noise, but distinguish rounded display values from exact ones.
export function isRoundedDisplay(value: number, precision = 3) {
  return Math.abs(value - Number(value.toFixed(precision))) > 1e-12;
}

/** The length check under a unit vector. It says ≈ whenever a displayed coordinate is rounded. */
export function unitLengthProof(vector: readonly number[]) {
  const shown = vector.map(value => Math.abs(value) < 0.0005 ? "0" : String(Number(value.toFixed(3))));
  const rounded = vector.some(value => isRoundedDisplay(value));
  const squares = shown.map(value => value.startsWith("-") ? `(${value})^2` : `${value}^2`).join(" + ");
  return { rounded, latex: String.raw`\sqrt{${squares}} ${rounded ? String.raw`\approx` : "="} 1` };
}
