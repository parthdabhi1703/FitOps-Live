import mongoose from 'mongoose';

const notificationLogSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      enum: ['order_created', 'order_status_updated', 'manual_test'],
      required: true,
      index: true,
    },
    channel: {
      type: String,
      enum: ['whatsapp'],
      default: 'whatsapp',
    },
    provider: {
      type: String,
      enum: ['mock', 'whatsapp_cloud'],
      required: true,
      index: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
      index: true,
    },
    recipientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    recipientPhone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    status: {
      type: String,
      enum: ['mock_sent', 'sent', 'delivered', 'read', 'failed'],
      required: true,
      index: true,
    },
    providerMessageId: {
      type: String,
      default: null,
      index: true,
    },
    errorMessage: {
      type: String,
      default: '',
      maxlength: 500,
    },
    messageBody: {
      type: String,
      required: true,
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
  }
);

notificationLogSchema.index({ createdAt: -1 });

notificationLogSchema.methods.toDTO = function toDTO() {
  return {
    id: this._id.toString(),
    eventType: this.eventType,
    channel: this.channel,
    provider: this.provider,
    orderId: this.orderId ? this.orderId.toString() : null,
    recipientUserId: this.recipientUserId ? this.recipientUserId.toString() : null,
    recipientPhone: this.recipientPhone,
    status: this.status,
    providerMessageId: this.providerMessageId,
    errorMessage: this.errorMessage,
    messageBody: this.messageBody,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const NotificationLog = mongoose.model('NotificationLog', notificationLogSchema);
