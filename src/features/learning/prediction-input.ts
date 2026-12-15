export type PredictionFormat = "integer" | "path" | "ipv4";

// Return null only for a format problem. A valid but incorrect value still
// needs to reach the lesson's feedback rules.
export function parsePrediction(raw: string, format: PredictionFormat): string | number | null {
  const trimmed = raw.trim();
  if (format === "path") {
    const parts = trimmed.split("/");
    if (parts.shift() !== "" || !parts.length || parts.some((part) => !part || part === "." || part === "..")) return null;
    return trimmed;
  }

  // Fold full-width keypad characters without changing filenames or turning
  // other numeric symbols (for example, superscripts) into ordinary digits.
  const value = trimmed.replace(/[０-９．，＋－]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
  if (format === "ipv4") {
    const octets = value.split(".");
    return octets.length === 4 && octets.every((part) => /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255)
      ? value : null;
  }

  if (!/^[+−-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.0+)?$/.test(value)) return null;
  const number = Number(value.replace(/^−/, "-").replaceAll(",", ""));
  return Number.isSafeInteger(number) ? number : null;
}
