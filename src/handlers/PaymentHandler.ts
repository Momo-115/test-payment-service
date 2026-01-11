/**
 * PaymentHandler - Payment Processing Logic
 * 
 * Handles payment capture, refunds, and status management.
 */

import { v4 as uuidv4 } from 'uuid';
import {
  PaymentIntent,
  PaymentStateCode,
  CaptureResult,
  RefundRequest,
} from '../domain/PaymentWorkflow';
import { OrderState } from '../domain/OrderState';

/**
 * In-memory storage (would be database in production)
 */
const paymentIntents: Map<string, PaymentIntent> = new Map();

/**
 * PaymentHandler manages payment intent lifecycle
 */
export class PaymentHandler {
  /**
   * Store a new payment intent
   */
  async createIntent(intent: PaymentIntent): Promise<PaymentIntent> {
    paymentIntents.set(intent.id, intent);
    return intent;
  }

  /**
   * Get payment intent by ID
   */
  async getIntent(id: string): Promise<PaymentIntent | null> {
    return paymentIntents.get(id) || null;
  }

  /**
   * Get payment intent by invoice reference
   */
  async getIntentByInvoice(invoiceRef: string): Promise<PaymentIntent | null> {
    for (const intent of paymentIntents.values()) {
      if (intent.invoiceReference === invoiceRef) {
        return intent;
      }
    }
    return null;
  }

  /**
   * Capture payment (charge the customer)
   */
  async capturePayment(intentId: string): Promise<CaptureResult> {
    const intent = await this.getIntent(intentId);
    
    if (!intent) {
      return {
        success: false,
        intentId,
        capturedAmount: 0,
        errorCode: 'NOT_FOUND',
        errorMessage: 'Payment intent not found',
      };
    }

    if (intent.stateCode !== PaymentStateCode.AWAITING_FUNDS) {
      return {
        success: false,
        intentId,
        capturedAmount: 0,
        errorCode: 'INVALID_STATE',
        errorMessage: `Cannot capture payment in state ${intent.stateCode}`,
      };
    }

    // Simulate successful capture
    const updated: PaymentIntent = {
      ...intent,
      stateCode: PaymentStateCode.CAPTURED,
      capturedTs: new Date(),
      updatedTs: new Date(),
      orderState: OrderState.CONFIRMED,
    };

    paymentIntents.set(intentId, updated);

    return {
      success: true,
      intentId,
      capturedAmount: intent.amountMinorUnits,
      processorResponse: 'APPROVED',
    };
  }

  /**
   * Process refund
   */
  async processRefund(request: RefundRequest): Promise<CaptureResult> {
    const intent = await this.getIntent(request.intentId);
    
    if (!intent) {
      return {
        success: false,
        intentId: request.intentId,
        capturedAmount: 0,
        errorCode: 'NOT_FOUND',
        errorMessage: 'Payment intent not found',
      };
    }

    if (intent.stateCode !== PaymentStateCode.CAPTURED) {
      return {
        success: false,
        intentId: request.intentId,
        capturedAmount: 0,
        errorCode: 'INVALID_STATE',
        errorMessage: 'Can only refund captured payments',
      };
    }

    const isPartial = request.amountMinorUnits < intent.amountMinorUnits;
    
    // Note: Our OrderState doesn't support REFUNDED_PARTIAL
    // so we just use REFUNDED even for partial refunds
    const updated: PaymentIntent = {
      ...intent,
      stateCode: isPartial 
        ? PaymentStateCode.PARTIALLY_RETURNED 
        : PaymentStateCode.RETURNED,
      updatedTs: new Date(),
      orderState: OrderState.REFUNDED, // No partial support in local OrderState
    };

    paymentIntents.set(request.intentId, updated);

    return {
      success: true,
      intentId: request.intentId,
      capturedAmount: request.amountMinorUnits,
      processorResponse: isPartial ? 'PARTIAL_REFUND' : 'FULL_REFUND',
    };
  }

  /**
   * Void a payment (cancel before capture)
   */
  async voidPayment(intentId: string): Promise<boolean> {
    const intent = await this.getIntent(intentId);
    
    if (!intent) return false;

    if (intent.stateCode !== PaymentStateCode.AWAITING_FUNDS &&
        intent.stateCode !== PaymentStateCode.INITIATED) {
      return false;
    }

    const updated: PaymentIntent = {
      ...intent,
      stateCode: PaymentStateCode.VOIDED,
      updatedTs: new Date(),
      orderState: OrderState.CANCELLED,
    };

    paymentIntents.set(intentId, updated);
    return true;
  }

  /**
   * List intents for a customer
   */
  async listByCustomer(customerRef: string): Promise<PaymentIntent[]> {
    return Array.from(paymentIntents.values()).filter(
      (intent) => intent.customerRef === customerRef
    );
  }
}

export const paymentHandler = new PaymentHandler();
