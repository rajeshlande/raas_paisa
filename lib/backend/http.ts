import { NextResponse } from "next/server";
import { z } from "zod";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}
export const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0, must-revalidate",
  "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store",
  Pragma: "no-cache",
  Expires: "0",
  Vary: "Cookie, Origin",
  "X-Content-Type-Options": "nosniff",
};
export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: PRIVATE_HEADERS });
}
export function failure(error: unknown) {
  if (error instanceof ApiError)
    return json(
      { error: error.message, ...(error.code ? { code: error.code } : {}) },
      error.status,
    );
  if (error instanceof z.ZodError)
    return json({ error: error.issues[0]?.message || "Invalid input." }, 400);
  // Never echo provider messages, SQL details, JWTs or submitted credentials.
  return json(
    {
      error:
        "The request could not be completed. Try again or contact support.",
    },
    503,
  );
}
export function requireSameOrigin(request: Request, origin: string) {
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new ApiError(403, "This action must come from this app.");
}
export async function readJson(
  request: Request,
  maxBytes = 65536,
): Promise<unknown> {
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
    "application/json"
  )
    throw new ApiError(415, "Send application/json.");
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, "A JSON body is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new ApiError(413, "The request is too large.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new ApiError(400, "Send valid JSON.");
  }
}
export function dbFailure(error: { code?: string } | null) {
  if (!error) return;
  if (error.code === "P7201")
    throw new ApiError(
      409,
      "Reload the current app for personal loan format1.",
      "UPGRADE_REQUIRED",
    );
  if (error.code === "P7202")
    throw new ApiError(
      409,
      "This loan changed. Your input is kept; check the saved loan and repayment history before retrying.",
    );
  if (error.code === "P7204")
    throw new ApiError(404, "This loan or repayment is unavailable.");
  if (error.code === "P7101")
    throw new ApiError(
      409,
      "Reload the current app for account wealth format 1.",
      "UPGRADE_REQUIRED",
    );
  if (error.code === "P7102")
    throw new ApiError(
      409,
      "Wealth item or valuation changed. Keep your input, reread the saved IDs and revisions, and review before retrying.",
    );
  if (error.code === "P7104")
    throw new ApiError(404, "This account wealth record is unavailable.");
  if (error.code === "P7002")
    throw new ApiError(
      409,
      "Budget or configuration changed. Your input is kept; reload the saved version and review before retrying.",
    );
  if (error.code === "P7003")
    throw new ApiError(
      409,
      "This category is archived or referenced by a budget. Review its current state; archive used categories instead of deleting them.",
    );
  if (error.code === "P7004")
    throw new ApiError(404, "This account record is unavailable.");
  if (error.code === "P7001")
    throw new ApiError(
      409,
      "Reload the current app and review this account’s format before saving.",
      "UPGRADE_REQUIRED",
    );
  if (error.code === "23505")
    throw new ApiError(
      409,
      "This entry already exists. Reload before retrying.",
    );
  if (["23514", "23503", "22007", "22008", "22P02"].includes(error.code || ""))
    throw new ApiError(
      400,
      "The data is invalid or configuration changed. Reload and review your choices.",
    );
  if (error.code === "42501")
    throw new ApiError(403, "This action is not allowed.");
  throw new ApiError(
    503,
    "Account data is unavailable. Check the project migration and try again.",
  );
}
