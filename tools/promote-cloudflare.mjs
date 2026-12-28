// GitHub-only handoff. Never runs npm install, an application build or Wrangler.
import { promote, authorizePromotion } from "./cloudflare-release.mjs";
try {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === "--authorize") {
    await authorizePromotion(process.env);
    console.log(
      "Production authorization/configuration verified. No release ref written.",
    );
  } else if (!args.length) await promote(process.env);
  else
    throw new Error(
      "Only --authorize or no flags; production handoff is main-push workflow only.",
    );
} catch (error) {
  console.error("Cloudflare promotion stopped:", error.message);
  process.exitCode = 1;
}
