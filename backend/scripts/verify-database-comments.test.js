'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { extractExpectedSchema } = require('./verify-database-comments');

test('extractExpectedSchema maps tables/columns and excludes relation fields', () => {
  const schema = `
enum CompanyState {
  ACTIVE
  DISABLED
}

model Company {
  id Int @id
  displayName String @map("display_name")
  state CompanyState
  users User[]
  @@map("companies")
  @@schema("public")
}

model User {
  id Int @id
  companyId Int
  company Company @relation(fields: [companyId], references: [id])
  ignoredValue String? @ignore
}

model LegacyView {
  id Int @id
  @@ignore
}
`;

  const result = extractExpectedSchema(schema);
  assert.deepEqual(result.models, [
    { model: 'Company', table: 'companies', schema: 'public' },
    { model: 'User', table: 'User', schema: 'public' },
  ]);
  assert.deepEqual(result.columns, [
    { model: 'Company', table: 'companies', schema: 'public', field: 'id', column: 'id', type: 'Int' },
    { model: 'Company', table: 'companies', schema: 'public', field: 'displayName', column: 'display_name', type: 'String' },
    { model: 'Company', table: 'companies', schema: 'public', field: 'state', column: 'state', type: 'CompanyState' },
    { model: 'User', table: 'User', schema: 'public', field: 'id', column: 'id', type: 'Int' },
    { model: 'User', table: 'User', schema: 'public', field: 'companyId', column: 'companyId', type: 'Int' },
  ]);
});
