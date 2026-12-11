// server/src/models/Message.js
// -----------------------------------------------------------------------------
// A message from the Contact page.
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true },
    phone: String,
    topic: String,     // Order, Product, Corporate, Other
    orderNumber: String,
    message: { type: String, required: true },
    handled: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Message = mongoose.model('Message', messageSchema);
