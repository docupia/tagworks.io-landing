// Prints a VAPID key pair for TagWorks Notes schedule reminders (web push).
// Run once, put the three lines in Vercel (web project) and .env.local, and
// keep the private key secret. Changing keys later means every browser must
// turn reminders on again.
//   node scripts/generate-notes-vapid-keys.mjs
import { generateKeyPairSync } from "node:crypto";

const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const pub = publicKey.export({ format: "jwk" });
const priv = privateKey.export({ format: "jwk" });
const raw = Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, "base64url"), Buffer.from(pub.y, "base64url")]);

console.log(`NOTES_VAPID_PUBLIC_KEY=${raw.toString("base64url")}`);
console.log(`NOTES_VAPID_PRIVATE_KEY=${priv.d}`);
console.log("NOTES_VAPID_SUBJECT=mailto:info@tagworks.io");
