const PRICE = 1;
const encoder = new TextEncoder();
const STARS_PATH = '/api/stars/';
const TEST_STARS_PATH = '/api/test-stars/';

function telegramSettings(env) {
  if (env.TELEGRAM_BOT_TOKEN || env.TELEGRAM_WEBHOOK_SECRET) {
    return { token: env.TELEGRAM_BOT_TOKEN, secret: env.TELEGRAM_WEBHOOK_SECRET, test: false };
  }
  return { token: env.TELEGRAM_TEST_BOT_TOKEN, secret: env.TELEGRAM_TEST_WEBHOOK_SECRET, test: true };
}

async function webhookSecret(settings) {
  if (settings.secret) return settings.secret;
  const key = encoder.encode(settings.token);
  const mac = await hmac(key, 'GardenBattle/StarsWebhook/v1');
  return Array.from(mac, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function json(value, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function hmac(key, data) {
  const signingKey = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', signingKey, encoder.encode(data));
  return new Uint8Array(signature);
}

function sameText(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
}

async function telegramUser(initData, token) {
  if (typeof initData !== 'string' || initData.length > 8192) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return null;
  const age = Math.floor(Date.now() / 1000) - Number(params.get('auth_date'));
  if (!Number.isFinite(age) || age < -60 || age > 3600) return null;
  params.delete('hash');
  params.sort();
  const fields = [...params].map(([key, value]) => `${key}=${value}`).join('\n');
  const secret = await hmac(encoder.encode('WebAppData'), token);
  const signature = await hmac(secret, fields);
  const expected = Array.from(signature, (byte) => byte.toString(16).padStart(2, '0')).join('');
  if (!sameText(hash, expected)) return null;
  const user = JSON.parse(params.get('user'));
  if (!Number.isSafeInteger(user?.id) || user.id <= 0) return null;
  return user.id;
}

async function bot(settings, method, body) {
  let path = method;
  if (settings.test) path = `test/${path}`;
  const response = await fetch(`https://api.telegram.org/bot${settings.token}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(6500),
  });
  const result = await response.json();
  if (method === 'refundStarPayment' && result.description?.includes('CHARGE_ALREADY_REFUNDED')) return true;
  if (!response.ok || !result.ok) throw new Error(`Telegram ${method} failed`);
  return result.result;
}

async function orderRequest(env, settings, playerId, action, data = {}) {
  let owner = String(playerId);
  if (!settings.test) owner = `live:${settings.token.split(':')[0]}:${owner}`;
  const id = env.STARS_ORDERS.idFromName(owner);
  const stub = env.STARS_ORDERS.get(id);
  const response = await stub.fetch(`https://orders/${action}`, { method: 'POST', body: JSON.stringify(data) });
  if (!response.ok) throw new Error('Order storage failed');
  return response.json();
}

async function webhook(request, env, settings) {
  const token = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
  if (!sameText(token, await webhookSecret(settings))) return json({}, 403);
  const update = await request.json();
  const query = update.pre_checkout_query;
  if (query) {
    const { accepted } = await orderRequest(env, settings, query.from.id, 'approve', query);
    const answer = { pre_checkout_query_id: query.id, ok: accepted };
    if (!accepted) answer.error_message = 'Счёт уже обработан или недействителен. Вернитесь в игру и обновите статус.';
    await bot(settings, 'answerPreCheckoutQuery', answer);
  }
  const message = update.message;
  if (message?.successful_payment) {
    const payment = message.successful_payment;
    const { duplicateCharge } = await orderRequest(env, settings, message.from.id, 'pay', payment);
    if (duplicateCharge) {
      await bot(settings, 'refundStarPayment', { user_id: message.from.id, telegram_payment_charge_id: duplicateCharge });
    }
  }
  if (message?.refunded_payment && message.chat?.type === 'private') {
    await orderRequest(env, settings, message.chat.id, 'refund', message.refunded_payment);
  }
  if (message?.chat?.type === 'private' && /^\/paysupport(?:@\w+)?(?:\s|$)/i.test(message.text || '')) {
    let text = 'По вопросам оплаты обратитесь к владельцу Garden Battle Bot и приложите квитанцию Telegram.';
    const support = env.TELEGRAM_PAYMENT_SUPPORT_USERNAME;
    if (support && /^@?[a-zA-Z0-9_]{5,32}$/.test(support)) {
      text = `Поддержка Garden Battle Fight: https://t.me/${support.replace(/^@/, '')}. Приложите квитанцию Telegram.`;
    }
    await bot(settings, 'sendMessage', { chat_id: message.chat.id, text });
  }
  return json({ ok: true });
}

async function webhookReady(settings, origin, webhookUrl) {
  const info = await bot(settings, 'getWebhookInfo', {});
  const endpoints = [`${origin}${STARS_PATH}webhook`];
  if (settings.test) endpoints.push(`${origin}${TEST_STARS_PATH}webhook`);
  if (!settings.test && !info.url && webhookUrl === endpoints[0]) {
    return bot(settings, 'setWebhook', {
      url: webhookUrl,
      secret_token: await webhookSecret(settings),
      allowed_updates: ['message', 'pre_checkout_query'],
    });
  }
  if (!endpoints.includes(info.url)) return false;
  const updates = info.allowed_updates;
  return !updates?.length || (updates.includes('message') && updates.includes('pre_checkout_query'));
}

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url);
    const legacy = pathname.startsWith(TEST_STARS_PATH);
    if (!legacy && !pathname.startsWith(STARS_PATH)) return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return json({}, 405);
    const settings = telegramSettings(env);
    if (!settings.token || (settings.test && !settings.secret)) return json({}, 503);
    if (legacy && !settings.test) return json({}, 404);
    let action = pathname.slice(STARS_PATH.length);
    if (legacy) action = pathname.slice(TEST_STARS_PATH.length);
    if (!['status', 'invoice', 'webhook'].includes(action)) return json({}, 404);

    try {
      if (action === 'webhook') return await webhook(request, env, settings);
      const { initData } = await request.json();
      const playerId = await telegramUser(initData, settings.token);
      if (!playerId) return json({}, 401);
      if (action === 'status') return json(await orderRequest(env, settings, playerId, 'status'));

      const order = await orderRequest(env, settings, playerId, 'invoice');
      if (!order.payload) return json(order);
      if (!(await webhookReady(settings, origin, env.TELEGRAM_STARS_WEBHOOK_URL))) {
        return json({ error: 'webhook_not_ready' }, 409);
      }
      const invoiceUrl = await bot(settings, 'createInvoiceLink', {
        title: 'Сумеречный друид',
        description: 'Открывает хранителя в Garden Battle Fight.',
        payload: order.payload,
        currency: 'XTR',
        provider_token: '',
        prices: [{ label: 'Сумеречный друид', amount: PRICE }],
      });
      return json({ invoiceUrl });
    } catch {
      return json({}, 502);
    }
  },
};

function matches(order, data) {
  return Boolean(order && order.payload === data.invoice_payload && data.currency === 'XTR' && data.total_amount === PRICE);
}

export class StarsOrders {
  constructor(state) {
    this.storage = state.storage;
  }

  async fetch(request) {
    const { pathname } = new URL(request.url);
    const data = await request.json();
    const result = this.storage.transactionSync(() => {
      const storage = this.storage.kv;
      const stored = storage.get('order');
      const owned = Boolean(stored?.charge && !stored.refunded);
      if (pathname === '/status') return { owned };
      if (pathname === '/invoice') {
        if (owned) return { owned };
        if (stored && !stored.refunded) return { payload: stored.payload };
        const order = { payload: `keeper-${crypto.randomUUID()}` };
        storage.put('order', order);
        return { payload: order.payload };
      }
      if (!matches(stored, data)) return { accepted: false };

      if (pathname === '/approve') {
        if (stored.charge) return { accepted: false };
        if (data.id === stored.queryId) return { accepted: true };
        if (Date.now() < stored.retryAfter) return { accepted: false };
        storage.put('order', { ...stored, queryId: data.id, retryAfter: Date.now() + 5 * 60 * 1000 });
        return { accepted: true };
      }
      if (pathname === '/pay' && stored.queryId) {
        const charge = data.telegram_payment_charge_id;
        if (stored.charge === charge) return {};
        if (stored.charge) return { duplicateCharge: charge };
        storage.put('order', { ...stored, charge });
      }
      if (pathname === '/refund' && stored.charge === data.telegram_payment_charge_id) {
        storage.put('order', { ...stored, refunded: true });
      }
      return {};
    });
    return json(result);
  }
}
