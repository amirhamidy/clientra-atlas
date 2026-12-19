// Offline extraction, not a network client. The OpenAPI snapshot stays server-side.
import { readFileSync, writeFileSync } from 'node:fs';
const spec = JSON.parse(readFileSync(new URL('../contracts/api.json', import.meta.url), 'utf8'));
const schemas = spec.components.schemas;
function type(s) {
  if (!s) return 'void';
  const inner = s.$ref
    ? `Models[${JSON.stringify(s.$ref.split('/').pop())}]`
    : s.enum
      ? s.enum.map((x) => JSON.stringify(x)).join(' | ')
      : s.oneOf
        ? s.oneOf.map(type).join(' | ')
        : s.allOf
          ? s.allOf.map(type).join(' & ')
          : s.items
            ? `Array<${type(s.items)}>`
            : s.properties
              ? `{ ${Object.entries(s.properties)
                  .map(([k, v]) => `${JSON.stringify(k)}${s.required?.includes(k) ? '' : '?'}: ${type(v)}`)
                  .join('; ')} }`
              : s.format === 'binary'
                ? 'File'
                : { integer: 'number', number: 'number', boolean: 'boolean', string: 'string' }[s.type] ||
                  'unknown';
  return s.nullable ? `${inner} | null` : inner;
}
const lines = ['// Generated from contracts/api.json. Do not edit.', 'export interface Models {'];
for (const [k, s] of Object.entries(schemas)) lines.push(`  ${k}: ${type(s)};`);
lines.push('}', 'export interface Operations {');
const registry = {};
for (const [path, group] of Object.entries(spec.paths))
  for (const [method, op] of Object.entries(group)) {
    if (!['get', 'patch', 'put', 'post', 'delete'].includes(method)) continue;
    const key = `${method.toUpperCase()} ${path}`;
    const formats = op.requestBody?.content ?? {};
    const response = Object.entries(op.responses)
      .filter(([k]) => k.startsWith('2'))
      .map(([, v]) => type(v.content?.['application/json']?.schema));
    const body = Object.values(formats).map((x) => type(x.schema));
    const query = (op.parameters || []).filter((x) => x.in === 'query');
    lines.push(
      `  '${key}': { query: { ${query.map((x) => `${x.name}?: ${type(x.schema)}`).join('; ')} }; input: ${[...new Set(body)].join(' | ') || 'void'}; output: ${[...new Set(response)].join(' | ') || 'void'} };`,
    );
    if (
      !/^\/(customers|accounts|access|warehouse|menu|cart|orders)\/api\/v1\//.test(path) ||
      !op.security?.some((s) => s.EmployeeJWTAuth && s.OrgTokenAuth) ||
      path.endsWith('/auth/me/')
    )
      continue;
    registry[key] = {
      query: query.map((q) => q.name),
      formats: Object.fromEntries(
        Object.entries(formats).map(([mime, { schema }]) => [
          mime,
          Object.keys((schema.$ref ? schemas[schema.$ref.split('/').pop()] : schema).properties ?? {}),
        ]),
      ),
    };
  }
lines.push('}', 'export type Operation = keyof Operations;', '');
writeFileSync(new URL('../src/shared/contract.d.ts', import.meta.url), lines.join('\n'));
writeFileSync(
  new URL('../src/server/registry.json', import.meta.url),
  JSON.stringify(registry, null, 2) + '\n',
);
