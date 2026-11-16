import { MAX_OPML_BYTES } from '@/lib/infrastructure/opml';
export async function readOpmlBody(request: Request) {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_OPML_BYTES)
    throw new Error('OPML files must be 2 MB or smaller.');
  if (!request.body) throw new Error('Choose an OPML file.');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_OPML_BYTES) {
        await reader.cancel();
        throw new Error('OPML files must be 2 MB or smaller.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
  } catch {
    throw new Error('The OPML file must be UTF-8 encoded.');
  }
}
