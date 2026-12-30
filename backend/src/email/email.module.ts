import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import { CLIENTE_EMAIL } from './email.constants.js';
import { EmailService } from './email.service.js';

@Module({
  providers: [
    {
      provide: CLIENTE_EMAIL,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const clave = config.get<string>('RESEND_API_KEY')?.trim();
        return clave ? new Resend(clave) : null;
      },
    },
    EmailService,
  ],
  exports: [EmailService],
})
export class EmailModule {}
