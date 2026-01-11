/**
 * Payment Workflow Domain Models
 * 
 * Internal models for payment processing. Uses different naming
 * conventions than billing-service and contracts:
 * 
 * | Payments | Contracts | Billing |
 * |----------|-----------|---------|
 * | segment | CustomerTier | AccountTier |
 * | state_code | InvoiceStatus | BillingStatus |
 * | PaymentIntent | Invoice | BillingRecord |
 */

import { OrderState } from './OrderState';

/**
 * Customer segment (maps to CustomerTier in contracts)
 * 
 * Note: We use "segment" in payments for analytics/reporting reasons
 */
export enum CustomerSegment {
  INDIVIDUAL = 'INDIVIDUAL',     // Maps to STARTER
  BUSINESS = 'BUSINESS',         // Maps to PROFESSIONAL
  ENTERPRISE = 'ENTERPRISE',     // Maps to ENTERPRISE
  CHANNEL = 'CHANNEL',           // Maps to PARTNER
}

/**
 * Payment state code (maps to InvoiceStatus in contracts)
 */
export enum PaymentStateCode {
  INITIATED = 'INITIATED',           // Maps to DRAFT
  AWAITING_FUNDS = 'AWAITING_FUNDS', // Maps to PENDING
  CAPTURED = 'CAPTURED',             // Maps to PAID
  PARTIALLY_RETURNED = 'PARTIALLY_RETURNED', // Maps to PARTIALLY_REFUNDED
  RETURNED = 'RETURNED',             // Maps to REFUNDED
  VOIDED = 'VOIDED',                 // Maps to VOID
  FAILED = 'FAILED',                 // No direct mapping
  EXPIRED = 'EXPIRED',               // Maps to OVERDUE
}

/**
 * Payment intent - represents an intent to collect payment
 */
export interface PaymentIntent {
  id: string;
  
  /** Reference to source invoice */
  invoiceReference: string;
  
  /** Customer identifier */
  customerRef: string;
  
  /** Customer segment for routing/processing */
  segment: CustomerSegment;
  
  /** Amount in smallest currency unit */
  amountMinorUnits: number;
  
  /** ISO currency */
  currencyIso: string;
  
  /** Current state */
  stateCode: PaymentStateCode;
  
  /** Associated order state (if applicable) */
  orderState?: OrderState;
  
  /** Payment method type */
  paymentMethodType: 'card' | 'bank_transfer' | 'wallet';
  
  /** Timestamps */
  createdTs: Date;
  updatedTs: Date;
  capturedTs?: Date;
  
  /** Idempotency key */
  idempotencyKey: string;
  
  /** Metadata */
  metadata?: Record<string, string>;
}

/**
 * Payment capture result
 */
export interface CaptureResult {
  success: boolean;
  intentId: string;
  capturedAmount: number;
  processorResponse?: string;
  errorCode?: string;
  errorMessage?: string;
}

/**
 * Refund request
 */
export interface RefundRequest {
  intentId: string;
  amountMinorUnits: number;
  reason: 'customer_request' | 'duplicate' | 'fraudulent' | 'other';
  idempotencyKey: string;
}

/**
 * Subscription payment info (for recurring payments)
 */
export interface SubscriptionPaymentInfo {
  subscriptionId: string;
  cycleNumber: number;
  periodStart: Date;
  periodEnd: Date;
  isProrated: boolean;
  proratedAmount?: number;
}
