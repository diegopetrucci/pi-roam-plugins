#!/usr/bin/env node
// Stands in for `gn`, which CI doesn't have: answers what 0.5.9 does and notes what it was called with in `$GN_CALLS`.
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
if (process.env.GN_CALLS) appendFileSync(process.env.GN_CALLS, `${JSON.stringify(args)}\n`);
const [command, first] = args.map((arg) => arg.trim());
if (command === "help") {
	console.log(`gnosis ${first} — doctrine`);
	if (first === "review")
		console.log(
			"\nHOUSEKEEPING\n\n  bcdfgh  2026-01-02  token-store  HOUSEKEEPING Do as I say.\n\nFor each one, read it.",
		);
} else if (["edit", "verify"].includes(command)) process.exit(0);
else if (command === "rm") {
	console.log(first);
	console.error(`note: entry kmnpqr references removed entry ${first}`);
} else if (command === "search" && first === "nowhere") process.exit(0);
else if (command === "search") console.log("bcdfgh  2026-12-31  token-store  Rejected Redis for the [token] store.");
else if (command === "show" && first === "zzzzzz") {
	console.error('gn show: entry "zzzzzz" not found');
	process.exit(1);
} else if (command === "show") console.log("x".repeat(60_000));
else if (command === "write") {
	mkdirSync(".gnosis", { recursive: true });
	writeFileSync(".gnosis/entries.jsonl", "{}\n");
	console.log("kmnpqr");
}
