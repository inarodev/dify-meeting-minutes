import { z } from "zod";

// DifyのDSLのうち、Difyに読み込む前のテスト（src/dify/dsl.test.ts）で確かめる項目だけを読む

type JsonSchemaNode = { properties?: Record<string, JsonSchemaNode> };

const jsonSchemaNodeSchema: z.ZodType<JsonSchemaNode> = z.looseObject({
  get properties() {
    return z.record(z.string(), jsonSchemaNodeSchema).optional();
  },
});

const selectorSchema = z.array(z.string());

const nodeDataSchema = z.discriminatedUnion("type", [
  z.looseObject({
    type: z.literal("start"),
    title: z.string(),
    variables: z.array(z.object({ variable: z.string() })),
  }),
  z.looseObject({
    type: z.literal("llm"),
    title: z.string(),
    model: z.object({ name: z.string() }),
    prompt_template: z.array(z.object({ role: z.string(), text: z.string() })),
    retry_config: z.object({ retry_enabled: z.boolean() }),
    structured_output: z
      .object({
        schema: z.looseObject({
          properties: z.record(z.string(), jsonSchemaNodeSchema),
        }),
      })
      .optional(),
    default_value: z
      .array(z.object({ key: z.string(), value: z.string() }))
      .optional(),
  }),
  z.looseObject({
    type: z.literal("code"),
    title: z.string(),
    variables: z.array(
      z.object({ variable: z.string(), value_selector: selectorSchema }),
    ),
    outputs: z.record(z.string(), z.unknown()),
  }),
  z.looseObject({
    type: z.literal("if-else"),
    title: z.string(),
    cases: z.array(
      z.object({
        case_id: z.string(),
        conditions: z.array(z.object({ variable_selector: selectorSchema })),
      }),
    ),
  }),
  z.looseObject({
    type: z.literal("end"),
    title: z.string(),
    outputs: z.array(
      z.object({ variable: z.string(), value_selector: selectorSchema }),
    ),
  }),
  z.looseObject({
    type: z.literal("variable-aggregator"),
    title: z.string(),
    variables: z.array(selectorSchema),
  }),
  z.looseObject({
    type: z.literal("document-extractor"),
    title: z.string(),
    variable_selector: selectorSchema,
  }),
  z.looseObject({ type: z.literal("http-request"), title: z.string() }),
]);

export const dslNodeSchema = z.looseObject({
  id: z.string(),
  data: nodeDataSchema,
});

export type DslNode = z.infer<typeof dslNodeSchema>;

export const dslSchema = z.looseObject({
  app: z.looseObject({ mode: z.string() }),
  version: z.string(),
  workflow: z.looseObject({
    environment_variables: z.array(z.unknown()),
    graph: z.looseObject({
      nodes: z.array(dslNodeSchema),
      edges: z.array(
        z.looseObject({
          source: z.string(),
          sourceHandle: z.string(),
          target: z.string(),
        }),
      ),
    }),
  }),
});
