import { NextResponse } from "next/server";
import { proxyCompletion, type ProxyRequest } from "@/src/proxy";
import { insertCall } from "@/lib/db";

export const runtime = "nodejs";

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
    body = (await req.json()) as ProxyRequest;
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
