/**
 * Payment Routes - REST API endpoints for payment processing
 */

import { Router, Request, Response } from 'express';
import { Invoice } from '@acme/contracts';
import { paymentHandler } from '../handlers/PaymentHandler';
import { invoiceToPaymentMapper } from '../mappers/InvoiceToPaymentMapper';
import { jwtGuard, GuardedRequest } from '../guards/JwtGuard';

const router = Router();

// Apply JWT guard to all routes
router.use(jwtGuard.guard());

/**
 * POST /payments/intents - Create payment intent from invoice
 */
router.post(
  '/intents',
  jwtGuard.requireAccess('payment', 'create'),
  async (req: Request, res: Response) => {
    try {
      const invoice: Invoice = req.body.invoice;
      const paymentMethod = req.body.paymentMethod || 'card';

      // Validate invoice is payable
      const validation = invoiceToPaymentMapper.validatePayable(invoice);
      if (!validation.valid) {
        res.status(400).json({
          error: 'InvalidInvoice',
          message: validation.reason,
        });
        return;
      }

      // Create payment intent
      const intent = invoiceToPaymentMapper.createPaymentIntent(
        invoice,
        paymentMethod
      );

      const created = await paymentHandler.createIntent(intent);
      res.status(201).json(created);
    } catch (error) {
      console.error('Error creating payment intent:', error);
      res.status(500).json({ error: 'Failed to create payment intent' });
    }
  }
);

/**
 * POST /payments/intents/:id/capture - Capture payment
 */
router.post(
  '/intents/:id/capture',
  jwtGuard.requireAccess('payment', 'update'),
  async (req: Request, res: Response) => {
    try {
      const result = await paymentHandler.capturePayment(req.params.id);

      if (!result.success) {
        res.status(400).json({
          error: result.errorCode,
          message: result.errorMessage,
        });
        return;
      }

      res.json(result);
    } catch (error) {
      console.error('Error capturing payment:', error);
      res.status(500).json({ error: 'Failed to capture payment' });
    }
  }
);

/**
 * POST /payments/intents/:id/refund - Process refund
 */
router.post(
  '/intents/:id/refund',
  jwtGuard.requireAccess('refund', 'create'),
  async (req: Request, res: Response) => {
    try {
      const { amountMinorUnits, reason } = req.body;

      const result = await paymentHandler.processRefund({
        intentId: req.params.id,
        amountMinorUnits,
        reason: reason || 'customer_request',
        idempotencyKey: req.body.idempotencyKey || `refund_${Date.now()}`,
      });

      if (!result.success) {
        res.status(400).json({
          error: result.errorCode,
          message: result.errorMessage,
        });
        return;
      }

      res.json(result);
    } catch (error) {
      console.error('Error processing refund:', error);
      res.status(500).json({ error: 'Failed to process refund' });
    }
  }
);

/**
 * GET /payments/intents/:id - Get payment intent
 */
router.get(
  '/intents/:id',
  jwtGuard.requireAccess('payment', 'read'),
  async (req: Request, res: Response) => {
    try {
      const intent = await paymentHandler.getIntent(req.params.id);

      if (!intent) {
        res.status(404).json({ error: 'Payment intent not found' });
        return;
      }

      res.json(intent);
    } catch (error) {
      console.error('Error fetching payment intent:', error);
      res.status(500).json({ error: 'Failed to fetch payment intent' });
    }
  }
);

/**
 * DELETE /payments/intents/:id - Void payment
 */
router.delete(
  '/intents/:id',
  jwtGuard.requireAccess('payment', 'delete'),
  async (req: Request, res: Response) => {
    try {
      const success = await paymentHandler.voidPayment(req.params.id);

      if (!success) {
        res.status(400).json({ error: 'Cannot void payment in current state' });
        return;
      }

      res.status(204).send();
    } catch (error) {
      console.error('Error voiding payment:', error);
      res.status(500).json({ error: 'Failed to void payment' });
    }
  }
);

export default router;
