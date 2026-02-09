# GitHub Actions から Discord のスケジュールイベントを作成する CLI 実行メモ

このメモは、指定の Zenn スクラップ内容を踏まえて、GitHub Actions から JavaScript/TypeScript の CLI を実行して Discord のスケジュールイベントを作成するための最小構成をまとめたもの。

## CLI 引数の受け取り方法

最小構成は `process.argv` を直接扱う方法。小さく始めるならこれで十分。

```js
// discord-notifier/create-event.js
const args = process.argv.slice(2); // 例: ["--name", "My Event", "--start", "2026-02-10T12:00:00Z"]
```

引数が増える場合は、`commander` のような CLI パーサを使うと必須引数やヘルプ生成が楽。

```js
import { Command } from 'commander';

const program = new Command();
program
  .requiredOption('--name <string>')
  .requiredOption('--start <string>')
  .option('--end <string>')
  .option('--channel-id <string>')
  .option('--description <string>')
  .parseAsync(process.argv);

const opts = program.opts();
```

TypeScript で書く場合は、まず `tsc` で `dist/` に出力して `node dist/create-event.js` を実行する形が一番扱いやすい。

## Discord 側の作成 API（Discord API を直接叩く）

ラッパーは使わず、HTTP で `POST /guilds/{guild.id}/scheduled-events` を直接叩く。必須フィールドや `entity_type` による要件差分は公式の Guild Scheduled Events 仕様に準拠する。  
参考: https://discord.com/developers/docs/resources/guild-scheduled-event#guild-scheduled-event

### 必須フィールド（作成時）

- `name`（1-100 文字）
- `privacy_level`
- `scheduled_start_time`（ISO8601）
- `entity_type`
- `channel_id`（`entity_type` が `STAGE_INSTANCE` / `VOICE` の場合に必須）
- `entity_metadata.location` と `scheduled_end_time`（`entity_type` が `EXTERNAL` の場合に必須）

### entity_type の値

- `1`: `STAGE_INSTANCE`
- `2`: `VOICE`
- `3`: `EXTERNAL`
- `4`: `PRIME_TIME`

### Node.js からの最小実装例（fetch で REST 呼び出し）

```js
// discord-notifier/create-event.js
const token = process.env.DISCORD_TOKEN;
const guildId = process.env.GUILD_ID;

const payload = {
  name: "My Event",
  privacy_level: 2,
  scheduled_start_time: "2026-02-10T12:00:00Z",
  entity_type: 3,
  entity_metadata: {
    location: "Online",
  },
  scheduled_end_time: "2026-02-10T13:00:00Z",
};

const res = await fetch(`https://discord.com/api/v10/guilds/${guildId}/scheduled-events`, {
  method: "POST",
  headers: {
    "Authorization": `Bot ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(payload),
});

if (!res.ok) {
  const text = await res.text();
  throw new Error(`Discord API error: ${res.status} ${text}`);
}

const data = await res.json();
console.log("created:", data.id);
```


## GitHub Actions で実行する例

```yaml
name: create-discord-event
on:
  workflow_dispatch:
    inputs:
      name:
        description: 'Event name'
        required: true
      start:
        description: 'Start time (ISO 8601)'
        required: true

jobs:
  create:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v6
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: node discord-notifier/create-event.js \
          --name "${{ inputs.name }}" \
          --start "${{ inputs.start }}"
        env:
          DISCORD_TOKEN: ${{ secrets.DISCORD_TOKEN }}
          GUILD_ID: ${{ secrets.GUILD_ID }}
```

## パッケージマネージャ

- `npm` を前提にするのが無難。GitHub Actions の `setup-node` は npm キャッシュ対応が標準。

## インストールするライブラリ

- `commander`: CLI 引数の検証とパース

## ディレクトリ構成

```
.
├── discord-notifier/
│   └── create-event.js
├── package.json
├── package-lock.json
└── README.md
```

必要になったら `src/` + `dist/` を追加して TypeScript 化する。
