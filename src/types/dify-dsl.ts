export type Data = Record<string, unknown>;

export type JsonSchemaNode = { properties?: Record<string, JsonSchemaNode> };
