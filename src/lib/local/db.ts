import "server-only";

import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { seedDatabase, type LocalDatabase } from "@/lib/local/seed";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "speed-repas.json");

let writeQueue: Promise<unknown> = Promise.resolve();

function cloneSeed(): LocalDatabase {
  return structuredClone(seedDatabase);
}

async function persist(db: LocalDatabase): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  const temp = `${DATA_FILE}.${randomUUID()}.tmp`;
  await writeFile(temp, JSON.stringify(db, null, 2), "utf8");
  await rename(temp, DATA_FILE);
}

export async function readDb(): Promise<LocalDatabase> {
  try {
    const raw = await readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as LocalDatabase;
    // Les bases locales créées avant une évolution du schéma restent lisibles.
    if (!Array.isArray(parsed.drivers)) parsed.drivers = [];
    if (!Array.isArray(parsed.notifications)) parsed.notifications = [];
    for (const order of parsed.orders ?? []) {
      order.delivery_confirmation_token ??= null;
      order.delivery_confirmation_expires_at ??= null;
      order.delivery_confirmed_at ??= null;
    }
    return parsed;
  } catch {
    const seed = cloneSeed();
    // Écriture directe : passer par writeDb() depuis mutateDb() créerait une
    // attente circulaire sur la file d'écriture.
    await persist(seed);
    return seed;
  }
}

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  // Une erreur dans une écriture précédente ne doit pas bloquer toutes les
  // suivantes : on repart d'une file saine avant d'ajouter la tâche.
  const run = writeQueue.then(task, task);
  writeQueue = run.catch(() => undefined);
  return run;
}

export async function writeDb(db: LocalDatabase): Promise<void> {
  await enqueue(() => persist(db));
}

export async function mutateDb<T>(
  mutator: (db: LocalDatabase) => T | Promise<T>,
): Promise<T> {
  return enqueue(async () => {
    const db = await readDb();
    const result = await mutator(db);
    await persist(db);
    return result;
  });
}

export function newId(): string {
  return randomUUID();
}
