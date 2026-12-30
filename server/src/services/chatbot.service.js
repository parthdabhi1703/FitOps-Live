import { GoogleGenAI } from '@google/genai';
import { ChatbotSettings, DEFAULT_SYSTEM_INSTRUCTIONS } from '../models/ChatbotSettings.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { FLAT_SHIPPING_PAISE, FREE_SHIPPING_THRESHOLD_PAISE, GST_RATE } from './order.service.js';

const DEFAULT_TIMEOUT_MS = 12_000;
const DEFAULT_CACHE_TTL_MS = 30_000;
const MAX_HISTORY_MESSAGES = 6;
const MAX_CONTEXT_PRODUCTS = 12;

const LANGUAGE_NAMES = Object.freeze({
  en: 'English',
  hi: 'Hindi (हिन्दी)',
  gu: 'Gujarati (ગુજરાતી)',
});

function formatInr(paise) {
  return `₹${(paise / 100).toFixed(2)}`;
}

function sanitizeErrorMessage(raw) {
  return String(raw || 'Unknown Gemini error')
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/([?&](?:key|api_key)=)[^&\s]+/gi, '$1[REDACTED]')
    .slice(0, 300);
}

function getPolicySummary() {
  return [
    `Shipping: Free on orders of ${formatInr(FREE_SHIPPING_THRESHOLD_PAISE)} or more; flat ${formatInr(FLAT_SHIPPING_PAISE)} below that threshold.`,
    `Tax: ${Math.round(GST_RATE * 100)}% GST calculated authoritatively on the backend.`,
    'Returns & Cancellations: Pending, confirmed, or packed orders can be cancelled by admins with automatic stock restock. Unopened items can be requested for return review within 7 days of delivery via a Support Ticket (/store/tickets).',
    'Navigation: Catalogue (/store), Orders (/store/orders), Support Tickets (/store/tickets), FitTrack Pro subscriptions & activity tracker (/fitness-tracker), BMI Calculator (/bmi-calculator).',
    'FitTrack Pro Plans: 7-day free trial (one-time), 30-day bonus trial with qualifying protein/supplement order, Monthly ₹99, 6 Months ₹399, 12 Months ₹899 (simulated checkout, auto-renew off).',
  ].join('\n');
}

function extractQueryIntents(message) {
  const lower = String(message || '').toLowerCase();

  return {
    lower,
    isGreeting:
      /^(hi|hello|hey|hii|namaste|good\s+(morning|afternoon|evening)|नमस्ते|हेलो|हाय|નમસ્તે|હેલો|હાય)[\s!.?]*$/i.test(
        message.trim()
      ),
    wantsOrder: /\b(order|track|where is my|status|delivery|parcel)\b|ऑर्डर|ઓર્ડર|ટ્રેક|डिलीवरी|ડિલિવરી/i.test(
      lower
    ),
    wantsBudget: /\b(cheap|cheapest|lowest|budget|affordable|under|price|discount|mrp|offer|b1g1|bogo)\b|सस्त|किफायत|कीमत|छूट|સસ્ત|કિંમત|ઓફર|ડિસ્કાઉન્ટ/i.test(
      lower
    ),
    wantsPolicy: /\b(ship|shipping|return|refund|gst|tax|policy|cancel|cancellation)\b|शिपिंग|रिटर्न|रिफंड|શિપિંગ|રિટર્ન|રિફંડ/i.test(
      lower
    ),
    wantsProtein: /\b(protein|whey|isolate|bar)\b|प्रोटीन|व्हे|પ્રોટીન|વ્હે/i.test(lower),
    wantsSupplement: /\b(supplement|creatine|pre-workout|preworkout|bcaa)\b|क्रिएटिन|सप्लीमेंट|સપ્લિમેન્ટ|ક્રિએટિન/i.test(
      lower
    ),
    wantsEquipment: /\b(equipment|band|mat|yoga|dumbbell|gear|resistance)\b|उपकरण|मैट|बैंड|ઇક્વિપમેન્ટ|મેટ|બેન્ડ/i.test(
      lower
    ),
    wantsAccessories: /\b(accessor|shaker|bottle|bag)\b|शेकर|શેકર/i.test(lower),
    wantsWellness: /\b(wellness|program|plan|habit|mobility)\b|वेलनेस|વેલનેસ/i.test(lower),
    wantsFitTrack: /\b(fittrack|tracker|subscription|membership|trial|workout log|streak)\b|सब्सक्रिप्शन|सदस्यता|સબ્સ્ક્રિપ્શન|મેમ્બરશિપ|ટ્રેકર/i.test(
      lower
    ),
    wantsBmi: /\b(bmi|body mass|health checkup|height|weight calculator)\b|बीएमआई|બીએમઆઈ/i.test(
      lower
    ),
    wantsStock: /\b(stock|available|availability|in stock|out of stock|left)\b|स्टॉक|उपलब्ध|સ્ટોક|ઉપલબ્ધ/i.test(
      lower
    ),
    wantsSupport: /\b(support|ticket|complaint|refund|return|broken|damaged|missing|issue|problem|agent|human|help me|contact)\b|सहायता|शिकायत|સપોર્ટ|ટિકિટ|મદદ/i.test(
      lower
    ),
    wantsRecommend: /\b(recommend|suggest|best|show|list|product|products|catalog|catalogue|buy)\b|सुझा|बताओ|दिखाओ|સૂચવ|બતાવો|જોઈએ/i.test(
      lower
    ),
  };
}

