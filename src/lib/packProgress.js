// Progress is stored as gzipped JSON. A learner who has met every word has
// several hundred KB of review records, and one saved document holds 1 MB.

const GZIP_FIRST_BYTE = 0x1f; // Plain JSON starts with '{'

async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

export async function packProgress(state) {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  // Browsers from before 2023 have no CompressionStream; they save plain JSON.
  return typeof CompressionStream === 'undefined' ? bytes : pipe(bytes, new CompressionStream('gzip'));
}

export async function unpackProgress(bytes) {
  const plain = bytes[0] === GZIP_FIRST_BYTE ? await pipe(bytes, new DecompressionStream('gzip')) : bytes;
  return JSON.parse(new TextDecoder().decode(plain));
}
