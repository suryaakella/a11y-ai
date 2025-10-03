#!/bin/bash

echo "🚀 Setting up a11y-ai for testing..."

# Create .env file with demo configuration
cat > .env << EOF
PORT=3000
LLM_ENABLE=true
PDF_ENABLE=false
REPORT_BASE_DIR=./reports

# Optional API Keys (uncomment and add your keys)
# PSI_API_KEY=your_google_api_key_here
# HUGGINGFACE_API_KEY=your_huggingface_token_here
# WAVE_KEY=your_wave_api_key_here
EOF

echo "✅ Created .env file with demo configuration"
echo ""
echo "📝 To enable full functionality, edit .env and add:"
echo "   - PSI_API_KEY for PageSpeed Insights scanning"
echo "   - HUGGINGFACE_API_KEY for AI enrichment"
echo "   - WAVE_KEY for WAVE accessibility scanning"
echo ""
echo "🧪 To test with demo data (no API keys needed):"
echo "   curl -X POST http://localhost:3000/scan \\"
echo "     -H 'Content-Type: application/json' \\"
echo "     -d '{\"url\": \"https://example.com\", \"providers\": [\"demo\"]}'"
echo ""
echo "🎯 Starting server..."
yarn dev