function detectTicketSuggestion(message, user) {
  const intents = extractQueryIntents(message);
  if (!intents.wantsSupport) return null;

  return {
    type: 'create_ticket',
    requiresConfirmation: true,
    requiresAuth: !user,
    subject: String(message || '').slice(0, 100),
    category:
      intents.wantsOrder
        ? 'order'
        : /\b(return|refund|billing|payment)\b/i.test(intents.lower)
          ? 'billing'
          : 'other',
    message: `Created via FitBuddy AI request: "${String(message || '').slice(0, 400)}"`,
  };
}

/**
 * Selects only the most relevant active products to keep Gemini prompts lean,
 * fast, and accurate without dumping the entire catalogue on every query.
 */
export function selectRelevantProducts(message, allProducts, limit = MAX_CONTEXT_PRODUCTS) {
  if (!Array.isArray(allProducts) || allProducts.length === 0) return [];
  if (allProducts.length <= limit) return allProducts;

  const intents = extractQueryIntents(message);
  if (intents.isGreeting) {
    return allProducts.filter((p) => p.stock > 0).slice(0, 6);
  }

  const tokens = intents.lower
    .split(/[^\p{L}\p{N}-]+/u)
    .filter((w) => w.length >= 3);

  const scored = allProducts.map((p) => {
    let score = p.stock > 0 ? 1 : 0;
    const hay = `${p.name} ${p.sku} ${p.category} ${p.description}`.toLowerCase();

    if (intents.wantsProtein && (p.category === 'protein' || hay.includes('protein') || hay.includes('whey'))) {
      score += 10;
    }
    if (intents.wantsSupplement && (p.category === 'supplements' || hay.includes('creatine') || hay.includes('pre-workout'))) {
      score += 10;
    }
    if (intents.wantsEquipment && p.category === 'equipment') score += 10;
    if (intents.wantsAccessories && p.category === 'accessories') score += 10;
    if (intents.wantsWellness && p.category === 'wellness') score += 10;
    if (intents.wantsStock && p.stock > 0) score += 2;
    if (intents.wantsBudget) {
      // Favor lower-priced active products when user asks for budget/affordable
      score += Math.max(0, 6 - p.pricePaise / 50_000);
    }

    for (const token of tokens) {
      if (hay.includes(token)) score += 3;
    }
    return { product: p, score };
  });

  scored.sort((a, b) => b.score - a.score || a.product.pricePaise - b.product.pricePaise);
  return scored.slice(0, limit).map((s) => s.product);
}

/**
 * Sanitizes conversation history: validates roles/content, removes consecutive
 * duplicate messages, drops trailing copy identical to current message, and caps length.
 */
