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
    seoTitle: { type: String, default: '' },
    seoDescription: { type: String, default: '' },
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
    createdAt: this.createdAt,
  };
};

export const Product = mongoose.model('Product', productSchema);
