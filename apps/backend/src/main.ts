import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AppConfig } from './config/configuration';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

export async function configureApp(app: NestExpressApplication): Promise<void> {
  const config = app.get(ConfigService<AppConfig, true>);
  const prefix = config.get('apiPrefix', { infer: true });

  // Number of proxy hops to trust so req.ip is the real client (rate limiting, audit log).
  // 1 behind nginx (docker-compose); 2 behind Vercel rewrite + Render (TRUST_PROXY=2).
  app.set('trust proxy', config.get('trustProxy', { infer: true }));
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cookieParser());
  app.enableCors({
    origin: config.get('corsOrigins', { infer: true }),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });
  app.setGlobalPrefix(prefix, { exclude: ['health'] });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.enableShutdownHooks();

  const swagger = new DocumentBuilder()
    .setTitle('Gambia Jobs API')
    .setDescription(
      'REST API of the AI-powered employment platform for The Gambia. All responses use the envelope ' +
        '`{ success, data, meta? }` or `{ success: false, error }`. Authenticate with a Bearer access token ' +
        'obtained from /auth/login; the refresh token is an httpOnly cookie.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swagger);
  SwaggerModule.setup(`${prefix}/docs`, app, document, { jsonDocumentUrl: `${prefix}/docs-json` });
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: false });
  await configureApp(app);
  const config = app.get(ConfigService<AppConfig, true>);
  const port = config.get('port', { infer: true });
  await app.listen(port);
  Logger.log(`API listening on http://localhost:${port}/${config.get('apiPrefix', { infer: true })} (docs at /docs)`, 'Bootstrap');
}

if (require.main === module) {
  void bootstrap();
}
