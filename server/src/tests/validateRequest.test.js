import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../app.js';

describe('Validation Middleware via Express App', () => {
  let server;
  let baseUrl;

  it('starts ephemeral server, validates ObjectId, flag create, rule update, and evaluate payloads', async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    try {
      const badIdRes = await fetch(`${baseUrl}/api/flags/not-an-object-id`);
      assert.equal(badIdRes.status, 400);
      const badIdBody = await badIdRes.json();
      assert.equal(badIdBody.error.code, 'INVALID_OBJECT_ID');

      const badCreateRes = await fetch(`${baseUrl}/api/flags`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'Invalid Key!', name: '', owner: '' }),
      });
      assert.equal(badCreateRes.status, 400);
      const badCreateBody = await badCreateRes.json();
      assert.equal(badCreateBody.error.code, 'VALIDATION_ERROR');
      assert.ok(badCreateBody.error.details.length >= 3);

      const badRuleRes = await fetch(
        `${baseUrl}/api/flags/507f1f77bcf86cd799439011/environments/invalid-env`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            enabled: 'yes',
            rolloutPercentage: 150,
            allowList: [''],
          }),
        }
      );
      assert.equal(badRuleRes.status, 400);
      const badRuleBody = await badRuleRes.json();
      assert.equal(badRuleBody.error.code, 'VALIDATION_ERROR');

      const badEvalRes = await fetch(`${baseUrl}/api/flags/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          flagKey: '',
          environment: 'qa',
          userId: '',
        }),
      });
      assert.equal(badEvalRes.status, 400);
      const badEvalBody = await badEvalRes.json();
      assert.equal(badEvalBody.error.code, 'VALIDATION_ERROR');
    } finally {
      await new Promise((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});
