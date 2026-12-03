#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const SCALAR_TYPES = new Set([
  'String', 'Int', 'BigInt', 'Float', 'Decimal', 'Boolean',
  'DateTime', 'Json', 'Bytes', 'Unsupported',
]);

function extractExpectedSchema(schemaText) {
  const lines = schemaText.split(/\r?\n/);
  const enumNames = new Set(
    lines.map((line) => line.match(/^\s*enum\s+(\w+)/)?.[1]).filter(Boolean),
  );
  const models = [];
  const columns = [];

  for (let index = 0; index < lines.length; index += 1) {
    const header = lines[index].match(/^\s*model\s+(\w+)\s*\{/);
    if (!header) continue;

    const model = header[1];
    const block = [lines[index]];
    let depth = (lines[index].match(/\{/g) || []).length - (lines[index].match(/\}/g) || []).length;
    while (depth > 0 && index + 1 < lines.length) {
      const line = lines[++index];
      block.push(line);
      depth += (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
    }

    const body = block.join('\n');
    if (/^\s*@@ignore\s*$/m.test(body)) continue;

    const table = body.match(/^\s*@@map\(\s*"([^"]+)"\s*\)\s*$/m)?.[1] || model;
    const schema = body.match(/^\s*@@schema\(\s*"([^"]+)"\s*\)\s*$/m)?.[1] || 'public';
    models.push({ model, table, schema });

    for (const line of block.slice(1)) {
      const value = line.trim();
      if (!value || value.startsWith('///') || value.startsWith('//') || value.startsWith('@@') || /@ignore\b/.test(value)) continue;

      const field = value.match(/^(\w+)\s+([A-Za-z_]\w*(?:\("[^"]+"\))?)(\[\])?(\?)?(?=\s|$)/);
      if (!field) continue;

      const type = field[2].replace(/\(.+$/, '');
      if (!SCALAR_TYPES.has(type) && !enumNames.has(type)) continue;

      const column = value.match(/@map\(\s*"([^"]+)"\s*\)/)?.[1] || field[1];
      columns.push({ model, table, schema, field: field[1], column, type });
    }
  }

  return { models, columns };
}

async function verifyDatabaseComments() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required.');

  const schemaPath = path.resolve(__dirname, '../prisma/schema.prisma');
  const expected = extractExpectedSchema(fs.readFileSync(schemaPath, 'utf8'));
  const connectionUrl = new URL(databaseUrl);
  connectionUrl.searchParams.delete('schema');
  const client = new Client({ connectionString: connectionUrl.toString() });

  await client.connect();
  try {
    const tableResult = await client.query(`
      SELECT n.nspname AS schema, c.relname AS table, obj_description(c.oid, 'pg_class') AS description
      FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
      WHERE c.relkind IN ('r', 'p')
        AND n.nspname NOT IN ('pg_catalog', 'information_schema')
    `);
    const columnResult = await client.query(`
      SELECT n.nspname AS schema, c.relname AS table, a.attname AS column,
             col_description(c.oid, a.attnum) AS description
      FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
      JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid
      WHERE c.relkind IN ('r', 'p')
        AND n.nspname NOT IN ('pg_catalog', 'information_schema')
        AND a.attnum > 0
        AND NOT a.attisdropped
    `);

    const tableComments = new Map(tableResult.rows.map((row) => [`${row.schema}.${row.table}`, row.description]));
    const columnComments = new Map(columnResult.rows.map((row) => [`${row.schema}.${row.table}.${row.column}`, row.description]));
    const missingTables = expected.models.filter((item) => !tableComments.get(`${item.schema}.${item.table}`)?.trim());
    const missingColumns = expected.columns.filter((item) => !columnComments.get(`${item.schema}.${item.table}.${item.column}`)?.trim());

    console.log(`Prisma tables checked for comments: ${expected.models.length}`);
    console.log(`Prisma scalar columns checked for comments: ${expected.columns.length}`);
    if (missingTables.length || missingColumns.length) {
      if (missingTables.length) {
        console.error('Tables without PostgreSQL comments:');
        for (const item of missingTables) console.error(`- ${item.model} -> ${item.schema}.${item.table}`);
      }
      if (missingColumns.length) {
        console.error('Columns without PostgreSQL comments:');
        for (const item of missingColumns) console.error(`- ${item.model}.${item.field} -> ${item.schema}.${item.table}.${item.column}`);
      }
      throw new Error(`Database comment coverage failed: ${missingTables.length} table(s), ${missingColumns.length} column(s) missing.`);
    }

    console.log('Database comment coverage PASS: every Prisma table and scalar column has a PostgreSQL description.');
    return { tables: expected.models.length, columns: expected.columns.length, missingTables: [], missingColumns: [] };
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  verifyDatabaseComments().catch((error) => {
    console.error('[database-comments] FAILED:', error.message || error);
    process.exitCode = 1;
  });
}

module.exports = { extractExpectedSchema, verifyDatabaseComments };
