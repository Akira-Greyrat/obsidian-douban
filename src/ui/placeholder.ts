export function coverPlaceholder(title: string): { initial: string; background: string } {
  const chars = Array.from(title.trim());
  const initial = chars.length > 0 ? chars[0].toUpperCase() : "?";
  let h = 0;
  for (const ch of chars) {
    h = (h * 31 + (ch.codePointAt(0) ?? 0)) % 360;
  }
  h = (h + 137) % 360;
  const h2 = (h + 40) % 360;
  return {
    initial,
    background: `linear-gradient(160deg, hsl(${h} 45% 55%), hsl(${h2} 50% 38%))`,
  };
}
