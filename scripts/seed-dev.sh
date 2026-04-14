#!/bin/bash
# ⚠️  DEVELOPMENT ONLY - DO NOT USE IN PRODUCTION ⚠️
#
# Seed Development Accounts Launcher
# 
# This script sets up environment variables and runs the seed script
# to create development test accounts in your local Supabase instance.
#
# Usage:
#   ./scripts/seed-dev.sh
#
# Requirements:
#   - .env.local file with VITE_SUPABASE_URL
#   - SUPABASE_SERVICE_KEY environment variable set
#

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${YELLOW}⚠️  DEVELOPMENT MODE - TEST ACCOUNTS ONLY${NC}\n"

# Load environment variables from .env.local
if [ -f .env.local ]; then
  export $(cat .env.local | xargs)
  echo -e "${GREEN}✅ Loaded .env.local${NC}"
else
  echo -e "${RED}❌ Error: .env.local not found${NC}"
  exit 1
fi

# Check for Supabase service key
if [ -z "$SUPABASE_SERVICE_KEY" ]; then
  echo -e "${RED}❌ Error: SUPABASE_SERVICE_KEY not set${NC}"
  echo "Set it with: export SUPABASE_SERVICE_KEY=your_key"
  exit 1
fi

if [ -z "$VITE_SUPABASE_URL" ]; then
  echo -e "${RED}❌ Error: VITE_SUPABASE_URL not found in .env.local${NC}"
  exit 1
fi

echo -e "${GREEN}✅ Supabase URL: $VITE_SUPABASE_URL${NC}"
echo -e "${BLUE}📝 Running seed script...${NC}\n"

# Run the TypeScript seed script
npx ts-node scripts/seed-dev-accounts.ts

if [ $? -eq 0 ]; then
  echo -e "\n${GREEN}✅ Seeding complete!${NC}"
  echo -e "${BLUE}🌐 Start your app with: npm run dev${NC}"
else
  echo -e "\n${RED}❌ Seeding failed${NC}"
  exit 1
fi
