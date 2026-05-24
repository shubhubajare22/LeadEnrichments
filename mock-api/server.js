/**
 * Mock Company Enrichment API
 *
 * PURPOSE: Simulates a company data enrichment service for Salesforce developer assessments.
 *
 * FEATURES:
 * - Serves company data from a static JSON dataset
 * - API key authentication
 * - Rate limiting (1 req/sec per IP)
 * - Random 500 errors (~5% of requests)
 * - 404 for unknown domains
 * - Field filtering via query param
 *
 * DEPLOYMENT: Render.com (free tier)
 * See README.md for deployment instructions.
 */

const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Load Company Data ───
const companies = require("./companies.json");

// Build a lookup map for O(1) domain lookups
const companyMap = new Map();
companies.forEach((company) => {
  companyMap.set(company.domain.toLowerCase(), company);
});

// ─── Rate Limiting (in-memory, per IP) ───
const rateLimitMap = new Map(); // IP → timestamp of last request
const RATE_LIMIT_MS = 1000; // 1 second between requests per IP

/**
 * Simple rate limiter middleware.
 * Tracks last request time per IP. Returns 429 if called within 1 second.
 *
 * NOTE: In-memory rate limiting resets on server restart.
 * For production, use Redis or a proper rate limiting service.
 */
function rateLimiter(req, res, next) {
  const clientIp = req.ip || req.connection.remoteAddress;
  const now = Date.now();
  const lastRequest = rateLimitMap.get(clientIp);

  if (lastRequest && now - lastRequest < RATE_LIMIT_MS) {
    return res.status(429).json({
      error: "Rate limit exceeded",
      message: "Maximum 1 request per second. Please wait and retry.",
      retry_after_ms: RATE_LIMIT_MS - (now - lastRequest),
    });
  }

  rateLimitMap.set(clientIp, now);
  next();
}

// Clean up rate limit entries every 60 seconds to prevent memory leak
setInterval(() => {
  const now = Date.now();
  for (const [ip, timestamp] of rateLimitMap.entries()) {
    if (now - timestamp > 60000) {
      rateLimitMap.delete(ip);
    }
  }
}, 60000);

// ─── Random Error Simulator ───
const RANDOM_ERROR_RATE = 0.05; // 5% chance of random 500

function shouldSimulateError() {
  return Math.random() < RANDOM_ERROR_RATE;
}

// ─── API Key Validation ───
const VALID_API_KEY = process.env.API_KEY || "sf-assessment-key-2025";

// ═══════════════════════════════════════════════════════════════════════════════
// ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Health check endpoint — useful for verifying the server is running.
 * Render.com uses this to confirm the service is healthy.
 */
app.get("/", (req, res) => {
  res.json({
    service: "Company Enrichment API",
    version: "v2",
    status: "healthy",
    endpoints: {
      enrichment: "GET /v2?domain=...&fields=...",
    },
    authentication: {
      header: "X-API-Key: <your-api-key>",
      alternative: "Authorization: Bearer <your-api-key>",
      query_param: "api_key=<your-api-key> (deprecated)",
    },
  });
});

/**
 * GET /v2 — Main enrichment endpoint
 *
 * Authentication (checked in order):
 * 1. X-API-Key header (recommended)
 * 2. Authorization: Bearer <key> header
 * 3. api_key query parameter (deprecated, backward compat)
 *
 * Query Parameters:
 * - domain (required): Company domain to look up
 * - fields (optional): Comma-separated list of fields to return
 *
 * Responses:
 * - 200: Company data (filtered if fields param provided)
 * - 401: Invalid or missing API key
 * - 404: Domain not found
 * - 429: Rate limit exceeded
 * - 500: Random server error (simulated)
 */
app.get("/v2", rateLimiter, (req, res) => {
  const { api_key, domain, fields } = req.query;

  // ─── Step 1: Extract API key from header or query param ───
  // Priority: X-API-Key header > Authorization Bearer > query param
  let providedKey = req.headers["x-api-key"];

  if (!providedKey) {
    const authHeader = req.headers["authorization"];
    if (authHeader && authHeader.startsWith("Bearer ")) {
      providedKey = authHeader.substring(7);
    }
  }

  if (!providedKey) {
    providedKey = api_key; // fallback to query param (deprecated)
  }

  // ─── Step 2: Validate API key ───
  if (!providedKey) {
    return res.status(401).json({
      error: "Authentication required",
      message:
        "Provide API key via X-API-Key header, Authorization: Bearer header, or api_key query parameter.",
    });
  }

  if (providedKey !== VALID_API_KEY) {
    return res.status(401).json({
      error: "Invalid API key",
      message: "The provided API key is not valid.",
    });
  }

  // ─── Step 3: Validate domain parameter ───
  if (!domain) {
    return res.status(400).json({
      error: "Missing parameter",
      message: "The domain query parameter is required.",
    });
  }

  // ─── Step 4: Simulate random 500 error (~5% of requests) ───
  if (shouldSimulateError()) {
    return res.status(500).json({
      error: "Internal server error",
      message: "An unexpected error occurred. Please retry.",
    });
  }

  // ─── Step 5: Look up domain in dataset ───
  const normalizedDomain = domain.toLowerCase().trim();
  const company = companyMap.get(normalizedDomain);

  if (!company) {
    return res.status(404).json({
      error: "Domain not found",
      message: `No company data found for domain: ${domain}`,
      domain: domain,
    });
  }

  // ─── Step 5: Filter fields if requested ───
  let responseData = { ...company };

  if (fields) {
    const requestedFields = fields.split(",").map((f) => f.trim());
    const filteredData = { domain: company.domain }; // Always include domain

    requestedFields.forEach((field) => {
      // Map field names to data properties
      if (Object.prototype.hasOwnProperty.call(company, field)) {
        filteredData[field] = company[field];
      }
    });

    responseData = filteredData;
  }

  // ─── Step 6: Return response ───
  res.json(responseData);
});

// ─── 404 handler for all other routes ───
app.use((req, res) => {
  res.status(404).json({
    error: "Not found",
    message: `Endpoint ${req.method} ${req.path} does not exist. Use GET /v2.`,
  });
});

// ─── Start Server ───
app.listen(PORT, () => {
  console.log(`✅ Company Enrichment API running on port ${PORT}`);
  console.log(`📊 Loaded ${companies.length} companies`);
  console.log(`🔑 API Key: ${VALID_API_KEY}`);
  console.log(`⚡ Rate limit: 1 request/second per IP`);
  console.log(`💥 Random error rate: ${RANDOM_ERROR_RATE * 100}%`);
});
