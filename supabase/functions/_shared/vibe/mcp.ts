// Minimal client for the Vibe Events MCP server (https://www.vibeevents.it/mcp): Streamable HTTP, POST only, no key,
// stateless. One JSON-RPC "tools/call" per request; the answer may come as JSON or as a one-event SSE stream.
export const VIBE_MCP_URL = 'https://www.vibeevents.it/mcp';
const PROTOCOL_VERSION = '2025-11-25';

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

type RpcAnswer = { result?: unknown; error?: { message?: string } };

function parseBody(body: string): RpcAnswer {
  const trimmed = body.trim();
  if (trimmed.startsWith('{')) return JSON.parse(trimmed) as RpcAnswer;
  // SSE: the last "data:" line carries the JSON-RPC answer
  const data = trimmed
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice('data:'.length).trim())
    .pop();
  if (!data) throw new Error('VIBE_EMPTY_ANSWER');
  return JSON.parse(data) as RpcAnswer;
}

// The tool payload: structuredContent when the server sends it, else the JSON (or plain text) of the first content.
export function toolPayload(result: unknown): unknown {
  if (!result || typeof result !== 'object') return null;
  const record = result as {
    structuredContent?: unknown;
    content?: { type?: string; text?: string }[];
  };
  if (record.structuredContent !== undefined) return record.structuredContent;
  const text = record.content?.find((item) => item.type === 'text')?.text;
  if (text === undefined) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function callVibeTool(fetchImpl: Fetch, name: string, args: Record<string, unknown>) {
  const response = await fetchImpl(VIBE_MCP_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': PROTOCOL_VERSION,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args },
    }),
  });
  // 429 carries Retry-After: we simply give up for this request and keep the cache as it is
  if (!response.ok) throw new Error(`VIBE_HTTP_${response.status}`);
  const answer = parseBody(await response.text());
  if (answer.error) throw new Error(`VIBE_RPC_${answer.error.message ?? 'error'}`);
  return toolPayload(answer.result);
}
