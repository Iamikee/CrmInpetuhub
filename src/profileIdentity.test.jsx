import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { getProfileMenuRole, ProfileIdentity } from './App.jsx'

afterEach(cleanup)

describe('public profile identity', () => {
  it('keeps full title text for long account names and cargo', () => {
    const name = 'Coordenador InPETU - Desenvolvimento Institucional'
    const role = 'Desenvolvedor / Admin de Sistemas e Operações'

    render(<ProfileIdentity name={name} role={role} />)

    expect(screen.getByText(name).getAttribute('title')).toBe(name)
    expect(screen.getByText(role).getAttribute('title')).toBe(role)
  })

  it('does not render an empty cargo line', () => {
    const { container, rerender } = render(<ProfileIdentity name="Coordenador InPETU" role="" />)
    expect(container.querySelector('.profile-meta small')).toBeNull()

    rerender(<ProfileIdentity name="Coordenador InPETU" role={getProfileMenuRole({ nome: 'Coordenador InPETU', perfil: 1 })} />)
    expect(container.querySelector('.profile-meta small')).toBeNull()
  })
})
