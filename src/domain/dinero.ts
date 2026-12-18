// Importes en pesos uruguayos enteros (sin centésimos). Nada se redondea: se rechazan decimales.
export const pesos = (n: unknown): string => (Number.isInteger(n) ? `$ ${(n as number).toLocaleString('es-UY')}` : '—')
export const pesosConSigno = (n: number): string => (n > 0 ? `+${pesos(n)}` : n < 0 ? `−${pesos(-n)}` : pesos(0))
