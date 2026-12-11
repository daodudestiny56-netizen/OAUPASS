import { randomBytes } from "node:crypto";

const generate = () => randomBytes(32).toString("base64url");

console.log("Add these distinct values to your production environment:");
console.log(`SESSION_SECRET=${generate()}`);
console.log(`STICKER_SECRET=${generate()}`);
console.log(`DAILY_SECRET=${generate()}`);
console.log("\nKeep these secrets private. Changing STICKER_SECRET invalidates printed stickers.");
