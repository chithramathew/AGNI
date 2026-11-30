/** Firebase AI Logic routing policy; never infer execution from latency. */
export type ExecutionSource = "on-device" | "cloud" | "unknown";
export function executionSource(raw: unknown): ExecutionSource {
  if (raw === "on_device") return "on-device";
  if (raw === "in_cloud") return "cloud";
  return "unknown";
}
export function chooseHybridMode(enabled: boolean, inputChars: number, budget: number): "hybrid" | "cloud" {
  return enabled && inputChars <= budget ? "hybrid" : "cloud";
}
