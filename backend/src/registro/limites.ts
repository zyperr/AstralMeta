import { createHash } from 'node:crypto';
import type { EmailCodePurpose } from '../users/user.constants.js';
import { normalizeEmail } from '../users/utils/normalize-email.js';
import type { ReglaLimite } from './limite-simple.service.js';

const MINUTO = 60;
const HORA = 60 * MINUTO;

// El email nunca queda en claro en Redis.
const hashEmail = (email: string) =>
  createHash('sha256').update(normalizeEmail(email)).digest('hex').slice(0, 32);

/** Envío de códigos: 1 por minuto y 5 por hora por email y propósito (R4). */
export function reglasEnvioCodigo(
  email: string,
  purpose: EmailCodePurpose,
): ReglaLimite[] {
  const base = `rl:codigo:${purpose}:${hashEmail(email)}`;
  return [
    { clave: `${base}:minuto`, limite: 1, ventanaSegundos: MINUTO },
    { clave: `${base}:hora`, limite: 5, ventanaSegundos: HORA },
  ];
}

/** Registros desde una IP: 10 por hora. */
export const reglaRegistro = (ip: string): ReglaLimite[] => [
  { clave: `rl:registro:ip:${ip}`, limite: 10, ventanaSegundos: HORA },
];

/**
 * Códigos rechazados desde una IP: 20 cada 10 minutos por propósito (R3).
 * Cuenta igual exista o no la cuenta, para no revelar cuáles existen.
 */
export const reglaIntentosCodigo = (
  ip: string,
  purpose: EmailCodePurpose,
): ReglaLimite[] => [
  {
    clave: `rl:intento:${purpose}:ip:${ip}`,
    limite: 20,
    ventanaSegundos: 10 * MINUTO,
  },
];

/** Consultas de disponibilidad de nombre desde una IP: 30 por minuto (R11). */
export const reglaDisponibilidad = (ip: string): ReglaLimite[] => [
  { clave: `rl:username:ip:${ip}`, limite: 30, ventanaSegundos: MINUTO },
];

/**
 * Códigos de vinculación de UID: 10 por hora por usuario (US-16). Acota cuántos
 * UID ajenos puede probar una cuenta.
 */
export const reglaVinculoUid = (userId: string): ReglaLimite[] => [
  { clave: `rl:enka:vinculo:${userId}`, limite: 10, ventanaSegundos: HORA },
];

/** Consultas a Enka: 1 por minuto por UID, vengan de la cuenta que vengan (R13). */
export const reglaConsultaEnka = (uid: string): ReglaLimite[] => [
  { clave: `rl:enka:uid:${uid}`, limite: 1, ventanaSegundos: MINUTO },
];
