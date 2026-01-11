/**
 * OrderState - Local Order Status Definitions
 * 
 * ⚠️ LEGACY: This is a local copy that has drifted from the canonical
 * @acme/shared-domain OrderStatus. Should be migrated.
 * 
 * Differences from canonical:
 * - PENDING renamed to AWAITING_PROCESSING
 * - Missing REFUNDED_PARTIAL (added in shared-domain v3.0.0)
 * 
 * TODO: Migrate to @acme/shared-domain OrderStatus
 * See: https://jira.acme.internal/PLAT-4521
 */

/**
 * Order lifecycle state (payments-service local definition)
 * 
 * @deprecated Use @acme/shared-domain OrderStatus instead
 */
export enum OrderState {
  /** Order created, awaiting processing */
  AWAITING_PROCESSING = 'AWAITING_PROCESSING',  // Canonical: PENDING
  
  /** Customer confirmed order */
  CONFIRMED = 'CONFIRMED',
  
  /** Order being fulfilled */
  PROCESSING = 'PROCESSING',
  
  /** Order shipped */
  SHIPPED = 'SHIPPED',
  
  /** Order delivered */
  DELIVERED = 'DELIVERED',
  
  /** Order cancelled */
  CANCELLED = 'CANCELLED',
  
  /** Full refund issued */
  REFUNDED = 'REFUNDED',
  
  // NOTE: Missing REFUNDED_PARTIAL - payments-service doesn't support
  // partial refunds yet. See PLAT-4522 for migration plan.
}

/**
 * Check if order is in a final state
 */
export function isOrderComplete(state: OrderState): boolean {
  return [
    OrderState.DELIVERED,
    OrderState.CANCELLED,
    OrderState.REFUNDED,
  ].includes(state);
}

/**
 * Check if order can be refunded
 */
export function canRefundOrder(state: OrderState): boolean {
  // Note: Only full refunds supported currently
  return [OrderState.DELIVERED, OrderState.SHIPPED].includes(state);
}

/**
 * Map from canonical OrderStatus string to local OrderState
 * Used when receiving data from other services
 * 
 * @deprecated Direct mapping - prefer using shared-domain types
 */
export function fromCanonicalStatus(canonicalValue: string): OrderState {
  const mapping: Record<string, OrderState> = {
    'PENDING': OrderState.AWAITING_PROCESSING,
    'CONFIRMED': OrderState.CONFIRMED,
    'PROCESSING': OrderState.PROCESSING,
    'SHIPPED': OrderState.SHIPPED,
    'DELIVERED': OrderState.DELIVERED,
    'CANCELLED': OrderState.CANCELLED,
    'REFUNDED': OrderState.REFUNDED,
    'REFUNDED_PARTIAL': OrderState.REFUNDED, // Lossy - we don't track partial
  };
  
  const mapped = mapping[canonicalValue];
  if (!mapped) {
    console.warn(`Unknown canonical status: ${canonicalValue}, defaulting to AWAITING_PROCESSING`);
    return OrderState.AWAITING_PROCESSING;
  }
  
  return mapped;
}

/**
 * Map from local OrderState to canonical OrderStatus string
 * Used when sending data to other services
 */
export function toCanonicalStatus(state: OrderState): string {
  const mapping: Record<OrderState, string> = {
    [OrderState.AWAITING_PROCESSING]: 'PENDING',
    [OrderState.CONFIRMED]: 'CONFIRMED',
    [OrderState.PROCESSING]: 'PROCESSING',
    [OrderState.SHIPPED]: 'SHIPPED',
    [OrderState.DELIVERED]: 'DELIVERED',
    [OrderState.CANCELLED]: 'CANCELLED',
    [OrderState.REFUNDED]: 'REFUNDED',
  };
  
  return mapping[state];
}
