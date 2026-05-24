# Mock Company Enrichment API — Deployment Guide

This is a simple Node.js/Express API that serves company data for the Salesforce developer assessment.

---

## Quick Start (Local)

```bash
cd mock-api
npm install
npm start
```

The server starts on `http://localhost:3000`.

### Test it:
```bash
curl "http://localhost:3000/v2?api_key=sf-assessment-key-2025&domain=stripe.com"
```

---

## Deploy to Render.com (Free)

Render.com offers a free tier for web services. No credit card required.

### Step-by-Step:

#### 1. Create a GitHub Repository

1. Go to [github.com/new](https://github.com/new)
2. Create a new **private** repository (e.g., `lead-enrichment-api`)
3. Push the `mock-api/` folder contents to this repo:

```bash
cd mock-api
git init
git add .
git commit -m "Initial commit - mock enrichment API"
git remote add origin https://github.com/YOUR_USERNAME/lead-enrichment-api.git
git branch -M main
git push -u origin main
```

#### 2. Sign Up on Render.com

1. Go to [render.com](https://render.com)
2. Sign up with your GitHub account (easiest — grants repo access automatically)

#### 3. Create a New Web Service

1. Click **"New +"** → **"Web Service"**
2. Connect your GitHub repository (`lead-enrichment-api`)
3. Configure:
   - **Name:** `lead-enrichment-api` (this becomes part of your URL)
   - **Region:** Pick closest to your office (e.g., Oregon for US West)
   - **Branch:** `main`
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Plan:** Select **Free**

4. (Optional) Add Environment Variable:
   - Key: `API_KEY`
   - Value: `sf-assessment-key-2025`
   - *If you don't set this, the default in code is used*

5. Click **"Create Web Service"**

#### 4. Wait for Deploy

- First deploy takes 2-3 minutes
- Once complete, you'll see: `Your service is live 🎉`
- Your URL will be: `https://lead-enrichment-api.onrender.com`

#### 5. Test Your Deployed API

```bash
curl "https://lead-enrichment-api.onrender.com/v2?api_key=sf-assessment-key-2025&domain=stripe.com"
```

Expected response:
```json
{
  "domain": "stripe.com",
  "company_name": "Stripe",
  "industry": "Financial Technology",
  "employee_count": 7000,
  "employee_range": "5K-10K",
  "country": "United States",
  "logo": "https://logo.clearbit.com/stripe.com",
  "confidence_score": 0.98
}
```

---

## Important Notes

### Cold Starts (Free Tier)
- Render free tier **spins down after 15 minutes of inactivity**
- First request after inactivity takes **~30 seconds** (cold start)
- **Before the assessment:** Make a warm-up request 5 minutes before the candidate arrives

### Warm-up Script
Run this before the interview starts:
```bash
curl "https://YOUR-APP.onrender.com/v2?api_key=sf-assessment-key-2025&domain=salesforce.com"
```

### Rate Limiting
- 1 request per second per IP
- Returns 429 if exceeded
- This is intentional — tests candidate's error handling

### Random Errors
- ~5% of requests return 500 (random)
- This is intentional — tests candidate's retry/error handling

---

## API Reference

### `GET /v2`

| Param    | Required | Description |
|----------|----------|-------------|
| api_key  | Yes      | `sf-assessment-key-2025` |
| domain   | Yes      | Company domain (e.g., `stripe.com`) |
| fields   | No       | Comma-separated: `company_name,industry,employee_count,employee_range,country,logo,confidence_score` |

### Status Codes

| Code | Meaning |
|------|---------|
| 200  | Success |
| 400  | Missing domain parameter |
| 401  | Invalid/missing API key |
| 404  | Domain not in database |
| 429  | Rate limit (1 req/sec) |
| 500  | Random server error |

### Dataset Stats
- **283 companies** in the database
- ~20% have null `employee_count` and `employee_range`
- ~25% have null `logo`
- ~10% have `confidence_score` below 0.6

---

## Updating the Dataset

Edit `companies.json` in this folder. Push to GitHub → Render auto-deploys.

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| 30s delay on first request | Normal cold start. Warm up before interview. |
| All requests return 500 | Check Render logs: Dashboard → your service → Logs |
| `npm install` fails | Ensure `engines.node` matches Render's Node version |
| API key not working | Check env variable on Render or default in `server.js` |
