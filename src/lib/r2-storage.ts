import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { normalizeBaseMime, type ConfidenceLevel } from "../domain/camera-types";

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicBaseUrl: string | null;
}

const globalForR2 = globalThis as unknown as {
  __roleloopR2Client?: S3Client;
  __roleloopR2Key?: string;
};

export function getR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() ?? "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucketName = process.env.R2_BUCKET_NAME?.trim() ?? "";
  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    return null;
  }
  const publicRaw = process.env.R2_PUBLIC_BASE_URL?.trim() ?? "";
  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicBaseUrl: publicRaw ? publicRaw.replace(/\/+$/, "") : null,
  };
}

export function isR2Configured(): boolean {
  return getR2Config() !== null;
}

function getClient(cfg: R2Config): S3Client {
  const cacheKey = `${cfg.accountId}:${cfg.bucketName}:${cfg.accessKeyId.slice(0, 6)}`;
  if (globalForR2.__roleloopR2Client && globalForR2.__roleloopR2Key === cacheKey) {
    return globalForR2.__roleloopR2Client;
  }
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
  globalForR2.__roleloopR2Client = client;
  globalForR2.__roleloopR2Key = cacheKey;
  return client;
}

export function extensionForMime(mimeType: string): string {
  const base = normalizeBaseMime(mimeType);
  if (base === "video/mp4" || base === "audio/mp4") return "mp4";
  if (base === "audio/ogg") return "ogg";
  return "webm";
}

export function buildR2SubmissionKey(options: {
  confidenceLevel: ConfidenceLevel;
  userId: string;
  submissionId: string;
  mimeType: string;
}): string {
  const safeUser = options.userId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48) || "user";
  const safeId = options.submissionId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  const ext = extensionForMime(options.mimeType);
  const prefix = options.confidenceLevel === "camera_verified" ? "ranked" : "practice";
  return `${prefix}/${safeUser}/${safeId}.${ext}`;
}

export async function createR2PresignedPutUrl(options: {
  key: string;
  mimeType: string;
  sizeBytes: number;
  expiresInSec?: number;
}): Promise<string | null> {
  const cfg = getR2Config();
  if (!cfg) return null;
  const client = getClient(cfg);
  const cmd = new PutObjectCommand({
    Bucket: cfg.bucketName,
    Key: options.key,
    ContentType: normalizeBaseMime(options.mimeType),
    ContentLength: options.sizeBytes,
  });
  return getSignedUrl(client, cmd, { expiresIn: options.expiresInSec ?? 300 });
}

export async function headR2Object(
  key: string
): Promise<{ exists: true; contentLength: number; contentType: string | null } | { exists: false }> {
  const cfg = getR2Config();
  if (!cfg) return { exists: false };
  try {
    const client = getClient(cfg);
    const res = await client.send(
      new HeadObjectCommand({
        Bucket: cfg.bucketName,
        Key: key,
      })
    );
    return {
      exists: true,
      contentLength: Number(res.ContentLength ?? 0),
      contentType: res.ContentType ?? null,
    };
  } catch {
    return { exists: false };
  }
}

export async function createR2PlaybackUrl(
  key: string,
  options?: { isPublic?: boolean; expiresInSec?: number }
): Promise<string | null> {
  const cfg = getR2Config();
  if (!cfg || key.startsWith("local://")) return null;
  if (options?.isPublic && cfg.publicBaseUrl) {
    return `${cfg.publicBaseUrl}/${key.replace(/^\/+/, "")}`;
  }
  try {
    const client = getClient(cfg);
    const cmd = new GetObjectCommand({
      Bucket: cfg.bucketName,
      Key: key,
    });
    return await getSignedUrl(client, cmd, { expiresIn: options?.expiresInSec ?? 1800 });
  } catch {
    return null;
  }
}

export async function deleteR2Object(key: string): Promise<boolean> {
  const cfg = getR2Config();
  if (!cfg || key.startsWith("local://")) return true;
  try {
    const client = getClient(cfg);
    await client.send(
      new DeleteObjectCommand({
        Bucket: cfg.bucketName,
        Key: key,
      })
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Caches repeated Turn-1 TTS clips in R2 under tts-cache/ to eliminate repeat TTS spend.
 */
export async function getOrStoreCachedTtsAudio(options: {
  cacheKey: string;
  synthesize: () => Promise<ArrayBuffer | null>;
}): Promise<{ url: string | null; dataUrl: string | null; source: "r2_cache" | "live" | "none" }> {
  const cfg = getR2Config();
  const safeKey = `tts-cache/${options.cacheKey.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64)}.mp3`;

  if (cfg) {
    const existing = await headR2Object(safeKey);
    if (existing.exists) {
      const url = await createR2PlaybackUrl(safeKey, {
        isPublic: Boolean(cfg.publicBaseUrl),
        expiresInSec: 3600,
      });
      if (url) return { url, dataUrl: null, source: "r2_cache" };
    }
  }

  const audio = await options.synthesize();
  if (!audio || audio.byteLength === 0) {
    return { url: null, dataUrl: null, source: "none" };
  }

  if (cfg) {
    try {
      const client = getClient(cfg);
      await client.send(
        new PutObjectCommand({
          Bucket: cfg.bucketName,
          Key: safeKey,
          Body: Buffer.from(audio),
          ContentType: "audio/mpeg",
          CacheControl: "public, max-age=2592000, immutable",
        })
      );
      const url = await createR2PlaybackUrl(safeKey, {
        isPublic: Boolean(cfg.publicBaseUrl),
        expiresInSec: 3600,
      });
      if (url) return { url, dataUrl: null, source: "live" };
    } catch {
      // Fall through to inline base64 data URL for immediate playback
    }
  }

  const b64 = Buffer.from(audio).toString("base64");
  return { url: null, dataUrl: `data:audio/mpeg;base64,${b64}`, source: "live" };
}
