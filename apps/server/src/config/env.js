import { PLANS } from '@attravoya/constants';
import { z } from 'zod';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);
const RESERVED_EXACT_HOSTNAMES = new Set(['example.com', 'example.net', 'example.org']);
const RESERVED_HOST_SUFFIXES = ['.example', '.invalid', '.test'];

const strictBoolean = z.preprocess((value) => {
  if (value === undefined || value === '') return false;
  if (value === true || value === false) return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
  }
  return value;
}, z.boolean());

const optionalSecret = (minimum, maximum) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().min(minimum).max(maximum).optional(),
  );

const optionalPositiveInteger = (maximum) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.coerce.number().int().min(1).max(maximum).optional(),
  );

const optionalStripePriceId = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z
    .string()
    .trim()
    .min(8)
    .max(255)
    .regex(/^price_[A-Za-z0-9]+$/, 'Use a Stripe Price ID beginning with price_')
    .optional(),
);

const optionalRevenueCatAppId = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).max(255).optional(),
);

const optionalRevenueCatAndroidProductId = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z
    .string()
    .trim()
    .min(3)
    .max(200)
    .regex(
      /^(?!android\.test)[a-z0-9][a-z0-9._]{0,39}:[a-z0-9][a-z0-9-]*$/,
      'Use a RevenueCat Google Play subscription identifier in subscription_id:base-plan-id form',
    )
    .optional(),
);

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_HOST: z.string().trim().min(1).default('0.0.0.0'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  SHUTDOWN_GRACE_MS: z.coerce.number().int().min(1000).max(120000).default(25000),
  MAINTENANCE_MODE: strictBoolean,
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  WEB_URL: z.string().url(),
  ADMIN_URL: z.string().url(),
  API_URL: z.string().url(),
  DATABASE_URL: z.string().trim().min(1),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
  DB_POOL_CONNECTION_TIMEOUT_MS: z.coerce.number().int().min(500).max(30000).default(5000),
  JWT_ACCESS_SECRET: z.string().min(32),
  COOKIE_SECRET: z.string().min(32),
  DATA_ENCRYPTION_KEY: z.string().min(32),
  JWT_ACCESS_TTL: z
    .string()
    .trim()
    .regex(/^\d+[smhd]$/, 'Use a duration such as 15m, 1h, or 1d')
    .default('15m'),
  AUTH_REFRESH_SESSION_DAYS: z.coerce.number().int().min(1).max(180).default(30),
  JWT_ISSUER: z.string().trim().min(1).default('attravoya-pro-api'),
  JWT_AUDIENCE: z.string().trim().min(1).default('attravoya-pro'),
  COOKIE_DOMAIN: z.string().trim().min(1).optional(),

  STRIPE_WEBHOOK_ENABLED: strictBoolean,
  STRIPE_WEBHOOK_SECRET: optionalSecret(16, 512),
  STRIPE_WEBHOOK_TOLERANCE_SECONDS: z.coerce.number().int().min(0).max(900).default(300),

  // RevenueCat webhook ingress is independently opt-in. The signing secret is
  // server-only and authenticates exact raw webhook bytes before any JSON trust.
  REVENUECAT_WEBHOOK_ENABLED: strictBoolean,
  REVENUECAT_WEBHOOK_SIGNING_SECRET: optionalSecret(32, 512),
  REVENUECAT_WEBHOOK_TOLERANCE_SECONDS: z.coerce.number().int().min(0).max(900).default(300),
  REVENUECAT_ANDROID_APP_ID: optionalRevenueCatAppId,

  // Purchase creation remains opt-in and disabled by default. These values are
  // server-only configuration; clients must never choose Stripe prices directly.
  STRIPE_PURCHASE_ENABLED: strictBoolean,
  STRIPE_SECRET_KEY: optionalSecret(16, 512),
  STRIPE_PRO_MONTHLY_PRICE_ID: optionalStripePriceId,
  STRIPE_PRO_YEARLY_PRICE_ID: optionalStripePriceId,

  // RevenueCat/Google Play product mapping is server-owned configuration only.
  // These identifiers do not enable purchases and are never entitlement proof.
  REVENUECAT_ANDROID_PRO_MONTHLY_PRODUCT_ID: optionalRevenueCatAndroidProductId,
  REVENUECAT_ANDROID_PRO_YEARLY_PRODUCT_ID: optionalRevenueCatAndroidProductId,

  // Provider selection is environment-driven so development providers can be
  // replaced for public/commercial launch without rewriting application code.
  MAPS_PROVIDER: z.string().trim().min(1).default('geoapify'),
  PLACES_PROVIDER: z.string().trim().min(1).default('geoapify'),
  ACCOMMODATION_PROVIDER: z.string().trim().min(1).default('geoapify'),
  WEATHER_PROVIDER: z.string().trim().min(1).default('openmeteo'),
  CURRENCY_PROVIDER: z.string().trim().min(1).default('frankfurter'),
  TRANSLATION_PROVIDER: z.string().trim().min(1).default('libretranslate'),
  EVENTS_PROVIDER: z.string().trim().min(1).default('ticketmaster'),
  NEWS_PROVIDER: z.string().trim().min(1).default('newsdata'),
  IMAGE_PROVIDER: z.string().trim().min(1).default('pexels'),
  EMAIL_PROVIDER: z.string().trim().min(1).default('resend'),
  FLIGHT_PROVIDER: z.string().trim().min(1).default('none'),
  PLANNER_QUOTE_URL: z.string().trim().optional(),
  PLANNER_QUOTE_TOKEN: optionalSecret(32, 512),

  GEOAPIFY_API_KEY: z.string().trim().optional(),
  TICKETMASTER_API_KEY: z.string().trim().optional(),
  NEWSDATA_API_KEY: z.string().trim().optional(),
  PEXELS_API_KEY: z.string().trim().optional(),
  RESEND_API_KEY: z.string().trim().optional(),
  EMAIL_FROM: z.string().trim().optional(),
  LIBRETRANSLATE_URL: z.string().url().default('http://localhost:5001'),

  GEOAPIFY_REQUEST_BUDGET_MAX: optionalPositiveInteger(100_000_000),
  GEOAPIFY_REQUEST_BUDGET_WINDOW_SECONDS: optionalPositiveInteger(2_592_000),
  TICKETMASTER_REQUEST_BUDGET_MAX: optionalPositiveInteger(100_000_000),
  TICKETMASTER_REQUEST_BUDGET_WINDOW_SECONDS: optionalPositiveInteger(2_592_000),
  NEWSDATA_REQUEST_BUDGET_MAX: optionalPositiveInteger(100_000_000),
  NEWSDATA_REQUEST_BUDGET_WINDOW_SECONDS: optionalPositiveInteger(2_592_000),
  PEXELS_REQUEST_BUDGET_MAX: optionalPositiveInteger(100_000_000),
  PEXELS_REQUEST_BUDGET_WINDOW_SECONDS: optionalPositiveInteger(2_592_000),
  RESEND_REQUEST_BUDGET_MAX: optionalPositiveInteger(100_000_000),
  RESEND_REQUEST_BUDGET_WINDOW_SECONDS: optionalPositiveInteger(2_592_000),

  PROVIDER_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
  PROVIDER_RETRY_MAX: z.coerce.number().int().min(0).max(5).default(2),
  WEATHER_CACHE_TTL_SECONDS: z.coerce.number().int().min(30).max(86400).default(600),
  CURRENCY_CACHE_TTL_SECONDS: z.coerce.number().int().min(60).max(604800).default(21600),
  PLACES_CACHE_TTL_SECONDS: z.coerce.number().int().min(30).max(86400).default(3600),
  EVENTS_CACHE_TTL_SECONDS: z.coerce.number().int().min(30).max(86400).default(3600),
  NEWS_CACHE_TTL_SECONDS: z.coerce.number().int().min(30).max(86400).default(1800),
  IMAGES_CACHE_TTL_SECONDS: z.coerce.number().int().min(300).max(604800).default(86400),
});