export function sanitizeHistory(history, currentMessage) {
  if (!Array.isArray(history) || history.length === 0) return [];
  const currentNorm = String(currentMessage || '').trim();
  const deduped = [];

  for (const item of history) {
    if (!item || (item.role !== 'user' && item.role !== 'assistant')) continue;
    const content = String(item.content || '').trim().slice(0, 800);
    if (!content) continue;
    const prev = deduped[deduped.length - 1];
    if (prev && prev.role === item.role && prev.content === content) continue;
    deduped.push({ role: item.role, content });
  }

  // Avoid duplicating the current prompt if the client already appended it to history
  const last = deduped[deduped.length - 1];
  if (last && last.role === 'user' && last.content === currentNorm) {
    deduped.pop();
  }

  // Gemini expects conversation turns to begin with a user turn when history is non-empty
  const trimmed = deduped.slice(-MAX_HISTORY_MESSAGES);
  while (trimmed.length > 0 && trimmed[0].role !== 'user') {
    trimmed.shift();
  }
  return trimmed;
}

export function classifyGeminiError(err) {
  const status = Number(err?.status || err?.statusCode || 0);
  const msg = String(err?.message || '');
  const name = String(err?.name || '');

  if (
    err?.code === 'GEMINI_TIMEOUT' ||
    name === 'AbortError' ||
    name === 'TimeoutError' ||
    status === 408 ||
    status === 504 ||
    /timeout|timed out|DEADLINE_EXCEEDED|aborted/i.test(msg)
  ) {
    return 'timeout';
  }
  if (status === 429 || /quota|rate.?limit|RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return 'quota_exceeded';
  }
  if (
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|invalid api key|PERMISSION_DENIED|UNAUTHENTICATED|unauthorized|forbidden/i.test(
      msg
    )
  ) {
    return 'auth_error';
  }
  if (status === 400 || /INVALID_ARGUMENT|bad request/i.test(msg)) {
    return 'invalid_request';
  }
  if (
    status === 500 ||
    status === 502 ||
    status === 503 ||
    /UNAVAILABLE|INTERNAL|overloaded|service unavailable/i.test(msg)
  ) {
    return 'server_error';
  }
  if (
    /fetch failed|ENOTFOUND|ECONNREFUSED|ECONNRESET|EAI_AGAIN|network|socket hang up/i.test(
      msg
    )
  ) {
    return 'network_error';
  }
  if (/empty response|malformed response/i.test(msg)) {
    return 'empty_response';
  }
  return 'api_error';
}

function getFallbackNote(reason, language) {
  if (language === 'gu') {
    const notes = {
      missing_key: '(નોંધ: આ સર્વર પર લાઇવ Gemini AI હજી કન્ફિગર નથી.)',
      timeout: '(નોંધ: લાઇવ Gemini AI નો જવાબ સમયસર ન આવ્યો — લાઇવ કેટલોગ પરથી જવાબ આપ્યો છે.)',
      quota_exceeded: '(નોંધ: Gemini AI ક્વોટા મર્યાદા પૂર્ણ થઈ છે — કેટલોગ ફોલબેક બતાવ્યું છે.)',
      auth_error: '(નોંધ: Gemini AI કી માન્ય નથી — કેટલોગ ફોલબેક બતાવ્યું છે.)',
      network_error: '(નોંધ: AI નેટવર્ક અસ્થાયી રૂપે ઉપલબ્ધ નથી — કેટલોગ ફોલબેક બતાવ્યું છે.)',
    };
    return notes[reason] || '(નોંધ: લાઇવ Gemini AI અસ્થાયી રૂપે ઉપલબ્ધ નથી — કેટલોગ ફોલબેક બતાવ્યું છે.)';
  }
  if (language === 'hi') {
    const notes = {
      missing_key: '(नोट: इस सर्वर पर लाइव Gemini AI अभी कॉन्फ़िगर नहीं है।)',
      timeout: '(नोट: लाइव Gemini AI का जवाब समय पर नहीं आया — लाइव कैटलॉग से उत्तर दिया गया है।)',
      quota_exceeded: '(नोट: Gemini AI कोटा सीमा समाप्त हो गई है — कैटलॉग फ़ॉलबैक दिखाया गया है।)',
      auth_error: '(नोट: Gemini AI कुंजी मान्य नहीं है — कैटलॉग फ़ॉलबैक दिखाया गया है।)',
      network_error: '(नोट: AI नेटवर्क अस्थायी रूप से अनुपलब्ध है — कैटलॉग फ़ॉलबैक दिखाया गया है।)',
    };
    return notes[reason] || '(नोट: लाइव Gemini AI अस्थायी रूप से अनुपलब्ध है — कैटलॉग फ़ॉलबैक दिखाया गया है।)';
  }
  const notes = {
    missing_key: '(Note: Live Gemini AI is not configured on this server yet.)',
    timeout: '(Note: Live Gemini AI timed out — showing a fast catalogue-grounded fallback.)',
    quota_exceeded: '(Note: Live Gemini AI quota limit reached — showing catalogue lookup fallback.)',
    auth_error: '(Note: Live Gemini AI authentication failed — showing catalogue lookup fallback.)',
    invalid_request: '(Note: Live Gemini AI could not process that format — showing catalogue lookup fallback.)',
    server_error: '(Note: Live Gemini AI is temporarily overloaded — showing catalogue lookup fallback.)',
    network_error: '(Note: Live Gemini AI network is temporarily unreachable — showing catalogue lookup fallback.)',
    empty_response: '(Note: Live Gemini AI returned an empty reply — showing catalogue lookup fallback.)',
  };
  return notes[reason] || '(Note: Live Gemini AI is temporarily unavailable — showing catalogue lookup fallback.)';
}

