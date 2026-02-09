import { Command } from "commander";

const program = new Command();
program
  .requiredOption("--name <string>")
  .requiredOption("--start <string>")
  .option("--end <string>")
  .option("--channel-id <string>")
  .option("--description <string>")
  .option("--location <string>")
  .parseAsync(process.argv);

const opts = program.opts();

const token = process.env.DISCORD_TOKEN;
const guildId = process.env.GUILD_ID;

if (!token) {
  throw new Error("DISCORD_TOKEN is required");
}
if (!guildId) {
  throw new Error("GUILD_ID is required");
}

const payload = {
  name: opts.name,
  privacy_level: 2,
  scheduled_start_time: opts.start,
  entity_type: opts.channelId ? 2 : 3,
  description: opts.description,
};

if (opts.channelId) {
  payload.channel_id = opts.channelId;
}

if (!opts.channelId) {
  if (!opts.end) {
    throw new Error("--end is required for EXTERNAL events");
  }
  if (!opts.location) {
    throw new Error("--location is required for EXTERNAL events");
  }
  payload.entity_metadata = { location: opts.location };
  payload.scheduled_end_time = opts.end;
}

const res = await fetch(`https://discord.com/api/v10/guilds/${guildId}/scheduled-events`, {
  method: "POST",
  headers: {
    Authorization: `Bot ${token}`,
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
