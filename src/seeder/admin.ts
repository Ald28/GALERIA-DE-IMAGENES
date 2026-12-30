import bcrypt from "bcryptjs";
import { Writable } from "node:stream";
import { createInterface } from "node:readline/promises";
import type { Query } from "../config/database.js";

async function promptHash() {
  if (!process.stdin.isTTY || !process.stdout.isTTY)
    throw new Error(
      "Falta crear el administrador. Configura ADMIN_HASH con pnpm admin:hash o inicia en una terminal interactiva.",
    );

  const prompt = createInterface({
    input: process.stdin,
    terminal: true,
    output: new Writable({
      write(_chunk, _encoding, done) {
        done();
      },
    }),
  });
  try {
    process.stdout.write(
      "Contraseña inicial del administrador (12 caracteres mínimo, entrada oculta): ",
    );
    const password = await prompt.question("");
    if (password.length < 12 || Buffer.byteLength(password) > 72)
      throw new Error("Usa al menos 12 caracteres y máximo 72 bytes.");
    process.stdout.write("\nConfirma la contraseña: ");
    if ((await prompt.question("")) !== password)
      throw new Error("Las contraseñas no coinciden.");
    return await bcrypt.hash(password, 12);
  } finally {
    prompt.close();
    console.log();
  }
}

export async function seedAdmin(
  db: Query,
  usuario: string,
  initialHash?: string,
) {
  const [existing] = await db("SELECT id FROM administradores WHERE id = 1");
  if (existing) return false;

  const hash = initialHash || (await promptHash());
  const rows = await db(
    `
    INSERT INTO administradores (usuario, password_hash) VALUES ($1, $2)
    ON CONFLICT (id) DO NOTHING RETURNING id
  `,
    [usuario, hash],
  );
  return rows.length > 0;
}
