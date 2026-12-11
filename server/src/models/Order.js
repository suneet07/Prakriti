// server/src/models/Order.js
// -----------------------------------------------------------------------------
// One placed order. Prices are copied in at the moment of ordering (so later
// price changes never alter old orders).
//
// orderNumber  public id the customer sees, e.g. PRK-7K3D9Q
// accessKey    random secret in the confirmation link (/order/PRK-...?k=...)
//              so a guest can reopen their order without an account
// status       placed -> confirmed -> shipped -> delivered (or cancelled)
// payment      cod | razorpay, with status pending | paid | failed
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true },
    name: { type: String, required: true },
    img: String,
    price: { type: Number, required: true }, // ₹ each, GST inclusive
    qty: { type: Number, required: true, min: 1 },
    personalization: {
      names: String,
      message: String,
    },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  { status: String, note: String, at: { type: Date, default: Date.now } },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    accessKey: { type: String, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },

    contact: {
      name: { type: String, required: true },
      email: { type: String, required: true, lowercase: true, index: true },
      phone: { type: String, required: true, index: true },
    },
    address: {
      line1: { type: String, required: true },
      line2: String,
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
    },
    note: String,

    items: { type: [itemSchema], required: true },
    subtotal: { type: Number, required: true },
    shipping: { type: Number, required: true },
    total: { type: Number, required: true },
    gst: { type: Number, required: true }, // GST contained in the total

    payment: {
      method: { type: String, enum: ['cod', 'razorpay'], required: true },
      status: { type: String, enum: ['pending', 'paid', 'failed'], default: 'pending' },
      razorpayOrderId: String,
      razorpayPaymentId: String,
    },

    status: {
      type: String,
      enum: ['awaiting_payment', 'placed', 'confirmed', 'shipped', 'delivered', 'cancelled'],
      default: 'placed',
    },
    history: [eventSchema],
  },
  { timestamps: true }
);

/** What the customer is allowed to see (no internal ids or keys). */
orderSchema.methods.toPublic = function toPublic() {
  return {
    orderNumber: this.orderNumber,
    status: this.status,
    createdAt: this.createdAt,
    contact: this.contact,
    address: this.address,
    note: this.note,
    items: this.items,
    subtotal: this.subtotal,
    shipping: this.shipping,
    total: this.total,
    gst: this.gst,
    payment: { method: this.payment.method, status: this.payment.status },
    history: this.history,
  };
};

export const Order = mongoose.model('Order', orderSchema);