const REQUEST_BUDGET_CONFIGS = [
  { provider: 'geoapify', prefix: 'GEOAPIFY' },
  { provider: 'ticketmaster', prefix: 'TICKETMASTER' },
  { provider: 'newsdata', prefix: 'NEWSDATA' },
  { provider: 'pexels', prefix: 'PEXELS' },
  { provider: 'resend', prefix: 'RESEND' },
];

function isReservedHostname(hostname) {
  const normalized = hostname.toLowerCase();

  return (
    RESERVED_EXACT_HOSTNAMES.has(normalized) ||
    RESERVED_HOST_SUFFIXES.some((suffix) => normalized.endsWith(suffix))
  );
}

function validateProductionPublicOrigins(environment) {
  if (environment.NODE_ENV !== 'production') return;

  for (const field of ['WEB_URL', 'ADMIN_URL', 'API_URL']) {
    const url = new URL(environment[field]);

    if (
      url.protocol !== 'https:' ||
      LOOPBACK_HOSTS.has(url.hostname.toLowerCase()) ||
      isReservedHostname(url.hostname) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.pathname !== '/' && url.pathname !== '')
    ) {
      throw new Error(
        `Invalid AttraVoya Pro server environment:\n${field}: production must use a non-local, non-placeholder HTTPS origin without credentials, path, query, or fragment.`,
      );
    }
  }
}

