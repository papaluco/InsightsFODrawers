// Saving and downloading export files. The prototype stores a file as gzip + base64 text (service/distributionService.ts);
// production writes it to Azure Blob Storage. Downloads are real files (file-saver).

import { saveAs } from 'file-saver';
import type { StoredFile } from '../service/distributionService';

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export async function encodeFile(fileName: string, mime: string, bytes: Uint8Array): Promise<StoredFile> {
  return { fileName, mime, encoding: 'gzip', sizeBytes: bytes.length, contentB64: toBase64(await pipe(bytes, new CompressionStream('gzip'))) };
}

export async function decodeFile(f: Pick<StoredFile, 'contentB64'>): Promise<Uint8Array> {
  return pipe(fromBase64(f.contentB64), new DecompressionStream('gzip'));
}

export const textBytes = (text: string): Uint8Array => new TextEncoder().encode(text);

/** A real download in the browser. */
export function downloadBytes(fileName: string, mime: string, bytes: Uint8Array): void {
  saveAs(new Blob([bytes as BlobPart], { type: mime }), fileName);
}

export async function downloadStored(f: StoredFile): Promise<void> {
  downloadBytes(f.fileName, f.mime, await decodeFile(f));
}