function formatProductLine(p) {
  const stockLabel = p.stock > 0 ? `${p.stock} in stock` : 'out of stock';
  const discountLabel =
    p.mrpPaise && p.mrpPaise > p.pricePaise
      ? ` (MRP ${formatInr(p.mrpPaise)}, ${Math.round(((p.mrpPaise - p.pricePaise) / p.mrpPaise) * 100)}% off)`
      : '';
  return `• ${p.name} — ${formatInr(p.pricePaise)}${discountLabel} | ${stockLabel}`;
}

function localizeGreeting(language) {
  if (language === 'gu') {
    return 'નમસ્તે! હું FitBuddy AI છું. હું તમને પ્રોટીન, સપ્લિમેન્ટ્સ, કિંમત, સ્ટોક, શિપિંગ, BMI કેલ્ક્યુલેટર, FitTrack Pro અથવા તમારા ઓર્ડર વિશે મદદ કરી શકું છું.';
  }
  if (language === 'hi') {
    return 'नमस्ते! मैं FitBuddy AI हूँ। मैं प्रोटीन, सप्लीमेंट्स, कीमत, स्टॉक, शिपिंग, BMI कैलकुलेटर, FitTrack Pro या आपके ऑर्डर में मदद कर सकता हूँ।';
  }
  return "Hi! I'm FitBuddy AI, your FitOps Lite shopping assistant. Ask me about protein, supplements, lowest prices, live stock, shipping/GST policies, FitTrack Pro plans, BMI calculator, or your orders (when signed in).";
}

