import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module.js';


async function bootstrap() {
  const app = await NestFactory.create(AppModule);  //AppModule is the root, and everything else is reached through its imports:
  app.setGlobalPrefix('api');    // // ② every route starts with /api
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173', credentials: true });
  app.use(cookieParser());   // // ④ fills req.cookies, which AuthGuard reads
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  // Cloud platforms stop containers with SIGTERM; this runs onModuleDestroy so db and redis close cleanly
  app.enableShutdownHooks();   //// ⑥ on stop, close Postgres and Redis cleanly
  await app.listen(process.env.PORT ?? 3000);  // ⑦ start accepting requests
}
await bootstrap();