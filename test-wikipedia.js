// Test script to scan Wikipedia with Google AI
import fetch from 'node-fetch';

const testUrl = 'http://localhost:3000';

async function testWikipediaScan() {
  console.log('🌐 Testing a11y-ai with Wikipedia...\n');
  
  // Test health endpoint
  console.log('1. Testing health endpoint...');
  try {
    const healthResponse = await fetch(`${testUrl}/health`);
    const health = await healthResponse.json();
    console.log('✅ Health check passed:', health);
  } catch (error) {
    console.log('❌ Health check failed:', error.message);
    return;
  }
  
  // Test scan with Wikipedia
  console.log('\n2. Scanning Wikipedia with PSI + Google AI...');
  try {
    const scanResponse = await fetch(`${testUrl}/scan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: 'https://en.wikipedia.org/wiki/Accessibility',
        strategy: 'mobile',
        providers: ['psi'],
        ai: { enabled: true }
      })
    });
    
    const result = await scanResponse.json();
    
    if (scanResponse.ok) {
      console.log('✅ Scan completed successfully!');
      console.log('📊 Summary:', result.summary);
      console.log('📁 Reports generated in:', result.reportPaths.dir);
      console.log('🔍 Issues found:', result.issues.length);
      
      if (result.issues.length > 0) {
        console.log('\n📋 Sample issues with AI enrichment:');
        result.issues.slice(0, 3).forEach((issue, index) => {
          console.log(`\n${index + 1}. ${issue.title}`);
          console.log(`   Impact: ${issue.impact}`);
          if (issue.ai) {
            console.log(`   WCAG: ${issue.ai.wcag}`);
            console.log(`   Priority: ${issue.ai.priority}`);
            console.log(`   Why it matters: ${issue.ai.whyItMatters}`);
            if (issue.ai.remediation && issue.ai.remediation.length > 0) {
              console.log(`   Fix: ${issue.ai.remediation[0]}`);
            }
          }
        });
      }
    } else {
      console.log('❌ Scan failed:', result);
    }
  } catch (error) {
    console.log('❌ Scan request failed:', error.message);
  }
}

testWikipediaScan();

