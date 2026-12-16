import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export async function callFastApiOrPython<T>(
  fastapiPath: string,
  method: "GET" | "POST",
  body: unknown,
  pythonFallbackScript: string
): Promise<T> {
  const baseUrl = (process.env.FASTAPI_BACKEND_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
  try {
    const res = await fetch(`${baseUrl}${fastapiPath}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (res.ok) {
      return (await res.json()) as T;
    }
  } catch {
    // FastAPI daemon not running separately; execute Python module directly
  }

  const { stdout } = await execFileAsync(
    "python",
    ["-c", pythonFallbackScript, body ? JSON.stringify(body) : "{}"],
    {
      cwd: process.cwd(),
      maxBuffer: 10 * 1024 * 1024,
      timeout: 110_000,
    }
  );
  return JSON.parse(stdout.trim()) as T;
}
