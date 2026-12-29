import { GoogleGenAI } from '@google/genai';
import { ChatbotSettings, DEFAULT_SYSTEM_INSTRUCTIONS } from '../models/ChatbotSettings.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { FLAT_SHIPPING_PAISE, FREE_SHIPPING_THRESHOLD_PAISE, GST_RATE } from './order.service.js';

function formatInr(paise) {
  return `₹${(paise / 100).toFixed(2)}`;
}

function getPolicySummary() {
  return [
    `Shipping: Free on orders of ${formatInr(FREE_SHIPPING_THRESHOLD_PAISE)} or more; flat ${formatInr(FLAT_SHIPPING_PAISE)} below that threshold.`,
    `Tax: ${Math.round(GST_RATE * 100)}% GST calculated authoritatively on the backend.`,
    'Cancellations & Returns: Pending, confirmed, or packed orders may be cancelled by the admin team with automatic stock restock. Unopened items can be requested for return review within 7 days of delivery via a Support Ticket.',
    'Support: Authenticated customers can raise a support ticket on the Support page (/store/tickets).',
  ].join('\n');
}

function detectTicketSuggestion(message, user) {
  const lower = message.toLowerCase();
  const wantsHelp = /\b(support|ticket|complaint|refund|return|broken|damaged|missing|issue|problem|agent|human|help me|contact)\b/.test(
    lower
  );
  if (!wantsHelp) return null;

  return {
    type: 'create_ticket',
    requiresConfirmation: true,
    requiresAuth: !user,
    subject: message.slice(0, 100),
    category: lower.includes('order') || lower.includes('track') || lower.includes('shipping')
      ? 'order'
      : lower.includes('return') || lower.includes('refund')
        ? 'billing'
        : 'other',
    message: `Created via FitBuddy AI request: "${message.slice(0, 400)}"`,
  };
}

function buildFallbackReply({ message, products, orders, user, reason }) {
  const lower = message.toLowerCase();
  const inStock = products.filter((p) => p.stock > 0);
  let reply = '';

  if (/\b(order|track|where is my|status|delivery)\b/.test(lower)) {
    if (!user) {
      reply =
        "I'm FitBuddy AI (fallback mode). To check your order status privately, please sign in to your account and ask me again — or visit My Orders.";
    } else if (orders.length === 0) {
      reply =
        "I'm FitBuddy AI (fallback mode). I checked your account and you haven't placed any orders yet. You can browse active products in the catalogue anytime.";
    } else {
      const lines = orders.map(
        (o) => `• ${o.orderNumber}: ${o.status} (${formatInr(o.totalPaise)})`
      );
      reply = `I'm FitBuddy AI (fallback mode). Here are your most recent orders:\n${lines.join('\n')}`;
    }
  } else if (/\b(cheap|lowest|budget|affordable)\b/.test(lower) && products.length > 0) {
    const cheapest = [...products].sort((a, b) => a.pricePaise - b.pricePaise).slice(0, 3);
    reply =
      "I'm FitBuddy AI (fallback mode). Here are our lowest-priced active products:\n" +
      cheapest
        .map((p) => `• ${p.name} (${p.category}) — ${formatInr(p.pricePaise)} | Stock: ${p.stock}`)
        .join('\n');
  } else if (/\b(ship|shipping|return|refund|gst|tax|policy|cancel)\b/.test(lower)) {
    reply = `I'm FitBuddy AI (fallback mode). Here are our configured store policies:\n${getPolicySummary()}`;
  } else if (/\b(protein|whey|bar)\b/.test(lower)) {
    const matches = products.filter((p) =>
      p.category.includes('protein') || p.name.toLowerCase().includes('protein')
    );
    if (matches.length > 0) {
      reply =
        "I'm FitBuddy AI (fallback mode). Here are our protein products with live stock:\n" +
        matches
          .map((p) => `• ${p.name} — ${formatInr(p.pricePaise)} (${p.stock > 0 ? `${p.stock} in stock` : 'out of stock'})`)
          .join('\n');
    } else {
      reply = "I'm FitBuddy AI (fallback mode). I couldn't find active protein products in the catalogue right now.";
    }
  } else if (/\b(supplement|creatine|pre-workout|preworkout)\b/.test(lower)) {
    const matches = products.filter((p) => p.category.includes('supplement'));
    reply =
      matches.length > 0
        ? "I'm FitBuddy AI (fallback mode). Available supplements:\n" +
          matches
            .map((p) => `• ${p.name} — ${formatInr(p.pricePaise)} (${p.stock > 0 ? `${p.stock} in stock` : 'out of stock'})`)
            .join('\n')
        : "I'm FitBuddy AI (fallback mode). No active supplements are listed right now.";
  } else if (/\b(support|ticket|contact|help|human|agent)\b/.test(lower)) {
    reply =
      "I'm FitBuddy AI (fallback mode). I can help you start a support ticket — click the confirmation button below to review and submit it to our team.";
  } else if (/\b(recommend|product|available|stock|shaker|band|mat|wellness)\b/.test(lower)) {
    // Check keyword match first
    const matched = products.filter((p) => {
      const hay = `${p.name} ${p.category} ${p.sku}`.toLowerCase();
      return lower
        .split(/\W+/)
        .filter((w) => w.length >= 4)
        .some((w) => hay.includes(w));
    });
    const list = (matched.length > 0 ? matched : inStock).slice(0, 4);
    reply =
      list.length > 0
        ? "I'm FitBuddy AI (fallback mode). Here are matching active products with live availability:\n" +
          list
            .map((p) => `• ${p.name} (${p.category}) — ${formatInr(p.pricePaise)} | ${p.stock > 0 ? `${p.stock} in stock` : 'out of stock'}`)
            .join('\n')
        : "I'm FitBuddy AI (fallback mode). There are no matching active products available right now.";
  } else {
    reply =
      "I'm FitBuddy AI (fallback mode). Live AI responses are currently unavailable, so I'm answering from the live store catalogue. You can ask me about protein products, stock availability, lowest prices, shipping/returns, your orders (when signed in), or raising a support ticket.";
  }

  if (reason === 'missing_key') {
    reply += '\n\n(Note: Live Gemini AI is not configured on this server yet.)';
  } else if (reason === 'quota_exceeded') {
    reply += '\n\n(Note: Live Gemini AI quota limit reached — showing catalogue lookup fallback.)';
  } else if (reason === 'api_error') {
    reply += '\n\n(Note: Live Gemini AI is temporarily unavailable — showing catalogue lookup fallback.)';
  }

  return reply;
}

