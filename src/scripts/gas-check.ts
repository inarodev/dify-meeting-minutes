// GASのウェブアプリが動いているかを確かめる（npm run gas:check）。メンバー表と会議一覧を読むだけで、書き込みはしない
import { gasConfigFromEnv } from "@/config/env";
import { listMeetings, listMembers } from "@/lib/gas";

const cfg = gasConfigFromEnv();
const members = await listMembers(cfg);
console.log(
  `メンバー表：${members.length}人（${members.map((m) => m.call).join("・")}）`,
);
const { meetings } = await listMeetings(cfg);
console.log(`会議一覧：${meetings.length}件`);
