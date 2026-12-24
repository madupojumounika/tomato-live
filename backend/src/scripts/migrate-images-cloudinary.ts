import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, query } from '../db/pool.js';
import {
  ensureCloudinaryConfigured,
  uploadLocalImageToCloudinary
} from '../services/cloudinary.service.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../../..');
const publicImagesDir = path.join(repoRoot, 'frontend/public/images');
const catalogImagesDir = path.join(publicImagesDir, 'catalog');

interface MigrationRecord {
  localPath: string;
  cloudinaryUrl: string;
  publicId: string;
  bytes: number;
}

async function main() {
  ensureCloudinaryConfigured();

  const targets: Array<{ localPath: string; filePath: string; folder: string; publicId: string }> = [];

  if (fs.existsSync(catalogImagesDir)) {
    const files = fs.readdirSync(catalogImagesDir).filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f)).sort();
    for (const file of files) {
      const base = path.parse(file).name;
      const isCover = base.startsWith('cover-');
      targets.push({
        localPath: `/images/catalog/${file}`,
        filePath: path.join(catalogImagesDir, file),
        folder: isCover ? 'tomato-live/restaurants' : 'tomato-live/dishes',
        publicId: base
      });
    }
  }

  const categoryDishFiles = ['dish-biryani.jpg', 'dish-burger.jpg', 'dish-pizza.jpg', 'dish-sushi.jpg'];
  for (const file of categoryDishFiles) {
    const fp = path.join(publicImagesDir, file);
    if (fs.existsSync(fp)) {
      targets.push({
        localPath: `/images/${file}`,
        filePath: fp,
        folder: 'tomato-live/categories',
        publicId: path.parse(file).name
      });
    }
  }

  logger.info({ totalImages: targets.length }, 'Starting non-destructive Cloudinary image upload');
  const manifest: Record<string, MigrationRecord> = {};

  for (let i = 0; i < targets.length; i += 6) {
    const batch = targets.slice(i, i + 6);
    await Promise.all(
      batch.map(async (item) => {
        const res = await uploadLocalImageToCloudinary(item.filePath, {
          folder: item.folder,
          publicId: item.publicId,
          overwrite: false
        });
        manifest[item.localPath] = {
          localPath: item.localPath,
          cloudinaryUrl: res.optimizedUrl,
          publicId: res.publicId,
          bytes: res.bytes
        };
      })
    );
    if ((i + 6) % 30 === 0 || i + 6 >= targets.length) {
      logger.info({ uploaded: Math.min(i + 6, targets.length), total: targets.length }, 'Upload progress');
    }
  }

  const manifestPath = path.join(__dirname, 'cloudinary-manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

  let verifiedOk = 0;
  const failedUrls: Array<{ url: string; status: number | string }> = [];
  const entries = Object.values(manifest);
  for (let i = 0; i < entries.length; i += 10) {
    await Promise.all(
      entries.slice(i, i + 10).map(async (rec) => {
        try {
          const r = await fetch(rec.cloudinaryUrl, { method: 'HEAD' });
          if (r.ok) verifiedOk++;
          else failedUrls.push({ url: rec.cloudinaryUrl, status: r.status });
        } catch (err) {
          failedUrls.push({ url: rec.cloudinaryUrl, status: String(err) });
        }
      })
    );
  }

  if (failedUrls.length > 0) {
    throw new Error(`Verification failed for ${failedUrls.length} Cloudinary URLs: ${JSON.stringify(failedUrls.slice(0, 5))}`);
  }

  const filesToUpdate = [
    path.join(repoRoot, 'backend/src/db/india-catalog-data.ts'),
    path.join(repoRoot, 'frontend/src/lib/foodMedia.ts'),
    path.join(repoRoot, 'frontend/src/pages/public/LandingPage.tsx'),
    path.join(repoRoot, 'frontend/src/pages/restaurant/RestaurantMenuPage.tsx')
  ];

  const sortedReplacements = entries.sort((a, b) => b.localPath.length - a.localPath.length);
  for (const filePath of filesToUpdate) {
    let content = fs.readFileSync(filePath, 'utf8');
    let replaced = 0;
    for (const rec of sortedReplacements) {
      if (content.includes(rec.localPath)) {
        content = content.split(rec.localPath).join(rec.cloudinaryUrl);
        replaced++;
      }
    }
    fs.writeFileSync(filePath, content, 'utf8');
    logger.info({ filePath: path.relative(repoRoot, filePath), replaced }, 'Updated image URLs');
  }

  let dbRestUpdated = 0;
  let dbDishUpdated = 0;
  for (const rec of entries) {
    const rUpd = await query(
      `UPDATE restaurants
       SET cover_image_url = CASE WHEN cover_image_url = $1 THEN $2 ELSE cover_image_url END,
           logo_url = CASE WHEN logo_url = $1 THEN $2 ELSE logo_url END
       WHERE cover_image_url = $1 OR logo_url = $1`,
      [rec.localPath, rec.cloudinaryUrl]
    );
    dbRestUpdated += rUpd.rowCount ?? 0;

    const dUpd = await query(
      `UPDATE menu_items SET image_url = $2 WHERE image_url = $1`,
      [rec.localPath, rec.cloudinaryUrl]
    );
    dbDishUpdated += dUpd.rowCount ?? 0;
  }

  console.log(
    JSON.stringify(
      {
        uploadedCount: entries.length,
        verifiedHttp200: verifiedOk,
        dbRestaurantsUpdated: dbRestUpdated,
        dbDishesUpdated: dbDishUpdated,
        manifestPath: path.relative(repoRoot, manifestPath),
        originalsPreserved: true
      },
      null,
      2
    )
  );
}

main()
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async (err) => {
    logger.error({ err }, 'Cloudinary migration failed');
    await pool.end().catch(() => {});
    process.exit(1);
  });
