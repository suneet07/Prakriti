// server/src/models/Category.js
// -----------------------------------------------------------------------------
// A shop category ("Anniversary Gifts"). Seeded from src/data/products.js on
// first start, then managed from the admin panel (Catalog > Categories).
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';
import { seoSchema } from './content.js';

const categorySchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    active: { type: Boolean, default: true },  // hidden from the shop when false
    sortOrder: { type: Number, default: 0 },   // lower = earlier in menus
    image: { type: String, default: '' },      // optional banner / tile image
    seo: { type: seoSchema, default: () => ({}) },
  },
  { timestamps: true }
);

export const Category = mongoose.model('Category', categorySchema);
