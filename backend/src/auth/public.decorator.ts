import { SetMetadata } from '@nestjs/common';

export const ES_PUBLICA = 'auth:publica';

// Solo de método, para que una clase no pueda volver pública una escritura.
export const Public = (): MethodDecorator => SetMetadata(ES_PUBLICA, true);