function formatEnvironmentErrors(error) {
  return error.issues
    .map((issue) => `${issue.path.join('.') || 'environment'}: ${issue.message}`)
    .join('\n');
}

function budgetFields(prefix) {
  return {
    maxField: `${prefix}_REQUEST_BUDGET_MAX`,
    windowField: `${prefix}_REQUEST_BUDGET_WINDOW_SECONDS`,
  };
}

function validateProviderBudgetPairs(environment) {
  const incomplete = [];

  for (const { prefix } of REQUEST_BUDGET_CONFIGS) {
    const { maxField, windowField } = budgetFields(prefix);
    const hasMax = environment[maxField] !== undefined;
    const hasWindow = environment[windowField] !== undefined;
    if (hasMax !== hasWindow) incomplete.push(`${maxField} and ${windowField}`);
  }

  if (incomplete.length) {
    throw new Error(
      `Invalid AttraVoya Pro server environment:\n${incomplete.join(', ')}: configure both request-budget values together.`,
    );
  }
}

function selectedCredentialedProviders(environment) {
  const selected = new Set();

  if (
    [environment.MAPS_PROVIDER, environment.PLACES_PROVIDER, environment.ACCOMMODATION_PROVIDER]
      .map((value) => value.toLowerCase())
      .includes('geoapify')
  ) {
    selected.add('geoapify');
  }
  if (environment.EVENTS_PROVIDER === 'ticketmaster') selected.add('ticketmaster');
  if (environment.NEWS_PROVIDER === 'newsdata') selected.add('newsdata');
  if (environment.IMAGE_PROVIDER === 'pexels') selected.add('pexels');
  if (environment.EMAIL_PROVIDER === 'resend') selected.add('resend');

  return selected;
}

function validateProductionProviderCredentials(environment) {
  if (environment.NODE_ENV !== 'production') return;

  const selected = selectedCredentialedProviders(environment);
  const missing = [];

  for (const [provider, credential] of [
    ['geoapify', 'GEOAPIFY_API_KEY'],
    ['ticketmaster', 'TICKETMASTER_API_KEY'],
    ['newsdata', 'NEWSDATA_API_KEY'],
    ['pexels', 'PEXELS_API_KEY'],
  ]) {
    if (selected.has(provider) && !environment[credential]?.trim()) {
      missing.push(credential);
    }
  }

  if (missing.length) {
    throw new Error(
      `Invalid AttraVoya Pro server environment:\n${missing.join(', ')}: required in production when the corresponding provider is selected.`,
    );
  }
}

function validateProductionProviderBudgets(environment) {
  if (environment.NODE_ENV !== 'production') return;

  const selected = selectedCredentialedProviders(environment);
  const missing = [];

  for (const { provider, prefix } of REQUEST_BUDGET_CONFIGS) {
    if (!selected.has(provider)) continue;
    const { maxField, windowField } = budgetFields(prefix);
    if (environment[maxField] === undefined || environment[windowField] === undefined) {
      missing.push(`${maxField} and ${windowField}`);
    }
  }

  if (missing.length) {
    throw new Error(
      `Invalid AttraVoya Pro server environment:\n${missing.join(', ')}: required in production when the corresponding credentialed provider is enabled.`,
    );
  }
}

