const ALLOWED_BUYER_TYPES = ['regular', 'student', 'senior'];

function toTrimmedString(value) {
  if (value === undefined || value === null) {
    return '';
  }
  return String(value).trim();
}

function validateTicketInput(raw = {}) {
  const errors = {};
  const values = {};

  // 1. basePrice: number between 1 and 1,000,000
  const rawBasePrice = toTrimmedString(raw.basePrice);
  if (rawBasePrice === '') {
    errors.basePrice = 'Base price is required';
  } else {
    const num = Number(rawBasePrice);
    if (!Number.isFinite(num) || num < 1 || num > 1000000) {
      errors.basePrice = 'Base price must be a number between 1 and 1,000,000 KZT';
    } else {
      values.basePrice = num;
    }
  }

  // 2. quantity: integer between 1 and 500
  const rawQuantity = toTrimmedString(raw.quantity);
  if (rawQuantity === '') {
    errors.quantity = 'Quantity is required';
  } else {
    const num = Number(rawQuantity);
    if (!Number.isInteger(num) || num < 1 || num > 500) {
      errors.quantity = 'Quantity must be a whole number between 1 and 500';
    } else {
      values.quantity = num;
    }
  }

  // 3. buyerType: one of regular | student | senior
  const rawBuyerType = toTrimmedString(raw.buyerType);
  if (rawBuyerType === '') {
    errors.buyerType = 'Buyer type is required';
  } else if (!ALLOWED_BUYER_TYPES.includes(rawBuyerType)) {
    errors.buyerType = 'Buyer type must be regular, student, or senior';
  } else {
    values.buyerType = rawBuyerType;
  }

  // 4. daysBefore: integer between 0 and 365
  const rawDaysBefore = toTrimmedString(raw.daysBefore);
  if (rawDaysBefore === '') {
    errors.daysBefore = 'Days before event is required';
  } else {
    const num = Number(rawDaysBefore);
    if (!Number.isInteger(num) || num < 0 || num > 365) {
      errors.daysBefore = 'Days before event must be a whole number between 0 and 365';
    } else {
      values.daysBefore = num;
    }
  }

  const ok = Object.keys(errors).length === 0;
  return { ok, values, errors };
}

module.exports = { validateTicketInput, ALLOWED_BUYER_TYPES };