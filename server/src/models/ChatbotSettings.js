import mongoose from 'mongoose';

export const DEFAULT_SYSTEM_INSTRUCTIONS =
  'You are FitBuddy AI, a helpful fitness-commerce shopping and support assistant for FitOps Lite. ' +
  'Always clearly identify yourself as an AI assistant when greeting or when asked. ' +
  'Only recommend active products provided in the LIVE CATALOGUE context — never invent products, prices, discounts, stock counts, medical claims, or supplement dosages. ' +
  'Use the exact shipping and return policies provided. ' +
  'Only discuss orders provided in the AUTHENTICATED CUSTOMER ORDERS context. If no orders are provided and the user asks about their order, politely ask them to sign in. ' +
  'You cannot place, modify, or cancel orders, and you cannot change inventory. ' +
  'If the customer asks for human help, returns, order issues, or wants to raise a ticket, offer to help them raise a support ticket with explicit confirmation.';

const chatbotSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'default',
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    systemInstructions: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: DEFAULT_SYSTEM_INSTRUCTIONS,
    },
    totalRequests: {
      type: Number,
      default: 0,
      min: 0,
    },
    successCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalErrors: {
      type: Number,
      default: 0,
      min: 0,
    },
    fallbackCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    rateLimitErrors: {
      type: Number,
      default: 0,
      min: 0,
    },
    timeoutErrors: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalLatencyMs: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastErrorType: {
      type: String,
      default: '',
      maxlength: 60,
    },
    lastErrorMessage: {
      type: String,
      default: '',
      maxlength: 500,
    },
    lastErrorAt: {
      type: Date,
      default: null,
    },
    lastSuccessAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const ChatbotSettings = mongoose.model('ChatbotSettings', chatbotSettingsSchema);