function buildFallbackReply({ message, products, orders, user, reason, language = 'en' }) {
  const intents = extractQueryIntents(message);
  const inStock = products.filter((p) => p.stock > 0);
  let reply = '';

  if (intents.isGreeting) {
    reply = localizeGreeting(language);
  } else if (intents.wantsOrder) {
    if (!user) {
      reply =
        language === 'gu'
          ? 'હું FitBuddy AI છું. તમારા ઓર્ડરની સ્થિતિ ખાનગી રીતે જોવા માટે કૃપા કરીને પહેલા સાઇન ઇન કરો અથવા My Orders (/store/orders) પર જાઓ.'
          : language === 'hi'
            ? 'मैं FitBuddy AI हूँ। अपने ऑर्डर की स्थिति देखने के लिए कृपया पहले साइन इन करें या My Orders (/store/orders) पर जाएं।'
            : "I'm FitBuddy AI. To check your order status privately, please sign in to your account and ask me again — or visit My Orders (/store/orders).";
    } else if (orders.length === 0) {
      reply =
        language === 'gu'
          ? 'તમારા એકાઉન્ટમાં હજી કોઈ ઓર્ડર નથી. તમે /store પરથી પ્રોડક્ટ્સ જોઈ શકો છો.'
          : language === 'hi'
            ? 'आपके खाते में अभी कोई ऑर्डर नहीं है। आप /store पर सक्रिय उत्पाद देख सकते हैं।'
            : "I'm FitBuddy AI. I checked your account and you haven't placed any orders yet. You can browse active products in the catalogue (/store) anytime.";
    } else {
      const lines = orders.map(
        (o) => `• ${o.orderNumber}: ${o.status} (${formatInr(o.totalPaise)})`
      );
      reply =
        language === 'gu'
          ? `તમારા તાજેતરના ઓર્ડર:\n${lines.join('\n')}`
          : language === 'hi'
            ? `आपके हाल के ऑर्डर:\n${lines.join('\n')}`
            : `I'm FitBuddy AI. Here are your most recent orders:\n${lines.join('\n')}`;
    }
  } else if (intents.wantsFitTrack) {
    reply =
      language === 'gu'
        ? 'FitTrack Pro (/fitness-tracker) માં વર્કઆઉટ લોગ્સ, સ્ટ્રીક્સ, કેલેન્ડર અને ચાર્ટ્સ છે:\n• 7-Day Free Trial (એક વાર)\n• 30-Day Bonus Trial (પ્રોટીન/સપ્લિમેન્ટ ઓર્ડર સાથે)\n• Monthly ₹99 | 6 Months ₹399 | 12 Months ₹899 (simulated checkout).'
        : language === 'hi'
          ? 'FitTrack Pro (/fitness-tracker) में वर्कआउट लॉग, स्ट्रीक्स, कैलेंडर और चार्ट हैं:\n• 7-Day Free Trial (एक बार)\n• 30-Day Bonus Trial (प्रोटीन/सप्लीमेंट ऑर्डर के साथ)\n• Monthly ₹99 | 6 Months ₹399 | 12 Months ₹899 (simulated checkout).'
          : "FitTrack Pro (/fitness-tracker) includes workout logs, streaks, calendar heatmaps, and progress charts.\n• 7-Day Free Trial (one-time)\n• 30-Day Bonus Trial (with a qualifying protein/supplement order)\n• Monthly ₹99.00 | 6 Months ₹399.00 | 12 Months ₹899.00 (simulated test checkout, auto-renew off).";
  } else if (intents.wantsBmi) {
    reply =
      language === 'gu'
        ? 'તમે BMI Calculator (/bmi-calculator) પર જઈ શકો છો. તે સંમતિ-આધારિત છે અને પુખ્ત વયના (18+) લોકો માટે જ BMI શ્રેણી બતાવે છે.'
        : language === 'hi'
          ? 'आप BMI Calculator (/bmi-calculator) पर जा सकते हैं। यह सहमति-आधारित है और वयस्कों (18+) के लिए ही BMI श्रेणियां दिखाता है।'
          : 'You can use the FitOps BMI Calculator at /bmi-calculator. Health profiles require explicit consent, apply adult ranges only for ages 18+, and support PDF export and permanent deletion.';
  } else if (intents.wantsPolicy) {
    reply =
      language === 'gu'
        ? `સ્ટોર નીતિ:\n${getPolicySummary()}`
        : language === 'hi'
          ? `हमारी स्टोर नीतियाँ:\n${getPolicySummary()}`
          : `I'm FitBuddy AI. Here are our configured store policies:\n${getPolicySummary()}`;
  } else if (intents.wantsProtein) {
    const matches = products
      .filter((p) => p.category === 'protein' || p.name.toLowerCase().includes('protein') || p.name.toLowerCase().includes('whey'))
      .sort((a, b) => (intents.wantsBudget ? a.pricePaise - b.pricePaise : b.stock - a.stock));
    if (matches.length > 0) {
      const header =
        language === 'gu'
          ? 'અમારી પાસે ઉપલબ્ધ પ્રોટીન પ્રોડક્ટ્સ:'
          : language === 'hi'
            ? 'हमारे उपलब्ध प्रोटीन उत्पाद:'
            : intents.wantsBudget
              ? "Here are our active protein options sorted from lowest price:"
              : "Here are our protein products with live stock:";
      reply = `${header}\n${matches.map(formatProductLine).join('\n')}`;
    } else {
      reply = "I'm FitBuddy AI. I couldn't find active protein products in the catalogue right now.";
    }
  } else if (intents.wantsSupplement) {
    const matches = products
      .filter((p) => p.category === 'supplements')
      .sort((a, b) => (intents.wantsBudget ? a.pricePaise - b.pricePaise : b.stock - a.stock));
    reply =
      matches.length > 0
        ? `Available supplements:\n${matches.map(formatProductLine).join('\n')}`
        : "I'm FitBuddy AI. No active supplements are listed right now.";
  } else if (intents.wantsEquipment) {
    const matches = products.filter((p) => p.category === 'equipment');
    reply =
      matches.length > 0
        ? `Available fitness equipment:\n${matches.map(formatProductLine).join('\n')}`
        : "I'm FitBuddy AI. No active equipment items are listed right now.";
  } else if (intents.wantsAccessories) {
    const matches = products.filter((p) => p.category === 'accessories');
    reply =
      matches.length > 0
        ? `Available fitness accessories:\n${matches.map(formatProductLine).join('\n')}`
        : "I'm FitBuddy AI. No active accessories are listed right now.";
  } else if (intents.wantsWellness) {
    const matches = products.filter((p) => p.category === 'wellness');
    reply =
      matches.length > 0
        ? `Available wellness programs & kits:\n${matches.map(formatProductLine).join('\n')}`
        : "I'm FitBuddy AI. No active wellness programs are listed right now.";
  } else if (intents.wantsBudget && products.length > 0) {
    const cheapest = [...products].sort((a, b) => a.pricePaise - b.pricePaise).slice(0, 4);
    reply =
      (language === 'gu'
        ? 'સૌથી ઓછી કિંમતના ઉપલબ્ધ પ્રોડક્ટ્સ:'
        : language === 'hi'
          ? 'हमारे सबसे किफायती सक्रिय उत्पाद:'
          : 'Here are our lowest-priced active products:') +
      '\n' +
      cheapest.map(formatProductLine).join('\n');
  } else if (intents.wantsSupport) {
    reply =
      language === 'gu'
        ? 'હું સપોર્ટ ટિકિટ બનાવવામાં મદદ કરી શકું છું — નીચેના કન્ફર્મેશન બટન પર ક્લિક કરો.'
        : language === 'hi'
          ? 'मैं सपोर्ट टिकट बनाने में आपकी मदद कर सकता हूँ — नीचे पुष्टि बटन पर क्लिक करें।'
          : "I'm FitBuddy AI. I can help you start a support ticket — click the confirmation button below to review and submit it to our team.";
  } else if ((intents.wantsRecommend || intents.wantsStock) && products.length > 0) {
    const list = (inStock.length > 0 ? inStock : products).slice(0, 4);
    reply = `Here are active products with live availability:\n${list.map(formatProductLine).join('\n')}`;
  } else {
    reply = localizeGreeting(language);
  }

  if (reason) {
    reply += `\n\n${getFallbackNote(reason, language)}`;
  }

  return reply;
}

