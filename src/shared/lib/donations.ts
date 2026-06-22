import type { RazorpayPayment } from './payments/razorpay.ts';

export const DONATION_MIN_AMOUNT = 10;
export const DONATION_MAX_AMOUNT = 10_000_000;
export const DONATION_NAME_MAX_LENGTH = 120;
export const DONATION_MESSAGE_MAX_LENGTH = 600;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUPPORTED_CURRENCIES = new Set(['INR']);
const SUPPORTED_FREQUENCIES = new Set(['once', 'monthly']);
const SUPPORTED_PAYMENT_METHODS = new Set(['upi', 'card', 'bank']);

export type DonationStatus = 'pending' | 'completed' | 'failed';
export type DonationFrequency = 'once' | 'monthly';
export type DonationPaymentMethod = 'upi' | 'card' | 'bank';

export type NormalizedDonationInput = {
  name: string;
  email: string;
  amount: number;
  amountSubunits: number;
  currency: string;
  frequency: DonationFrequency;
  isAnonymous: boolean;
  message: string;
  paymentMethod: DonationPaymentMethod;
};

export type DonationPaymentMatchRecord = {
  amount: number | string;
  currency: string;
  razorpay_order_id: string | null;
  razorpay_payment_id?: string | null;
  status: DonationStatus;
};

export class DonationValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DonationValidationError';
  }
}

function normalizeOptionalString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function normalizeDonationInput(input: {
  name?: unknown;
  email?: unknown;
  amount?: unknown;
  currency?: unknown;
  frequency?: unknown;
  is_anonymous?: unknown;
  message?: unknown;
  payment_method?: unknown;
}): NormalizedDonationInput {
  const email = normalizeOptionalString(input.email).toLowerCase();
  const amount = input.amount;
  const currency = (normalizeOptionalString(input.currency) || 'INR').toUpperCase();
  const frequency = normalizeOptionalString(input.frequency) || 'once';
  const paymentMethod = normalizeOptionalString(input.payment_method);
  const isAnonymous = input.is_anonymous === true;
  const suppliedName = normalizeOptionalString(input.name);
  const message = normalizeOptionalString(input.message);

  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    throw new DonationValidationError('Please enter a valid email address.');
  }

  if (
    typeof amount !== 'number' ||
    !Number.isFinite(amount) ||
    amount < DONATION_MIN_AMOUNT ||
    amount > DONATION_MAX_AMOUNT
  ) {
    throw new DonationValidationError(
      `Donation amount must be between ${DONATION_MIN_AMOUNT} and ${DONATION_MAX_AMOUNT}.`,
    );
  }

  if (Math.round(amount * 100) !== amount * 100) {
    throw new DonationValidationError('Donation amount can have at most two decimal places.');
  }

  if (!SUPPORTED_CURRENCIES.has(currency)) {
    throw new DonationValidationError('Only INR donations are currently supported.');
  }

  if (!SUPPORTED_FREQUENCIES.has(frequency)) {
    throw new DonationValidationError('Donation frequency is invalid.');
  }

  if (!SUPPORTED_PAYMENT_METHODS.has(paymentMethod)) {
    throw new DonationValidationError('Donation payment method is invalid.');
  }

  if (suppliedName.length > DONATION_NAME_MAX_LENGTH) {
    throw new DonationValidationError(
      `Name must be ${DONATION_NAME_MAX_LENGTH} characters or fewer.`,
    );
  }

  if (message.length > DONATION_MESSAGE_MAX_LENGTH) {
    throw new DonationValidationError(
      `Message must be ${DONATION_MESSAGE_MAX_LENGTH} characters or fewer.`,
    );
  }

  return {
    name: isAnonymous || !suppliedName ? 'Anonymous' : suppliedName,
    email,
    amount,
    amountSubunits: Math.round(amount * 100),
    currency,
    frequency: frequency as DonationFrequency,
    isAnonymous,
    message,
    paymentMethod: paymentMethod as DonationPaymentMethod,
  };
}

export function assertDonationPaymentMatches(params: {
  donation: DonationPaymentMatchRecord;
  submittedOrderId: string;
  payment: RazorpayPayment;
}): void {
  const { donation, submittedOrderId, payment } = params;

  if (!donation.razorpay_order_id || donation.razorpay_order_id !== submittedOrderId) {
    throw new DonationValidationError('The Razorpay order does not match this donation.');
  }

  if (payment.order_id !== donation.razorpay_order_id) {
    throw new DonationValidationError('The Razorpay payment belongs to another order.');
  }

  if (
    donation.status === 'completed' &&
    donation.razorpay_payment_id &&
    donation.razorpay_payment_id !== payment.id
  ) {
    throw new DonationValidationError('This donation was completed with another payment.');
  }

  const expectedAmount = Math.round(Number(donation.amount) * 100);

  if (payment.amount !== expectedAmount) {
    throw new DonationValidationError('The Razorpay payment amount does not match.');
  }

  if (payment.currency?.toUpperCase() !== donation.currency.toUpperCase()) {
    throw new DonationValidationError('The Razorpay payment currency does not match.');
  }

  if (payment.status !== 'captured') {
    throw new DonationValidationError('The Razorpay payment is not captured.');
  }
}
