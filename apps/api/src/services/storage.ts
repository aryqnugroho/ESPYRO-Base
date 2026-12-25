import { createReadStream } from 'node:fs';
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, normalize, resolve } from 'node:path';
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

export interface ObjectStorage {
  putObject(key: string, data: Buffer, contentType: string): Promise<void>;
  putFile(key: string, filePath: string, contentType: string): Promise<void>;
  getObject(key: string): Promise<{ body: Buffer; contentType: string } | null>;
}

export function isSafeStorageKey(key: string): boolean {
  if (!key || key.startsWith('/') || key.includes('\\') || key.includes('..')) return false;
  return !normalize(key).startsWith('..');
}

export function createS3Storage(opts: {
  endpoint: string;
  region: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
  forcePathStyle?: boolean;
}): ObjectStorage {
  const client = new S3Client({
    endpoint: opts.endpoint,
    region: opts.region,
    forcePathStyle: opts.forcePathStyle ?? true,
    credentials: {
      accessKeyId: opts.accessKey,
      secretAccessKey: opts.secretKey,
    },
  });
  let bucketChecked = false;

  async function ensureBucket() {
    if (bucketChecked) return;
    try {
      await client.send(new HeadBucketCommand({ Bucket: opts.bucket }));
    } catch {
      await client.send(new CreateBucketCommand({ Bucket: opts.bucket }));
    }
    bucketChecked = true;
  }

  return {
    async putObject(key, data, contentType) {
      if (!isSafeStorageKey(key)) throw new Error('Invalid storage key.');
      await ensureBucket();
      await client.send(
        new PutObjectCommand({
          Bucket: opts.bucket,
          Key: key,
          Body: data,
          ContentType: contentType,
        }),
      );
    },
    async putFile(key, filePath, contentType) {
      if (!isSafeStorageKey(key)) throw new Error('Invalid storage key.');
      await ensureBucket();
      const { size } = await stat(filePath);
      await client.send(
        new PutObjectCommand({
          Bucket: opts.bucket,
          Key: key,
          Body: createReadStream(filePath),
          ContentLength: size,
          ContentType: contentType,
        }),
      );
    },
    async getObject(key) {
      if (!isSafeStorageKey(key)) return null;
      try {
        const res = await client.send(new GetObjectCommand({ Bucket: opts.bucket, Key: key }));
        if (!res.Body) return null;
        const bytes = await res.Body.transformToByteArray();
        return {
          body: Buffer.from(bytes),
          contentType: res.ContentType ?? 'application/octet-stream',
        };
      } catch {
        return null;
      }
    },
  };
}

export function createLocalDiskStorage(baseDir: string): ObjectStorage {
  return {
    async putObject(key, data, contentType) {
      if (!isSafeStorageKey(key)) throw new Error('Invalid storage key.');
      const target = join(baseDir, key);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, data);
      await writeFile(`${target}.meta.json`, JSON.stringify({ contentType }));
    },
    async putFile(key, filePath, contentType) {
      if (!isSafeStorageKey(key)) throw new Error('Invalid storage key.');
      const target = join(baseDir, key);
      await mkdir(dirname(target), { recursive: true });
      await copyFile(filePath, target);
      await writeFile(`${target}.meta.json`, JSON.stringify({ contentType }));
    },
    async getObject(key) {
      if (!isSafeStorageKey(key)) return null;
      try {
        const target = join(baseDir, key);
        const body = await readFile(target);
        const metaRaw = await readFile(`${target}.meta.json`, 'utf-8').catch(() => '{}');
        const meta = JSON.parse(metaRaw) as { contentType?: string };
        return { body, contentType: meta.contentType ?? 'application/octet-stream' };
      } catch {
        return null;
      }
    },
  };
}

/** MinIO/S3 when S3_ENDPOINT is set, local disk otherwise. Shared by the API server and the seed CLI. */
export function createStorageFromEnv(): ObjectStorage {
  return process.env.S3_ENDPOINT
    ? createS3Storage({
        endpoint: process.env.S3_ENDPOINT,
        region: process.env.S3_REGION ?? 'us-east-1',
        bucket: process.env.S3_BUCKET ?? 'espyro-base',
        accessKey: process.env.S3_ACCESS_KEY ?? 'minioadmin',
        secretKey: process.env.S3_SECRET_KEY ?? 'minioadmin123',
        forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
      })
    : createLocalDiskStorage(resolve('./tmp/storage'));
}
