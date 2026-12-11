import { Router } from 'express';
import { asyncHandler, badRequest } from '../lib/errors';
import { authenticate } from '../middleware/authenticate';
import { uploadLimiter } from '../middleware/rateLimit';
import { upload, storeImage } from '../lib/storage';
import { audit } from '../lib/audit';

const router = Router();

/** POST /api/uploads/images — authenticated image upload (banners, logos, avatars). */
router.post(
  '/images',
  authenticate,
  uploadLimiter,
  upload.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('Attach an image field named "image"');

    const stored = await storeImage(req.file.buffer, req.file.originalname);
    await audit(req, 'upload.image', 'Upload', null, { url: stored.url });

    res.status(201).json({ success: true, data: stored });
  }),
);

export default router;
