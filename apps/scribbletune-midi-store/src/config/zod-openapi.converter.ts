import type { StandardSchemaConverter } from '@nestjs/swagger';
import { z } from 'zod';

/**
 * Swagger 12 renders Standard Schemas inline. This converter turns a zod schema
 * tagged with `.meta({ id })` into a named `components.schemas` entry plus a
 * `$ref`, so the OpenAPI spec (and the client generated from it) keeps stable
 * model names. Untagged schemas fall back to Swagger's default inline output.
 */
export const zodOpenApiConverter: StandardSchemaConverter = (
  schema,
  { schemaType },
) => {
  if (!(schema instanceof z.ZodType)) return undefined;
  const id = z.globalRegistry.get(schema)?.id;
  if (!id) return undefined;

  const { id: _id, ...component } = z.toJSONSchema(schema, {
    target: 'openapi-3.0',
    io: schemaType,
  }) as Record<string, unknown>;
  return {
    schema: { $ref: `#/components/schemas/${id}` },
    components: { [id]: component },
  };
};