function buildSystemPrompt({ baseInstructions, products, orders, user, language = 'en' }) {
  const catalogueText =
    products.length > 0
      ? products
          .map((p) => {
            const mrpPart =
              p.mrpPaise && p.mrpPaise > p.pricePaise
                ? ` | MRP: ${formatInr(p.mrpPaise)}`
                : '';
            return `- ${p.name} | SKU: ${p.sku} | Cat: ${p.category} | Price: ${formatInr(p.pricePaise)}${mrpPart} | Stock: ${p.stock}`;
          })
          .join('\n')
      : 'No active products are currently in the catalogue.';

  const ordersText = !user
    ? 'Guest (unauthenticated). Never reveal any order data; ask them to sign in.'
    : orders.length === 0
      ? `Customer "${user.name}" has 0 orders.`
      : orders
          .map(
            (o) =>
              `- ${o.orderNumber} | ${o.status} | ${formatInr(o.totalPaise)} | ${o.placedAt} | ${o.itemSummary}`
          )
          .join('\n');

  return [
    String(baseInstructions || DEFAULT_SYSTEM_INSTRUCTIONS).slice(0, 1200),
    `Reply concisely in ${LANGUAGE_NAMES[language] || 'English'}. Preserve exact SKU codes, order numbers, and INR prices.`,
    'Never ask for or discuss stored health profile measurements.',
    'POLICIES:',
    getPolicySummary(),
    'RELEVANT ACTIVE CATALOGUE:',
    catalogueText,
    'AUTHENTICATED CUSTOMER ORDERS:',
    ordersText,
  ].join('\n');
}

