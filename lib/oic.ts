/**
 * OIC aceita somente números e barras. Ex.: "002/8790/2324" ou "3456".
 */
export const OIC_REGEX = /^[0-9/]*$/;

export const OIC_ERROR = "OIC aceita somente números e barras (/).";

/** Remove tudo que não for dígito ou "/" (usado ao digitar e em filtros). */
export function sanitizeOic(value: string): string {
  return value.replace(/[^0-9/]/g, "");
}
