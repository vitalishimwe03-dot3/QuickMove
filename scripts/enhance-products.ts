/**
 * One-off migration: enhance existing product descriptions with the
 * customer-facing detail from prisma/seed.ts (DEMO_PRODUCTS).
 *
 * Matched by slug. Images are left untouched (they are already real Unsplash URLs).
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const ENHANCED: Array<{ slug: string; description: string }> = [
  {
    slug: 'modern-4-bedroom-villa-in-gasabo',
    description:
      'Spacious family villa in a quiet, secure neighbourhood of Kacyiru. Open-plan living and dining area, fully fitted kitchen, en-suite master bedroom, mature garden, borehole water, backup generator and a double garage. Walking distance to schools and supermarkets. <br/><br/><strong>Why this home:</strong> This 4-bedroom villa offers privacy, space and modern comforts in one of Kigali’s most sought-after residential areas. The open-plan layout is ideal for family living and entertaining, while the en-suite master bedroom and mature garden provide a peaceful retreat. With borehole water and a backup generator, you are covered through utility interruptions, and the double garage plus paved road access make daily life convenient. Perfect for professionals or growing families looking for a long-term home.',
  },
  {
    slug: '3-bedroom-house-for-rent-in-kimironko',
    description:
      'Well maintained 3-bedroom house available for rent in Kimironko. Tiled floors, fitted kitchen, spacious sitting room, water tank, prepaid electricity meter and a fenced compound with parking for two cars. <br/><br/><strong>Why this home:</strong> Ideal for a small family or professionals, this house combines comfort with convenience. Tiled floors throughout are easy to maintain, the fitted kitchen is ready for everyday cooking, and the fenced compound keeps vehicles secure. Prepaid electricity and a water tank keep running costs predictable and supply reliable. Located in Kimironko with quick access to the main road, shops and amenities.',
  },
  {
    slug: 'newly-built-2-bedroom-apartment-in-kicukiro',
    description:
      'Brand new apartment on the 3rd floor of a secure building with lift access. Two bedrooms, modern bathroom, balcony with city views, tiled throughout and 24/7 security. Ideal for professionals or a small family. <br/><br/><strong>Why this home:</strong> A move-in-ready apartment with everything a professional or small family needs. The balcony overlooks the city, the modern bathroom and tiled interiors feel fresh and easy to care for, and 24/7 security plus lift access bring peace of mind and convenience. Located in Kicukiro, close to the CBD, schools and transport links.',
  },
  {
    slug: 'serviced-apartment-for-sale-in-nyarugenge',
    description:
      'Serviced one-bedroom apartment in the heart of Kigali CBD. High rental demand, secure parking, standby generator and professional property management. Excellent investment opportunity. <br/><br/><strong>Why this home:</strong> Positioned in Nyarugenge at the centre of Kigali’s business district, this one-bedroom apartment is built for investors and owner-occupiers alike. Secure parking, a standby generator and professional property management remove the usual hassles of ownership, while strong rental demand supports steady income. Fully furnished and move-in ready, it suits a single professional or a couple wanting to live close to work.',
  },
  {
    slug: 'residential-land-500-sqm-in-kigali',
    description:
      'Flat, fully titled residential plot of 500 sqm in a rapidly developing area. Electricity and water lines at the boundary, 10 minutes to the main tarmac road, ideal for a family home or rental units. <br/><br/><strong>Why this plot:</strong> A titled 500 sqm residential plot in Kicukiro’s fast-growing Nyarugunga area. With electricity and water already at the boundary and the main tarmac road just ten minutes away, development can start without delay. The level terrain suits a family home or multiple rental units, and the clear title means secure, straightforward ownership. A strong choice for first-time builders and investors alike.',
  },
  {
    slug: 'commercial-land-along-rubavu-road-1200-sqm',
    description:
      'Prime commercial frontage of 1200 sqm on a busy highway. Suitable for a showroom, hotel or warehouse. Clear title, ready for immediate development. <br/><br/><strong>Why this plot:</strong> A 1200 sqm commercial plot on Rubavu road in a high-traffic location. The road frontage is ideal for businesses that rely on visibility — showrooms, hotels, warehouses or light industry. Clear title and utilities at the boundary let you break ground quickly, while the busy highway brings steady footfall and vehicle traffic. Rare commercial land in a growing part of Rubavu.',
  },
  {
    slug: 'warehouse-and-office-space-for-rent-musanze',
    description:
      '800 sqm warehouse with attached office block and staff quarters. Roller shutter access, three-phase electricity, secured yard with gatehouse. Perfect for distribution or light manufacturing. <br/><br/><strong>Why this space:</strong> A purpose-built industrial property in Musanze that combines warehousing with office accommodation. The 800 sqm floor area, roller shutter access and three-phase electricity support distribution or light manufacturing, while the attached office block and staff quarters keep operations on one secure, gated site. Strong road links in the north make it a practical base for regional logistics.',
  },
  {
    slug: 'ground-floor-shop-space-in-huye-town',
    description:
      'High visibility ground floor retail space on the main street of Huye. Large display windows, storeroom at the back and shared customer parking. Foot traffic all week. <br/><br/><strong>Why this space:</strong> A street-front retail unit in Huye town with the visibility shops depend on. Large display windows draw in passers-by, a rear storeroom keeps stock organised, and shared customer parking removes a common friction for shoppers. With steady foot traffic throughout the week, it suits retail, a café, or a service business wanting a central location.',
  },
  {
    slug: 'toyota-rav4-2018-foreign-used',
    description:
      'Clean foreign used Toyota RAV4 2018, 2.5L automatic, petrol, low mileage, original paint, service records available and recently fitted new tyres. Test drive welcome in Kigali. <br/><br/><strong>Why this car:</strong> A well cared-for Toyota RAV4 2.5L automatic that combines SUV practicality with low running costs. Low mileage, original paint and documented service history give confidence in the vehicle’s condition, and new tyres mean it is ready to drive away. Fuel-efficient petrol power suits Kigali’s roads, and the raised ride height handles both city and upcountry journeys comfortably. Test drives welcome in Kigali.',
  },
  {
    slug: 'toyota-hiace-2016-14-seater',
    description:
      'Well maintained 14-seater Toyota Hiace, ideal for a transport business. Diesel, manual gearbox, new tyres and clutch, valid inspection and all papers in order. <br/><br/><strong>Why this vehicle:</strong> A 14-seater Toyota Hiace built for transport operators. Diesel economy and a manual gearbox keep operating costs low, while new tyres and a fresh clutch mean it is road-ready. With valid inspection and all paperwork in order, it can go straight into service carrying passengers or small cargo across Rwanda and beyond.',
  },
  {
    slug: 'iphone-14-pro-256gb-sealed',
    description:
      'Brand new sealed iPhone 14 Pro, 256GB, deep purple, factory unlocked with one year warranty. Delivery available within Kigali. <br/><br/><strong>Why this phone:</strong> A brand new, factory-sealed iPhone 14 Pro with 256GB of storage in deep purple. Factory unlocked so it works on any Rwandan network, with a one-year warranty for peace of mind. The Pro camera system, bright display and all-day battery make it a capable daily device, and delivery is available within Kigali.',
  },
  {
    slug: 'samsung-55-4k-smart-tv',
    description:
      'Samsung 55 inch 4K UHD smart TV with built-in streaming apps, slim bezel and wall mount included. Slight scratch on the back panel, screen is flawless. <br/><br/><strong>Why this TV:</strong> A 55-inch Samsung 4K UHD smart TV with built-in streaming apps and a slim bezel that looks great in any living room. The screen is flawless and comes with a wall mount, ready to set up straight away. A small scratch on the back panel (not visible once mounted) is reflected in the price. Perfect for movie nights, sport and streaming at home.',
  },
  {
    slug: '5-seater-fabric-sofa-set',
    description:
      'Elegant 3+2 fabric sofa set in navy blue, solid wood frame, high density foam and removable covers. Manufactured locally, available for immediate delivery in Kigali. <br/><br/><strong>Why this set:</strong> A locally made navy blue fabric sofa set built for comfort and everyday life. The solid wood frame and high-density foam keep the seats supportive, while removable covers make cleaning simple. A 3+2 arrangement suits most living rooms, and immediate delivery is available across Kigali.',
  },
  {
    slug: 'executive-office-desk-with-storage',
    description:
      'Spacious executive desk in walnut finish with three drawer pedestals and cable management. Perfect for a home office or company reception. <br/><br/><strong>Why this desk:</strong> A spacious walnut-finish executive desk that gives a home office or company reception a professional look. Three drawer pedestals provide secure storage for documents and supplies, and built-in cable management keeps power and data leads tidy and out of sight. Sturdy MDF construction with a walnut veneer finish, ready for immediate use.',
  },
];

async function main() {
  console.log(`Enhancing ${ENHANCED.length} products…`);
  let updated = 0;
  let skipped = 0;

  for (const item of ENHANCED) {
    const existing = await prisma.product.findUnique({ where: { slug: item.slug } });
    if (!existing) {
      console.log(`  ⚠ skipped (not found): ${item.slug}`);
      skipped += 1;
      continue;
    }
    await prisma.product.update({
      where: { id: existing.id },
      data: { description: item.description },
    });
    console.log(`  ✓ updated: ${existing.title}`);
    updated += 1;
  }

  console.log(`\nDone. Updated ${updated}, skipped ${skipped}.`);
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());