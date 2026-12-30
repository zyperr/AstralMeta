import { Injectable } from '@nestjs/common';

const TIEMPO_MAXIMO_MS = 10_000;

/**
 * Falla al hablar con el proveedor. Sin la causa ni el cuerpo: pueden incluir
 * el código de autorización o el token (R18).
 */
export class ErrorProveedor extends Error {
  constructor(readonly status?: number) {
    super(
      status === undefined
        ? 'No se pudo contactar al proveedor'
        : `El proveedor respondió ${status}`,
    );
    this.name = 'ErrorProveedor';
  }
}

/** Único lugar que hace pedidos HTTP a Google y Discord; los tests lo reemplazan. */
@Injectable()
export class OAuthHttpClient {
  /** POST `application/x-www-form-urlencoded` que responde JSON. */
  enviarFormulario(url: string, campos: Record<string, string>) {
    return this.pedir(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        accept: 'application/json',
      },
      body: new URLSearchParams(campos).toString(),
    });
  }

  /** GET con el token de acceso como Bearer. */
  leerJson(url: string, token: string) {
    return this.pedir(url, {
      method: 'GET',
      headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
    });
  }

  private async pedir(url: string, init: RequestInit): Promise<unknown> {
    let respuesta: Response;
    try {
      respuesta = await fetch(url, {
        ...init,
        redirect: 'error',
        signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
      });
    } catch {
      throw new ErrorProveedor();
    }
    if (!respuesta.ok) {
      await respuesta.body?.cancel().catch(() => undefined);
      throw new ErrorProveedor(respuesta.status);
    }
    try {
      return await respuesta.json();
    } catch {
      throw new ErrorProveedor(respuesta.status);
    }
  }
}
