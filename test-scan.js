// Test script to demonstrate the API without external dependencies
import fetch from 'node-fetch';

const testUrl = 'http://localhost:3000';

async function testAPI() {
  console.log('🧪 Testing a11y-ai API...\n');
  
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
  
  // Test scan endpoint with mock data
  console.log('\n2. Testing scan endpoint...');
  try {
    const scanResponse = await fetch(`${testUrl}/scan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: 'https://web.dev',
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
        console.log('\n📋 Sample issue:');
        const sampleIssue = result.issues[0];
        console.log(`  - ${sampleIssue.title}`);
        console.log(`  - Impact: ${sampleIssue.impact}`);
        if (sampleIssue.ai) {
          console.log(`  - WCAG: ${sampleIssue.ai.wcag}`);
          console.log(`  - Priority: ${sampleIssue.ai.priority}`);
        }
      }
    } else {
      console.log('❌ Scan failed:', result);
    }
  } catch (error) {
    console.log('❌ Scan request failed:', error.message);
  }
}

testAPI();

