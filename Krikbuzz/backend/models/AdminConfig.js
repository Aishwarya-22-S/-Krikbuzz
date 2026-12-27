import mongoose from 'mongoose';

const adminConfigSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'admin' },
    passwordHash: { type: String, required: true },
    salt: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

export const AdminConfig =
  mongoose.models.AdminConfig || mongoose.model('AdminConfig', adminConfigSchema);
