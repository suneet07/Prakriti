// server/src/models/Review.js
// -----------------------------------------------------------------------------
// A product review written by a signed-in customer. One review per customer
// per product (writing again updates it).
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    product: { type: String, required: true, index: true }, // product slug
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true }, // shown as "Meera S."
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, required: true },
    body: String,
    verified: { type: Boolean, default: false }, // bought it (has an order with this product)
    hidden: { type: Boolean, default: false },   // hidden by staff (admin panel > Reviews)
  },
  { timestamps: true }
);
reviewSchema.index({ product: 1, user: 1 }, { unique: true });

reviewSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    product: this.product,
    name: this.name,
    rating: this.rating,
    title: this.title,
    body: this.body,
    verified: this.verified,
    createdAt: this.createdAt,
  };
};

export const Review = mongoose.model('Review', reviewSchema);
