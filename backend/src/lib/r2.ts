// R2 helpers - uploads and signed URLs for the Windows agent to download.

import type { Env } from "../types/env";

export interface UploadResult {
  key: string;
  size: number;
  etag: string;
}

export async function uploadFile(
  env: Env,
  key: string,
  body: ReadableStream | ArrayBuffer | Uint8Array | Blob,
  contentType: string
): Promise<UploadResult> {
  const obj = await env.FILES.put(key, body, {
    httpMetadata: { contentType },
  });
  if (!obj) throw new Error("R2 put returned null");
  return {
    key,
    size: obj.size,
    etag: obj.etag,
  };
}

export async function getFile(env: Env, key: string): Promise<R2ObjectBody | null> {
  return await env.FILES.get(key);
}

export async function deleteFile(env: Env, key: string): Promise<void> {
  await env.FILES.delete(key);
}

// Generate a short-lived signed URL alternative:
// Workers R2 doesn't have presigned URLs built-in, so we implement our own
// token-based download path: /files/:key?token=... verified by backend.
export async function makeDownloadToken(
  env: Env,
  key: string,
  ttlSeconds: number = 300
): Promise<string> {
  const token = crypto.randomUUID();
  await env.CACHE.put(`dl:${token}`, key, { expirationTtl: ttlSeconds });
  return token;
}

export async function resolveDownloadToken(env: Env, token: string): Promise<string | null> {
  return await env.CACHE.get(`dl:${token}`);
}

// Generate an R2 object key for a job file.
export function jobFileKey(operatorId: string, jobId: string, fileId: string, ext: string): string {
  return `jobs/${operatorId}/${jobId}/${fileId}${ext}`;
}

export function savedDocKey(customerId: string, docId: string, ext: string): string {
  return `customers/${customerId}/${docId}${ext}`;
}

export function brandLogoKey(operatorId: string, ext: string): string {
  return `brands/${operatorId}/logo${ext}`;
}
