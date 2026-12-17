import { Router } from 'express';
import authRoutes from './auth.routes';
import productRoutes from './product.routes';
import categoryRoutes from './category.routes';
import inquiryRoutes from './inquiry.routes';
import favoriteRoutes from './favorite.routes';
import notificationRoutes from './notification.routes';
import locationRoutes from './location.routes';
import uploadRoutes from './upload.routes';
import { publicRouter as settingsPublic, adminRouter as settingsAdmin } from './settings.routes';
import { publicRouter as adsPublic, adminRouter as adsAdmin } from './advertisement.routes';
import adminInquiryRoutes from './admin/inquiry.routes';
import adminProductRoutes from './admin/product.routes';
import adminStatsRoutes from './admin/stats.routes';
import adminUserRoutes from './admin/user.routes';
import adminAuditRoutes from './admin/audit.routes';
import adminRoleRoutes from './admin/role.routes';

const router = Router();

// Public & customer-facing
router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/inquiries', inquiryRoutes);
router.use('/favorites', favoriteRoutes);
router.use('/notifications', notificationRoutes);
router.use('/locations', locationRoutes);
router.use('/settings', settingsPublic);
router.use('/advertisements', adsPublic);
router.use('/uploads', uploadRoutes);

// Administration
router.use('/admin/products', adminProductRoutes);
router.use('/admin/inquiries', adminInquiryRoutes);
router.use('/admin/stats', adminStatsRoutes);
router.use('/admin/users', adminUserRoutes);
router.use('/admin/audit-logs', adminAuditRoutes);
router.use('/admin/roles', adminRoleRoutes);
router.use('/admin/settings', settingsAdmin);
router.use('/admin/advertisements', adsAdmin);

export default router;
