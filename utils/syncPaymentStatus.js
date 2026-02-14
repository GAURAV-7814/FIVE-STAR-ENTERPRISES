const { getDb, initDatabase } = require('../database');

const syncPaymentStatus = async () => {
  try {
    // Try to get database, if not initialized, initialize it
    let db;
    try {
      db = getDb();
    } catch (error) {
      // Database not initialized, initialize it
      await initDatabase();
      db = getDb();
    }
    
    console.log('Starting payment status synchronization...');
    
    return new Promise((resolve, reject) => {
      // Update purchase transactions payment status from tickets
      db.run(`
        UPDATE transactions 
        SET payment_status = (
          SELECT purchase_payment_status 
          FROM tickets 
          WHERE tickets.purchase_transaction_id = transactions.id
        )
        WHERE id IN (
          SELECT purchase_transaction_id 
          FROM tickets 
          WHERE purchase_transaction_id IS NOT NULL
        )
      `, function(err) {
        if (err) {
          console.error('Error syncing purchase transaction payment status:', err);
          return reject(err);
        }
        
        const purchaseUpdated = this.changes;
        console.log(`Updated ${purchaseUpdated} purchase transactions`);
        
        // Update sale transactions payment status from tickets
        db.run(`
          UPDATE transactions 
          SET payment_status = (
            SELECT sale_payment_status 
            FROM tickets 
            WHERE tickets.sale_transaction_id = transactions.id
          )
          WHERE id IN (
            SELECT sale_transaction_id 
            FROM tickets 
            WHERE sale_transaction_id IS NOT NULL
          )
        `, function(err2) {
          if (err2) {
            console.error('Error syncing sale transaction payment status:', err2);
            return reject(err2);
          }
          
          const saleUpdated = this.changes;
          console.log(`Updated ${saleUpdated} sale transactions`);
          console.log('Payment status synchronization completed successfully');
          
          resolve({
            purchase_transactions_updated: purchaseUpdated,
            sale_transactions_updated: saleUpdated,
            total_updated: purchaseUpdated + saleUpdated,
            message: 'Payment status synchronization completed'
          });
        });
      });
    });
  } catch (error) {
    console.error('Database initialization error:', error);
    throw error;
  }
};

module.exports = {
  syncPaymentStatus
};
