import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AdminApiKeyGuard } from '../auth/admin-api-key.guard.js';
import { CharacterController } from '../characters/character.controller.js';
import { CharacterService } from '../characters/character.service.js';
import { DomainsController } from '../domains/domains.controller.js';
import { DomainsService } from '../domains/domains.service.js';
import { SearchController } from '../globalSearch/globalSearch.controller.js';
import { SearchService } from '../globalSearch/globalSearch.service.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { createValidationPipe } from './validation.js';

describe('ValidationPipe global (HTTP)', () => {
  let app: INestApplication;
  const characterService = {
    getFilteredAndPaginated: vi.fn().mockResolvedValue({ data: [] }),
    getById: vi.fn().mockResolvedValue({ id: 1 }),
  };
  const domainsService = {
    getDomains: vi.fn().mockResolvedValue({ data: [] }),
  };
  const searchService = { globalSearch: vi.fn().mockResolvedValue({}) };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [CharacterController, DomainsController, SearchController],
      providers: [
        { provide: CharacterService, useValue: characterService },
        { provide: DomainsService, useValue: domainsService },
        { provide: SearchService, useValue: searchService },
        { provide: WebCacheService, useValue: {} },
        { provide: ConfigService, useValue: { get: () => undefined } },
        AdminApiKeyGuard,
        { provide: APP_PIPE, useValue: createValidationPipe() },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('page=0 responde 400 con mensaje en español', async () => {
    const res = await request(app.getHttpServer()).get('/characters?page=0');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      statusCode: 400,
      message: ['page debe ser un entero mayor o igual a 1'],
      error: 'Bad Request',
    });
    expect(characterService.getFilteredAndPaginated).not.toHaveBeenCalled();
  });

  it('limit=abc responde 400', async () => {
    const res = await request(app.getHttpServer()).get('/characters?limit=abc');
    expect(res.status).toBe(400);
    expect(res.body.message).toEqual([
      'limit debe ser un entero entre 1 y 500',
    ]);
  });

  it('limit=501 responde 400 y limit=500 pasa', async () => {
    const malo = await request(app.getHttpServer()).get(
      '/characters?limit=501',
    );
    expect(malo.status).toBe(400);
    const bueno = await request(app.getHttpServer()).get(
      '/characters?limit=500',
    );
    expect(bueno.status).toBe(200);
  });

  it('parámetro desconocido responde 400 en español', async () => {
    const res = await request(app.getHttpServer()).get('/characters?foo=1');
    expect(res.status).toBe(400);
    expect(res.body.message).toEqual(['el parámetro foo no está permitido']);
  });

  it('query válida llega al servicio con números y page por defecto', async () => {
    const res = await request(app.getHttpServer()).get(
      '/characters?limit=500&name=Kafka',
    );
    expect(res.status).toBe(200);
    expect(characterService.getFilteredAndPaginated).toHaveBeenCalledWith(
      1,
      500,
      'Kafka',
      undefined,
      undefined,
    );
  });

  it('id inválido responde 400 e id válido llega como número', async () => {
    const malo = await request(app.getHttpServer()).get('/characters/abc');
    expect(malo.status).toBe(400);
    expect(malo.body.message).toEqual([
      'id debe ser un entero mayor o igual a 1',
    ]);
    const bueno = await request(app.getHttpServer()).get('/characters/5');
    expect(bueno.status).toBe(200);
    expect(characterService.getById).toHaveBeenCalledWith(5);
  });

  it('domains: type=FOO responde 400 y type=CAVERN pasa', async () => {
    const malo = await request(app.getHttpServer()).get('/domains?type=FOO');
    expect(malo.status).toBe(400);
    expect(malo.body.message[0]).toContain('CAVERN');
    const bueno = await request(app.getHttpServer()).get(
      '/domains?type=CAVERN',
    );
    expect(bueno.status).toBe(200);
  });

  it('search sin q es válido', async () => {
    const res = await request(app.getHttpServer()).get('/search');
    expect(res.status).toBe(200);
    expect(searchService.globalSearch).toHaveBeenCalledWith('');
  });
});
