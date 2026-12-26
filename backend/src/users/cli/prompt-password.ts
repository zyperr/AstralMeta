import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

/** El usuario interrumpió la captura (Ctrl+C o Ctrl+D). */
export class CancelledError extends Error {}

export class PromptError extends Error {}

export function assertInteractive(): void {
  if (!process.stdin.isTTY) {
    throw new PromptError(
      'La contraseña se pide de forma interactiva: ejecuta el comando desde una terminal.',
    );
  }
}

/** Pide la contraseña y su confirmación sin mostrar lo que se escribe. */
export async function promptNewPassword(): Promise<string> {
  // readline pone la terminal en modo crudo y repite las teclas en su salida: se descartan.
  const muted = new Writable({ write: (_chunk, _encoding, done) => done() });
  const readline = createInterface({
    input: process.stdin,
    output: muted,
    terminal: true,
    historySize: 0,
  });
  const cancel = new AbortController();
  readline.once('SIGINT', () => cancel.abort());
  readline.once('close', () => cancel.abort());

  const ask = async (label: string) => {
    process.stdout.write(label);
    const answer = await readline.question('', { signal: cancel.signal });
    process.stdout.write('\n');
    return answer;
  };

  try {
    const password = await ask('Contraseña: ');
    const confirmation = await ask('Confirma la contraseña: ');
    if (password !== confirmation) {
      throw new PromptError('Las contraseñas no coinciden. No se guardó nada.');
    }
    return password;
  } catch (error) {
    if (!cancel.signal.aborted) throw error;
    process.stdout.write('\n');
    throw new CancelledError();
  } finally {
    // Devuelve la terminal a su modo normal.
    readline.close();
  }
}
