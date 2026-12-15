/**
 * Quick Move Rwanda database seed.
 * Run with: npm run db:seed
 *
 * Seeds roles, permissions, categories with dynamic attribute definitions,
 * Rwandan locations, application settings and administrator accounts.
 * Demo listings are only created when SEED_DEMO_PRODUCTS is not "false".
 */
import { PrismaClient, Prisma, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { config as loadEnv } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

loadEnv({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env') });

const prisma = new PrismaClient();

const PERMISSIONS: Array<{ key: string; description: string }> = [
  { key: 'dashboard:read', description: 'View the administrator dashboard' },
  { key: 'product:read', description: 'View products in the admin area' },
  { key: 'product:create', description: 'Create products' },
  { key: 'product:update', description: 'Edit products' },
  { key: 'product:delete', description: 'Delete products' },
  { key: 'product:publish', description: 'Publish, unpublish and feature products' },
  { key: 'category:manage', description: 'Manage categories and attributes' },
  { key: 'customer:manage', description: 'Manage customer accounts' },
  { key: 'inquiry:manage', description: 'Handle customer inquiries' },
  { key: 'advertisement:manage', description: 'Manage advertisements' },
  { key: 'settings:manage', description: 'Manage application settings' },
  { key: 'audit:read', description: 'Read audit logs' },
  { key: 'user:manage', description: 'Manage staff accounts and roles' },
  { key: 'report:manage', description: 'Moderate listing reports' },
];

const ROLE_PERMISSIONS: Record<string, string[]> = {
  SUPER_ADMIN: PERMISSIONS.map((p) => p.key),
  ADMIN: [
    'dashboard:read',
    'product:read',
    'product:create',
    'product:update',
    'product:delete',
    'product:publish',
    'category:manage',
    'customer:manage',
    'inquiry:manage',
    'advertisement:manage',
    'settings:manage',
    'report:manage',
  ],
  CONTENT_MANAGER: [
    'dashboard:read',
    'product:read',
    'product:create',
    'product:update',
    'product:publish',
    'category:manage',
    'advertisement:manage',
  ],
  // Customers may submit their own listings; they land as PENDING until a
  // staff member publishes them (POST /products has no publish right → PENDING).
  CUSTOMER: ['product:create'],
};

const CATEGORIES: Array<{
  name: string;
  slug: string;
  icon: string;
  description: string;
  sortOrder: number;
  attributeDefs: Prisma.InputJsonValue[];
}> = [
  {
    name: 'Houses',
    slug: 'houses',
    icon: 'home',
    sortOrder: 1,
    description: 'Houses for sale and rent across Rwanda.',
    attributeDefs: [
      { key: 'bedrooms', label: 'Bedrooms', type: 'NUMBER', required: true },
      { key: 'bathrooms', label: 'Bathrooms', type: 'NUMBER', required: true },
      { key: 'property_size', label: 'Property size', type: 'NUMBER', unit: 'sqm' },
      {
        key: 'availability',
        label: 'Availability',
        type: 'SELECT',
        options: ['For Sale', 'For Rent'],
        required: true,
      },
      {
        key: 'furnishing',
        label: 'Furnishing',
        type: 'SELECT',
        options: ['Furnished', 'Semi-furnished', 'Unfurnished'],
      },
      { key: 'facilities', label: 'Facilities', type: 'TEXT' },
      { key: 'accessibility', label: 'Accessibility', type: 'TEXT' },
      { key: 'parking', label: 'Parking available', type: 'BOOLEAN' },
    ],
  },
  {
    name: 'Apartments',
    slug: 'apartments',
    icon: 'building',
    sortOrder: 2,
    description: 'Modern apartments and studio units.',
    attributeDefs: [
      { key: 'bedrooms', label: 'Bedrooms', type: 'NUMBER', required: true },
      { key: 'bathrooms', label: 'Bathrooms', type: 'NUMBER', required: true },
      { key: 'floor', label: 'Floor', type: 'NUMBER' },
      { key: 'property_size', label: 'Unit size', type: 'NUMBER', unit: 'sqm' },
      {
        key: 'availability',
        label: 'Availability',
        type: 'SELECT',
        options: ['For Sale', 'For Rent'],
        required: true,
      },
      {
        key: 'furnishing',
        label: 'Furnishing',
        type: 'SELECT',
        options: ['Furnished', 'Semi-furnished', 'Unfurnished'],
      },
      { key: 'facilities', label: 'Facilities', type: 'TEXT' },
    ],
  },
  {
    name: 'Land',
    slug: 'land',
    icon: 'map',
    sortOrder: 3,
    description: 'Residential and commercial land plots.',
    attributeDefs: [
      { key: 'land_size', label: 'Land size', type: 'NUMBER', unit: 'sqm', required: true },
      {
        key: 'land_type',
        label: 'Land type',
        type: 'SELECT',
        options: ['Residential', 'Commercial', 'Agricultural'],
        required: true,
      },
      {
        key: 'title_status',
        label: 'Title status',
        type: 'SELECT',
        options: ['Titled', 'Freehold', 'Leasehold'],
      },
      { key: 'road_access', label: 'Road access', type: 'BOOLEAN' },
      { key: 'electricity', label: 'Electricity', type: 'BOOLEAN' },
      { key: 'water', label: 'Water supply', type: 'BOOLEAN' },
    ],
  },
  {
    name: 'Commercial Properties',
    slug: 'commercial-properties',
    icon: 'store',
    sortOrder: 4,
    description: 'Shops, offices, warehouses and other commercial buildings.',
    attributeDefs: [
      { key: 'property_size', label: 'Floor area', type: 'NUMBER', unit: 'sqm', required: true },
      { key: 'floors', label: 'Floors', type: 'NUMBER' },
      { key: 'parking_spaces', label: 'Parking spaces', type: 'NUMBER' },
      { key: 'intended_use', label: 'Intended use', type: 'TEXT' },
      {
        key: 'availability',
        label: 'Availability',
        type: 'SELECT',
        options: ['For Sale', 'For Rent'],
        required: true,
      },
    ],
  },
  {
    name: 'Vehicles',
    slug: 'vehicles',
    icon: 'car',
    sortOrder: 5,
    description: 'Cars, motorcycles, trucks and buses for sale.',
    attributeDefs: [
      { key: 'make', label: 'Make', type: 'TEXT', required: true },
      { key: 'model', label: 'Model', type: 'TEXT', required: true },
      { key: 'year', label: 'Year', type: 'NUMBER', required: true },
      { key: 'mileage', label: 'Mileage', type: 'NUMBER', unit: 'km' },
      {
        key: 'fuel_type',
        label: 'Fuel type',
        type: 'SELECT',
        options: ['Petrol', 'Diesel', 'Hybrid', 'Electric'],
      },
      {
        key: 'transmission',
        label: 'Transmission',
        type: 'SELECT',
        options: ['Manual', 'Automatic'],
      },
      {
        key: 'condition',
        label: 'Condition',
        type: 'SELECT',
        options: ['New', 'Foreign used', 'Locally used'],
      },
    ],
  },
  {
    name: 'Electronics',
    slug: 'electronics',
    icon: 'smartphone',
    sortOrder: 6,
    description: 'Phones, laptops, TVs, audio and home appliances.',
    attributeDefs: [
      { key: 'brand', label: 'Brand', type: 'TEXT', required: true },
      { key: 'model', label: 'Model', type: 'TEXT' },
      {
        key: 'condition',
        label: 'Condition',
        type: 'SELECT',
        options: ['New', 'Used'],
        required: true,
      },
      { key: 'warranty', label: 'Warranty', type: 'TEXT' },
    ],
  },
  {
    name: 'Furniture',
    slug: 'furniture',
    icon: 'sofa',
    sortOrder: 7,
    description: 'Sofas, beds, tables, wardrobes and office furniture.',
    attributeDefs: [
      { key: 'material', label: 'Material', type: 'TEXT' },
      { key: 'dimensions', label: 'Dimensions', type: 'TEXT' },
      {
        key: 'condition',
        label: 'Condition',
        type: 'SELECT',
        options: ['New', 'Used'],
        required: true,
      },
      { key: 'color', label: 'Colour', type: 'TEXT' },
    ],
  },
  {
    name: 'Other Products',
    slug: 'other-products',
    icon: 'package',
    sortOrder: 8,
    description: 'Everything else worth advertising in Rwanda.',
    attributeDefs: [
      {
        key: 'condition',
        label: 'Condition',
        type: 'SELECT',
        options: ['New', 'Used'],
        required: true,
      },
      { key: 'warranty', label: 'Warranty', type: 'TEXT' },
    ],
  },
];

const PROVINCES: Record<string, string[]> = {
  'Kigali City': ['Gasabo', 'Kicukiro', 'Nyarugenge'],
  'Northern Province': ['Burera', 'Gakenke', 'Gicumbi', 'Musanze', 'Rulindo'],
  'Southern Province': [
    'Gisagara',
    'Huye',
    'Kamonyi',
    'Muhanga',
    'Nyamagabe',
    'Nyanza',
    'Nyaruguru',
    'Ruhango',
  ],
  'Eastern Province': [
    'Bugesera',
    'Gatsibo',
    'Kayonza',
    'Kirehe',
    'Ngoma',
    'Nyagatare',
    'Rwamagana',
  ],
  'Western Province': [
    'Karongi',
    'Ngororero',
    'Nyabihu',
    'Nyamasheke',
    'Rubavu',
    'Rusizi',
    'Rutsiro',
  ],
};

const SETTINGS: Array<{ key: string; value: Prisma.InputJsonValue; group: string }> = [
  {
    key: 'company.name',
    value: 'Quick Move Rwanda',
    group: 'company',
  },
  {
    key: 'company.tagline',
    value: "Rwanda's marketplace for property, vehicles and more",
    group: 'company',
  },
  {
    key: 'company.description',
    value:
      'Quick Move Rwanda connects customers with property owners, sellers and advertisers across Rwanda — houses, land, vehicles, electronics and furniture in one trusted marketplace.',
    group: 'company',
  },
  { key: 'company.logo', value: '/quickmove-logo.svg', group: 'company' },
  { key: 'contact.email', value: 'info@quickmoverwanda.rw', group: 'contact' },
  { key: 'contact.phone', value: '+250 788 000 000', group: 'contact' },
  { key: 'contact.whatsapp', value: '+250 788 000 000', group: 'contact' },
  { key: 'contact.address', value: 'KG 7 Ave, Kicukiro, Kigali, Rwanda', group: 'contact' },
  { key: 'contact.hours', value: 'Mon – Sat, 08:00 – 18:00', group: 'contact' },
  { key: 'social.facebook', value: 'https://facebook.com/quickmoverwanda', group: 'social' },
  { key: 'social.instagram', value: 'https://instagram.com/quickmoverwanda', group: 'social' },
  {
    key: 'social.linkedin',
    value: 'https://linkedin.com/company/quickmoverwanda',
    group: 'social',
  },
  { key: 'social.twitter', value: 'https://x.com/quickmoverwanda', group: 'social' },
  {
    key: 'homepage.bannerTitle',
    value: 'Find your next home, ride or deal in Rwanda',
    group: 'homepage',
  },
  {
    key: 'homepage.bannerSubtitle',
    value:
      'Browse thousands of verified listings for houses, land, vehicles, electronics and furniture — and reach the seller in one tap.',
    group: 'homepage',
  },
  { key: 'homepage.bannerImage', value: '', group: 'homepage' },
  { key: 'homepage.bannerCta', value: 'Start exploring', group: 'homepage' },
  {
    key: 'homepage.specialOffer',
    value: 'Feature your advertisement this month and get double the exposure on the homepage.',
    group: 'homepage',
  },
  { key: 'notifications.emailEnabled', value: true, group: 'notifications' },
  { key: 'notifications.adminEmail', value: 'admin@quickmoverwanda.rw', group: 'notifications' },
  { key: 'general.defaultLanguage', value: 'en', group: 'general' },
  { key: 'general.languages', value: ['en', 'rw'], group: 'general' },
  { key: 'general.theme', value: 'light', group: 'general' },
  { key: 'general.currency', value: 'RWF', group: 'general' },
];

interface DemoProduct {
  title: string;
  category: string;
  price: number;
  district: string;
  sector: string;
  description: string;
  attributes: Record<string, string>;
  featured?: boolean;
  seed: string;
}

const DEMO_PRODUCTS: DemoProduct[] = [
  {
    title: 'Modern 4-bedroom villa in Gasabo',
    category: 'houses',
    price: 850_000_000,
    district: 'Gasabo',
    sector: 'Kacyiru',
    seed: 'house-villa',
    featured: true,
    description:
      'Spacious family villa in a quiet, secure neighbourhood of Kacyiru. Open-plan living and dining area, fully fitted kitchen, en-suite master bedroom, mature garden, borehole water, backup generator and a double garage. Walking distance to schools and supermarkets.',
    attributes: {
      bedrooms: '4',
      bathrooms: '3',
      property_size: '420',
      availability: 'For Sale',
      furnishing: 'Semi-furnished',
      facilities: 'Garden, borehole, generator, security',
      accessibility: 'Paved road, 5 min to main road',
      parking: 'true',
    },
  },
  {
    title: '3-bedroom house for rent in Kimironko',
    category: 'houses',
    price: 450_000,
    district: 'Gasabo',
    sector: 'Kimironko',
    seed: 'house-rent',
    description:
      'Well maintained 3-bedroom house available for rent in Kimironko. Tiled floors, fitted kitchen, spacious sitting room, water tank, prepaid electricity meter and a fenced compound with parking for two cars.',
    attributes: {
      bedrooms: '3',
      bathrooms: '2',
      property_size: '260',
      availability: 'For Rent',
      furnishing: 'Unfurnished',
      facilities: 'Water tank, prepaid meter, fence',
      accessibility: '500m from the main road',
      parking: 'true',
    },
  },
  {
    title: 'Newly built 2-bedroom apartment in Kicukiro',
    category: 'apartments',
    price: 320_000,
    district: 'Kicukiro',
    sector: 'Gashora',
    seed: 'apartment-new',
    featured: true,
    description:
      'Brand new apartment on the 3rd floor of a secure building with lift access. Two bedrooms, modern bathroom, balcony with city views, tiled throughout and 24/7 security. Ideal for professionals or a small family.',
    attributes: {
      bedrooms: '2',
      bathrooms: '1',
      floor: '3',
      property_size: '95',
      availability: 'For Rent',
      furnishing: 'Furnished',
      facilities: 'Lift, security, balcony',
    },
  },
  {
    title: 'Serviced apartment for sale in Nyarugenge',
    category: 'apartments',
    price: 220_000_000,
    district: 'Nyarugenge',
    sector: 'Mwendo',
    seed: 'apartment-sale',
    description:
      'Serviced one-bedroom apartment in the heart of Kigali CBD. High rental demand, secure parking, standby generator and professional property management. Excellent investment opportunity.',
    attributes: {
      bedrooms: '1',
      bathrooms: '1',
      floor: '5',
      property_size: '62',
      availability: 'For Sale',
      furnishing: 'Furnished',
      facilities: 'Generator, security, management',
    },
  },
  {
    title: 'Residential land, 500 sqm in Kigali',
    category: 'land',
    price: 45_000_000,
    district: 'Kicukiro',
    sector: 'Nyarugunga',
    seed: 'land-residential',
    featured: true,
    description:
      'Flat, fully titled residential plot of 500 sqm in a rapidly developing area. Electricity and water lines at the boundary, 10 minutes to the main tarmac road, ideal for a family home or rental units.',
    attributes: {
      land_size: '500',
      land_type: 'Residential',
      title_status: 'Titled',
      road_access: 'true',
      electricity: 'true',
      water: 'true',
    },
  },
  {
    title: 'Commercial land along Rubavu road, 1200 sqm',
    category: 'land',
    price: 180_000_000,
    district: 'Rubavu',
    sector: 'Gisenyi',
    seed: 'land-commercial',
    description:
      'Prime commercial frontage of 1200 sqm on a busy highway. Suitable for a showroom, hotel or warehouse. Clear title, ready for immediate development.',
    attributes: {
      land_size: '1200',
      land_type: 'Commercial',
      title_status: 'Titled',
      road_access: 'true',
      electricity: 'true',
      water: 'false',
    },
  },
  {
    title: 'Warehouse and office space for rent, Musanze',
    category: 'commercial-properties',
    price: 1_200_000,
    district: 'Musanze',
    sector: 'Musanze',
    seed: 'warehouse',
    description:
      '800 sqm warehouse with attached office block and staff quarters. Roller shutter access, three-phase electricity, secured yard with gatehouse. Perfect for distribution or light manufacturing.',
    attributes: {
      property_size: '800',
      floors: '1',
      parking_spaces: '6',
      intended_use: 'Warehouse / distribution',
      availability: 'For Rent',
    },
  },
  {
    title: 'Ground floor shop space in Huye town',
    category: 'commercial-properties',
    price: 150_000,
    district: 'Huye',
    sector: 'Rwaniro',
    seed: 'shop-space',
    description:
      'High visibility ground floor retail space on the main street of Huye. Large display windows, storeroom at the back and shared customer parking. Foot traffic all week.',
    attributes: {
      property_size: '60',
      floors: '1',
      parking_spaces: '2',
      intended_use: 'Retail',
      availability: 'For Rent',
    },
  },
  {
    title: 'Toyota RAV4 2018 — foreign used',
    category: 'vehicles',
    price: 32_000_000,
    district: 'Gasabo',
    sector: 'Gacaca',
    seed: 'car-rav4',
    featured: true,
    description:
      'Clean foreign used Toyota RAV4 2018, 2.5L automatic, petrol, low mileage, original paint, service records available and recently fitted new tyres. Test drive welcome in Kigali.',
    attributes: {
      make: 'Toyota',
      model: 'RAV4',
      year: '2018',
      mileage: '64000',
      fuel_type: 'Petrol',
      transmission: 'Automatic',
      condition: 'Foreign used',
    },
  },
  {
    title: 'Toyota Hiace 2016 — 14 seater',
    category: 'vehicles',
    price: 48_000_000,
    district: 'Rwamagana',
    sector: 'Rwamagana',
    seed: 'car-hiace',
    description:
      'Well maintained 14-seater Toyota Hiace, ideal for a transport business. Diesel, manual gearbox, new tyres and clutch, valid inspection and all papers in order.',
    attributes: {
      make: 'Toyota',
      model: 'Hiace',
      year: '2016',
      mileage: '212000',
      fuel_type: 'Diesel',
      transmission: 'Manual',
      condition: 'Locally used',
    },
  },
  {
    title: 'iPhone 14 Pro 256GB — sealed',
    category: 'electronics',
    price: 1_450_000,
    district: 'Kicukiro',
    sector: 'Gikondo',
    seed: 'phone-iphone',
    description:
      'Brand new sealed iPhone 14 Pro, 256GB, deep purple, factory unlocked with one year warranty. Delivery available within Kigali.',
    attributes: {
      brand: 'Apple',
      model: 'iPhone 14 Pro',
      condition: 'New',
      warranty: '12 months',
    },
  },
  {
    title: 'Samsung 55" 4K Smart TV',
    category: 'electronics',
    price: 620_000,
    district: 'Nyarugenge',
    sector: 'Rwagitaba',
    seed: 'tv-samsung',
    description:
      'Samsung 55 inch 4K UHD smart TV with built-in streaming apps, slim bezel and wall mount included. Slight scratch on the back panel, screen is flawless.',
    attributes: {
      brand: 'Samsung',
      model: 'UA55BU8000',
      condition: 'Used',
      warranty: '6 months store warranty',
    },
  },
  {
    title: '5-seater fabric sofa set',
    category: 'furniture',
    price: 480_000,
    district: 'Gasabo',
    sector: 'Remera',
    seed: 'sofa-set',
    description:
      'Elegant 3+2 fabric sofa set in navy blue, solid wood frame, high density foam and removable covers. Manufactured locally, available for immediate delivery in Kigali.',
    attributes: {
      material: 'Fabric / solid wood',
      dimensions: '240 x 90 x 85 cm',
      condition: 'New',
      color: 'Navy blue',
    },
  },
  {
    title: 'Executive office desk with storage',
    category: 'furniture',
    price: 350_000,
    district: 'Kicukiro',
    sector: 'Kanombe',
    seed: 'office-desk',
    description:
      'Spacious executive desk in walnut finish with three drawer pedestals and cable management. Perfect for a home office or company reception.',
    attributes: {
      material: 'MDF / walnut veneer',
      dimensions: '160 x 80 x 75 cm',
      condition: 'New',
      color: 'Walnut',
    },
  },
];

function placeholder(seed: string): string {
  return `/api/placeholder/${seed}.svg`;
}

async function main() {
  console.log('Seeding Quick Move Rwanda…');

  // ── Permissions & roles ────────────────────────────────────────────────
  for (const permission of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: permission.key },
      update: { description: permission.description },
      create: permission,
    });
  }

  for (const [roleName, keys] of Object.entries(ROLE_PERMISSIONS)) {
    const role = await prisma.role.upsert({
      where: { name: roleName },
      update: {},
      create: { name: roleName, description: `${roleName} role` },
    });

    const permissions = await prisma.permission.findMany({
      where: { key: { in: keys } },
      select: { id: true },
    });

    for (const permission of permissions) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
  }
  console.log(
    `  ✓ ${PERMISSIONS.length} permissions, ${Object.keys(ROLE_PERMISSIONS).length} roles`,
  );

  // ── Categories ─────────────────────────────────────────────────────────
  for (const category of CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        icon: category.icon,
        sortOrder: category.sortOrder,
        attributeDefs: category.attributeDefs as Prisma.InputJsonValue,
      },
      create: {
        name: category.name,
        slug: category.slug,
        description: category.description,
        icon: category.icon,
        sortOrder: category.sortOrder,
        attributeDefs: category.attributeDefs as Prisma.InputJsonValue,
      },
    });
  }
  console.log(`  ✓ ${CATEGORIES.length} categories with dynamic attribute definitions`);

  // ── Locations ──────────────────────────────────────────────────────────
  for (const [provinceName, districts] of Object.entries(PROVINCES)) {
    const province = await prisma.location.upsert({
      where: { id: `loc-${slug(provinceName)}` },
      update: {},
      create: {
        id: `loc-${slug(provinceName)}`,
        type: 'PROVINCE',
        name: provinceName,
        code: slug(provinceName),
      },
    });
    for (const district of districts) {
      const id = `loc-${slug(district)}`;
      await prisma.location.upsert({
        where: { id },
        update: {},
        create: {
          id,
          type: 'DISTRICT',
          name: district,
          code: slug(district),
          parentId: province.id,
        },
      });
    }
  }
  const districtCount = Object.values(PROVINCES).reduce((sum, list) => sum + list.length, 0);
  console.log(`  ✓ ${Object.keys(PROVINCES).length} provinces, ${districtCount} districts`);

  // ── Settings ───────────────────────────────────────────────────────────
  for (const setting of SETTINGS) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: { value: setting.value, group: setting.group },
      create: setting,
    });
  }
  console.log(`  ✓ ${SETTINGS.length} application settings`);

  // ── Accounts ───────────────────────────────────────────────────────────
  const accounts: Array<{ email: string; password: string; name: string; role: UserRole }> = [
    {
      email: process.env.SEED_SUPER_ADMIN_EMAIL || 'superadmin@quickmoverwanda.rw',
      password: process.env.SEED_SUPER_ADMIN_PASSWORD || 'ChangeMe123!',
      name: 'Super Administrator',
      role: 'SUPER_ADMIN',
    },
    {
      email: process.env.SEED_ADMIN_EMAIL || 'admin@quickmoverwanda.rw',
      password: process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!',
      name: 'Administrator',
      role: 'ADMIN',
    },
  ];

  for (const account of accounts) {
    const passwordHash = await bcrypt.hash(account.password, 12);
    const accountSelect = {
      id: true,
      email: true,
      passwordHash: true,
      role: true,
      status: true,
    } as const;
    const existing = await prisma.user.findUnique({
      where: { email: account.email },
      select: accountSelect,
    });
    const legacyAccounts = existing
      ? []
      : await prisma.user.findMany({
          where: { name: account.name, role: account.role },
          select: accountSelect,
          take: 2,
        });

    if (legacyAccounts.length > 1) {
      throw new Error(
        `Multiple existing ${account.role} seed accounts found; refusing to change account identity.`,
      );
    }

    const existingAccount = existing ?? legacyAccounts[0];
    if (existingAccount) {
      const passwordChanged =
        account.role === 'ADMIN' &&
        !(await bcrypt.compare(account.password, existingAccount.passwordHash));
      const identityChanged =
        existingAccount.email !== account.email ||
        existingAccount.status !== 'ACTIVE' ||
        existingAccount.role !== account.role;

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: existingAccount.id },
          data: {
            email: account.email,
            ...(passwordChanged && { passwordHash }),
            name: account.name,
            role: account.role,
            status: 'ACTIVE',
            emailVerified: true,
          },
        });
        if (identityChanged || passwordChanged) {
          await tx.refreshToken.updateMany({
            where: { userId: existingAccount.id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      });
    } else {
      await prisma.user.create({
        data: {
          email: account.email,
          passwordHash,
          name: account.name,
          role: account.role,
          status: 'ACTIVE',
          emailVerified: true,
        },
      });
    }
  }
  console.log(`  ✓ ${accounts.length} staff accounts`);

  // ── Demo listings (skipped with SEED_DEMO_PRODUCTS=false) ──────────────
  if (process.env.SEED_DEMO_PRODUCTS !== 'false') {
    const categories = await prisma.category.findMany({ select: { id: true, slug: true } });
    const bySlug = new Map(categories.map((c) => [c.slug, c.id]));
    let created = 0;

    for (const demo of DEMO_PRODUCTS) {
      const categoryId = bySlug.get(demo.category);
      if (!categoryId) continue;

      const slugValue = slug(demo.title);
      const existing = await prisma.product.findUnique({ where: { slug: slugValue } });
      if (existing) continue;

      await prisma.product.create({
        data: {
          title: demo.title,
          slug: slugValue,
          description: demo.description,
          price: new Prisma.Decimal(demo.price.toFixed(2)),
          currency: 'RWF',
          categoryId,
          status: 'ACTIVE',
          featured: Boolean(demo.featured),
          featuredAt: demo.featured ? new Date() : null,
          publishedAt: new Date(),
          expiresAt: new Date(Date.now() + 90 * 86_400_000),
          views: Math.floor(Math.random() * 400) + 20,
          province:
            Object.keys(PROVINCES).find((p) => PROVINCES[p].includes(demo.district)) ?? null,
          district: demo.district,
          sector: demo.sector,
          contactName: 'Quick Move Rwanda',
          contactPhone: '+250 788 000 000',
          contactEmail: 'info@quickmoverwanda.rw',
          images: {
            create: [0, 1, 2].map((index) => ({
              url: placeholder(`${demo.seed}-${index}`),
              alt: `${demo.title} — photo ${index + 1}`,
              sortOrder: index,
            })),
          },
          attributes: {
            create: Object.entries(demo.attributes).map(([key, value]) => ({
              key,
              value,
              label: key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
            })),
          },
        },
      });
      created += 1;
    }
    console.log(`  ✓ ${created} demo listings`);
  }

  console.log('Seed complete.');
}

function slug(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
