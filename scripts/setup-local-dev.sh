#!/bin/bash
# 🚀 MuhleOps Local Development Setup
# This script sets up Supabase locally and creates test accounts

echo "🚀 Setting up MuhleOps for Local Development"
echo "=============================================="

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "❌ Supabase CLI not found!"
    echo ""
    echo "Install Supabase CLI first:"
    echo "npm install -g supabase"
    echo ""
    echo "Or download from: https://supabase.com/docs/guides/cli/getting-started"
    exit 1
fi

echo "✅ Supabase CLI found"

# Check if already running
if supabase status &> /dev/null; then
    echo "✅ Supabase is already running"
else
    echo "🔄 Starting Supabase locally..."
    supabase start

    if [ $? -ne 0 ]; then
        echo "❌ Failed to start Supabase"
        echo "Try: supabase start --ignore-health-check"
        exit 1
    fi
fi

echo ""
echo "📊 Supabase Status:"
supabase status

echo ""
echo "🔑 Getting service key..."
SERVICE_KEY=$(supabase status --json 2>/dev/null | jq -r '.services[0].config.jwt_secret' 2>/dev/null)

if [ -z "$SERVICE_KEY" ] || [ "$SERVICE_KEY" = "null" ]; then
    echo "❌ Could not get service key automatically"
    echo ""
    echo "Get it manually:"
    echo "supabase status"
    echo "Copy the 'service_role_key' value"
    echo ""
    echo "Then run:"
    echo "export SUPABASE_SERVICE_KEY='your_key_here'"
    echo "npm run seed:dev-accounts"
    exit 1
fi

echo "✅ Service key obtained"

# Set environment variable and run seed
echo ""
echo "🌱 Creating test accounts..."
export SUPABASE_SERVICE_KEY="$SERVICE_KEY"
npm run seed:dev-accounts

if [ $? -eq 0 ]; then
    echo ""
    echo "🎉 Setup Complete!"
    echo ""
    echo "📋 Test Accounts Created:"
    echo "Email: admin@muhleops.co.za"
    echo "Password: Dev@12345"
    echo ""
    echo "Email: manager@muhleops.co.za"
    echo "Password: Dev@12345"
    echo ""
    echo "🚀 Start the app:"
    echo "npm run dev"
    echo ""
    echo "🌐 Visit: http://localhost:5173"
else
    echo "❌ Account creation failed"
    exit 1
fi