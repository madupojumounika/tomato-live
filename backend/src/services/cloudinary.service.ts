import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

let configured = false;

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME.trim() &&
      env.CLOUDINARY_API_KEY.trim() &&
      env.CLOUDINARY_API_SECRET.trim()
  );
}

export function ensureCloudinaryConfigured(): void {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary credentials missing. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env.'
    );
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME.trim(),
      api_key: env.CLOUDINARY_API_KEY.trim(),
      api_secret: env.CLOUDINARY_API_SECRET.trim(),
      secure: true
    });
    configured = true;
  }
}

export function toOptimizedCloudinaryUrl(publicId: string): string {
  ensureCloudinaryConfigured();
  return cloudinary.url(publicId, {
    secure: true,
    fetch_format: 'auto',
    quality: 'auto'
  });
}

export interface UploadedImageResult {
  publicId: string;
  secureUrl: string;
  optimizedUrl: string;
  width: number;
  height: number;
  bytes: number;
  format: string;
}

export async function uploadLocalImageToCloudinary(
  localFilePath: string,
  options: { folder: string; publicId: string; overwrite?: boolean }
): Promise<UploadedImageResult> {
  ensureCloudinaryConfigured();
  const res = await cloudinary.uploader.upload(localFilePath, {
    folder: options.folder,
    public_id: options.publicId,
    overwrite: options.overwrite ?? false,
    unique_filename: false,
    use_filename: false,
    resource_type: 'image'
  });

  const optimizedUrl = cloudinary.url(res.public_id, {
    secure: true,
    fetch_format: 'auto',
    quality: 'auto'
  });

  return {
    publicId: res.public_id,
    secureUrl: res.secure_url,
    optimizedUrl,
    width: res.width,
    height: res.height,
    bytes: res.bytes,
    format: res.format
  };
}

export async function uploadDataUriToCloudinary(
  dataUri: string,
  options: { folder: string; publicId?: string }
): Promise<UploadedImageResult> {
  ensureCloudinaryConfigured();
  let res;
  try {
    res = await cloudinary.uploader.upload(dataUri, {
      folder: options.folder,
      ...(options.publicId
        ? { public_id: options.publicId, overwrite: false }
        : { unique_filename: true, overwrite: false }),
      resource_type: 'image',
      allowed_formats: ['png', 'jpg', 'jpeg', 'webp']
    });
  } catch {
    throw new AppError(502, 'MEDIA_UPLOAD_FAILED', 'Cloud image upload failed');
  }

  const optimizedUrl = cloudinary.url(res.public_id, {
    secure: true,
    fetch_format: 'auto',
    quality: 'auto'
  });

  return {
    publicId: res.public_id,
    secureUrl: res.secure_url,
    optimizedUrl,
    width: res.width,
    height: res.height,
    bytes: res.bytes,
    format: res.format
  };
}
