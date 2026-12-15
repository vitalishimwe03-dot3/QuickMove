import { describe, expect, it } from 'vitest';
import { createApp } from './app';

describe('health endpoint', () => {
  it('GET /api/health returns ok without a database', async () => {
    const { default: request } = await import('supertest');
    const res = await request(createApp()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
  });
});