export interface ErrorCode {
  code: number;
  describe: string;
  errorLog: string;
  location: string;
  priority: "low" | "medium" | "high" | "severe";
  timestamp: number;
}

export function normalizeError(
  error: unknown,
  fallback?: Partial<ErrorCode>,
): ErrorCode {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    "describe" in error &&
    "priority" in error
  ) {
    return error as ErrorCode;
  }

  return {
    code: fallback?.code ?? 2000,
    describe: fallback?.describe ?? "An unexpected error occurred.",
    errorLog: error instanceof Error ? error.message : String(error),
    location: fallback?.location ?? "unknown",
    priority: fallback?.priority ?? "high",
    timestamp: Math.floor(Date.now() / 1000),
  };
}
