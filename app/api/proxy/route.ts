import { NextResponse } from "next/server";
import { proxyCompletion, type ProxyRequest } from "@/src/proxy";
import { insertCall } from "@/lib/db";

export const runtime = "nodejs";

const roles = new Set(["system", "user", "assistant"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseProxyRequest(value: unknown):
  | { ok: true; body: ProxyRequest }
  | { ok: false; error: string } {
  if (!isRecord(value)) {
    return { ok: false, error: "request body must be an object" };
  }

  if (typeof value.model !== "string" || value.model.trim().length === 0) {
    return { ok: false, error: "model must be a non-empty string" };
  }

  if (!Array.isArray(value.messages) || value.messages.length === 0) {
    return { ok: false, error: "messages must be a non-empty array" };
  }

  for (const [index, message] of value.messages.entries()) {
    if (!isRecord(message)) {
      return { ok: false, error: `messages[${index}] must be an object` };
    }

    if (typeof message.role !== "string" || !roles.has(message.role)) {
      return {
        ok: false,
        error: `messages[${index}].role must be system, user, or assistant`,
      };
    }

    if (typeof message.content !== "string") {
      return {
        ok: false,
        error: `messages[${index}].content must be a string`,
      };
    }
  }

  if (
    value.temperature !== undefined &&
    typeof value.temperature !== "number"
  ) {
    return { ok: false, error: "temperature must be a number when provided" };
  }

  if (value.max_tokens !== undefined && typeof value.max_tokens !== "number") {
    return { ok: false, error: "max_tokens must be a number when provided" };
  }

  return {
    ok: true,
    body: {
      model: value.model,
      messages: value.messages as ProxyRequest["messages"],
      temperature: value.temperature as number | undefined,
      max_tokens: value.max_tokens as number | undefined,
    },
  };
}

export async function GET() {
  return NextResponse.json({
    name: "llm-ops-dashboard proxy",
    endpoint: "POST /api/proxy",
    accepts: "OpenAI-compatible chat completion JSON",
    dashboard: "/dashboard",
    upstream: process.env.OPENAI_BASE_URL ?? "https://api.openai.com",
    ready: Boolean(process.env.OPENAI_API_KEY),
  });
}

export async function POST(req: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY not set — copy .env.example to .env.local" },
      { status: 500 }
    );
  }

  let body: ProxyRequest;
  try {
    const parsed = parseProxyRequest(await req.json());
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    body = parsed.body;
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  const result = await proxyCompletion(body, {
    route: "/api/proxy",
    upstream: process.env.OPENAI_BASE_URL ?? "https://api.openai.com",
    apiKey,
  });

  insertCall(result.log);

  if (!result.ok) {
    return new NextResponse(result.body, {
      status: result.status,
      headers: { "content-type": "application/json" },
    });
  }
  return NextResponse.json(result.response);
}
