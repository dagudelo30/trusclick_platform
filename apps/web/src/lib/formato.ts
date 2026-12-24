const entero = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Pesos colombianos sin decimales: $ 27.400. Una pérdida lleva el signo delante: −$ 4.006 */
export const cop = (valor: number): string => {
  const redondo = Math.round(Math.abs(valor));
  return `${valor < 0 && redondo !== 0 ? "−" : ""}$ ${entero.format(redondo)}`;
};
export const num = (valor: number): string => entero.format(valor);
export const dec = (valor: number): string => decimal.format(valor);
export const dec1 = (valor: number): string => new Intl.NumberFormat("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(valor);
export const pct = (fraccion: number): string => `${entero.format(fraccion * 100)} %`;
