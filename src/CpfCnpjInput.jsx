import { formatCpfCnpjInput, sanitizeCpfCnpjInput } from './validators.js'

export default function CpfCnpjInput({ tipoDocumento, value, onChange, ...inputProps }) {
  const isCnpj = tipoDocumento === 'PJ'

  function handlePaste(event) {
    const pastedText = event.clipboardData?.getData('text')
    if (pastedText == null) return

    event.preventDefault()
    const input = event.currentTarget
    const start = input.selectionStart ?? input.value.length
    const end = input.selectionEnd ?? start
    const previousValue = input.value
    const rawBeforeSelection = sanitizeCpfCnpjInput(previousValue.slice(0, start), tipoDocumento)
    const rawAfterSelection = sanitizeCpfCnpjInput(previousValue.slice(end), tipoDocumento)
    onChange(sanitizeCpfCnpjInput(`${rawBeforeSelection}${pastedText}${rawAfterSelection}`, tipoDocumento))
  }

  return (
    <input
      {...inputProps}
      type="text"
      inputMode={isCnpj ? 'text' : 'numeric'}
      maxLength={isCnpj ? 18 : 14}
      value={formatCpfCnpjInput(value, tipoDocumento)}
      onChange={event => onChange(sanitizeCpfCnpjInput(event.target.value, tipoDocumento))}
      onPaste={handlePaste}
    />
  )
}
