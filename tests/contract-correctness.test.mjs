import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { contractEvidenceIds, minorContractAmounts } from '../src/lib/contract-evidence.ts';
import { parsePageNumber, pageOffset, resultPage } from '../src/lib/page-number.ts';

test('minor contract totals and means use the accumulated amount', () => {
  assert.deepEqual(minorContractAmounts(72000, 6), { total: 72000, average: 12000 });
  assert.equal(minorContractAmounts(0, 0).average, null);
});

test('pagination accepts pages beyond 400 and rejects invalid offsets', () => {
  assert.equal(parsePageNumber('401'), 401);
  assert.equal(parsePageNumber('1391'), 1391);
  for (const value of ['-1', '1.5', '123abc', '0x10', '2e3', '999999999999999999']) assert.equal(parsePageNumber(value), 1);
});

test('grant and convocatoria matches include all actual evidence and exclude unrelated dates', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE concesiones (id INTEGER, id_convocatoria INTEGER, nif TEXT, organismo_norm TEXT, fecha TEXT, instrumento_slug TEXT);
    CREATE TABLE alert_contrato (id INTEGER, nif TEXT, organismo_norm TEXT, nivel TEXT, fecha_contrato TEXT);
    CREATE TABLE alert_contrato_item (alert_id INTEGER, concesion_id INTEGER);
    INSERT INTO alert_contrato VALUES (1, 'A', 'ORG', 'mismo_organo', '2020-11-01'), (2, 'A', 'ORG', 'mismo_organo', '2019-06-01'), (3, 'A', 'ORG', 'menor_umbral', '2020-11-01');
    INSERT INTO concesiones VALUES (100, 42, 'A', 'ORG', '2020-11-15', 'subvencion'), (101, 42, 'A', 'ORG', '2020-11-16', 'garantia');`);
  // The target is absent from the sample, as happens after its first eight entries.
  for (let i = 1; i <= 8; i++) db.prepare('INSERT INTO alert_contrato_item VALUES (1, ?)').run(i);
  assert.deepEqual(db.prepare(contractEvidenceIds('grant')).all(100).map(x => x.id), [1]);
  assert.deepEqual(db.prepare(contractEvidenceIds('convocatoria')).all(42).map(x => x.id), [1]);
  assert.deepEqual(db.prepare(contractEvidenceIds('grant')).all(101), []);
  db.close();
});

test('page numbering and SQL offsets agree on the last page, including empty lists', () => {
  for (const [total, page, offset] of [[0, 1, 0], [15, 1, 0], [16, 2, 15], [30, 2, 15]]) {
    assert.equal(resultPage(999, total, 15), page);
    assert.equal(pageOffset(999, total, 15), offset);
  }
});
