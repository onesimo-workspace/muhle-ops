# 🔧 Troubleshooting: "Failed to Fetch" Error

## Problem
You're getting a "failed to fetch" error when trying to log in or use the app.

## Root Causes & Solutions

### 1. ✅ Supabase Not Running Locally

**Symptoms:** App can't connect to database
**Solution:**

```bash
# Install Supabase CLI (if not installed)
npm install -g supabase

# Start local Supabase
supabase start

# Check status
supabase status
```

### 2. ✅ Wrong Environment Configuration

**Symptoms:** App connects to wrong Supabase instance
**Solution:**

Check your `.env.local` file (should override `.env`):

```bash
# Should contain:
VITE_SUPABASE_URL=http://localhost:54321
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs...
```

If missing, copy from `.env.example` and modify.

### 3. ✅ Test Accounts Not Created

**Symptoms:** Login succeeds but wrong permissions
**Solution:**

```bash
# Get service key
supabase status
# Copy the service_role_key

# Create accounts
export SUPABASE_SERVICE_KEY="your_service_role_key"
npm run seed:dev-accounts
```

### 4. ✅ Port Conflict

**Symptoms:** Supabase starts but app can't connect
**Solution:**

```bash
# Check what's using port 54321
netstat -ano | findstr :54321

# Stop conflicting service or change Supabase port
supabase stop
supabase start --port 54322
```

### 5. ✅ Firewall/Network Issues

**Symptoms:** Works on some networks but not others
**Solution:**

- Check firewall settings
- Try different network (home vs office)
- Disable VPN if active

### 6. ✅ Browser Cache Issues

**Symptoms:** Worked before, now doesn't
**Solution:**

```bash
# Hard refresh browser
Ctrl+Shift+R (Windows/Linux)
Cmd+Shift+R (Mac)

# Or clear browser cache
# Chrome: Settings > Privacy > Clear browsing data
```

### 7. ✅ CORS Issues

**Symptoms:** Works in some browsers but not others
**Solution:**

- Check browser console for CORS errors
- Ensure VITE_SUPABASE_URL matches exactly
- Try incognito/private browsing mode

## Quick Diagnosis Script

Run this to check your setup:

```bash
# 1. Check Supabase
supabase status

# 2. Check environment
cat .env.local

# 3. Check if app can reach Supabase
curl http://localhost:54321/rest/v1/

# 4. Check Node processes
ps aux | grep -E "(supabase|node)"
```

## Emergency Reset

If nothing works, reset everything:

```bash
# Stop everything
supabase stop
pkill -f "vite\|node"

# Clean up
rm -rf .env.local
rm -rf node_modules/.vite

# Restart fresh
cp .env.example .env.local
npm install
supabase start
npm run seed:dev-accounts
npm run dev
```

## Test Login Credentials

After fixing, test with:

```
Email: admin@muhleops.co.za
Password: Dev@12345
```

## Still Having Issues?

1. **Check browser console** - Look for specific error messages
2. **Check terminal output** - Look for connection errors
3. **Check network tab** - See which requests are failing
4. **Try different browser** - Chrome, Firefox, Safari
5. **Check firewall** - Temporarily disable to test

## Prevention

- Always use `.env.local` for local development
- Never commit `.env.local` to git
- Keep Supabase CLI updated: `npm update -g supabase`
- Use the setup script: `./scripts/setup-local-dev.sh`

---

**Status:** ✅ Ready to troubleshoot  
**Last Updated:** April 4, 2026