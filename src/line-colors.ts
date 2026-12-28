/** Colores de línea por núcleo (dos primeras cifras de `route_id`), tomados del Railboard anterior. */
const NUCLEI: Record<string, Record<string, string>> = {
  "10": { C1: "#75B6E0", C2: "#00943D", C3: "#952585", C4A: "#2C2A86", C4B: "#2C2A86", C5: "#FECB00", C7: "#E5202A", C8A: "#868584", C8B: "#868584", C9: "#915419", C10: "#BCCF00" },
  "20": { C1: "#EC3541", C2: "#009746", C3: "#0060C4", C4: "#E93CAC", C5: "#C4D600", C5A: "#C4D600", C6: "#579BE2", C7: "#ED7D31", C8: "#FDC02C" },
  "30": { C1: "#78B4E1", C2: "#067B34", C3: "#E4242D", C4: "#8E2182", C5: "#073588" },
  "31": { C1: "#D7001E", C1A: "#D7001E", T1: "#C4D600" },
  "32": { C1: "#4A8CCC", C2: "#0FCF34" },
  "40": { C1: "#7AB3DE", C2: "#F79529", C3: "#7A2780", C5: "#018A27", C6: "#0D3386" },
  "41": { C1: "#73B6E0", C2: "#E93CAC", C3: "#706D75" },
  "45": { C1: "#D7001E" },
  "46": { C1: "#D7001E" },
  "47": { C1: "#D7001E" },
  "51": { R1: "#7DBCEC", R2: "#26A741", R2N: "#D0DF00", R2S: "#146520", R3: "#E54A3C", R4: "#F7A30D", R7: "#B48FC9", R8: "#88016A",
    R11: "#0069AA", R12: "#E07B91", R13: "#146520", R14: "#6C60A8", R15: "#978571", R16: "#B52B46", R17: "#F3B12E", RG1: "#409EF5",
    RL3: "#B6AE33", RL4: "#F7A30D", RT1: "#39D4CC", RT2: "#F965DE" },
  "60": { C1: "#D7001E", C2: "#0F8C2D", C3: "#78B4E1", C4: "#E93CAC", C5: "#2C2A86" },
  "61": { C1: "#DA001C" },
  "62": { C1: "#EF3340", C2: "#009645", C3: "#0060A9" },
  "70": { C1: "#D90724" },
};
export const NEUTRAL = "#5B6875";

/** Renfe usa la tabla de arriba; los demás operadores, el color que declare su feed. */
export function routeColor(source: string, routeId: string, line: string, declared: string | null): string {
  return source === "renfe" ? lineColor(routeId, line) : declared ?? NEUTRAL;
}

export function lineColor(routeId: string, line: string): string {
  const code = line.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return NUCLEI[routeId.slice(0, 2)]?.[code] ?? NEUTRAL;
}