export function createChatbotService(env, { geminiClient = null } = {}) {
  const timeoutMs = Number(env.GEMINI_TIMEOUT_MS) > 0 ? Number(env.GEMINI_TIMEOUT_MS) : DEFAULT_TIMEOUT_MS;
  const cacheTtlMs =
    env.GEMINI_CACHE_TTL_MS !== undefined ? Number(env.GEMINI_CACHE_TTL_MS) : DEFAULT_CACHE_TTL_MS;

  let cachedClient = geminiClient;
  let catalogueCache = { expiresAt: 0, items: [] };

  function getClient() {
    if (cachedClient) return cachedClient;
    if (!env.GEMINI_API_KEY) return null;
    cachedClient = new GoogleGenAI({
      apiKey: env.GEMINI_API_KEY,
      httpOptions: { timeout: timeoutMs },
    });
    return cachedClient;
  }

  async function ensureSettings() {
    return ChatbotSettings.findOneAndUpdate(
      { key: 'default' },
      { $setOnInsert: { key: 'default', enabled: true, systemInstructions: DEFAULT_SYSTEM_INSTRUCTIONS } },
      { upsert: true, new: true }
    );
  }

  // Short-TTL cache for PUBLIC active catalogue only (never private customer orders)
  async function loadCatalogueContext() {
    const now = Date.now();
    if (cacheTtlMs > 0 && catalogueCache.expiresAt > now && catalogueCache.items.length > 0) {
      return catalogueCache.items;
    }

    const docs = await Product.find({ isActive: true })
      .select('sku name category pricePaise mrpPaise stock description')
      .sort({ stock: -1, createdAt: -1 })
      .limit(50)
      .lean();

    const items = docs.map((p) => ({
      sku: p.sku,
      name: p.name,
      category: p.category,
      pricePaise: p.pricePaise,
      mrpPaise: p.mrpPaise ?? p.pricePaise,
      stock: p.stock,
      description: String(p.description || '').slice(0, 140),
    }));

    if (cacheTtlMs > 0) {
      catalogueCache = { expiresAt: now + cacheTtlMs, items };
    }
    return items;
  }

  // Strictly scoped to authenticated user, never cached globally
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
      itemSummary: (o.items || []).map((i) => `${i.name} x${i.qty}`).join(', '),
      placedAt: new Date(o.createdAt).toISOString().slice(0, 10),
    }));
  }

  async function callGeminiWithTimeout(client, requestPayload) {
    const controller = new AbortController();
    let timer;

    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const timeoutErr = new Error(`Gemini request timed out after ${timeoutMs}ms`);
        timeoutErr.name = 'TimeoutError';
        timeoutErr.code = 'GEMINI_TIMEOUT';
        controller.abort();
        reject(timeoutErr);
      }, timeoutMs);
      if (typeof timer.unref === 'function') timer.unref();
    });

    try {
      const apiPromise = Promise.resolve().then(() =>
        client.models.generateContent({
          ...requestPayload,
          config: {
            ...requestPayload.config,
            abortSignal: controller.signal,
          },
        })
      );
      return await Promise.race([apiPromise, timeoutPromise]);
    } finally {
      clearTimeout(timer);
    }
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

    await ChatbotSettings.updateOne({ key: 'default' }, { $inc: { totalRequests: 1 } });

    const [allProducts, orders] = await Promise.all([
      loadCatalogueContext(),
      loadCustomerOrdersContext(user),
    ]);
    const relevantProducts = selectRelevantProducts(message, allProducts, MAX_CONTEXT_PRODUCTS);
    const cleanHistory = sanitizeHistory(history, message);
    const suggestedAction = detectTicketSuggestion(message, user);
    const client = getClient();

    if (!client) {
      await ChatbotSettings.updateOne(
        { key: 'default' },
        {
          $inc: { fallbackCount: 1 },
          $set: { lastErrorType: 'missing_key' },
        }
      );
      return {
        reply: buildFallbackReply({
          message,
          products: relevantProducts,
          orders,
          user,
          reason: 'missing_key',
          language,
        }),
        mode: 'fallback',
        aiAvailable: false,
        fallbackReason: 'missing_key',
        model: env.GEMINI_MODEL,
        language,
        suggestedAction,
      };
    }

    const systemInstruction = buildSystemPrompt({
      baseInstructions: settings.systemInstructions || DEFAULT_SYSTEM_INSTRUCTIONS,
      products: relevantProducts,
      orders,
      user,
      language,
    });

    const contents = [
      ...cleanHistory.map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      })),
      { role: 'user', parts: [{ text: message }] },
    ];

    const startedAt = Date.now();

    try {
      const response = await callGeminiWithTimeout(client, {
        model: env.GEMINI_MODEL,
        contents,
        config: {
          systemInstruction,
          maxOutputTokens: 450,
          temperature: 0.3,
        },
      });

      const latencyMs = Math.max(0, Date.now() - startedAt);
      const replyText =
        typeof response?.text === 'string' && response.text.trim()
          ? response.text.trim()
          : '';

      if (!replyText) {
        throw new Error('Empty response received from Gemini');
      }

      await ChatbotSettings.updateOne(
        { key: 'default' },
        {
          $inc: { successCount: 1, totalLatencyMs: latencyMs },
          $set: { lastSuccessAt: new Date() },
        }
      );

      logger.info('FitBuddy AI Gemini success', {
        model: env.GEMINI_MODEL,
        language,
        latencyMs,
        contextProducts: relevantProducts.length,
        historyTurns: cleanHistory.length,
      });

      return {
        reply: replyText,
        mode: 'gemini',
        aiAvailable: true,
        model: env.GEMINI_MODEL,
        language,
        latencyMs,
        suggestedAction,
      };
    } catch (err) {
      const latencyMs = Math.max(0, Date.now() - startedAt);
      const errorType = classifyGeminiError(err);
      const safeErrMsg = sanitizeErrorMessage(err?.message);

      logger.warn('FitBuddy AI falling back after Gemini error', {
        model: env.GEMINI_MODEL,
        errorType,
        status: err?.status || undefined,
        latencyMs,
        message: safeErrMsg,
      });

      const incFields = { totalErrors: 1, fallbackCount: 1 };
      if (errorType === 'quota_exceeded') incFields.rateLimitErrors = 1;
      if (errorType === 'timeout') incFields.timeoutErrors = 1;

      await ChatbotSettings.updateOne(
        { key: 'default' },
        {
          $inc: incFields,
          $set: {
            lastErrorType: errorType,
            lastErrorMessage: safeErrMsg,
            lastErrorAt: new Date(),
          },
        }
      );

      return {
        reply: buildFallbackReply({
          message,
          products: relevantProducts,
          orders,
          user,
          reason: errorType,
          language,
        }),
        mode: 'fallback',
        aiAvailable: false,
        fallbackReason: errorType,
        model: env.GEMINI_MODEL,
        language,
        latencyMs,
        suggestedAction,
      };
    }
  }

  async function getAdminStatus() {
    const settings = await ensureSettings();
    const apiKeyConfigured = Boolean(env.GEMINI_API_KEY || cachedClient);
    const successCount = settings.successCount || 0;
    const avgResponseTimeMs =
      successCount > 0 ? Math.round((settings.totalLatencyMs || 0) / successCount) : 0;

    return {
      enabled: settings.enabled,
      systemInstructions: settings.systemInstructions,
      model: env.GEMINI_MODEL,
      timeoutMs,
      apiKeyConfigured,
      status: !settings.enabled
        ? 'disabled'
        : apiKeyConfigured
          ? 'configured'
          : 'fallback_only',
      stats: {
        totalRequests: settings.totalRequests || 0,
        successCount,
        totalErrors: settings.totalErrors || 0,
        fallbackCount: settings.fallbackCount || 0,
        rateLimitErrors: settings.rateLimitErrors || 0,
        timeoutErrors: settings.timeoutErrors || 0,
        avgResponseTimeMs,
        lastSuccessAt: settings.lastSuccessAt,
        lastErrorAt: settings.lastErrorAt,
        lastErrorType: settings.lastErrorType || '',
        lastErrorMessage: settings.lastErrorMessage || '',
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
      timeoutMs,
    };
  }

  return {
    chat,
    getAdminStatus,
    updateAdminSettings,
    getPublicStatus,
  };
}
