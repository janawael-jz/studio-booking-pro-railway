const { ApiError } = require('../utils');

// validate(zodSchema, 'body' | 'query' | 'params') -> replaces the input with the parsed (clean, typed) value
const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map(i => ({ field: i.path.join('.'), message: i.message }));
    throw new ApiError(400, details[0] ? `${details[0].field ? details[0].field + ': ' : ''}${details[0].message}` : 'Invalid input', details);
  }
  Object.defineProperty(req, source, { value: result.data, writable: true, configurable: true });
  next();
};
module.exports = { validate };
