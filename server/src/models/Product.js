// server/src/models/Product.js
// -----------------------------------------------------------------------------
// A product in the catalogue. Same field names as src/data/products.js (the
// original static list), so the storefront components did not need to change.
// Seeded from that file on first start; after that the admin panel owns it.
//
// status       draft (being written) | active (on sale) | inactive (hidden)
// deletedAt    set = in the Recycle Bin (hidden everywhere, can be restored)
// price        selling price, ₹, GST inclusive
// originalPrice  MRP shown struck through (0 = none)
// gstRate      GST slab in % (for invoices)
// weight       kg, used as the default Shiprocket package weight
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';
import { seoSchema } from './content.js';

const productSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, sparse: true }, // numeric id from the old store (kept for FEATURED lists)
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    sku: { type: String, trim: true, default: '' },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, index: true }, // category slug
    occasion: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, default: 0, min: 0 },
    stock: { type: Number, default: 0, min: 0 },
    lowStockAt: { type: Number, default: 5, min: 0 }, // "low stock" warning threshold
    gstRate: { type: Number, default: 12 },
    weight: { type: Number, default: 0.5, min: 0 },
    badge: { type: String, default: '' },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
    shortDescription: { type: String, default: '' },
    description: { type: String, default: '' },
    features: { type: [String], default: [] },
    img: { type: String, default: '' },          // main photo URL
    gallery: { type: [String], default: [] },    // extra photos
    personalization: { type: [String], default: [] }, // 'names', 'message'
    tags: { type: [String], default: [] },
    featured: { type: Boolean, default: false },
    status: { type: String, enum: ['draft', 'active', 'inactive'], default: 'active', index: true },
    seoTitle: { type: String, default: '' },          // older field: seo.title wins when set
    seoDescription: { type: String, default: '' },    // older field: seo.description wins when set
    seo: { type: seoSchema, default: () => ({}) },    // full SEO block (src/lib/seo.js)
    imageAlt: { type: String, default: '' },          // alt text for the main photo

    // Product page extras (tabs on the product page)
    productType: { type: String, enum: ['sell', 'quotation'], default: 'sell', index: true }, // quotation = "Request a quote" instead of cart
    assemblyRequired: { type: Boolean, default: false },
    extraInfoTitle: { type: String, default: '' },
    extraInfo: { type: String, default: '' },
    warrantyMonths: { type: Number, default: 0, min: 0 },
    care: { type: String, default: '' },              // care & maintenance
    shippingInfo: { type: String, default: '' },      // shipping details for this product
    attributes: [{ _id: false, attribute: String, values: [String] }], // attribute slug -> value slugs
    specs: [{ _id: false, field: String, value: String, notes: String }],
    customOptions: [{ _id: false, category: String, choices: String, appliesTo: String }],
    faqs: [{ _id: false, q: String, a: String }],
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

/* What the storefront needs (same shape as the old static PRODUCTS entries). */
productSchema.methods.toStore = function toStore(categoryName = '') {
  return {
    id: this.id,
    slug: this.slug,
    sku: this.sku,
    name: this.name,
    category: this.category,
    categoryName,
    occasion: this.occasion,
    price: this.price,
    originalPrice: this.originalPrice,
    stock: this.stock,
    badge: this.badge,
    rating: this.rating,
    reviewCount: this.reviewCount,
    shortDescription: this.shortDescription,
    description: this.description,
    features: this.features,
    img: this.img,
    gallery: this.gallery,
    personalization: this.personalization,
    tags: this.tags,
    featured: this.featured,
    productType: this.productType || 'sell',
    assemblyRequired: !!this.assemblyRequired,
    imageAlt: this.imageAlt || '',
    gstRate: this.gstRate,
    extraInfoTitle: this.extraInfoTitle || '',
    extraInfo: this.extraInfo || '',
    warrantyMonths: this.warrantyMonths || 0,
    care: this.care || '',
    shippingInfo: this.shippingInfo || '',
    attributes: this.attributes || [],
    specs: this.specs || [],
    customOptions: this.customOptions || [],
    faqs: this.faqs || [],
    seo: this.seo ? { ...this.seo.toObject?.() ?? this.seo, title: this.seo.title || this.seoTitle, description: this.seo.description || this.seoDescription } : null,
    createdAt: this.createdAt,
  };
};

export const Product = mongoose.model('Product', productSchema);
