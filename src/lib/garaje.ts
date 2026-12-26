/** El IPC se aplica sobre el precio mensual de la plaza. */
export const totalGaraje = (precio: number, ipc: number) =>
  Math.round((precio + precio * ipc / 100) * 100) / 100
