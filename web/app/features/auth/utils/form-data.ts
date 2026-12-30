/** Campo de texto de un FormData; "" si falta o es un archivo. No recorta: las contraseñas van tal cual. */
export function formText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}
