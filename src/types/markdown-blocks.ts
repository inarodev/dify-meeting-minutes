export type Inline = { text: string; bold: boolean };

export type Block =
  | { type: "heading"; level: number; text: string }
  | { type: "list"; items: Inline[][] }
  | { type: "table"; header: string[]; rows: string[][] }
  | { type: "code"; text: string }
  | { type: "paragraph"; inlines: Inline[] };
