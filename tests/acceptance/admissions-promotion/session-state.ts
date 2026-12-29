import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { TestActor } from "./fixtures";

export function sessionState(actor: TestActor): string {
  const directory = process.env.ADMISSIONS_TEST_STATE_DIR;
  if (!directory) throw new Error("Set ADMISSIONS_TEST_STATE_DIR to the isolated synthetic session fixture directory.");

  const file = resolve(directory, `${actor}.json`);
  if (!existsSync(file)) throw new Error(`Missing synthetic browser session state for ${actor}.`);
  return file;
}
