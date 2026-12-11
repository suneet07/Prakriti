// server/src/models/User.js
// -----------------------------------------------------------------------------
// A customer account. Supports both Google sign-in (googleId) and email +
// password accounts (passwordHash).
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    googleId: { type: String, unique: true, sparse: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    emailVerified: { type: Boolean, default: false },
    name: { type: String, trim: true },
    phone: { type: String, trim: true },
    passwordHash: { type: String, select: false },
    picture: { type: String },       // Google profile photo URL
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    lastLoginAt: { type: Date },
  },
  { timestamps: true } // adds createdAt / updatedAt
);

/* What the browser is allowed to see about the signed-in user. */
userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    email: this.email,
    name: this.name,
    phone: this.phone,
    picture: this.picture,
    role: this.role,
  };
};

export const User = mongoose.model('User', userSchema);
