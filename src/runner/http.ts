//  █████╗ ██████╗ ████████╗██╗███████╗ █████╗  ██████╗████████╗   ██╗███╗   ██╗████████╗███████╗ ██████╗ ██████╗ ██╗████████╗██╗   ██╗
// ██╔══██╗██╔══██╗╚══██╔══╝██║██╔════╝██╔══██╗██╔════╝╚══██╔══╝   ██║████╗  ██║╚══██╔══╝██╔════╝██╔════╝ ██╔══██╗██║╚══██╔══╝╚██╗ ██╔╝
// ███████║██████╔╝   ██║   ██║█████╗  ███████║██║        ██║█████╗██║██╔██╗ ██║   ██║   █████╗  ██║  ███╗██████╔╝██║   ██║    ╚████╔╝
// ██╔══██║██╔══██╗   ██║   ██║██╔══╝  ██╔══██║██║        ██║╚════╝██║██║╚██╗██║   ██║   ██╔══╝  ██║   ██║██╔══██╗██║   ██║     ╚██╔╝
// ██║  ██║██║  ██║   ██║   ██║██║     ██║  ██║╚██████╗   ██║      ██║██║ ╚████║   ██║   ███████╗╚██████╔╝██║  ██║██║   ██║      ██║
// ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚═╝╚═╝     ╚═╝  ╚═╝ ╚═════╝   ╚═╝      ╚═╝╚═╝  ╚═══╝   ╚═╝   ╚══════╝ ╚═════╝ ╚═╝  ╚═╝╚═╝   ╚═╝      ╚═╝
// Apache License 2.0 (c) 2026 Cezar Augusto and the extension.dev collaborators

const DEFAULT_MAX_BYTES = 256 * 1024 * 1024;
const JSON_MAX_BYTES = 16 * 1024 * 1024;

export const DEFAULT_ARTIFACTS_BASE_URL = "https://registry.extension.land";

export type BearerAuth = { token?: string; trustBaseUrl?: boolean };

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function authHeaders(
  url: string,
  auth: BearerAuth | undefined,
): Record<string, string> {
  const trimmed = (auth?.token ?? "").trim();
  if (!trimmed) return {};

  let target: URL;
  try {
    target = new URL(url);
  } catch {
    throw new Error("Refusing to send a bearer token to an invalid URL.");
  }
  if (target.protocol !== "https:") {
    throw new Error("Refusing to send a bearer token over a non-HTTPS URL.");
  }
  const home = new URL(DEFAULT_ARTIFACTS_BASE_URL);
  if (
    !auth?.trustBaseUrl &&
    target.origin !== home.origin &&
    !LOCAL_HOSTS.has(target.hostname)
  ) {
    throw new Error(
      `Refusing to send the extension.dev token to ${target.host}: it goes only to ${home.host} or localhost. Pass --trust-base-url to send it to ${target.host} for this run.`,
    );
  }
  return { Authorization: `Bearer ${trimmed}` };
}

async function readCapped(res: Response, maxBytes: number): Promise<Buffer> {
  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new Error(
      `Response body is ${declared} bytes, over the ${maxBytes}-byte cap.`,
    );
  }

  const body = res.body;
  if (!body) {
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > maxBytes) {
      throw new Error(
        `Response body is ${buf.length} bytes, over the ${maxBytes}-byte cap.`,
      );
    }
    return buf;
  }

  const reader = body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error(`Response body exceeds the ${maxBytes}-byte cap.`);
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

async function request<T>(
  url: string,
  timeoutMs: number,
  auth: BearerAuth | undefined,
  accept: string,
  read: (res: Response) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const t = setTimeout(
    () => controller.abort(new Error(`Timed out after ${timeoutMs}ms`)),
    timeoutMs,
  );

  const headers = authHeaders(url, auth);
  const carriesToken = "Authorization" in headers;
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: accept, ...headers },
      ...(carriesToken ? { redirect: "manual" as const } : {}),
    });

    if (
      carriesToken &&
      (res.type === "opaqueredirect" || (res.status >= 300 && res.status < 400))
    ) {
      const to = res.headers.get("location") || "another address";
      throw new Error(
        `The registry answered a redirect to ${to}; the token is not sent there.`,
      );
    }

    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);

    return await read(res);
  } finally {
    clearTimeout(t);
  }
}

export function fetchBytes(
  url: string,
  timeoutMs: number,
  auth?: BearerAuth,
  maxBytes: number = DEFAULT_MAX_BYTES,
): Promise<Buffer> {
  return request(
    url,
    timeoutMs,
    auth,
    "application/zip, application/octet-stream",
    (res) => readCapped(res, maxBytes),
  );
}

export function fetchJson(
  url: string,
  timeoutMs: number,
  auth?: BearerAuth,
): Promise<unknown> {
  return request(url, timeoutMs, auth, "application/json", async (res) => {
    const text = (await readCapped(res, JSON_MAX_BYTES)).toString("utf8");
    try {
      return JSON.parse(text);
    } catch {
      const ct = res.headers.get("content-type") || "unknown content-type";
      throw new Error(
        `Expected JSON but received ${ct} (likely a soft-404 or error page).`,
      );
    }
  });
}
