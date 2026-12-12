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

test('mask formatted IDs in filenames, descriptions and nested URL parameters', () => {
  for (const id of ['12.345.678-Z', '12345678 z', 'X-1234567-L', 'K 1234567 A']) {
    assert.equal(redactPersonalIdentifiers(`doc_${id}_copia.pdf`), 'doc_[identificador personal omitido]_copia.pdf');
  }
  for (const path of ['doc_12345678Z.pdf', '?nif=X+1234567+L', '?file=12345678%252DZ', '12345678%252525255A']) {
    assert.equal(safePublicUrl('https://example.test/' + path), '');
  }
  assert.equal(redactPersonalIdentifiers('B12345678Z, 12345678-A'), 'B12345678Z, 12345678-A');
});

test('public references require a valid HTTP or HTTPS address without credentials', () => {
  for (const url of ['https://example.test/%ZZ', 'mailto:private@example.test', 'https://', 'https://user:password@example.test', '/relative']) {
    assert.equal(safePublicUrl(url), '');
  }
  for (const url of ['http://example.test/a', 'https://example.test/convocatoria%20al%2050%25']) {
    assert.equal(safePublicUrl(url), url);
  }
});
