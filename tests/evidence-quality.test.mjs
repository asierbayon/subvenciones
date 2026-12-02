import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grantPatternExplanation, politicalNameExplanation, transitionExplanation, verifiedExit } from '../src/lib/evidence-quality.ts';

test('legacy grant descriptions do not claim an applicable legal scheme', () => {
  const reason = grantPatternExplanation(3, 'banda');
  assert.match(reason, /No se ha comprobado el régimen jurídico/);
  assert.doesNotMatch(reason, /vigente|justo bajo el de minimis/i);
});
test('unknown dates and inferred exits remain unverified', () => {
  assert.match(politicalNameExplanation('', ''), /no se ha demostrado el solapamiento/);
  for (const kind of ['', 'fin_2023', 'ausente_en_2019', 'baja_alcalde']) {
    assert.equal(verifiedExit(kind), false);
    assert.match(transitionExplanation(kind), /no acredita un cese/);
  }
  assert.equal(verifiedExit('fecha_publicada'), true);
});
