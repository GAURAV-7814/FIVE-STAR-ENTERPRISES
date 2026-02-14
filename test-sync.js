const { syncPaymentStatus } = require('./utils/syncPaymentStatus');

// Test the sync function
async function testSync() {
  try {
    console.log('Testing payment status synchronization...');
    const result = await syncPaymentStatus();
    console.log('Sync result:', result);
    console.log('Test completed successfully!');
  } catch (error) {
    console.error('Test failed:', error);
  }
}

testSync();
