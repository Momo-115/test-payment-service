/**
 * SubscriptionProration - Payments Service Proration Utility
 * 
 * ⚠️ VARIANT IMPLEMENTATION: This uses a simplified 30-day month
 * approximation, which differs from billing-service's canonical
 * implementation that uses actual calendar days.
 * 
 * Differences from @acme/billing-service ProrationCalculator:
 * - Uses fixed 30-day month instead of actual days
 * - Rounds per-day rate instead of only at final result
 * - Simpler API (less configurability)
 * 
 * This can lead to small discrepancies between quoted proration
 * (from billing) and actual charge (from payments).
 * 
 * TODO: Align with billing-service. See PLAT-4890
 */

/**
 * Proration calculation result
 */
export interface ProrationResult {
  /** Prorated amount in cents */
  amountCents: number;
  /** Days being charged for */
  daysCharged: number;
  /** Daily rate in cents (rounded) */
  dailyRateCents: number;
  /** Calculation method used */
  method: 'thirty_day_month';
}

/**
 * Calculate prorated amount using 30-day month approximation.
 * 
 * Algorithm:
 * 1. Calculate daily rate: monthly_price / 30 (rounded)
 * 2. Multiply by days: daily_rate × days
 * 
 * Note: This differs from billing-service which uses actual calendar days
 * and only rounds at the final result.
 * 
 * @param monthlyPriceCents - Monthly subscription price in cents
 * @param daysRemaining - Days remaining in the billing period
 * @returns Proration result
 * 
 * @example
 * ```typescript
 * // $29.99 monthly, 15 days remaining
 * const result = calculateProratedAmount(2999, 15);
 * // dailyRateCents = round(2999/30) = 100
 * // amountCents = 100 * 15 = 1500 ($15.00)
 * ```
 */
export function calculateProratedAmount(
  monthlyPriceCents: number,
  daysRemaining: number
): ProrationResult {
  // Fixed 30-day month (simplified approximation)
  const DAYS_IN_MONTH = 30;
  
  // Calculate daily rate with rounding (this is the key difference!)
  // Billing-service keeps precision until final result
  const dailyRateCents = Math.round(monthlyPriceCents / DAYS_IN_MONTH);
  
  // Calculate prorated amount
  const amountCents = dailyRateCents * daysRemaining;
  
  return {
    amountCents,
    daysCharged: daysRemaining,
    dailyRateCents,
    method: 'thirty_day_month',
  };
}

/**
 * Calculate prorated refund amount (for cancellations)
 */
export function calculateProratedRefund(
  monthlyPriceCents: number,
  unusedDays: number
): ProrationResult {
  return calculateProratedAmount(monthlyPriceCents, unusedDays);
}

/**
 * Calculate upgrade/downgrade proration difference
 * 
 * @param oldPriceCents - Current plan monthly price
 * @param newPriceCents - New plan monthly price
 * @param daysRemaining - Days remaining in current period
 * @returns Net amount (positive = charge, negative = credit)
 */
export function calculatePlanChangeProration(
  oldPriceCents: number,
  newPriceCents: number,
  daysRemaining: number
): number {
  const DAYS_IN_MONTH = 30;
  
  // Per-day rounding for both old and new
  const oldDailyRate = Math.round(oldPriceCents / DAYS_IN_MONTH);
  const newDailyRate = Math.round(newPriceCents / DAYS_IN_MONTH);
  
  // Credit for unused days on old plan
  const credit = oldDailyRate * daysRemaining;
  
  // Charge for remaining days on new plan
  const charge = newDailyRate * daysRemaining;
  
  // Net difference
  return charge - credit;
}

/**
 * Get days remaining in a billing period
 * 
 * Note: This is a simplified calculation. For accurate results,
 * prefer using the billing-service's ProrationCalculator.
 */
export function getDaysRemainingInPeriod(
  periodStart: Date,
  periodEnd: Date,
  asOfDate: Date = new Date()
): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  const endMs = periodEnd.getTime();
  const currentMs = asOfDate.getTime();
  
  if (currentMs >= endMs) {
    return 0;
  }
  
  return Math.ceil((endMs - currentMs) / msPerDay);
}

/**
 * SubscriptionProration class for more complex scenarios
 */
export class SubscriptionProration {
  private readonly daysInMonth = 30;

  /**
   * Calculate proration for mid-cycle subscription start
   */
  forMidCycleStart(
    monthlyPriceCents: number,
    startDate: Date,
    periodEndDate: Date
  ): ProrationResult {
    const daysRemaining = getDaysRemainingInPeriod(
      startDate,
      periodEndDate,
      startDate
    );
    return calculateProratedAmount(monthlyPriceCents, daysRemaining);
  }

  /**
   * Calculate refund for mid-cycle cancellation
   */
  forMidCycleCancel(
    monthlyPriceCents: number,
    cancelDate: Date,
    periodEndDate: Date
  ): ProrationResult {
    const unusedDays = getDaysRemainingInPeriod(
      cancelDate,
      periodEndDate,
      cancelDate
    );
    return calculateProratedRefund(monthlyPriceCents, unusedDays);
  }

  /**
   * Compare this calculation to what billing-service would calculate
   * (for debugging/reconciliation)
   */
  estimateDiscrepancy(
    monthlyPriceCents: number,
    actualDaysInPeriod: number,
    daysToCharge: number
  ): number {
    // Our calculation (30-day month, per-day rounding)
    const ourAmount = calculateProratedAmount(monthlyPriceCents, daysToCharge).amountCents;
    
    // Billing's calculation (actual days, final rounding only)
    const billingAmount = Math.round(
      (monthlyPriceCents * daysToCharge) / actualDaysInPeriod
    );
    
    return ourAmount - billingAmount;
  }
}

export const subscriptionProration = new SubscriptionProration();
