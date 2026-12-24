import { promises as dns } from "node:dns";
import net from "node:net";

const answers = (host: string, port: number) => new Promise<boolean>((done) => {
  const socket = net.connect({ host, port });
  const end = (ok: boolean) => { socket.destroy(); done(ok); };
  socket.setTimeout(2500, () => end(false));
  socket.once("connect", () => end(true));
  socket.once("error", () => end(false));
});

/**
 * Some networks hand out IPv6 addresses that lead nowhere. Browsers quietly switch to IPv4, but Prisma keeps
 * waiting and reports that the database cannot be reached. When that is the case on this computer, connect to
 * Neon by its IPv4 address. Neon then needs the endpoint name, which it normally reads from the host name.
 */
export const avoidBrokenIPv6 = async () => {
  try {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (!url.hostname.endsWith(".neon.tech") || url.searchParams.has("options")) return;
    const port = Number(url.port) || 5432;
    const [six, four] = await Promise.all([dns.resolve6(url.hostname).catch(() => []), dns.resolve4(url.hostname).catch(() => [])]);
    if (!six.length || !four.length || (await answers(six[0], port))) return;
    const works = (await Promise.all(four.map(async (ip) => ((await answers(ip, port)) ? ip : null)))).find(Boolean);
    if (!works) return;
    url.searchParams.set("options", `endpoint=${url.hostname.split(".")[0]}`);
    url.hostname = works;
    process.env.DATABASE_URL = url.toString();
    console.log("IPv6 does not work on this network, so the database is reached over IPv4.");
  } catch (e) {
    console.warn("The database address could not be checked:", e instanceof Error ? e.message : e);
  }
};
