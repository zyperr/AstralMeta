import { fechaCorta } from '../users/utils/borrado.js';
import type { MensajeEmail } from './email.service.js';

export type ContenidoEmail = Omit<MensajeEmail, 'to'>;

const escapar = (valor: string): string =>
  valor.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ] as string,
  );

const FIRMA = 'El equipo de AstralMeta';
const IGNORAR = 'Si no fuiste vos, podés ignorar este email.';

function armar(
  subject: string,
  parrafos: string[],
  codigo?: string,
): ContenidoEmail {
  const lineas = codigo
    ? [parrafos[0], '', codigo, '', ...parrafos.slice(1)]
    : parrafos;
  const text = [...lineas, '', FIRMA].join('\n');
  const html = [
    `<p>${escapar(parrafos[0])}</p>`,
    codigo
      ? `<p style="font-size:24px;font-weight:bold;letter-spacing:4px">${escapar(codigo)}</p>`
      : '',
    ...parrafos.slice(1).map((p) => `<p>${escapar(p)}</p>`),
    `<p>${FIRMA}</p>`,
  ].join('');
  return { subject, text, html };
}

export const emailCodigoVerificacion = (codigo: string): ContenidoEmail =>
  armar(
    'Tu código de verificación de AstralMeta',
    [
      'Usá este código para verificar tu email:',
      'Vence en 15 minutos y sirve una sola vez.',
      IGNORAR,
    ],
    codigo,
  );

export const emailCuentaExistente = (): ContenidoEmail =>
  armar('Ya tenés una cuenta en AstralMeta', [
    'Alguien intentó registrarse en AstralMeta con este email, pero ya tenés una cuenta.',
    'Si olvidaste la contraseña, podés recuperarla desde "Olvidé mi contraseña".',
    IGNORAR,
  ]);

export const emailCodigoContrasena = (codigo: string): ContenidoEmail =>
  armar(
    'Tu código para cambiar la contraseña de AstralMeta',
    [
      'Usá este código para elegir una contraseña nueva:',
      'Vence en 15 minutos y sirve una sola vez.',
      IGNORAR,
    ],
    codigo,
  );

export const emailContrasenaCambiada = (): ContenidoEmail =>
  armar('Tu contraseña de AstralMeta cambió', [
    'La contraseña de tu cuenta se cambió y se cerraron todas las sesiones.',
    'Si no fuiste vos, recuperá tu cuenta desde "Olvidé mi contraseña".',
  ]);

export const emailBorradoProgramado = (fecha: Date): ContenidoEmail => {
  const dia = fechaCorta(fecha);
  return armar('Tu cuenta de AstralMeta se va a borrar', [
    `Pediste borrar tu cuenta. Se va a borrar definitivamente el ${dia}.`,
    'Si cambiás de opinión, iniciá sesión antes de esa fecha y cancelá el borrado.',
  ]);
};

const REVISAR =
  'Si no fuiste vos, cambiá o recuperá tu contraseña desde "Olvidé mi contraseña" y revisá los métodos de acceso en /cuenta.';

export const emailMetodoVinculado = (metodo: string): ContenidoEmail =>
  armar(`Vinculaste ${metodo} a tu cuenta de AstralMeta`, [
    `Se vinculó ${metodo} a tu cuenta: desde ahora podés ingresar también con ese método.`,
    REVISAR,
  ]);

export const emailMetodoQuitado = (metodo: string): ContenidoEmail =>
  armar(`Quitaste ${metodo} de tu cuenta de AstralMeta`, [
    `Se quitó ${metodo} de tu cuenta: ya no podés ingresar con ese método.`,
    REVISAR,
  ]);

export const emailContrasenaQuitada = (): ContenidoEmail =>
  armar('Quitaste la contraseña de tu cuenta de AstralMeta', [
    'Se quitó la contraseña de tu cuenta: ya no podés ingresar con email y contraseña.',
    REVISAR,
  ]);

/** Aviso a la cuenta que perdió el UID por un traspaso (US-16, R8). Solo los últimos 3 dígitos. */
export const emailUidTraspasado = (ultimos3: string): ContenidoEmail =>
  armar('Tu UID se vinculó a otra cuenta de AstralMeta', [
    `El UID que termina en ${ultimos3} lo verificó otra cuenta de AstralMeta con el código de su firma del juego, así que dejó de estar vinculado a la tuya.`,
    'Se borraron el vínculo y los personajes que habían venido de Enka. Los que cargaste a mano se conservan.',
    'Si ese UID es tuyo, volvé a vincularlo desde /cuenta, en la pestaña "Juego".',
  ]);