function validateStripeWebhookConfiguration(environment) {
  if (!environment.STRIPE_WEBHOOK_ENABLED) return;

  if (!environment.STRIPE_WEBHOOK_SECRET?.trim()) {
    throw new Error(
      'Invalid AttraVoya Pro server environment:\nSTRIPE_WEBHOOK_SECRET: required when STRIPE_WEBHOOK_ENABLED=true.',
    );
  }
}

function validateStripePurchaseConfiguration(environment) {
  if (!environment.STRIPE_PURCHASE_ENABLED) return;

  const missing = [
    !environment.STRIPE_SECRET_KEY?.trim() ? 'STRIPE_SECRET_KEY' : null,
    !environment.STRIPE_PRO_MONTHLY_PRICE_ID?.trim() ? 'STRIPE_PRO_MONTHLY_PRICE_ID' : null,
    !environment.STRIPE_PRO_YEARLY_PRICE_ID?.trim() ? 'STRIPE_PRO_YEARLY_PRICE_ID' : null,
  ].filter(Boolean);

  if (missing.length) {
    throw new Error(
      `Invalid AttraVoya Pro server environment:\n${missing.join(', ')}: required when STRIPE_PURCHASE_ENABLED=true.`,
    );
  }

  if (environment.STRIPE_PRO_MONTHLY_PRICE_ID === environment.STRIPE_PRO_YEARLY_PRICE_ID) {
    throw new Error(
      'Invalid AttraVoya Pro server environment:\nSTRIPE_PRO_MONTHLY_PRICE_ID and STRIPE_PRO_YEARLY_PRICE_ID must be different.',
    );
  }

  if (!environment.STRIPE_WEBHOOK_ENABLED || !environment.STRIPE_WEBHOOK_SECRET?.trim()) {
    throw new Error(
      'Invalid AttraVoya Pro server environment:\nSTRIPE_WEBHOOK_ENABLED=true with STRIPE_WEBHOOK_SECRET is required before Stripe purchase creation can be enabled.',
    );
  }

  const webUrl = new URL(environment.WEB_URL);
  if (!['http:', 'https:'].includes(webUrl.protocol) || webUrl.username || webUrl.password) {
    throw new Error(
      'Invalid AttraVoya Pro server environment:\nWEB_URL must be an HTTP(S) origin without embedded credentials for Stripe checkout returns.',
    );
  }

  if (environment.NODE_ENV === 'production' && webUrl.protocol !== 'https:') {
    throw new Error(
      'Invalid AttraVoya Pro server environment:\nWEB_URL must use HTTPS when Stripe purchase creation is enabled in production.',
    );
  }
}

function validateRevenueCatWebhookConfiguration(environment) {
  if (!environment.REVENUECAT_WEBHOOK_ENABLED) return;

  if (!environment.REVENUECAT_WEBHOOK_SIGNING_SECRET?.trim()) {
    throw new Error(
      'Invalid AttraVoya Pro server environment:\nREVENUECAT_WEBHOOK_SIGNING_SECRET: required when REVENUECAT_WEBHOOK_ENABLED=true.',
    );
  }

  if (!environment.REVENUECAT_ANDROID_APP_ID) {
    throw new Error(
      'Invalid AttraVoya Pro server environment:\nREVENUECAT_ANDROID_APP_ID: required when REVENUECAT_WEBHOOK_ENABLED=true.',
    );
  }

  if (
    !environment.REVENUECAT_ANDROID_PRO_MONTHLY_PRODUCT_ID ||
    !environment.REVENUECAT_ANDROID_PRO_YEARLY_PRODUCT_ID
  ) {
    throw new Error(
      'Invalid AttraVoya Pro server environment:\nRevenueCat Android product mapping is required when REVENUECAT_WEBHOOK_ENABLED=true.',
    );
  }
}

