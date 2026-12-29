import crypto from 'node:crypto';
import { ROLES, TICKET_STATUSES } from '../constants/index.js';
import { Order } from '../models/Order.js';
import { SupportTicket } from '../models/SupportTicket.js';
import { ApiError } from '../utils/ApiError.js';

function generateTicketNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `TK-${datePart}-${rand}`;
}

export function createTicketService() {
  async function createTicket(user, { subject, category, priority, orderId, message }) {
    if (orderId) {
      const order = await Order.findById(orderId).select('customerId');
      if (!order) {
        throw ApiError.notFound('Referenced order not found', 'ORDER_NOT_FOUND');
      }
      if (
        user.role !== ROLES.ADMIN &&
        order.customerId.toString() !== user._id.toString()
      ) {
        throw ApiError.forbidden('You cannot link a ticket to another customer order');
      }
    }

    const ticket = await SupportTicket.create({
      ticketNumber: generateTicketNumber(),
      customerId: user._id,
      orderId: orderId || null,
      subject,
      category,
      priority,
      status: TICKET_STATUSES.OPEN,
      messages: [
        {
          authorId: user._id,
          authorName: user.name,
          role: user.role,
          body: message,
          at: new Date(),
        },
      ],
    });

    await ticket.populate('customerId', 'name email');
    return ticket.toDTO();
  }

  async function listTickets(user, query) {
    const filter = {};
    if (user.role !== ROLES.ADMIN) {
      filter.customerId = user._id;
    }
    if (query.status) filter.status = query.status;
    if (query.priority) filter.priority = query.priority;
    if (query.category) filter.category = query.category;

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const [tickets, total] = await Promise.all([
      SupportTicket.find(filter)
        .populate('customerId', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      SupportTicket.countDocuments(filter),
    ]);

    return {
      items: tickets.map((t) => t.toDTO()),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async function getTicketById(user, ticketId) {
    const ticket = await SupportTicket.findById(ticketId).populate(
      'customerId',
      'name email'
    );
    if (!ticket) {
      throw ApiError.notFound('Support ticket not found', 'TICKET_NOT_FOUND');
    }
    const ownerId = ticket.customerId?._id
      ? ticket.customerId._id.toString()
      : ticket.customerId.toString();

    if (user.role !== ROLES.ADMIN && ownerId !== user._id.toString()) {
      throw ApiError.forbidden('You do not have access to this ticket');
    }
    return ticket.toDTO();
  }

  async function addMessage(user, ticketId, { body }) {
    const ticket = await SupportTicket.findById(ticketId);
    if (!ticket) {
      throw ApiError.notFound('Support ticket not found', 'TICKET_NOT_FOUND');
    }
    if (
      user.role !== ROLES.ADMIN &&
      ticket.customerId.toString() !== user._id.toString()
    ) {
      throw ApiError.forbidden('You do not have access to this ticket');
    }

    ticket.messages.push({
      authorId: user._id,
      authorName: user.name,
      role: user.role,
      body,
      at: new Date(),
    });
    if (user.role === ROLES.ADMIN && ticket.status === TICKET_STATUSES.OPEN) {
      ticket.status = TICKET_STATUSES.IN_PROGRESS;
    }
    await ticket.save();
    await ticket.populate('customerId', 'name email');
    return ticket.toDTO();
  }

  async function updateTicket(ticketId, updates) {
    const ticket = await SupportTicket.findByIdAndUpdate(
      ticketId,
      { $set: updates },
      { new: true, runValidators: true }
    ).populate('customerId', 'name email');

    if (!ticket) {
      throw ApiError.notFound('Support ticket not found', 'TICKET_NOT_FOUND');
    }
    return ticket.toDTO();
  }

  return {
    createTicket,
    listTickets,
    getTicketById,
    addMessage,
    updateTicket,
  };
}
