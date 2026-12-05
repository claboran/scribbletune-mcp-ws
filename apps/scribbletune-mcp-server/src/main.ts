import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app/app.module';
import { mcpStrategy } from './mcp/mcp.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  // MCP transports mount on the HTTP adapter; start them before listen().
  mcpStrategy.setHttpAdapter(app.getHttpAdapter());
  app.connectMicroservice({ strategy: mcpStrategy });
  await app.startAllMicroservices();

  const port = process.env['PORT'] ?? 3000;
  await app.listen(port);
  Logger.log(`MCP server running on: http://localhost:${port}/mcp`);
}

void bootstrap();
