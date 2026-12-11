// server/src/models/Quote.js
// -----------------------------------------------------------------------------
// A "Request a corporate quote" enquiry (/corporate-orders).
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';

const quoteSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, unique: true }, // e.g. Q-4F8K2M
    name: { type: String, required: true },
    company: { type: String, required: true },
    email: { type: String, required: true, lowercase: true },
    phone: { type: String, required: true },
    purpose: String,     // Corporate gifting, festive hampers, welcome kits...
    quantity: Number,    // approx. number of units
    budget: String,      // per unit, free text / range
    neededBy: Date,
    city: String,
    message: String,
    status: { type: String, enum: ['new', 'contacted', 'quoted', 'won', 'lost'], default: 'new' },
  },
  { timestamps: true }
);

export const Quote = mongoose.model('Quote', quoteSchema);
