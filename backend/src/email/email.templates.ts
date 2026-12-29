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
  const dia = fecha.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return armar('Tu cuenta de AstralMeta se va a borrar', [
    `Pediste borrar tu cuenta. Se va a borrar definitivamente el ${dia}.`,
    'Si cambiás de opinión, iniciá sesión antes de esa fecha y cancelá el borrado.',
  ]);
};