function validateRevenueCatAndroidProductConfiguration(environment) {
  const monthly = environment.REVENUECAT_ANDROID_PRO_MONTHLY_PRODUCT_ID;
  const yearly = environment.REVENUECAT_ANDROID_PRO_YEARLY_PRODUCT_ID;
  const configuredCount = Number(Boolean(monthly)) + Number(Boolean(yearly));

  if (configuredCount === 1) {
    throw new Error(
      'Invalid AttraVoya Pro server environment:\nREVENUECAT_ANDROID_PRO_MONTHLY_PRODUCT_ID and REVENUECAT_ANDROID_PRO_YEARLY_PRODUCT_ID must be configured together.',
    );
  }

  if (configuredCount === 2 && monthly === yearly) {
    throw new Error(
      'Invalid AttraVoya Pro server environment:\nREVENUECAT_ANDROID_PRO_MONTHLY_PRODUCT_ID and REVENUECAT_ANDROID_PRO_YEARLY_PRODUCT_ID must be different.',
    );
  }
}

function validateProductionEmailConfiguration(environment) {
  if (environment.NODE_ENV !== 'production') return;

  if (environment.EMAIL_PROVIDER !== 'resend') {
    throw new Error(
      "Invalid AttraVoya Pro server environment:\nEMAIL_PROVIDER: production currently requires 'resend' for account verification and password reset.",
    );
  }

  const missing = [
    !environment.RESEND_API_KEY?.trim() ? 'RESEND_API_KEY' : null,
    !environment.EMAIL_FROM?.trim() ? 'EMAIL_FROM' : null,
  ].filter(Boolean);

  if (missing.length) {
    throw new Error(
      `Invalid AttraVoya Pro server environment:\n${missing.join(', ')}: required in production for transactional authentication email.`,
    );
  }
}

export function revenueCatAndroidProductIdsFromEnvironment(environment) {
  const monthly = environment.REVENUECAT_ANDROID_PRO_MONTHLY_PRODUCT_ID;
  const yearly = environment.REVENUECAT_ANDROID_PRO_YEARLY_PRODUCT_ID;

  if (!monthly && !yearly) return Object.freeze({});

  return Object.freeze({
    [PLANS.PRO_MONTHLY]: monthly,
    [PLANS.PRO_YEARLY]: yearly,
  });
}

export function stripePurchasePriceIdsFromEnvironment(environment) {
  if (!environment.STRIPE_PURCHASE_ENABLED) return Object.freeze({});

  return Object.freeze({
    [PLANS.PRO_MONTHLY]: environment.STRIPE_PRO_MONTHLY_PRICE_ID,
    [PLANS.PRO_YEARLY]: environment.STRIPE_PRO_YEARLY_PRICE_ID,
  });
}

export function stripeCheckoutReturnUrlsFromEnvironment(environment) {
  if (!environment.STRIPE_PURCHASE_ENABLED) return Object.freeze({});

  const premiumUrl = new URL('/premium', environment.WEB_URL);
  premiumUrl.search = '';
  premiumUrl.hash = '';
  const premiumBase = premiumUrl.toString();

  return Object.freeze({
    successUrl: `${premiumBase}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${premiumBase}?checkout=cancelled`,
  });
}

export function providerRequestBudgetPoliciesFromEnvironment(environment) {
  const configured = {};

  for (const { provider, prefix } of REQUEST_BUDGET_CONFIGS) {
    const { maxField, windowField } = budgetFields(prefix);
    const maxRequests = environment[maxField];
    const windowSeconds = environment[windowField];
    if (maxRequests === undefined || windowSeconds === undefined) continue;

    configured[provider] = {
      maxRequests,
      windowMs: windowSeconds * 1000,
    };
  }

  return configured;
}

/**
 * Validate security-sensitive configuration once during process startup.
 * Failing early is safer than allowing the API to boot with missing secrets
 * and discovering the problem only when an authenticated request arrives.
 */
export function loadEnvironment(source = process.env) {
  const result = environmentSchema.safeParse(source);

  if (!result.success) {
    throw new Error(
      `Invalid AttraVoya Pro server environment:\n${formatEnvironmentErrors(result.error)}`,
    );
  }

  validateProviderBudgetPairs(result.data);
  validateProductionPublicOrigins(result.data);
  validateStripeWebhookConfiguration(result.data);
  validateStripePurchaseConfiguration(result.data);
  validateRevenueCatAndroidProductConfiguration(result.data);
  validateRevenueCatWebhookConfiguration(result.data);
  validateProductionEmailConfiguration(result.data);
  validateProductionProviderCredentials(result.data);
  validateProductionProviderBudgets(result.data);
  return Object.freeze(result.data);
}

export const env = loadEnvironment();
