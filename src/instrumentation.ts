/** Next.js runs this once, before the server answers its first request. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "development") {
    const { avoidBrokenIPv6 } = await import("./lib/avoid-broken-ipv6");
    await avoidBrokenIPv6();
  }
}
