export async function register() {
  // Validate configuration when the server starts rather than on the first request that needs it.
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const { getEnv } = await import("@/config/env");
    getEnv();
  }
}
