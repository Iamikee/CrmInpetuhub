import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import CpfCnpjInput from './CpfCnpjInput.jsx'

function ControlledDocumentInput({ tipoDocumento }) {
  const [value, setValue] = useState('')
  return <CpfCnpjInput aria-label={tipoDocumento === 'PF' ? 'CPF' : 'CNPJ'} tipoDocumento={tipoDocumento} value={value} onChange={setValue} />
}

describe('CPF and CNPJ input limits', () => {
  afterEach(cleanup)

  it('limits CPF typing and paste to eleven digits and applies its mask', () => {
    render(<ControlledDocumentInput tipoDocumento="PF" />)
    const input = screen.getByRole('textbox', { name: 'CPF' })
    expect(input.maxLength).toBe(14)

    fireEvent.change(input, { target: { value: '119671989690000000' } })
    expect(input.value).toBe('119.671.989-69')

    fireEvent.paste(input, { clipboardData: { getData: () => '119a671.989-690000000' } })

    expect(input.value).toBe('119.671.989-69')
  })

  it('uppercases CNPJ letters, filters invalid characters and limits paste to fourteen characters', () => {
    render(<ControlledDocumentInput tipoDocumento="PJ" />)
    const input = screen.getByRole('textbox', { name: 'CNPJ' })
    expect(input.maxLength).toBe(18)

    fireEvent.change(input, { target: { value: '12abc34501de35678900' } })
    expect(input.value).toBe('12.ABC.345/01DE-35')

    fireEvent.paste(input, { clipboardData: { getData: () => '12abc.345/01de-35678900!' } })

    expect(input.value).toBe('12.ABC.345/01DE-35')
  })

  it('filters invalid characters during typing', () => {
    render(<ControlledDocumentInput tipoDocumento="PJ" />)
    const input = screen.getByRole('textbox', { name: 'CNPJ' })

    fireEvent.change(input, { target: { value: '12ab$34501de3x5' } })

    expect(input.value).toBe('12.AB3.450/1DE3-5')
  })
})
