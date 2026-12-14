import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.FRONT_PORT ?? 8080);
  console.log(`URL: http://localhost:${process.env.FRONT_PORT ?? 8080}/`)
}
await bootstrap();
