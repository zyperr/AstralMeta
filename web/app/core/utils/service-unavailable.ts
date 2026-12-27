/** No se pudo comprobar la sesión. La atrapa app/admin/error.tsx. */
export class ServiceUnavailableError extends Error {
  constructor(message = "No se pudo comprobar la sesión.") {
    super(message);
    this.name = "ServiceUnavailableError";
  }
}
