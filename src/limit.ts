/** Peticiones por minuto y cliente. Se guarda en memoria y se olvida cada minuto. */
export function rateLimit(max: number, clock = Date.now) {
  let start = clock();
  const seen = new Map<string, number>();
  return (client: string) => {
    if (clock() - start >= 60000) { seen.clear(); start = clock(); }
    const count = (seen.get(client) ?? 0) + 1;
    seen.set(client, count);
    return count <= max;
  };
}
