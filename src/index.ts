/**
 * ACME Payments Service
 * 
 * Handles payment processing, captures, and refunds.
 * 
 * Architecture:
 * - Uses @acme/contracts for Invoice types
 * - Uses @acme/auth-lib for authentication (via JwtGuard)
 * - Internal domain models use different naming conventions:
 *   - CustomerTier → CustomerSegment
 *   - InvoiceStatus → PaymentStateCode
 *   - AccountTier → CustomerSegment
 * 
 * Known Issues:
 * - OrderState is a local copy that has drifted from @acme/shared-domain
 * - Proration uses 30-day approximation (differs from billing-service)
 */

import express from 'express';
import paymentRoutes from './routes/payments';

const app = express();
const PORT = process.env.PORT || 3002;

// Middleware
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'payments-service' });
});

// Routes
app.use('/api/v1/payments', paymentRoutes);

// Error handler
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Payments service running on port ${PORT}`);
  });
}

export default app;
