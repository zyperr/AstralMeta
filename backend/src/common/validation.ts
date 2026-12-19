import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { ValidationError } from '@nestjs/common';

/**
 * Aplana los errores de class-validator (incluidos los de objetos anidados)
 * en una lista de mensajes en español.
 */
export function flattenValidationErrors(
  errors: ValidationError[],
  prefix = '',
): string[] {
  const messages: string[] = [];
  for (const error of errors) {
    const path = prefix ? `${prefix}.${error.property}` : error.property;
    const constraints = error.constraints ?? {};
    if ('whitelistValidation' in constraints) {
      messages.push(`el parámetro ${path} no está permitido`);
    } else {
      messages.push(...Object.values(constraints));
    }
    if (error.children?.length) {
      messages.push(...flattenValidationErrors(error.children, path));
    }
  }
  return [...new Set(messages)];
}

/**
 * Pipe de validación global: valida y transforma query/params contra los DTO
 * antes de llegar al controlador. Responde 400 con
 * `{ statusCode, message: string[], error: 'Bad Request' }`.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) =>
      new BadRequestException(flattenValidationErrors(errors)),
  });
}
