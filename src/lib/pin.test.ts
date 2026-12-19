import { beforeEach, describe, expect, test } from 'vitest'
import 'fake-indexeddb/auto'
import { enTx, pedir } from './db'
import { activarPin, cambiarPin, desactivarPin, hayPin, pinValido, verificarPin } from './pin'

beforeEach(async () => {
  await enTx(['ajustes'], 'readwrite', async tx => { await pedir(tx.objectStore('ajustes').clear()) })
})

describe('PIN', () => {
  test('solo admite entre 4 y 8 dígitos', () => {
    expect(pinValido('123')).toBe(false)
    expect(pinValido('1234')).toBe(true)
    expect(pinValido('12345678')).toBe(true)
    expect(pinValido('123456789')).toBe(false)
    expect(pinValido('12ab')).toBe(false)
    expect(pinValido('')).toBe(false)
  })

  test('activar, verificar y que no se guarde en claro', async () => {
    expect(await hayPin()).toBe(false)
    expect(await verificarPin('1234')).toBe(false)
    const r = await activarPin('4826')
    expect(r.error).toBeNull()
    expect(await hayPin()).toBe(true)
    expect(await verificarPin('4826')).toBe(true)
    expect(await verificarPin('0000')).toBe(false)
    const guardado = await enTx(['ajustes'], 'readonly', async tx => await pedir(tx.objectStore('ajustes').get('pin'))) as { hash: string; sal: string }
    expect(guardado.hash).not.toContain('4826')
    expect(guardado.sal).toBeTruthy()
    // No se puede activar dos veces sin quitarlo
    expect((await activarPin('1111')).error).not.toBeNull()
  })

  test('rechaza PIN con formato inválido', async () => {
    expect((await activarPin('12')).error).not.toBeNull()
    expect((await activarPin('abcd')).error).not.toBeNull()
    expect(await hayPin()).toBe(false)
  })

  test('cambiar PIN exige el actual y deja de valer el anterior', async () => {
    await activarPin('1234')
    expect((await cambiarPin('9999', '5678')).error).not.toBeNull()
    expect((await cambiarPin('1234', '12')).error).not.toBeNull()
    expect((await cambiarPin('1234', '1234')).error).not.toBeNull()
    expect((await cambiarPin('1234', '5678')).error).toBeNull()
    expect(await verificarPin('1234')).toBe(false)
    expect(await verificarPin('5678')).toBe(true)
  })

  test('desactivar PIN exige el actual y lo elimina', async () => {
    await activarPin('1234')
    expect((await desactivarPin('0000')).error).not.toBeNull()
    expect(await hayPin()).toBe(true)
    expect((await desactivarPin('1234')).error).toBeNull()
    expect(await hayPin()).toBe(false)
    expect(await verificarPin('1234')).toBe(false)
  })
})
