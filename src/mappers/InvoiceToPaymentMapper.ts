/**
 * InvoiceToPaymentMapper - Contract to Payment Domain Mapping
 * 
 * Maps @acme/contracts Invoice types to internal PaymentIntent types.
 * Handles vocabulary translation between services.
 */

import { v4 as uuidv4 } from 'uuid';
import {
  Invoice,
  InvoiceStatus,
  CustomerTier,
} from '@acme/contracts';
import {
  PaymentIntent,
  PaymentStateCode,
  CustomerSegment,
} from '../domain/PaymentWorkflow';
import { OrderState, fromCanonicalStatus } from '../domain/OrderState';

/**
 * Tier → Segment mapping
 * 
 * Maps contract CustomerTier to payments CustomerSegment
 */
const TIER_TO_SEGMENT: Record<CustomerTier, CustomerSegment> = {
  [CustomerTier.STARTER]: CustomerSegment.INDIVIDUAL,
  [CustomerTier.PROFESSIONAL]: CustomerSegment.BUSINESS,
  [CustomerTier.ENTERPRISE]: CustomerSegment.ENTERPRISE,
  [CustomerTier.PARTNER]: CustomerSegment.CHANNEL,
};

/**
 * InvoiceStatus → PaymentStateCode mapping
 */
const STATUS_TO_STATE_CODE: Record<InvoiceStatus, PaymentStateCode> = {
  [InvoiceStatus.DRAFT]: PaymentStateCode.INITIATED,
  [InvoiceStatus.PENDING]: PaymentStateCode.AWAITING_FUNDS,
  [InvoiceStatus.PAID]: PaymentStateCode.CAPTURED,
  [InvoiceStatus.PARTIALLY_REFUNDED]: PaymentStateCode.PARTIALLY_RETURNED,
  [InvoiceStatus.REFUNDED]: PaymentStateCode.RETURNED,
  [InvoiceStatus.VOID]: PaymentStateCode.VOIDED,
  [InvoiceStatus.OVERDUE]: PaymentStateCode.EXPIRED,
};

/**
 * PaymentStateCode → InvoiceStatus mapping (reverse)
 */
const STATE_CODE_TO_STATUS: Record<PaymentStateCode, InvoiceStatus | null> = {
  [PaymentStateCode.INITIATED]: InvoiceStatus.DRAFT,
  [PaymentStateCode.AWAITING_FUNDS]: InvoiceStatus.PENDING,
  [PaymentStateCode.CAPTURED]: InvoiceStatus.PAID,
  [PaymentStateCode.PARTIALLY_RETURNED]: InvoiceStatus.PARTIALLY_REFUNDED,
  [PaymentStateCode.RETURNED]: InvoiceStatus.REFUNDED,
  [PaymentStateCode.VOIDED]: InvoiceStatus.VOID,
  [PaymentStateCode.FAILED]: null, // No equivalent
  [PaymentStateCode.EXPIRED]: InvoiceStatus.OVERDUE,
};

/**
 * InvoiceToPaymentMapper handles the translation between contract
 * Invoice types and internal payment domain types.
 */
export class InvoiceToPaymentMapper {
  /**
   * Create a PaymentIntent from an Invoice
   */
  createPaymentIntent(
    invoice: Invoice,
    paymentMethod: 'card' | 'bank_transfer' | 'wallet' = 'card'
  ): PaymentIntent {
    return {
      id: uuidv4(),
      invoiceReference: invoice.id,
      customerRef: invoice.customerId,
      segment: this.mapTierToSegment(invoice.customerTier),
      amountMinorUnits: invoice.totalCents,
      currencyIso: invoice.currency,
      stateCode: this.mapStatusToStateCode(invoice.status),
      paymentMethodType: paymentMethod,
      createdTs: new Date(),
      updatedTs: new Date(),
      idempotencyKey: `inv_${invoice.id}_${Date.now()}`,
      metadata: invoice.metadata,
    };
  }

  /**
   * Map CustomerTier to CustomerSegment
   */
  mapTierToSegment(tier: CustomerTier): CustomerSegment {
    return TIER_TO_SEGMENT[tier];
  }

  /**
   * Map InvoiceStatus to PaymentStateCode
   */
  mapStatusToStateCode(status: InvoiceStatus): PaymentStateCode {
    return STATUS_TO_STATE_CODE[status];
  }

  /**
   * Map PaymentStateCode back to InvoiceStatus (if possible)
   */
  mapStateCodeToStatus(stateCode: PaymentStateCode): InvoiceStatus | null {
    return STATE_CODE_TO_STATUS[stateCode];
  }

  /**
   * Map an order status string from invoice to local OrderState
   * 
   * This uses the legacy OrderState mapping. Note that some canonical
   * values may be lossy (e.g., REFUNDED_PARTIAL → REFUNDED).
   */
  mapOrderStatus(canonicalStatus: string | undefined): OrderState | undefined {
    if (!canonicalStatus) return undefined;
    return fromCanonicalStatus(canonicalStatus);
  }

  /**
   * Extract payment-relevant fields from invoice
   */
  extractPaymentDetails(invoice: Invoice): {
    amount: number;
    currency: string;
    customerRef: string;
    segment: CustomerSegment;
    isProrated: boolean;
  } {
    const hasProration = invoice.lineItems.some((item) => item.isProrated);
    
    return {
      amount: invoice.totalCents,
      currency: invoice.currency,
      customerRef: invoice.customerId,
      segment: this.mapTierToSegment(invoice.customerTier),
      isProrated: hasProration,
    };
  }

  /**
   * Validate invoice is payable
   */
  validatePayable(invoice: Invoice): { valid: boolean; reason?: string } {
    if (invoice.status !== InvoiceStatus.PENDING) {
      return {
        valid: false,
        reason: `Invoice status ${invoice.status} is not payable`,
      };
    }

    if (invoice.totalCents <= 0) {
      return {
        valid: false,
        reason: 'Invoice amount must be positive',
      };
    }

    return { valid: true };
  }
}

export const invoiceToPaymentMapper = new InvoiceToPaymentMapper();
