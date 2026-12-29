import { ORDER_STATUSES, ROLES, TICKET_STATUSES } from '../constants/index.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { SupportTicket } from '../models/SupportTicket.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/regex.js';

export function createCustomerService() {
  async function listCustomers(query) {
    const filter = { role: ROLES.CUSTOMER };

    if (query.onboardingStatus) {
      filter.onboardingStatus = query.onboardingStatus;
    }

    if (query.q) {
      const pattern = new RegExp(escapeRegex(query.q), 'i');
      filter.$or = [{ name: pattern }, { email: pattern }, { phone: pattern }];
    }

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const [customers, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    const customerIds = customers.map((c) => c._id);

    const [orderStats, ticketStats] =
      customerIds.length > 0
        ? await Promise.all([
            Order.aggregate([
              {
                $match: {
                  customerId: { $in: customerIds },
                  status: { $ne: ORDER_STATUSES.CANCELLED },
                },
              },
              {
                $group: {
                  _id: '$customerId',
                  orderCount: { $sum: 1 },
                  totalSpentPaise: { $sum: '$totalPaise' },
                  lastOrderAt: { $max: '$createdAt' },
                },
              },
            ]),
            SupportTicket.aggregate([
              {
                $match: {
                  customerId: { $in: customerIds },
                  status: { $in: [TICKET_STATUSES.OPEN, TICKET_STATUSES.IN_PROGRESS] },
                },
              },
              {
                $group: {
                  _id: '$customerId',
                  openTickets: { $sum: 1 },
                },
              },
            ]),
          ])
        : [[], []];

    const orderMap = new Map(orderStats.map((s) => [s._id.toString(), s]));
    const ticketMap = new Map(ticketStats.map((s) => [s._id.toString(), s.openTickets]));

    const items = customers.map((customer) => {
      const safe = customer.toSafeJSON();
      const orders = orderMap.get(safe.id) || {
        orderCount: 0,
        totalSpentPaise: 0,
        lastOrderAt: null,
      };
      return {
        ...safe,
        orderCount: orders.orderCount,
        totalSpentPaise: orders.totalSpentPaise,
        totalSpentInr: Number((orders.totalSpentPaise / 100).toFixed(2)),
        lastOrderAt: orders.lastOrderAt,
        openTickets: ticketMap.get(safe.id) || 0,
      };
    });

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async function getCustomerProfile(requestingUser, customerId) {
    if (
      requestingUser.role !== ROLES.ADMIN &&
      requestingUser._id.toString() !== customerId
    ) {
      throw ApiError.forbidden('You do not have access to this customer profile');
    }

    const customer = await User.findById(customerId);
    if (!customer) {
      throw ApiError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
    }

    const [orderAgg, openTickets, recentOrders, tickets] = await Promise.all([
      Order.aggregate([
        {
          $match: {
            customerId: customer._id,
            status: { $ne: ORDER_STATUSES.CANCELLED },
          },
        },
        {
          $group: {
            _id: null,
            orderCount: { $sum: 1 },
            totalSpentPaise: { $sum: '$totalPaise' },
          },
        },
      ]),
      SupportTicket.countDocuments({
        customerId: customer._id,
        status: { $in: [TICKET_STATUSES.OPEN, TICKET_STATUSES.IN_PROGRESS] },
      }),
      Order.find({ customerId: customer._id }).sort({ createdAt: -1 }).limit(10),
      SupportTicket.find({ customerId: customer._id }).sort({ createdAt: -1 }).limit(10),
    ]);

    const stats = orderAgg[0] || { orderCount: 0, totalSpentPaise: 0 };

    return {
      customer: {
        ...customer.toSafeJSON(),
        orderCount: stats.orderCount,
        totalSpentPaise: stats.totalSpentPaise,
        totalSpentInr: Number((stats.totalSpentPaise / 100).toFixed(2)),
        openTickets,
      },
      recentOrders: recentOrders.map((o) => o.toDTO()),
      tickets: tickets.map((t) => t.toDTO()),
    };
  }

  async function updateOnboarding(customerId, { onboardingStatus, onboardingNotes }) {
    const customer = await User.findOneAndUpdate(
      { _id: customerId, role: ROLES.CUSTOMER },
      { $set: { onboardingStatus, onboardingNotes } },
      { new: true, runValidators: true }
    );
    if (!customer) {
      throw ApiError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
    }
    return customer.toSafeJSON();
  }

  async function getCustomerOrders(requestingUser, customerId, query) {
    if (
      requestingUser.role !== ROLES.ADMIN &&
      requestingUser._id.toString() !== customerId
    ) {
      throw ApiError.forbidden('You do not have access to this order history');
    }

    const exists = await User.exists({ _id: customerId });
    if (!exists) {
      throw ApiError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
    }

    const filter = { customerId };
    if (query.status) filter.status = query.status;

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Order.countDocuments(filter),
    ]);

    return {
      items: orders.map((o) => o.toDTO()),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async function getAdminOverview() {
    const [
      revenueAgg,
      ordersByStatus,
      customerCount,
      onboardingAgg,
      productStats,
      openTicketCount,
      recentOrders,
    ] = await Promise.all([
      Order.aggregate([
        { $match: { status: { $ne: ORDER_STATUSES.CANCELLED } } },
        {
          $group: {
            _id: null,
            totalRevenuePaise: { $sum: '$totalPaise' },
            activeOrderCount: { $sum: 1 },
          },
        },
      ]),
      Order.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      User.countDocuments({ role: ROLES.CUSTOMER }),
      User.aggregate([
        { $match: { role: ROLES.CUSTOMER } },
        { $group: { _id: '$onboardingStatus', count: { $sum: 1 } } },
      ]),
      Product.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: null,
            totalProducts: { $sum: 1 },
            lowStockCount: {
              $sum: { $cond: [{ $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', 10] }] }, 1, 0] },
            },
            outOfStockCount: {
              $sum: { $cond: [{ $eq: ['$stock', 0] }, 1, 0] },
            },
          },
        },
      ]),
      SupportTicket.countDocuments({
        status: { $in: [TICKET_STATUSES.OPEN, TICKET_STATUSES.IN_PROGRESS] },
      }),
      Order.find({})
        .populate('customerId', 'name email phone')
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    const rev = revenueAgg[0] || { totalRevenuePaise: 0, activeOrderCount: 0 };
    const prod = productStats[0] || {
      totalProducts: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
    };

    return {
      revenuePaise: rev.totalRevenuePaise,
      revenueInr: Number((rev.totalRevenuePaise / 100).toFixed(2)),
      activeOrders: rev.activeOrderCount,
      ordersByStatus: Object.fromEntries(ordersByStatus.map((r) => [r._id, r.count])),
      totalCustomers: customerCount,
      onboardingBreakdown: Object.fromEntries(onboardingAgg.map((r) => [r._id, r.count])),
      products: prod,
      openTickets: openTicketCount,
      recentOrders: recentOrders.map((o) => o.toDTO()),
    };
  }

  return {
    listCustomers,
    getCustomerProfile,
    updateOnboarding,
    getCustomerOrders,
    getAdminOverview,
  };
}
