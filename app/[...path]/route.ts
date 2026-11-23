import { notFoundResponse } from '../../lib/agent/content-negotiation';

export function GET(request: Request) {
  return notFoundResponse(request);
}

export function HEAD(request: Request) {
  const response = notFoundResponse(request);
  return new Response(null, { status: response.status, headers: response.headers });
}
