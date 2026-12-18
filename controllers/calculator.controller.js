const calculatorService = require('../services/calculator.service');

const CALCULATOR_FIELDS = ['basePrice', 'quantity', 'buyerType', 'daysBefore'];

function hasCalculatorQuery(query = {}) {
  return CALCULATOR_FIELDS.some((key) => query[key] !== undefined);
}

async function showCalculator(req, res) {
  const recentHistory = await calculatorService.getRecentHistory(10);

  if (!hasCalculatorQuery(req.query)) {
    return res.render('calculator', {
      title: 'Ticket Calculator',
      activeNav: 'calculator',
      values: {
        basePrice: '',
        quantity: '1',
        buyerType: 'regular',
        daysBefore: '0',
      },
      errors: {},
      result: null,
      calculatedAt: null,
      recentHistory,
    });
  }

  res.locals.calculatorContext = {
    values: req.query,
    recentHistory,
  };

  const calculation = await calculatorService.calculateAndSave(req.query);
  const updatedHistory = await calculatorService.getRecentHistory(10);

  return res.render('calculator', {
    title: 'Ticket Calculator',
    activeNav: 'calculator',
    values: req.query,
    errors: {},
    result: calculation.result,
    calculatedAt: calculation.calculatedAt,
    recentHistory: updatedHistory,
  });
}

async function submitCalculator(req, res) {
  const recentHistory = await calculatorService.getRecentHistory(10);

  res.locals.calculatorContext = {
    values: req.body || {},
    recentHistory,
  };

  const calculation = await calculatorService.calculateAndSave(req.body || {});
  const updatedHistory = await calculatorService.getRecentHistory(10);

  return res.render('calculator', {
    title: 'Ticket Calculator',
    activeNav: 'calculator',
    values: req.body || {},
    errors: {},
    result: calculation.result,
    calculatedAt: calculation.calculatedAt,
    recentHistory: updatedHistory,
  });
}

async function calculateApi(req, res) {
  const calculation = await calculatorService.calculateAndSave(req.query);
  res.json(calculation);
}

async function historyApi(req, res) {
  const records = await calculatorService.getRecentHistory(req.query.limit);
  res.json(records);
}

async function clearHistoryApi(req, res) {
  await calculatorService.clearHistory();
  res.status(204).end();
}

async function exportHistoryCsvApi(req, res) {
  const csv = await calculatorService.exportHistoryCsv();
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="history.csv"');
  res.send(csv);
}

module.exports = {
  showCalculator,
  submitCalculator,
  calculateApi,
  historyApi,
  clearHistoryApi,
  exportHistoryCsvApi,
};
