import mongoose from 'mongoose';
import {
  ROLES,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../constants/index.js';

const ticketMessageSchema = new mongoose.Schema(
  {
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    authorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      required: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
    },
    at: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const supportTicketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 160,
    },
    category: {
      type: String,
      enum: Object.values(TICKET_CATEGORIES),
      default: TICKET_CATEGORIES.OTHER,
      index: true,
    },
    priority: {
      type: String,
      enum: Object.values(TICKET_PRIORITIES),
      default: TICKET_PRIORITIES.MEDIUM,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(TICKET_STATUSES),
      default: TICKET_STATUSES.OPEN,
      index: true,
    },
    messages: {
      type: [ticketMessageSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

supportTicketSchema.index({ customerId: 1, createdAt: -1 });
supportTicketSchema.index({ status: 1, priority: 1, createdAt: -1 });

supportTicketSchema.methods.toDTO = function toDTO() {
  const populatedCustomer =
    this.customerId && typeof this.customerId === 'object' && this.customerId.email
      ? {
          id: this.customerId._id.toString(),
          name: this.customerId.name,
          email: this.customerId.email,
        }
      : undefined;

  return {
    id: this._id.toString(),
    ticketNumber: this.ticketNumber,
    customerId: populatedCustomer ? populatedCustomer.id : this.customerId.toString(),
    ...(populatedCustomer ? { customer: populatedCustomer } : {}),
    orderId: this.orderId ? this.orderId.toString() : null,
    subject: this.subject,
    category: this.category,
    priority: this.priority,
    status: this.status,
    messages: this.messages.map((m) => ({
      authorId: m.authorId.toString(),
      authorName: m.authorName,
      role: m.role,
      body: m.body,
      at: m.at,
    })),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const SupportTicket = mongoose.model('SupportTicket', supportTicketSchema);
