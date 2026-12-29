function normalizePhoneDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

export function createWhatsAppCloudProvider(env, { fetchImpl = globalThis.fetch } = {}) {
  const apiVersion = env.WHATSAPP_API_VERSION || 'v21.0';
  const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID || '';
  const accessToken = env.WHATSAPP_ACCESS_TOKEN || '';

  function isConfigured() {
    return Boolean(phoneNumberId && accessToken);
  }

  async function sendTextMessage({ to, body }) {
    if (!isConfigured()) {
      return {
        status: 'failed',
        providerMessageId: null,
        errorMessage: 'WhatsApp Cloud API credentials are not configured on the server',
      };
    }

    const recipient = normalizePhoneDigits(to);
    if (!recipient || recipient.length < 8) {
      return {
        status: 'failed',
        providerMessageId: null,
        errorMessage: 'Invalid recipient phone number',
      };
    }

    const url = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: recipient,
          type: 'text',
          text: {
            preview_url: false,
            body: String(body).slice(0, 1000),
          },
        }),
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message =
          payload?.error?.message || `WhatsApp API responded with HTTP ${response.status}`;
        return {
          status: 'failed',
          providerMessageId: null,
          errorMessage: message.slice(0, 500),
        };
      }

      return {
        status: 'sent',
        providerMessageId: payload?.messages?.[0]?.id || null,
      };
    } catch (err) {
      return {
        status: 'failed',
        providerMessageId: null,
        errorMessage: String(err.message || 'Network error calling WhatsApp API').slice(0, 500),
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    name: 'whatsapp_cloud',
    isConfigured,
    sendTextMessage,
  };
}
