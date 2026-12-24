import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import { isCloudinaryConfigured, uploadDataUriToCloudinary } from '../services/cloudinary.service.js';
import { AppError } from '../utils/errors.js';

export const mediaRouter = Router();

const MAX_DECODED_BYTES = 5 * 1024 * 1024;

const uploadSchema = z.object({
  dataUri: z
    .string()
    .regex(
      /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i,
      'Must be a valid base64 PNG/JPEG/WEBP image data URI'
    )
    .max(7_000_000, 'Image payload too large (max 5MB)'),
  category: z.enum(['restaurants', 'dishes']).default('dishes'),
  slug: z
    .string()
    .regex(/^[a-z0-9-_]+$/i)
    .max(60)
    .optional()
});

function validateImageBinary(dataUri: string): void {
  const match = dataUri.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new AppError(400, 'INVALID_IMAGE_FORMAT', 'Invalid base64 image data URI');
  }
  const declaredFormat = match[1].toLowerCase();
  const base64Payload = match[2];
  const buffer = Buffer.from(base64Payload, 'base64');

  if (buffer.length === 0) {
    throw new AppError(400, 'INVALID_IMAGE_DATA', 'Image payload is empty');
  }
  if (buffer.length > MAX_DECODED_BYTES) {
    throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'Decoded image exceeds 5MB limit');
  }

  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  const isJpeg =
    buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  const matchesDeclared =
    (declaredFormat === 'png' && isPng) ||
    ((declaredFormat === 'jpeg' || declaredFormat === 'jpg') && isJpeg) ||
    (declaredFormat === 'webp' && isWebp);

  if (!matchesDeclared) {
    throw new AppError(
      400,
      'INVALID_IMAGE_SIGNATURE',
      'Image binary contents do not match the declared PNG/JPEG/WEBP content type'
    );
  }
}

mediaRouter.post(
  '/upload',
  authenticate,
  requireRole('RESTAURANT', 'ADMIN'),
  async (req, res, next) => {
    try {
      const body = uploadSchema.parse(req.body);
      validateImageBinary(body.dataUri);

      if (!isCloudinaryConfigured()) {
        throw new AppError(
          503,
          'CLOUDINARY_NOT_CONFIGURED',
          'Cloudinary environment variables are not configured on the backend'
        );
      }

      const userPrefix = req.user!.id.replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'user';
      const safeSlug = body.slug ? body.slug.toLowerCase() : 'upload';
      const scopedPublicId = `${userPrefix}-${safeSlug}-${crypto.randomUUID().slice(0, 8)}`;

      const uploaded = await uploadDataUriToCloudinary(body.dataUri, {
        folder: `tomato-live/${body.category}`,
        publicId: scopedPublicId
      });
      res.status(201).json({
        success: true,
        imageUrl: uploaded.optimizedUrl,
        ...uploaded
      });
    } catch (err) {
      next(err);
    }
  }
);
