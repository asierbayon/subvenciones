import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redactPersonalIdentifiers, safePublicUrl, publicSourceRow } from '../src/lib/redact-identifiers.ts';
test('public source rows mask valid personal identifiers and suppress encoded URLs', () => {
  const row=publicSourceRow({expediente:'REF 12345678Z y 12345678A',url:'https://example.test/?nif=12345678%5A',titulo:'NIE X1234567L'});
  assert.doesNotMatch(JSON.stringify(row),/12345678Z|X1234567L|12345678%5A/i);
  assert.match(row.expediente,/12345678A/);
  assert.equal(row.url,'');
  assert.equal(safePublicUrl('https://example.test/contract/12345678A'),'https://example.test/contract/12345678A');
  assert.match(redactPersonalIdentifiers('K1234567A'),/omitido/);
});
