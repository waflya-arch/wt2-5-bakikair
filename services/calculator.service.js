const { calculateTicketPrice } = require('../lib/calculator');
const { validateTicketInput } = require('../lib/validate');
const storage = require('../lib/storage');
const { ValidationError } = require('../lib/errors');

async function calculateAndSave(rawInput) {
  const { ok, values, errors } = validateTicketInput(rawInput);
  if (!ok) {
    throw new ValidationError('Invalid ticket calculator input', errors);
  }

  const result = calculateTicketPrice(values);
  const entry = await storage.addEntry(values, result);

  return {
    input: values,
    result,
    calculatedAt: entry.createdAt,
  };
}

async function getRecentHistory(limitParam) {
  let limit = 20;

  if (limitParam !== undefined && String(limitParam).trim() !== '') {
    const parsed = Number(String(limitParam).trim());
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
      throw new ValidationError('Invalid history limit', {
        limit: 'Limit must be an integer between 1 and 100',
      });
    }
    limit = parsed;
  }

  return storage.getHistory(limit);
}

async function clearHistory() {
  return storage.clearHistory();
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function exportHistoryCsv() {
  const records = await storage.getHistory();
  const header = [
    'id',
    'createdAt',
    'basePrice',
    'quantity',
    'buyerType',
    'daysBefore',
    'pricePerTicket',
    'discountPercent',
    'discountsApplied',
    'serviceFee',
    'total',
    'category',
  ];

  const rows = records.map((entry) => [
    entry.id,
    entry.createdAt,
    entry.input.basePrice,
    entry.input.quantity,
    entry.input.buyerType,
    entry.input.daysBefore,
    entry.result.pricePerTicket,
    entry.result.discountPercent,
    (entry.result.discountsApplied || []).join('; '),
    entry.result.serviceFee,
    entry.result.total,
    entry.result.category,
  ]);

  return [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n') + '\n';
}

module.exports = {
  calculateAndSave,
  getRecentHistory,
  clearHistory,
  exportHistoryCsv,
};