export function createChatbotService(env, { geminiClient = null } = {}) {
  let cachedClient = geminiClient;

  function getClient() {
    if (cachedClient) return cachedClient;
    if (!env.GEMINI_API_KEY) return null;
    cachedClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    return cachedClient;
  }

  async function ensureSettings() {
    const settings = await ChatbotSettings.findOneAndUpdate(
      { key: 'default' },
      { $setOnInsert: { key: 'default', enabled: true, systemInstructions: DEFAULT_SYSTEM_INSTRUCTIONS } },
      { upsert: true, new: true }
    );
    return settings;
  }

  // Controlled read-only catalogue fetcher (never exposes inactive items or arbitrary collections)
  async function loadCatalogueContext() {
    const docs = await Product.find({ isActive: true })
      .select('sku name category pricePaise stock description')
      .sort({ stock: -1, createdAt: -1 })
      .limit(40)
      .lean();
    return docs.map((p) => ({
      sku: p.sku,
      name: p.name,
      category: p.category,
      pricePaise: p.pricePaise,
      priceInr: formatInr(p.pricePaise),
      stock: p.stock,
      description: String(p.description || '').slice(0, 140),
    }));
  }

  // Controlled read-only order fetcher strictly scoped to the authenticated customer
  async function loadCustomerOrdersContext(user) {
    if (!user) return [];
    const docs = await Order.find({ customerId: user._id })
      .select('orderNumber status totalPaise items createdAt')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();
    return docs.map((o) => ({
      orderNumber: o.orderNumber,
      status: o.status,
      totalPaise: o.totalPaise,
      totalInr: formatInr(o.totalPaise),
      itemSummary: o.items.map((i) => `${i.name} x${i.qty}`).join(', '),
      placedAt: new Date(o.createdAt).toISOString().slice(0, 10),
    }));
  }

  const LANGUAGE_NAMES = Object.freeze({
  en: 'English',
  hi: 'Hindi (हिन्दी)',
  gu: 'Gujarati (ગુજરાતી)',
});

function buildSystemPrompt({ baseInstructions, products, orders, user, language = 'en' }) {
    const catalogueText =
      products.length > 0
        ? products
            .map(
              (p) =>
                `- ${p.name} | SKU: ${p.sku} | Category: ${p.category} | Price: ${p.priceInr} (excl. GST) | Stock: ${p.stock} | ${p.description}`
            )
            .join('\n')
        : 'No active products are currently in the catalogue.';

    const ordersText = !user
      ? 'Customer is NOT authenticated (guest). Do not reveal any customer/order data; tell them to sign in to check orders.'
      : orders.length === 0
        ? `Authenticated customer (${user.name}) has 0 orders.`
        : orders
            .map(
              (o) =>
                `- Order ${o.orderNumber} | Status: ${o.status} | Total: ${o.totalInr} | Placed: ${o.placedAt} | Items: ${o.itemSummary}`
            )
            .join('\n');

    return [
      baseInstructions,
      '',
      `=== RESPONSE LANGUAGE ===`,
      `Reply in ${LANGUAGE_NAMES[language] || 'English'}. Keep SKU codes, order numbers, and exact INR numbers unchanged.`,
      'Never ask for or discuss private stored health profile measurements.',
      '',
      '=== CONFIGURED STORE POLICIES ===',
      getPolicySummary(),
      '',
      '=== LIVE ACTIVE CATALOGUE (SOURCE OF TRUTH) ===',
      catalogueText,
      '',
      '=== AUTHENTICATED CUSTOMER ORDERS (ONLY THEIR OWN) ===',
      ordersText,
      '',
      'Keep replies concise, accurate, friendly, and grounded strictly in the data above.',
    ].join('\n');
  }

  async function chat({ message, history = [], language = 'en' }, user = null) {
    const settings = await ensureSettings();
    if (!settings.enabled) {
      throw ApiError.conflict(
        'FitBuddy AI is currently disabled by the store administrator. Please use the Support page for help.',
        undefined,
        'CHATBOT_DISABLED'
      );
    }

    await ChatbotSettings.updateOne(
      { key: 'default' },
      { $inc: { totalRequests: 1 } }
    );

    const [products, orders] = await Promise.all([
      loadCatalogueContext(),
      loadCustomerOrdersContext(user),
    ]);

    const suggestedAction = detectTicketSuggestion(message, user);
    const client = getClient();

    if (!client) {
      await ChatbotSettings.updateOne(
        { key: 'default' },
        { $inc: { fallbackCount: 1 } }
      );
      return {
        reply: buildFallbackReply({
          message,
          products,
          orders,
          user,
          reason: 'missing_key',
        }),
        mode: 'fallback',
        aiAvailable: false,
        model: env.GEMINI_MODEL,
        language,
        suggestedAction,
      };
    }

    const systemInstruction = buildSystemPrompt({
      baseInstructions: settings.systemInstructions || DEFAULT_SYSTEM_INSTRUCTIONS,
      products,
      orders,
      user,
      language,
    });

    const contents = [
      ...history.map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      })),
      { role: 'user', parts: [{ text: message }] },
    ];

    try {
      const response = await client.models.generateContent({
        model: env.GEMINI_MODEL,
        contents,
        config: {
          systemInstruction,
          maxOutputTokens: 500,
          temperature: 0.3,
        },
      });

      const replyText =
        typeof response?.text === 'string' && response.text.trim()
          ? response.text.trim()
          : '';

      if (!replyText) {
        throw new Error('Empty response received from Gemini');
      }

      await ChatbotSettings.updateOne(
        { key: 'default' },
        { $set: { lastSuccessAt: new Date() } }
      );

      return {
        reply: replyText,
        mode: 'gemini',
        aiAvailable: true,
        model: env.GEMINI_MODEL,
        language,
        suggestedAction,
      };
    } catch (err) {
      const errMsg = String(err?.message || 'Gemini request failed');
      const isQuota =
        err?.status === 429 ||
        /quota|rate.?limit|429|RESOURCE_EXHAUSTED/i.test(errMsg);

      logger.warn('FitBuddy AI falling back after Gemini error', {
        status: err?.status,
        isQuota,
        message: errMsg.slice(0, 200),
      });

      await ChatbotSettings.updateOne(
        { key: 'default' },
        {
          $inc: { totalErrors: 1, fallbackCount: 1 },
          $set: {
            lastErrorMessage: errMsg.slice(0, 300),
            lastErrorAt: new Date(),
          },
        }
      );

      return {
        reply: buildFallbackReply({
          message,
          products,
          orders,
          user,
          reason: isQuota ? 'quota_exceeded' : 'api_error',
        }),
        mode: 'fallback',
        aiAvailable: false,
        model: env.GEMINI_MODEL,
        suggestedAction,
      };
    }
  }

  async function getAdminStatus() {
    const settings = await ensureSettings();
    const apiKeyConfigured = Boolean(env.GEMINI_API_KEY || cachedClient);
    return {
      enabled: settings.enabled,
      systemInstructions: settings.systemInstructions,
      model: env.GEMINI_MODEL,
      apiKeyConfigured,
      status: !settings.enabled
        ? 'disabled'
        : apiKeyConfigured
          ? 'configured'
          : 'fallback_only',
      stats: {
        totalRequests: settings.totalRequests,
        totalErrors: settings.totalErrors,
        fallbackCount: settings.fallbackCount,
        lastSuccessAt: settings.lastSuccessAt,
        lastErrorAt: settings.lastErrorAt,
        lastErrorMessage: settings.lastErrorMessage,
      },
    };
  }

  async function updateAdminSettings(updates) {
    await ensureSettings();
    await ChatbotSettings.updateOne(
      { key: 'default' },
      { $set: updates },
      { runValidators: true }
    );
    return getAdminStatus();
  }

  async function getPublicStatus() {
    const settings = await ensureSettings();
    return {
      enabled: settings.enabled,
      aiConfigured: Boolean(env.GEMINI_API_KEY || cachedClient),
      model: env.GEMINI_MODEL,
    };
  }

  return {
    chat,
    getAdminStatus,
    updateAdminSettings,
    getPublicStatus,
  };
}
