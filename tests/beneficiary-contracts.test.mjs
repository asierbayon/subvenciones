import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { beneficiaryContracts } from "../src/lib/beneficiary-contracts.ts";

test("beneficiary profiles count linked awards once and only in their source and lot", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE placsp_contrato (nif, expediente, lote, fuente, fecha, url, titulo, organo, importe);
    CREATE TABLE alert_contrato (id, nivel, dias, nif, expediente, lote, fuente, fecha_contrato, url,
                                  titulo_contrato, organo_contrato, importe_contrato);
    INSERT INTO placsp_contrato VALUES
      ('A','1','','perfiles','2020-01-01','url','T','O',NULL),
      ('A','1','','agregadas','2020-01-01','url','T','O',NULL),
      ('A','1','2','perfiles','2020-01-01','url','T','O',NULL),
      ('A','1','','perfiles','2020-01-01','url2','T','O',NULL),
      ('B','1','','perfiles','2020-01-01','url','T','O',NULL);
    INSERT INTO alert_contrato VALUES
      (1,'organo_superior',1,'A','1','','perfiles','2020-01-01','url','T','O',NULL),
      (2,'mismo_organo',180,'A','1','','perfiles','2020-01-01','url','T','O',NULL),
      (3,'menor_umbral',0,'A','1','','agregadas','2020-01-01','url','T','O',NULL);
  `);
  const query = db.prepare(beneficiaryContracts);
  const rows = query.all("A");
  assert.equal(rows[0].total, 4);
  assert.equal(rows[0].linked, 1);
  assert.deepEqual(rows.map(row => row.alert_id), [2, null, null, null]);
  assert.equal(query.get("B").linked, 0);
  assert.deepEqual(query.all("C"), []);

  const insert = db.prepare("INSERT INTO placsp_contrato VALUES ('A',?,'','perfiles','2021-01-01','url','T','O',10)");
  for (let i = 2; i <= 51; i++) insert.run(i);
  const sample = query.all("A");
  assert.equal(sample.length, 12);
  assert.equal(sample[0].alert_id, 2);
  assert.equal(sample[0].total, 54);
  assert.equal(sample[0].linked, 1);
});
