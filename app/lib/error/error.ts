export interface ErrorCode {
  code: number;
  describe: string;
  errorLog: string;
  location: string;
  priority: "low" | "medium" | "high" | "severe";
  timestamp: number;
}