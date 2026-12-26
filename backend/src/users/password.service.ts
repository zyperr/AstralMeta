import { BadRequestException, Injectable } from '@nestjs/common';
import bcrypt from 'bcrypt';

const BCRYPT_COST = 12;
const MIN_CHARACTERS = 12;
// bcrypt ignora lo que pasa de 72 bytes.
const MAX_BYTES = 72;

const exceedsMaxBytes = (password: string) =>
  Buffer.byteLength(password, 'utf8') > MAX_BYTES;

@Injectable()
export class PasswordService {
  /** Valida la longitud y genera el hash. La contraseña no se recorta ni se trunca. */
  async hash(password: string): Promise<string> {
    // Se cuentan puntos de código: un emoji es un carácter, no dos.
    if ([...password].length < MIN_CHARACTERS) {
      throw new BadRequestException(
        `La contraseña debe tener al menos ${MIN_CHARACTERS} caracteres`,
      );
    }
    if (exceedsMaxBytes(password)) {
      throw new BadRequestException(
        `La contraseña no puede superar los ${MAX_BYTES} bytes (los acentos y los emojis ocupan más de uno)`,
      );
    }
    return bcrypt.hash(password, BCRYPT_COST);
  }

  /** Siempre ejecuta bcrypt, para que el tiempo de respuesta no delate el motivo del rechazo. */
  async verify(password: string, hash: string): Promise<boolean> {
    const matches = await bcrypt.compare(password, hash);
    return matches && !exceedsMaxBytes(password);
  }
}
