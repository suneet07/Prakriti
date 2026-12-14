// server/src/models/Order.js
// -----------------------------------------------------------------------------
// One placed order. Prices are copied in at the moment of ordering (so later
// price changes never alter old orders).
//
// orderNumber  public id the customer sees, e.g. PRK-7K3D9Q
// accessKey    random secret in the confirmation link (/order/PRK-...?k=...)
//              so a guest can reopen their order without an account
// status       placed -> confirmed -> packed -> shipped -> delivered
//              (or cancelled / returned). awaiting_payment = Razorpay not paid yet.
// payment      cod | razorpay, with status pending | paid | failed |
//              refunded | partially_refunded (refunds made from the admin panel)
// shipment     Shiprocket details (ids, AWB, courier, label, tracking events)
// adminNotes   internal notes from staff (never shown to the customer)
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true },
    name: { type: String, required: true },
    img: String,
    price: { type: Number, required: true }, // ₹ each, GST inclusive
    qty: { type: Number, required: true, min: 1 },
    gstRate: Number, // GST slab in % at the time of the order (for invoices)
    // How many pieces were really taken off the product's stock for this line
    // (see deductStock in services/catalog.js). Put back exactly this on cancel.
    stockTaken: Number,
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

/* One refund made from the admin panel (Razorpay). */
const refundSchema = new mongoose.Schema(
  {
    refundId: String,         // rfnd_... from Razorpay
    amount: Number,           // ₹
    status: String,           // pending | processed | failed (Razorpay's word)
    reason: String,
    by: String,               // staff name
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

/* Shiprocket shipment for this order (filled step by step from the panel). */
const shipmentSchema = new mongoose.Schema(
  {
    provider: { type: String, default: 'shiprocket' },
    mock: Boolean,            // true = created in mock mode (no real courier)
    srOrderId: Number,        // Shiprocket order id
    shipmentId: Number,       // Shiprocket shipment id
    awb: String,              // tracking number
    courierId: Number,
    courierName: String,
    package: { weight: Number, length: Number, breadth: Number, height: Number },
    pickupScheduledAt: Date,
    labelUrl: String,
    manifestUrl: String,
    trackUrl: String,
    lastStatus: String,       // latest courier status text
    events: [{ _id: false, at: Date, status: String, location: String }],
    cancelledAt: Date,
  },
  { _id: false }
);

/* Internal staff note. */
const noteSchema = new mongoose.Schema(
  { text: String, by: String, at: { type: Date, default: Date.now } },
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
    gst: { type: Number, required: true }, // GST contained in (inclusive) or added to (exclusive) the total
    discount: { type: Number, default: 0 },          // coupon discount, ₹
    codFee: { type: Number, default: 0 },            // Cash on Delivery extra charge, ₹
    taxMode: { type: String, default: 'inclusive' }, // inclusive | exclusive | none (as when the order was placed)
    coupon: { code: String, type: { type: String }, value: Number },
    shippingMethod: { type: String, default: 'standard' }, // standard | express

    payment: {
      method: { type: String, enum: ['cod', 'razorpay'], required: true },
      status: { type: String, enum: ['pending', 'paid', 'failed', 'refunded', 'partially_refunded'], default: 'pending' },
      razorpayOrderId: String,
      razorpayPaymentId: String,
      paidAt: Date,
      refunds: [refundSchema],
      refundedAmount: { type: Number, default: 0 },
    },

    shipment: shipmentSchema,
    adminNotes: [noteSchema],
    stockDeducted: { type: Boolean, default: false }, // stock taken off for this order (put back on cancel)

    status: {
      type: String,
      enum: ['awaiting_payment', 'placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled', 'returned'],
      index: true,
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
    // Internal stock bookkeeping (stockTaken) is not for the customer.
    items: this.items.map((it) => { const o = it.toObject ? it.toObject() : { ...it }; delete o.stockTaken; return o; }),
    subtotal: this.subtotal,
    shipping: this.shipping,
    total: this.total,
    gst: this.gst,
    discount: this.discount || 0,
    codFee: this.codFee || 0,
    taxMode: this.taxMode || 'inclusive',
    coupon: this.coupon?.code ? { code: this.coupon.code } : null,
    shippingMethod: this.shippingMethod || 'standard',
    payment: { method: this.payment.method, status: this.payment.status },
    history: this.history,
    // Tracking the customer may see (no internal ids).
    tracking: this.shipment?.awb
      ? { awb: this.shipment.awb, courier: this.shipment.courierName, url: this.shipment.trackUrl || '', status: this.shipment.lastStatus || '' }
      : null,
  };
};

orderSchema.index({ createdAt: -1 });

export const Order = mongoose.model('Order', orderSchema);
