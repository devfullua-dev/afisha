type Scope = "storage" | "tickets" | "cache" | "db" | "auth";

/** Single place for server logs: `HH:MM:SS.mmm [scope] message`. */
export function log(scope: Scope, message: string): void {
  const time = new Date().toISOString().slice(11, 23);
  console.log(`${time} [${scope}]${" ".repeat(Math.max(1, 9 - scope.length))}${message}`);
}

export function sleep(ms: number): Promise<void> {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

export function elapsed(startedAt: number): string {
  return `${Math.round(performance.now() - startedAt)}ms`;
}
