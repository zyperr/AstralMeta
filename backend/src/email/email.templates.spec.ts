import { describe, expect, it } from 'vitest';
import {
  emailBorradoProgramado,
  emailCodigoContrasena,
  emailCodigoVerificacion,
  emailContrasenaCambiada,
  emailContrasenaQuitada,
  emailCuentaExistente,
  emailMetodoQuitado,
  emailMetodoVinculado,
  emailUidTraspasado,
} from './email.templates.js';

describe('plantillas de email (R34)', () => {
  it('código de verificación: lleva el código y el vencimiento en texto y HTML', () => {
    const email = emailCodigoVerificacion('048213');

    expect(email.subject).toBe('Tu código de verificación de AstralMeta');
    expect(email.text).toContain('048213');
    expect(email.text).toContain('15 minutos');
    expect(email.html).toContain('048213');
  });

  it('cuenta existente: no lleva ningún código', () => {
    const email = emailCuentaExistente();

    expect(email.subject).toBe('Ya tenés una cuenta en AstralMeta');
    expect(email.text).not.toMatch(/\d{6}/);
  });

  it('código de contraseña: lleva el código', () => {
    const email = emailCodigoContrasena('917305');

    expect(email.subject).toBe(
      'Tu código para cambiar la contraseña de AstralMeta',
    );
    expect(email.text).toContain('917305');
    expect(email.html).toContain('917305');
  });

  it('contraseña cambiada: avisa del cambio', () => {
    expect(emailContrasenaCambiada().subject).toBe(
      'Tu contraseña de AstralMeta cambió',
    );
  });

  it('borrado programado: lleva la fecha de borrado', () => {
    const email = emailBorradoProgramado(new Date('2027-01-11T12:00:00Z'));

    expect(email.subject).toBe('Tu cuenta de AstralMeta se va a borrar');
    expect(email.text).toContain('11/01/2027');
  });

  it.each([
    [
      'método vinculado',
      emailMetodoVinculado('Google'),
      'Vinculaste Google a tu cuenta de AstralMeta',
    ],
    [
      'método quitado',
      emailMetodoQuitado('Discord'),
      'Quitaste Discord de tu cuenta de AstralMeta',
    ],
    [
      'contraseña quitada',
      emailContrasenaQuitada(),
      'Quitaste la contraseña de tu cuenta de AstralMeta',
    ],
  ])(
    '%s: dice qué cambió y qué hacer si no fue la persona, en texto y HTML',
    (_n, email, asunto) => {
      expect(email.subject).toBe(asunto);
      for (const cuerpo of [email.text, email.html]) {
        expect(cuerpo).toContain('Si no fuiste vos');
        expect(cuerpo).toContain('Olvidé mi contraseña');
        expect(cuerpo).toContain('/cuenta');
      }
    },
  );

  it('escapa el HTML de los valores', () => {
    expect(emailCodigoVerificacion('<b>1</b>').html).not.toContain('<b>1</b>');
  });

  it('UID traspasado: lleva solo los últimos 3 dígitos y explica qué se conserva', () => {
    const email = emailUidTraspasado('123');

    expect(email.subject).toBe('Tu UID se vinculó a otra cuenta de AstralMeta');
    expect(email.text).toContain('termina en 123');
    expect(email.text).toContain('Los que cargaste a mano se conservan');
    expect(email.html).toContain('termina en 123');
    expect(email.text).not.toMatch(/\d{4,}/);
  });
});
