import { ApiError } from '../utils/ApiError.js';

function formatZodIssues(issues) {
  return issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
}

/**
 * Validates req.body, req.query, and/or req.params against Zod schemas.
 * Parsed (and stripped) outputs are stored on req.validated and also assigned
 * back to req[part] so controllers remain clean.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    const validated = {};
    const errors = [];

    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part]);
      if (!result.success) {
        for (const issue of formatZodIssues(result.error.issues)) {
          errors.push({
            location: part,
            ...issue,
          });
        }
      } else {
        validated[part] = result.data;
      }
    }

    if (errors.length > 0) {
      return next(ApiError.unprocessable('Request validation failed', errors));
    }

    req.validated = validated;
    if (validated.body !== undefined) req.body = validated.body;
    if (validated.query !== undefined) req.query = validated.query;
    if (validated.params !== undefined) req.params = validated.params;
    return next();
  };
}
