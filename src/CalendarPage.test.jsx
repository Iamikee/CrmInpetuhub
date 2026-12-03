import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CalendarPage from './CalendarPage.jsx'

const { requestMock } = vi.hoisted(() => ({ requestMock: vi.fn() }))

vi.mock('./App.jsx', async () => {
  const React = await import('react')
  const localDateValue = date => date
    ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    : '2026-12-03'
  return {
    Button: ({ children, icon: Icon, ...props }) => React.createElement('button', props, Icon ? React.createElement(Icon, { 'aria-hidden': true }) : null, children),
    RoomPhoto: () => null,
    Title: ({ as = 'div', children, ...props }) => React.createElement(as, props, children),
    addMinutesToTime: (time, minutes) => {
      const total = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) + minutes
      return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
    },
    isGuidedTour: type => type === 'Visita guiada',
    localDateValue,
    request: requestMock,
    saoPauloDateTime: () => ({ date: '2026-12-03', time: '10:00' }),
  }
})

vi.mock('./BookingTimePicker.jsx', () => ({ default: () => null }))

const weeklySchedule = [
  ...[1, 2, 3, 4, 5].map(diaSemana => ({ diaSemana, fechado: false, exigeAprovacao: false, abertura: '07:00:00', fechamento: '21:00:00' })),
  { diaSemana: 6, fechado: false, exigeAprovacao: true, abertura: '07:00:00', fechamento: '21:00:00' },
  { diaSemana: 7, fechado: false, exigeAprovacao: true, abertura: '07:00:00', fechamento: '21:00:00' },
]

describe('calendar weekend markers', () => {
  afterEach(() => {
    cleanup()
    requestMock.mockReset()
  })

  it('uses reservation status before the weekend approval marker', async () => {
    requestMock.mockImplementation(url => {
      if (String(url).endsWith('/horarios-funcionamento')) return Promise.resolve(weeklySchedule)
      const requestedDate = new URLSearchParams(String(url).split('?')[1]).get('data')
      return Promise.resolve(requestedDate === '2026-12-05' ? [{ statusReserva: 'Confirmada' }] : [])
    })

    render(<CalendarPage
      spaces={[{ idEspaco: 1, nomeEspaco: 'Sala de teste', tipoEspaco: 'Sala de aula', ativo: true }]}
      spacesLoaded
      onReserve={vi.fn()}
      initialDate="2026-12-03"
    />)

    fireEvent.click(screen.getByRole('button', { name: /Sala de teste/ }))
    await waitFor(() => expect(requestMock).toHaveBeenCalledWith('/espacos/1/horarios-funcionamento'))
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir calendário' }))

    const occupiedSaturday = await screen.findByRole('button', { name: /sábado, 5 de dezembro, Ocupado/i })
    const freeSunday = await screen.findByRole('button', { name: /domingo, 6 de dezembro, Somente com aprovação/i })
    expect(occupiedSaturday.querySelector('.booking-date-marker--busy')).not.toBeNull()
    expect(occupiedSaturday.querySelector('.booking-date-marker--approval')).toBeNull()
    expect(freeSunday.querySelector('.booking-date-marker--approval')).not.toBeNull()
    expect(screen.getByText('Somente com aprovação', { exact: true })).toBeTruthy()
  })
})
