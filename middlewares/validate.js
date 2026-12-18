const { ValidationError } = require('../lib/errors');

function toTrimmedString(value) {
  if (value === undefined || value === null) {
    return '';
  }
  return String(value).trim();
}

function validateData(input = {}, schema = {}) {
  const errors = {};
  const values = {};

  for (const [field, rules] of Object.entries(schema)) {
    const label = rules.label || field;
    const raw = toTrimmedString(input[field]);

    if (raw === '') {
      if (rules.required) {
        errors[field] = `${label} is required`;
      } else if (rules.default !== undefined) {
        values[field] = rules.default;
      }
      continue;
    }

    switch (rules.type) {
      case 'string': {
        if (rules.min !== undefined && raw.length < rules.min) {
          errors[field] = `${label} must be at least ${rules.min} characters`;
        } else if (rules.max !== undefined && raw.length > rules.max) {
          errors[field] = `${label} must be at most ${rules.max} characters`;
        } else {
          values[field] = raw;
        }
        break;
      }

      case 'number': {
        const num = Number(raw);
        if (!Number.isFinite(num)) {
          errors[field] = `${label} must be a valid number`;
        } else if (rules.min !== undefined && num < rules.min) {
          errors[field] = `${label} must be at least ${rules.min}`;
        } else if (rules.max !== undefined && num > rules.max) {
          errors[field] = `${label} must be at most ${rules.max}`;
        } else {
          values[field] = num;
        }
        break;
      }

      case 'integer': {
        const num = Number(raw);
        if (!Number.isInteger(num)) {
          errors[field] = `${label} must be a whole number`;
        } else if (rules.min !== undefined && num < rules.min) {
          errors[field] = `${label} must be at least ${rules.min}`;
        } else if (rules.max !== undefined && num > rules.max) {
          errors[field] = `${label} must be at most ${rules.max}`;
        } else {
          values[field] = num;
        }
        break;
      }

      case 'date': {
        const parsed = new Date(raw);
        if (Number.isNaN(parsed.getTime())) {
          errors[field] = `${label} must be a valid date and time`;
        } else if (rules.future && parsed.getTime() <= Date.now()) {
          errors[field] = `${label} must be in the future`;
        } else {
          values[field] = parsed.toISOString();
        }
        break;
      }

      case 'enum': {
        const allowed = rules.values || rules.enum || [];
        if (!allowed.includes(raw)) {
          errors[field] = `${label} must be one of: ${allowed.join(', ')}`;
        } else {
          values[field] = raw;
        }
        break;
      }

      default:
        values[field] = raw;
    }
  }

  return {
    ok: Object.keys(errors).length === 0,
    values,
    errors,
  };
}

function validate(schema) {
  return (req, res, next) => {
    const { ok, values, errors } = validateData(req.body || {}, schema);
    if (!ok) {
      return next(
        new ValidationError('Please fix the highlighted validation errors.', errors)
      );
    }
    req.validatedBody = values;
    return next();
  };
}

module.exports = {
  validate,
  validateData,
};
