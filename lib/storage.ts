import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Neon Object Storage (S3 API), privátní bucket. Prohlížeč dostává jen krátkodobé presigned URL,
// které server vydá až po kontrole vlastníka zprávy.

const EXPIRES_IN = 300; // 5 minut

let instance: S3Client | undefined;

function s3() {
  instance ??= new S3Client({
    endpoint: process.env.STORAGE_ENDPOINT,
    region: process.env.STORAGE_REGION || "eu-central-1",
    credentials: {
      accessKeyId: process.env.STORAGE_ACCESS_KEY_ID!,
      secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY!,
    },
    forcePathStyle: true,
  });
  return instance;
}

const bucket = () => process.env.STORAGE_BUCKET || "zpravy";

/** Klíč souboru: vše uživatele leží pod jeho id (snadný export i smazání). */
export function pageKey(userId: string, reportId: string, pageNo: number, contentType: string) {
  const ext = contentType === "application/pdf" ? "pdf" : contentType === "image/png" ? "png" : "jpg";
  return `${userId}/${reportId}/${pageNo}.${ext}`;
}

export function uploadUrl(key: string, contentType: string) {
  return getSignedUrl(s3(), new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType }), {
    expiresIn: EXPIRES_IN,
  });
}

export function downloadUrl(key: string) {
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: bucket(), Key: key }), { expiresIn: EXPIRES_IN });
}

export async function readObject(key: string) {
  const response = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
  return Buffer.from(await response.Body!.transformToByteArray());
}

export async function putObject(key: string, body: Buffer, contentType: string) {
  await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: body, ContentType: contentType }));
}

/** Smaže všechny soubory pod prefixem (např. celý uživatel nebo jedna zpráva). */
export async function deletePrefix(prefix: string) {
  let token: string | undefined;
  do {
    const list = await s3().send(
      new ListObjectsV2Command({ Bucket: bucket(), Prefix: prefix, ContinuationToken: token }),
    );
    const objects = (list.Contents ?? []).map((o) => ({ Key: o.Key! }));
    if (objects.length > 0) {
      await s3().send(new DeleteObjectsCommand({ Bucket: bucket(), Delete: { Objects: objects } }));
    }
    token = list.NextContinuationToken;
  } while (token);
}
