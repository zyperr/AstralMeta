import { SetMetadata } from '@nestjs/common';

export const ACEPTA_API_KEY = 'auth:acepta-api-key';

export const AceptaApiKey = (): MethodDecorator =>
  SetMetadata(ACEPTA_API_KEY, true);
