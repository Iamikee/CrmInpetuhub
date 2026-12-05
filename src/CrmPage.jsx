import { useEffect, useMemo, useRef, useState } from 'react'
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react'
import { ArrowRight, ArrowUpRight, Bell, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, DoorOpen, Download, Filter, LayoutDashboard, ListChecks, Mail, MapPin, Menu as MenuIcon, MessageCircle, Moon, MoreHorizontal, Plus, Search, ShieldCheck, Sun, Users, X } from 'lucide-react'
import { API, addMinutesToTime, applyThemePreference, Avatar, Button, ClientProfileDialog, CrmTitle, getProfileRoleLabel, getReservationStartError, getSaoPauloDateTime, hasPhoneInput, ImageUploadField, isValidPhoneNumber, Kpi, LoginInline, Logo, Modal, normalizePhoneToE164, NotificationCenter, PhoneInput, ProfileDialog, readThemePreference, Title, clearStoredUser, formatTimeForDisplay, isGuidedTour, localDateValue, omitPersona, request, reservationStatusLabel, storeUser, unavailableDeadlineLabel } from './App.jsx'
import { toNumberOrEmpty } from './numericInput.js'
import { normalizeEmail, normalizeFullName, sanitizeNameInput, validateIdentityFields } from './validators.js'
import { getApprovalMessage, getHoursForDate, getIsoDayOfWeek, getLatestStartTime, validateOperatingHours } from './openingHours.js'

export default function Crm({ user, setUser, onReturnHome, spaces, setSpaces, reservations, setReservations, optionalExtensions = [] }) {
  const [section, setSection] = useState('Visão geral')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const sidebarRef = useRef(null)
  const sidebarToggleRef = useRef(null)
  const mobileSidebarWasOpen = useRef(false)
  const [crmTheme, setCrmTheme] = useState(readThemePreference)
  const [profileDetailsOpen, setProfileDetailsOpen] = useState(false)
  const [dashboardDate, setDashboardDate] = useState(localDateValue())
  const [partners, setPartners] = useState([])
  const [clientUsers, setClientUsers] = useState([])
  const [clientProfile, setClientProfile] = useState(null)
  const [teamInviteOpen, setTeamInviteOpen] = useState(false)
  const [teamInviteUserId, setTeamInviteUserId] = useState('')
  const [teamInviteRole, setTeamInviteRole] = useState('3')
  const [teamInviteBusy, setTeamInviteBusy] = useState(false)
  const [promotionTarget, setPromotionTarget] = useState(() => sessionStorage.getItem('inpetu-promotion-user') || '')
  const [promotionCode, setPromotionCode] = useState('')
  const [promotionBusy, setPromotionBusy] = useState(false)
  const [promotionError, setPromotionError] = useState('')
  const [registrationCreateOpen, setRegistrationCreateOpen] = useState(false)
  const [registrationCreateBusy, setRegistrationCreateBusy] = useState(false)
  const [registrationCreateError, setRegistrationCreateError] = useState('')
  const [registrationPhoneSubmitAttempted, setRegistrationPhoneSubmitAttempted] = useState(false)
  const [registrationFieldsTouched, setRegistrationFieldsTouched] = useState({})
  const [newRegistration, setNewRegistration] = useState({ nomeCompleto: '', email: '', telefone: '', organizacao: '', cargoVinculo: '', senha: '' })
  const registrationFieldErrors = validateIdentityFields(newRegistration)
  const visibleRegistrationError = field => (registrationPhoneSubmitAttempted || registrationFieldsTouched[field]) ? registrationFieldErrors[field] : ''
  const [reservationEditTarget, setReservationEditTarget] = useState(null)
  const [reservationEditForm, setReservationEditForm] = useState(null)
  const [reservationEditError, setReservationEditError] = useState('')
  const [reservationPhoneSubmitAttempted, setReservationPhoneSubmitAttempted] = useState(false)
  const [reservationEditBusy, setReservationEditBusy] = useState(false)
  const [reservationEditNow, setReservationEditNow] = useState(() => new Date())
  const [reservationOperatingHours, setReservationOperatingHours] = useState([])
  const [reservationOperatingHoursLoading, setReservationOperatingHoursLoading] = useState(false)
  const [reservationOperatingHoursError, setReservationOperatingHoursError] = useState('')
  const [reservationEditAttempted, setReservationEditAttempted] = useState(false)
  const [reservationEditTouched, setReservationEditTouched] = useState({})
  const [negotiationTarget, setNegotiationTarget] = useState(null)
  const [negotiationNote, setNegotiationNote] = useState('')
  const [negotiationError, setNegotiationError] = useState('')
  const [negotiationBusy, setNegotiationBusy] = useState(false)
  const [toast, setToast] = useState('')
  const [search, setSearch] = useState('')
  const [answer, setAnswer] = useState('')
  const [reservationCancelTarget, setReservationCancelTarget] = useState(null)
  const [reservationCancelReason, setReservationCancelReason] = useState('')
  const [reservationCancelError, setReservationCancelError] = useState('')
  const [reservationCancelBusy, setReservationCancelBusy] = useState(false)
  const [approvingReservationId, setApprovingReservationId] = useState(null)
  const [spaceModal, setSpaceModal] = useState(false)
  const [spaceEditTarget, setSpaceEditTarget] = useState(null)
  const [spaceEditForm, setSpaceEditForm] = useState(null)
  const [spaceEditBusy, setSpaceEditBusy] = useState(false)
  const [spaceEditError, setSpaceEditError] = useState('')
  const [spaceCoverError, setSpaceCoverError] = useState('')
  const [spaceCoverImage, setSpaceCoverImage] = useState(null)
  const [spaceCoverPreview, setSpaceCoverPreview] = useState('')
  const reservationEditOperatingHours = getHoursForDate(reservationOperatingHours, reservationEditForm?.dataReserva)
  const reservationEditApprovalMessage = getApprovalMessage(reservationOperatingHours, reservationEditForm?.dataReserva)
  const reservationEditTimeValidation = reservationEditForm
    ? getReservationStartError(reservationEditForm.dataReserva, reservationEditForm.horarioInicio, reservationEditNow)
      || (reservationOperatingHours.length
        ? validateOperatingHours(reservationOperatingHours, reservationEditForm.dataReserva,
          reservationEditForm.horarioInicio, reservationEditForm.horarioFim)
        : '')
    : ''
  const reservationEditValidation = reservationEditAttempted
    || reservationEditTouched.dataReserva
    || reservationEditTouched.horarioInicio
    || reservationEditTouched.horarioFim
    ? reservationEditTimeValidation
    : ''
  const reservationEditLatestStart = reservationEditForm
    ? getLatestStartTime(reservationOperatingHours, reservationEditForm.dataReserva)
    : undefined
  const reservationEditLocalTime = getSaoPauloDateTime(reservationEditNow)
  const reservationEditOpeningTime = reservationEditOperatingHours?.abertura?.slice(0, 5)
  const reservationEditEarliestStart = reservationEditForm?.dataReserva === reservationEditLocalTime.date
    && reservationEditLocalTime.time > reservationEditOpeningTime
    ? reservationEditLocalTime.time
    : reservationEditOpeningTime

  useEffect(() => {
    if (!reservationEditTarget) return undefined
    const interval = window.setInterval(() => setReservationEditNow(new Date()), 15000)
    return () => window.clearInterval(interval)
  }, [reservationEditTarget])
  useEffect(() => {
    if (!reservationEditTarget || !reservationEditForm?.idEspaco) {
      setReservationOperatingHours([])
      setReservationOperatingHoursLoading(false)
      setReservationOperatingHoursError('')
      return undefined
    }
    let active = true
    setReservationOperatingHours([])
    setReservationOperatingHoursLoading(true)
    setReservationOperatingHoursError('')
    request(`/espacos/${reservationEditForm.idEspaco}/horarios-funcionamento`)
      .then(data => { if (active) setReservationOperatingHours(data) })
      .catch(error => { if (active) setReservationOperatingHoursError(error.message) })
      .finally(() => { if (active) setReservationOperatingHoursLoading(false) })
    return () => { active = false }
  }, [reservationEditTarget?.idReserva, reservationEditForm?.idEspaco])
  const [spacePhotos, setSpacePhotos] = useState([])
  const [spacePhotosLoading, setSpacePhotosLoading] = useState(false)
  const [spacePhotosBusy, setSpacePhotosBusy] = useState(false)
  const [spacePhotosError, setSpacePhotosError] = useState('')
  const [spacePhotoCaption, setSpacePhotoCaption] = useState('')
  const [spaceToDeactivate, setSpaceToDeactivate] = useState(null)
  const [spaceReason, setSpaceReason] = useState('')
  const [spaceReturnDate, setSpaceReturnDate] = useState('')
  const [spaceStatusError, setSpaceStatusError] = useState('')
  const [spaceStatusBusy, setSpaceStatusBusy] = useState(false)
  const [newSpace, setNewSpace] = useState({ nomeEspaco: '', tipoEspaco: '', capacidadePessoas: 1, equipamentosDisponiveis: '' })
  const [spaceImage, setSpaceImage] = useState(null)
  const [spaceImagePreview, setSpaceImagePreview] = useState('')
  const [spaceImageError, setSpaceImageError] = useState('')
  const [spaceCreateBusy, setSpaceCreateBusy] = useState(false)
  const [spaceCreateError, setSpaceCreateError] = useState('')
  const [staff, setStaff] = useState([])
  const [partnerScope, setPartnerScope] = useState('all')
  const [reservationFiltersOpen, setReservationFiltersOpen] = useState(false)
  const [reservationStatusFilter, setReservationStatusFilter] = useState('Todas')
  const [reservationDateFilter, setReservationDateFilter] = useState('')
  const [reservationSpaceFilter, setReservationSpaceFilter] = useState('')
  const [ticketStatusFilter, setTicketStatusFilter] = useState('Todas')
  const [ticketQuery, setTicketQuery] = useState('')
  const [tickets, setTickets] = useState([])
  const [selectedTicket, setSelectedTicket] = useState(null)
  const [crmDataError, setCrmDataError] = useState('')
  const [auditItems, setAuditItems] = useState([])
  const [auditQuery, setAuditQuery] = useState('')
  const [auditActionFilter, setAuditActionFilter] = useState('Todas')
  const [crmSectionErrors, setCrmSectionErrors] = useState({})
  const extensionNavigation = optionalExtensions.flatMap(extension => extension.navigationItems?.(user) || [])
  const nav = [{ name: 'Visão geral', icon: LayoutDashboard }, { name: 'Reservas', icon: CalendarDays }, { name: 'Cadastros', icon: Users }, { name: 'Espaços', icon: DoorOpen }, { name: 'Atendimento', icon: CircleHelp }, ...extensionNavigation, { name: 'Auditoria', icon: ListChecks }, ...(user?.perfil === 1 || user?.perfil === 5 ? [{ name: 'Equipe', icon: ShieldCheck }] : [])]
  useEffect(() => {
    if (!mobileSidebarOpen) {
      if (mobileSidebarWasOpen.current) {
        mobileSidebarWasOpen.current = false
        sidebarToggleRef.current?.focus()
      }
      return
    }
    mobileSidebarWasOpen.current = true
    const sidebar = sidebarRef.current
    const getFocusableElements = () => {
      const closeButton = sidebar.querySelector('.crm-sidebar-close')
      const elements = [...sidebar.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )].filter(element => element.getAttribute('aria-hidden') !== 'true'
        && getComputedStyle(element).display !== 'none'
        && getComputedStyle(element).visibility !== 'hidden')
      if (!closeButton) return elements
      const withoutClose = elements.filter(element => element !== closeButton)
      return [closeButton, ...withoutClose]
    }
    const closeOnEscapeAndTrapFocus = event => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setMobileSidebarOpen(false)
        return
      }
      if (event.key !== 'Tab') return
      const focusableElements = getFocusableElements()
      const first = focusableElements[0]
      const last = focusableElements[focusableElements.length - 1]
      if (!first || !last) {
        event.preventDefault()
      } else if (event.shiftKey && (document.activeElement === first || !sidebar.contains(document.activeElement))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (document.activeElement === last || !sidebar.contains(document.activeElement))) {
        event.preventDefault()
        first.focus()
      }
    }
    const closeOnDesktopResize = event => {
      if (event.matches) setMobileSidebarOpen(false)
    }
    const desktopQuery = window.matchMedia?.('(min-width: 768px)')
    desktopQuery.addEventListener?.('change', closeOnDesktopResize)
    window.addEventListener('keydown', closeOnEscapeAndTrapFocus)
    document.addEventListener('keydown', closeOnEscapeAndTrapFocus)
    sidebar.querySelector('.crm-sidebar-close')?.focus()
    return () => {
      desktopQuery.removeEventListener?.('change', closeOnDesktopResize)
      window.removeEventListener('keydown', closeOnEscapeAndTrapFocus)
      document.removeEventListener('keydown', closeOnEscapeAndTrapFocus)
    }
  }, [mobileSidebarOpen])
  useEffect(() => {
    applyThemePreference(crmTheme, false)
    return () => { delete document.body.dataset.crmTheme }
  }, [crmTheme])
  function toggleTheme() {
    const nextTheme = crmTheme === 'dark' ? 'light' : 'dark'
    applyThemePreference(nextTheme)
    setCrmTheme(nextTheme)
  }
  function toggleSidebar() {
    if (window.matchMedia?.('(max-width: 767px)').matches) {
      setMobileSidebarOpen(open => !open)
      return
    }
    setSidebarCollapsed(collapsed => !collapsed)
  }
  const notify = text => { setToast(text); window.setTimeout(() => setToast(''), 3200) }
  useEffect(() => {
    if (!user) return
    Promise.allSettled([request('/reservas'), request('/usuarios'), request('/organizacoes'), request('/duvidas'), request('/auditoria')]).then(results => {
      const errors = {}
      const getResult = (index, section) => {
        const result = results[index]
        if (result.status === 'fulfilled') return result.value
        errors[section] = `Não foi possível carregar ${section}: ${result.reason?.message || 'erro inesperado.'}`
        return null
      }
      const bookings = getResult(0, 'as reservas')
      const users = getResult(1, 'os usuários')
      const organizations = getResult(2, 'as organizações')
      const questions = getResult(3, 'as mensagens de atendimento')
      const logs = getResult(4, 'a auditoria')
      const availableUsers = users || []
      const availableOrganizations = organizations || []
      const orgById = new Map(availableOrganizations.map(org => [org.idOrganizacao, org]))
      const userById = new Map(availableUsers.map(person => [person.idUsuario, person]))
      if (bookings) setReservations(bookings.map(item => ({ ...item, espaco: spaces.find(space => space.idEspaco === item.idEspaco)?.nomeEspaco || 'Espaço InPETU', tipoEspaco: spaces.find(space => space.idEspaco === item.idEspaco)?.tipoEspaco, solicitante: userById.get(item.idSolicitante)?.nomeCompleto || 'Solicitante', telefoneContato: item.telefoneContato || userById.get(item.idSolicitante)?.telefone, persona: userById.get(item.idSolicitante)?.idPersona })))
      if (users) {
        setClientUsers(users.filter(person => person.idPerfil === 4).map(person => ({
          ...person,
          organizacao: orgById.get(person.idOrganizacao)?.nomeOrganizacao || 'Não informada',
        })))
        setPartners(users.filter(person => person.idPerfil === 4 && person.ativo && person.idOrganizacao && orgById.get(person.idOrganizacao)?.ativo !== false).map(person => ({ id: person.idOrganizacao, userId: person.idUsuario, name: orgById.get(person.idOrganizacao)?.nomeOrganizacao || person.nomeCompleto, contact: person.nomeCompleto, email: person.email, phone: person.telefone, cargoVinculo: person.cargoVinculo, dataCadastro: person.dataCadastro, ativo: person.ativo, persona: person.idPersona, status: person.idPersona ? 'Persona definida' : 'Aguardando persona' })))
        setStaff(users.filter(person => [1, 2, 3, 5].includes(person.idPerfil)))
      }
      if (questions) {
        setTickets(questions)
        setSelectedTicket(current => questions.find(question => question.idDuvida === current?.idDuvida) || questions[0] || null)
      }
      if (logs) setAuditItems(logs.map(log => {
        const affectedUser = log.tabelaAfetada === 'usuario' ? userById.get(log.idRegistroAfetado) : null
        const actionLabels = { CADASTRO_CRIADO: 'Criação de cadastro', ALTERACAO_CADASTRO: 'Alteração de cadastro', CLASSIFICACAO: 'Classificação', PERSONA_USO: 'Alteração de persona', ALTERACAO_PERFIL: 'Alteração de perfil', ALTERACAO_STATUS: 'Alteração de status', EXCLUSAO_CADASTRO: 'Exclusão de cadastro', DESCREDENCIAMENTO: 'Descredenciamento', CRIACAO: 'Criação de reserva', EDICAO: 'Edição de reserva', NEGOCIACAO_COTA: 'Negociação de cota', APROVACAO: 'Aprovação', CANCELAMENTO: 'Cancelamento' }
        const detail = log.detalhesAlteracao || ''
        return {
          time: new Date(log.dataHora).toLocaleString('pt-BR'),
          user: userById.get(log.idUsuarioResponsavel)?.nomeCompleto || 'Equipe InPETU',
          action: actionLabels[log.acao] || log.acao.replaceAll('_', ' ').toLowerCase().replace(/^[a-z]/, letter => letter.toUpperCase()),
          target: affectedUser ? `${affectedUser.nomeCompleto} · cadastro #${log.idRegistroAfetado}` : `${log.tabelaAfetada} #${log.idRegistroAfetado ?? ''}`,
          detail: detail || 'Sem detalhes adicionais'
        }
      }))
      setCrmSectionErrors(errors)
    })
  }, [user, spaces])
  useEffect(() => {
    if (!user) return
    let active = true
    let refreshing = false
    let refreshTimer
    const refreshReservations = async () => {
      if (!active || refreshing) return
      refreshing = true
      try {
        const [bookingsResult, usersResult] = await Promise.allSettled([request('/reservas'), request('/usuarios')])
        if (!active) return
        const bookings = bookingsResult.status === 'fulfilled' ? bookingsResult.value : null
        const users = usersResult.status === 'fulfilled' ? usersResult.value : null
        setCrmSectionErrors(current => {
          const next = { ...current }
          if (bookingsResult.status === 'rejected' || !Array.isArray(bookings)) next['as reservas'] = `Não foi possível atualizar as reservas: ${bookingsResult.status === 'rejected' ? bookingsResult.reason?.message || 'erro inesperado.' : 'a API retornou uma lista inválida.'}`
          else delete next['as reservas']
          if (usersResult.status === 'rejected' || !Array.isArray(users)) next['os usuários'] = `Não foi possível atualizar os usuários: ${usersResult.status === 'rejected' ? usersResult.reason?.message || 'erro inesperado.' : 'a API retornou uma lista inválida.'}`
          else delete next['os usuários']
          return next
        })
        if (!Array.isArray(bookings)) return
        const userById = new Map((Array.isArray(users) ? users : []).map(person => [person.idUsuario, person]))
        setReservations(bookings.map(item => ({
          ...item,
          espaco: spaces.find(space => space.idEspaco === item.idEspaco)?.nomeEspaco || 'Espaço InPETU',
          tipoEspaco: spaces.find(space => space.idEspaco === item.idEspaco)?.tipoEspaco,
          solicitante: userById.get(item.idSolicitante)?.nomeCompleto || 'Solicitante',
          telefoneContato: item.telefoneContato || userById.get(item.idSolicitante)?.telefone,
          persona: userById.get(item.idSolicitante)?.idPersona,
        })))
        setCrmDataError(current => current.startsWith('Não foi possível atualizar as reservas do painel.') ? '' : current)
      } catch (error) {
        if (!active) return
        if (error.status !== 401) setCrmDataError(current => current || `Não foi possível atualizar as reservas do painel. ${error.message}`)
      } finally {
        refreshing = false
        if (active) {
          window.clearTimeout(refreshTimer)
          refreshTimer = window.setTimeout(refreshReservations, 15_000)
        }
      }
    }
    const refreshNow = () => {
      window.clearTimeout(refreshTimer)
      refreshTimer = undefined
      refreshReservations()
    }
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refreshNow()
    }
    refreshTimer = window.setTimeout(refreshReservations, 15_000)
    window.addEventListener('focus', refreshNow)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      active = false
      window.clearTimeout(refreshTimer)
      window.removeEventListener('focus', refreshNow)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [user?.idUsuario, user?.email, spaces])
  async function logout() {
    try {
      await request('/auth/logout', { method: 'POST' })
    } catch (error) {
      if (error.status === 401) return
      notify(`Não foi possível confirmar o encerramento da sessão no servidor. ${error.message}`)
    }
    clearStoredUser()
    setUser(null)
    onReturnHome()
  }
  async function approve(item) {
    if (approvingReservationId !== null) return
    if (item.excedeCota && !item.dataNegociacao) {
      setNegotiationTarget(item)
      setNegotiationNote('')
      setNegotiationError('')
      return
    }
    setApprovingReservationId(item.idReserva)
    try {
      const updated = await request(`/reservas/${item.idReserva}/aprovar`, { method: 'POST' })
      if (updated.statusReserva !== 'Confirmada') throw new Error('A API não confirmou a aprovação da reserva.')
      setReservations(items => items.map(reservation => reservation.idReserva === item.idReserva ? { ...reservation, ...updated } : reservation))
      setAuditItems(items => [{
        time: new Date(updated.dataAprovacao || new Date()).toLocaleString('pt-BR'),
        user: user.nome || 'Equipe InPETU',
        action: 'Aprovação',
        target: `${item.tituloEvento} · reserva #${item.idReserva}`,
        detail: 'Reserva aprovada',
      }, ...items])
      notify('Reserva aprovada e solicitante atualizado.')
    } catch (error) {
      notify(error.message)
    } finally {
      setApprovingReservationId(null)
    }
  }
    function editReservation(item) {
      setReservationEditTarget(item)
      setReservationPhoneSubmitAttempted(false)
      setReservationEditAttempted(false)
      setReservationEditTouched({})
      setReservationEditForm({
        tituloEvento: item.tituloEvento,
        descricaoFinalidade: item.descricaoFinalidade || '',
        dataReserva: item.dataReserva,
        horarioInicio: item.horarioInicio,
        horarioFim: item.horarioFim,
        idEspaco: item.idEspaco,
        quantidadeParticipantes: item.quantidadeParticipantes || '',
        telefoneContato: normalizePhoneToE164(item.telefoneContato),
      })
      setReservationEditError('')
    }
    async function saveReservationEdit(event) {
      event.preventDefault()
      setReservationPhoneSubmitAttempted(true)
      setReservationEditAttempted(true)
      if (!reservationEditTarget || !reservationEditForm || reservationEditBusy) return
      if (reservationOperatingHoursLoading || reservationOperatingHoursError || !reservationOperatingHours.length) {
        setReservationEditError(reservationOperatingHoursError
          ? 'Não foi possível consultar o funcionamento. Tente novamente.'
          : 'Aguarde a validação do horário de funcionamento.')
        return
      }
      const validation = getReservationStartError(reservationEditForm.dataReserva, reservationEditForm.horarioInicio)
        || validateOperatingHours(reservationOperatingHours, reservationEditForm.dataReserva,
          reservationEditForm.horarioInicio, reservationEditForm.horarioFim)
      if (validation) {
        setReservationEditError(validation)
        return
      }
      if (hasPhoneInput(reservationEditForm.telefoneContato) && !isValidPhoneNumber(reservationEditForm.telefoneContato)) {
        return
      }
      setReservationEditBusy(true)
      setReservationEditError('')
      try {
        const updated = await request(`/reservas/${reservationEditTarget.idReserva}`, {
          method: 'PUT',
          body: JSON.stringify({
            ...reservationEditForm,
            idEspaco: Number(reservationEditForm.idEspaco),
            telefoneContato: normalizePhoneToE164(reservationEditForm.telefoneContato) || null,
            quantidadeParticipantes: spaces.find(space => space.idEspaco === Number(reservationEditForm.idEspaco))?.tipoEspaco?.toLocaleLowerCase('pt-BR').includes('visita')
              ? Number(reservationEditForm.quantidadeParticipantes)
              : null,
          }),
        })
        const space = spaces.find(item => item.idEspaco === updated.idEspaco)
        const client = clientUsers.find(item => item.idUsuario === updated.idSolicitante)
        const normalized = { ...updated, espaco: space?.nomeEspaco || 'Espaço InPETU', tipoEspaco: space?.tipoEspaco, solicitante: client?.nomeCompleto || reservationEditTarget.solicitante, persona: client?.idPersona }
        setReservations(items => items.map(item => item.idReserva === updated.idReserva ? normalized : item))
        setAuditItems(items => [{ time: new Date().toLocaleString('pt-BR'), user: user.nome, action: 'Edição de reserva', target: `${updated.tituloEvento} · reserva #${updated.idReserva}`, detail: 'Alterações salvas pela equipe.' }, ...items])
        setReservationEditTarget(null)
        setReservationEditForm(null)
        notify(updated.statusReserva === 'Pendente' && getIsoDayOfWeek(updated.dataReserva) === 7
          ? 'Reserva atualizada. Status Pendente, aguardando aprovação da equipe.'
          : updated.excedeCota
            ? 'Reserva atualizada. A negociação da cota precisa ser revisada.'
            : 'Reserva atualizada e auditada.')
      } catch (error) {
        setReservationEditError(error.message)
      } finally {
        setReservationEditBusy(false)
      }
    }
    async function recordNegotiationAndApprove() {
      if (!negotiationTarget || !negotiationNote.trim() || negotiationBusy) return
      setNegotiationBusy(true)
      setNegotiationError('')
      try {
        const negotiated = await request(`/reservas/${negotiationTarget.idReserva}/negociacao`, {
          method: 'PATCH',
          body: JSON.stringify({ observacao: negotiationNote.trim() }),
        })
        setReservations(items => items.map(item => item.idReserva === negotiated.idReserva ? { ...item, ...negotiated } : item))
        setNegotiationTarget(null)
        setNegotiationNote('')
        await approve({ ...negotiationTarget, ...negotiated })
      } catch (error) {
        setNegotiationError(error.message)
      } finally {
        setNegotiationBusy(false)
      }
    }
  async function cancelReservationByTeam() {
    if (!reservationCancelTarget || !reservationCancelReason.trim() || reservationCancelBusy) return
    setReservationCancelBusy(true)
    setReservationCancelError('')
    try {
      const updated = await request(`/reservas/${reservationCancelTarget.idReserva}/cancelar`, {
        method: 'DELETE',
        body: JSON.stringify({ motivoCancelamento: reservationCancelReason.trim() }),
      })
      if (updated.statusReserva !== 'Cancelada') throw new Error('A API não confirmou o cancelamento da reserva.')
      const target = reservationCancelTarget
      setReservations(items => items.map(item => item.idReserva === target.idReserva
        ? { ...item, ...updated, motivoCancelamento: reservationCancelReason.trim() }
        : item))
      setAuditItems(items => [{
        time: new Date().toLocaleString('pt-BR'),
        user: user.nome || 'Equipe InPETU',
        action: 'Cancelamento',
        target: `${target.tituloEvento} · reserva #${target.idReserva}`,
        detail: reservationCancelReason.trim(),
      }, ...items])
      setReservationCancelTarget(null)
      setReservationCancelReason('')
      notify('Reserva cancelada. Solicitante e equipe foram notificados.')
    } catch (error) {
      setReservationCancelError(error.message)
    } finally {
      setReservationCancelBusy(false)
    }
  }
  async function deactivateClient(client, motivo) {
    const updated = await request(`/usuarios/${client.idUsuario}/cadastro`, {
      method: 'DELETE',
      body: JSON.stringify({ motivo: motivo.trim() }),
    })
    setPartners(items => items.filter(partner => partner.userId !== updated.idUsuario))
    setClientUsers(items => items.map(person => person.idUsuario === updated.idUsuario ? updated : person))
    setClientProfile(null)
    setAuditItems(items => [{
      time: new Date().toLocaleString('pt-BR'),
      user: user.nome || 'Equipe InPETU',
      action: 'Desativação de cadastro',
      target: `${client.nomeCompleto} · cadastro #${client.idUsuario}`,
      detail: motivo.trim(),
    }, ...items])
    notify('Cadastro desativado. O histórico foi preservado.')
  }
  async function updateClientAccess(client, ativo) {
    const updated = await request(`/usuarios/${client.idUsuario}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ ativo }),
    })
    setStaff(items => items.map(person => person.idUsuario === updated.idUsuario ? { ...person, ...updated } : person))
    setClientUsers(items => items.map(person => person.idUsuario === updated.idUsuario ? { ...person, ...updated } : person))
    setClientProfile(current => current?.idUsuario === updated.idUsuario ? { ...current, ...updated } : current)
    notify(ativo ? 'Acesso reativado.' : 'Acesso inativado.')
    return updated
  }
  async function createRegistration(event) {
    event.preventDefault()
    setRegistrationPhoneSubmitAttempted(true)
    if (registrationCreateBusy) return
    if (Object.keys(registrationFieldErrors).length) return
    if (newRegistration.senha.length < 8 || newRegistration.senha.length > 64) {
      setRegistrationCreateError('A senha deve ter de 8 a 64 caracteres.')
      return
    }
    if (hasPhoneInput(newRegistration.telefone) && !isValidPhoneNumber(newRegistration.telefone)) {
      return
    }
    setRegistrationCreateBusy(true)
    setRegistrationCreateError('')
    try {
      const created = await request('/usuarios/cadastros', {
        method: 'POST',
        body: JSON.stringify({
          ...newRegistration,
          nomeCompleto: normalizeFullName(newRegistration.nomeCompleto),
          email: normalizeEmail(newRegistration.email),
          telefone: normalizePhoneToE164(newRegistration.telefone),
          organizacao: newRegistration.organizacao.trim(),
          cargoVinculo: newRegistration.cargoVinculo.trim(),
          senha: newRegistration.senha,
        }),
      })
      setPartners(items => [{
        id: created.idOrganizacao,
        userId: created.idUsuario,
        name: newRegistration.organizacao.trim(),
        contact: created.nomeCompleto,
        email: created.email,
        persona: created.idPersona,
        status: 'Aguardando persona',
      }, ...items])
      setClientUsers(items => [{ ...created, organizacao: newRegistration.organizacao.trim() }, ...items])
      setNewRegistration({ nomeCompleto: '', email: '', telefone: '', organizacao: '', cargoVinculo: '', senha: '' })
      setRegistrationPhoneSubmitAttempted(false)
      setRegistrationFieldsTouched({})
      setRegistrationCreateOpen(false)
      notify('Cadastro criado e registrado na auditoria.')
    } catch (error) {
      setRegistrationCreateError(error.message)
    } finally {
      setRegistrationCreateBusy(false)
    }
  }
  async function saveClientPersona(client, persona) {
    const updated = await request(`/usuarios/${client.idUsuario}/persona`, {
      method: 'PUT',
      body: JSON.stringify({ idPersona: Number(persona) }),
    })
    const normalized = { ...client, ...updated, organizacao: client.organizacao }
    setPartners(items => items.map(person => person.userId === updated.idUsuario
      ? { ...person, status: 'Persona definida', persona: updated.idPersona }
      : person))
    setClientUsers(items => items.map(person => person.idUsuario === updated.idUsuario ? normalized : person))
    setClientProfile(normalized)
    setReservations(items => items.map(item => item.idSolicitante === updated.idUsuario
      ? { ...item, persona: updated.idPersona }
      : item))
    setAuditItems(items => [{
      time: new Date().toLocaleString('pt-BR'),
      user: user.nome || 'Equipe InPETU',
      action: 'Alteração de persona',
      target: `${client.nomeCompleto} · cadastro #${client.idUsuario}`,
      detail: `Persona alterada para P${updated.idPersona}.`,
    }, ...items])
    notify('Persona de uso atualizada e registrada na auditoria.')
    return normalized
  }
  async function saveClientProfile(client, form) {
    const updated = await request(`/usuarios/${client.idUsuario}/cadastro`, {
      method: 'PUT',
      body: JSON.stringify({
        ...form,
        nomeCompleto: form.nomeCompleto.trim(),
        email: form.email.trim(),
        telefone: normalizePhoneToE164(form.telefone),
        organizacao: form.organizacao.trim(),
        cargoVinculo: form.cargoVinculo.trim(),
      }),
    })
    const normalized = { ...updated, organizacao: form.organizacao.trim() }
    setClientUsers(items => items.map(person => person.idUsuario === updated.idUsuario
      ? normalized
      : person.idOrganizacao === updated.idOrganizacao
        ? { ...person, organizacao: normalized.organizacao }
      : person))
    setClientProfile(normalized)
    setPartners(items => items.map(person => ({
      ...person,
      ...(person.id === updated.idOrganizacao ? { name: normalized.organizacao } : {}),
      ...(person.userId === updated.idUsuario
        ? { contact: updated.nomeCompleto, email: updated.email, phone: updated.telefone }
        : {}),
    })))
    setReservations(items => items.map(item => item.idSolicitante === updated.idUsuario
      ? { ...item, solicitante: updated.nomeCompleto }
      : item))
    setTickets(items => items.map(ticket => ticket.emailContato?.toLowerCase() === client.email?.toLowerCase()
      ? { ...ticket, emailContato: updated.email }
      : ticket))
    setAuditItems(items => [{
      time: new Date().toLocaleString('pt-BR'),
      user: user.nome || 'Equipe InPETU',
      action: 'Alteração de cadastro',
      target: `${updated.nomeCompleto} · cadastro #${updated.idUsuario}`,
      detail: 'Dados cadastrais e organização compartilhada atualizados.',
    }, ...items])
    notify('Dados do cadastro atualizados e registrados na auditoria.')
    return normalized
  }
  function resetSpaceForm() {
    if (spaceImagePreview) URL.revokeObjectURL(spaceImagePreview)
    setSpaceImage(null)
    setSpaceImagePreview('')
    setSpaceImageError('')
    setSpaceCreateError('')
    setNewSpace({ nomeEspaco: '', tipoEspaco: '', capacidadePessoas: 1, equipamentosDisponiveis: '' })
  }
  function closeSpaceModal() {
    if (spaceCreateBusy) return
    setSpaceModal(false)
    resetSpaceForm()
  }
  function selectSpaceImage(file) {
    if (spaceImagePreview) URL.revokeObjectURL(spaceImagePreview)
    if (file && !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setSpaceImage(null)
      setSpaceImagePreview('')
      setSpaceImageError('Escolha uma imagem JPG, PNG ou WebP.')
      return
    }
    if (file && file.size > 5 * 1024 * 1024) {
      setSpaceImage(null)
      setSpaceImagePreview('')
      setSpaceImageError('A imagem deve ter até 5 MB.')
      return
    }
    setSpaceImage(file || null)
    setSpaceImagePreview(file ? URL.createObjectURL(file) : '')
    setSpaceImageError('')
    setSpaceCreateError('')
  }
  async function addSpace(event) {
    event.preventDefault()
    if (spaceCreateBusy) return
    setSpaceCreateBusy(true)
    setSpaceCreateError('')
    const form = new FormData()
    form.append('nomeEspaco', newSpace.nomeEspaco.trim())
    form.append('tipoEspaco', newSpace.tipoEspaco.trim())
    form.append('capacidadePessoas', String(newSpace.capacidadePessoas))
    form.append('equipamentosDisponiveis', newSpace.equipamentosDisponiveis.trim())
    if (spaceImage) form.append('imagem', spaceImage)
    try {
      const created = await request('/espacos', { method: 'POST', body: form })
      setSpaces(items => [...items, created])
      setSpaceModal(false)
      resetSpaceForm()
      notify('Novo espaço adicionado ao catálogo.')
    } catch (error) {
      setSpaceCreateError(error.message)
    } finally {
      setSpaceCreateBusy(false)
    }
  }
  async function openEditSpace(space) {
    setSpaceEditTarget(space)
    setSpaceEditForm({
      nomeEspaco: space.nomeEspaco || '',
      tipoEspaco: space.tipoEspaco || '',
      capacidadePessoas: space.capacidadePessoas || 1,
      equipamentosDisponiveis: space.equipamentosDisponiveis || '',
      descricao: space.descricao || '',
      exigeAprovacaoManual: Boolean(space.exigeAprovacaoManual),
    })
    setSpaceEditError('')
    setSpaceCoverError('')
    setSpacePhotosError('')
    setSpaceCoverImage(null)
    if (spaceCoverPreview) URL.revokeObjectURL(spaceCoverPreview)
    setSpaceCoverPreview('')
    setSpacePhotos([])
    setSpacePhotosLoading(true)
    try {
      const photos = await request(`/espacos/${space.idEspaco}/fotos`)
      setSpacePhotos(Array.isArray(photos) ? photos : [])
    } catch (error) {
      setSpacePhotosError(error.message)
    } finally {
      setSpacePhotosLoading(false)
    }
  }
  function closeEditSpace() {
    if (spaceEditBusy || spacePhotosBusy) return
    if (spaceCoverPreview) URL.revokeObjectURL(spaceCoverPreview)
    setSpaceEditTarget(null)
    setSpaceEditForm(null)
    setSpaceCoverImage(null)
    setSpaceCoverPreview('')
    setSpacePhotos([])
    setSpaceEditError('')
    setSpaceCoverError('')
    setSpacePhotosError('')
    setSpacePhotoCaption('')
  }
  function selectSpaceCoverImage(file) {
    if (spaceCoverPreview) URL.revokeObjectURL(spaceCoverPreview)
    if (file && !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setSpaceCoverImage(null)
      setSpaceCoverPreview('')
      setSpaceCoverError('Escolha uma imagem JPG, PNG ou WebP.')
      return
    }
    if (file && file.size > 5 * 1024 * 1024) {
      setSpaceCoverImage(null)
      setSpaceCoverPreview('')
      setSpaceCoverError('A imagem deve ter até 5 MB.')
      return
    }
    setSpaceCoverImage(file || null)
    setSpaceCoverPreview(file ? URL.createObjectURL(file) : '')
    setSpaceCoverError('')
    setSpaceEditError('')
  }
  async function saveSpaceEdit(event) {
    event.preventDefault()
    if (!spaceEditTarget || !spaceEditForm || spaceEditBusy) return
    setSpaceEditBusy(true)
    setSpaceEditError('')
    const form = new FormData()
    form.append('nomeEspaco', spaceEditForm.nomeEspaco.trim())
    form.append('tipoEspaco', spaceEditForm.tipoEspaco.trim())
    form.append('capacidadePessoas', String(spaceEditForm.capacidadePessoas))
    form.append('equipamentosDisponiveis', spaceEditForm.equipamentosDisponiveis.trim())
    form.append('descricao', spaceEditForm.descricao.trim())
    form.append('exigeAprovacaoManual', String(spaceEditForm.exigeAprovacaoManual))
    if (spaceCoverImage) form.append('imagem', spaceCoverImage)
    try {
      const updated = await request(`/espacos/${spaceEditTarget.idEspaco}`, { method: 'PUT', body: form })
      setSpaces(items => items.map(item => item.idEspaco === updated.idEspaco ? updated : item))
      setSpaceEditTarget(updated)
      setSpaceCoverImage(null)
      setSpaceCoverError('')
      if (spaceCoverPreview) URL.revokeObjectURL(spaceCoverPreview)
      setSpaceCoverPreview('')
      notify('Espaço atualizado.')
    } catch (error) {
      setSpaceEditError(error.message)
    } finally {
      setSpaceEditBusy(false)
    }
  }
  async function addSpacePhoto(file) {
    if (!spaceEditTarget || !file || spacePhotosBusy) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setSpacePhotosError('Escolha uma imagem JPG, PNG ou WebP.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setSpacePhotosError('A imagem deve ter até 5 MB.')
      return
    }
    setSpacePhotosBusy(true)
    setSpacePhotosError('')
    const form = new FormData()
    form.append('imagem', file)
    form.append('legenda', spacePhotoCaption.trim())
    try {
      const photo = await request(`/espacos/${spaceEditTarget.idEspaco}/fotos`, { method: 'POST', body: form })
      setSpacePhotos(items => [...items, photo].sort((left, right) => left.ordem - right.ordem))
      setSpacePhotoCaption('')
      if (!spaceEditTarget.arquivoImagem) {
        const updated = { ...spaceEditTarget, arquivoImagem: photo.arquivo, tipoImagem: photo.tipoImagem }
        setSpaceEditTarget(updated)
        setSpaces(items => items.map(item => item.idEspaco === updated.idEspaco ? updated : item))
      }
      notify('Foto adicionada à galeria.')
      return true
    } catch (error) {
      setSpacePhotosError(error.message)
      return false
    } finally {
      setSpacePhotosBusy(false)
    }
  }
  async function setSpacePhotoCover(photo) {
    if (!spaceEditTarget || spacePhotosBusy) return
    setSpacePhotosBusy(true)
    setSpacePhotosError('')
    try {
      const updated = await request(`/espacos/${spaceEditTarget.idEspaco}/fotos/${photo.idEspacoFoto}/capa`, { method: 'PUT' })
      setSpaceEditTarget(updated)
      setSpaces(items => items.map(item => item.idEspaco === updated.idEspaco ? updated : item))
      notify('Foto definida como capa.')
    } catch (error) {
      setSpacePhotosError(error.message)
    } finally {
      setSpacePhotosBusy(false)
    }
  }
  async function removeSpacePhoto(photo) {
    if (!spaceEditTarget || spacePhotosBusy) return
    setSpacePhotosBusy(true)
    setSpacePhotosError('')
    try {
      await request(`/espacos/${spaceEditTarget.idEspaco}/fotos/${photo.idEspacoFoto}`, { method: 'DELETE' })
      const remaining = spacePhotos.filter(item => item.idEspacoFoto !== photo.idEspacoFoto)
      setSpacePhotos(remaining)
      if (spaceEditTarget.arquivoImagem === photo.arquivo) {
        const nextCover = remaining[0]
        const updated = {
          ...spaceEditTarget,
          arquivoImagem: nextCover?.arquivo || null,
          tipoImagem: nextCover?.tipoImagem || null,
        }
        setSpaceEditTarget(updated)
        setSpaces(items => items.map(item => item.idEspaco === updated.idEspaco ? updated : item))
      }
      notify('Foto removida da galeria.')
    } catch (error) {
      setSpacePhotosError(error.message)
    } finally {
      setSpacePhotosBusy(false)
    }
  }
  function toggleSpace(space) {
    if (space.ativo !== false) {
      setSpaceToDeactivate(space)
      setSpaceReason('')
      setSpaceReturnDate('')
      setSpaceStatusError('')
      return
    }
    updateSpaceStatus(space, true)
  }
  async function updateSpaceStatus(space, ativo, motivoIndisponibilidade = '', dataPrevisaoRetorno = null) {
    setSpaceStatusBusy(true)
    setSpaceStatusError('')
    try {
      const updated = await request(`/espacos/${space.idEspaco}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ ativo, motivoIndisponibilidade, dataPrevisaoRetorno }),
      })
      setSpaces(items => items.map(item => item.idEspaco === space.idEspaco ? updated : item))
      setSpaceToDeactivate(null)
      setSpaceReason('')
      setSpaceReturnDate('')
      notify(ativo ? 'Espaço reativado no catálogo.' : 'Espaço marcado como indisponível.')
    } catch (error) {
      if (spaceToDeactivate) setSpaceStatusError(error.message)
      else notify(error.message)
    } finally {
      setSpaceStatusBusy(false)
    }
  }
  async function saveRole(target, idPerfil) {
    const previous = [...staff, ...clientUsers].find(person => person.idUsuario === target.idUsuario) || target
    const updated = await request(`/usuarios/${target.idUsuario}/perfil`, {
      method: 'PATCH',
      body: JSON.stringify({ idPerfil }),
    })
    const merged = { ...previous, ...updated }
    const roleUser = Number(updated.idPerfil) === 4
      ? { ...merged, organizacao: previous.organizacao || 'Não informada' }
      : merged
    if (Number(updated.idPerfil) === 4) {
      setStaff(items => items.filter(person => person.idUsuario !== updated.idUsuario))
      setClientUsers(items => items.some(person => person.idUsuario === updated.idUsuario)
        ? items.map(person => person.idUsuario === updated.idUsuario ? roleUser : person)
        : [roleUser, ...items])
      setClientProfile(current => current?.idUsuario === updated.idUsuario ? roleUser : current)
    } else {
      setClientUsers(items => items.filter(person => person.idUsuario !== updated.idUsuario))
      setStaff(items => items.some(person => person.idUsuario === updated.idUsuario)
        ? items.map(person => person.idUsuario === updated.idUsuario ? merged : person)
        : [merged, ...items])
      setClientProfile(current => current?.idUsuario === updated.idUsuario ? merged : current)
      setPartners(items => items.filter(person => person.userId !== updated.idUsuario))
    }
    notify(`Perfil alterado para ${getProfileRoleLabel(updated)}. A pessoa deverá entrar novamente.`)
    return roleUser
  }
  async function addTeamMember(event) {
    event.preventDefault()
    if (!teamInviteUserId || teamInviteBusy) return
    const target = clientUsers.find(person => String(person.idUsuario) === teamInviteUserId)
    if (!target) return
    setTeamInviteBusy(true)
    try {
      await saveRole(target, Number(teamInviteRole))
      setTeamInviteOpen(false)
      setTeamInviteUserId('')
      notify('Pessoa adicionada à equipe. Ela deverá entrar novamente.')
    } catch (error) { notify(error.message) } finally { setTeamInviteBusy(false) }
  }
  async function requestPromotion(person) {
    setPromotionError('')
    try {
      await request(`/usuarios/${person.idUsuario}/promover-desenvolvedor`, { method: 'POST' })
      sessionStorage.setItem('inpetu-promotion-user', String(person.idUsuario))
      setPromotionCode('')
      setPromotionTarget(String(person.idUsuario))
    } catch (error) { notify(error.message) }
  }
  async function confirmPromotion(event) {
    event.preventDefault()
    if (!promotionTarget || promotionCode.length !== 6 || promotionBusy) return
    setPromotionBusy(true)
    setPromotionError('')
    try {
      const result = await request(`/usuarios/${promotionTarget}/promover-desenvolvedor/confirmar`, { method: 'POST', body: JSON.stringify({ codigo: promotionCode }) })
      const id = Number(promotionTarget)
      const updated = { ...(staff.find(person => Number(person.idUsuario) === id) || clientUsers.find(person => Number(person.idUsuario) === id)), ...(result || {}), idUsuario: id, idPerfil: 5, perfil: 5 }
      setStaff(items => [...items.filter(person => Number(person.idUsuario) !== id), updated])
      setClientUsers(items => items.filter(person => Number(person.idUsuario) !== id))
      sessionStorage.removeItem('inpetu-promotion-user')
      setPromotionTarget('')
      setPromotionCode('')
      notify('Usuário promovido a Desenvolvedor / Admin.')
    } catch (error) { setPromotionError(error.message) } finally { setPromotionBusy(false) }
  }
  function openUserFicha(person) {
    const client = clientUsers.find(item => item.idUsuario === person.idUsuario)
      || staff.find(item => item.idUsuario === person.idUsuario)
      || person
    setSection('Cadastros')
    setClientProfile(client)
  }
  function exportPartners() {
    const rows = [['Organização', 'Responsável', 'E-mail']]
    filteredPartners.forEach(person => rows.push([person.name, person.contact, person.email]))
    const csv = `\uFEFF${rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(';')).join('\r\n')}`
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'cadastros-inpetu.csv'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  async function sendAnswer() { if (!answer.trim() || !selectedTicket) return; try { await request(`/duvidas/${selectedTicket.idDuvida}/responder`, { method: 'POST', body: JSON.stringify({ resposta: answer }) }); setTickets(items => items.map(ticket => ticket.idDuvida === selectedTicket.idDuvida ? { ...ticket, respostaEquipe: answer, statusAtendimento: 'Respondida' } : ticket)); setSelectedTicket(current => current?.idDuvida === selectedTicket.idDuvida ? { ...current, respostaEquipe: answer, statusAtendimento: 'Respondida' } : current); setAnswer(''); notify('Resposta registrada no chamado.') } catch (error) { notify(error.message) } }
  const pending = reservations.filter(item => item.statusReserva === 'Pendente')
  const managedUsers = [...staff, ...clientUsers]
    .sort((left, right) => (left.nomeCompleto || '').localeCompare(right.nomeCompleto || '', 'pt-BR'))
  const filteredReservations = reservations.filter(item =>
    (reservationStatusFilter === 'Todas' || (reservationStatusFilter === 'Excede cota' ? item.excedeCota : item.statusReserva === reservationStatusFilter)) &&
    (!reservationDateFilter || item.dataReserva === reservationDateFilter) &&
    (!reservationSpaceFilter || String(item.idEspaco) === reservationSpaceFilter)
  )
  const today = new Date()
  const todayKey = localDateValue(today)
  const selectedDay = new Date(`${dashboardDate}T12:00:00`)
  const selectedDateLabel = selectedDay.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).toLocaleUpperCase('pt-BR')
  const selectedReservations = reservations.filter(item => item.dataReserva === dashboardDate && item.statusReserva !== 'Cancelada').sort((a, b) => a.horarioInicio.localeCompare(b.horarioInicio))
  const selectedPending = selectedReservations.filter(item => item.statusReserva === 'Pendente')
  const activeSpaces = spaces.filter(space => space.ativo !== false)
  const occupiedSpaces = new Set(selectedReservations.map(item => item.idEspaco))
  const occupancyRate = activeSpaces.length ? Math.round((occupiedSpaces.size / activeSpaces.length) * 100) : 0
  function shiftDashboardDate(days) {
    const nextDate = new Date(`${dashboardDate}T12:00:00`)
    nextDate.setDate(nextDate.getDate() + days)
    setDashboardDate(localDateValue(nextDate))
  }
  const isDashboardToday = dashboardDate === todayKey
  const pendingQuestions = tickets.filter(ticket => ticket.statusAtendimento !== 'Respondida')
  const filteredPartners = partners.filter(p =>
    (partnerScope === 'all' || !p.persona) &&
    `${p.name} ${p.contact} ${p.email}`.toLowerCase().includes(search.toLowerCase())
  )
  const ticketSearchQuery = ticketQuery.trim().toLocaleLowerCase('pt-BR')
  const filteredTickets = tickets.filter(ticket => {
    const matchesStatus = ticketStatusFilter === 'Todas' ||
      (ticketStatusFilter === 'Novas' ? ticket.statusAtendimento !== 'Respondida' : ticket.statusAtendimento === 'Respondida')
    const searchableText = `${ticket.emailContato || ''} ${ticket.telefoneContato || ''} ${ticket.mensagemDuvida || ''}`
      .toLocaleLowerCase('pt-BR')
    return matchesStatus && (!ticketSearchQuery || searchableText.includes(ticketSearchQuery))
  })
  const visibleSelectedTicket = filteredTickets.find(ticket => ticket.idDuvida === selectedTicket?.idDuvida) || null
  const filteredAuditItems = auditItems.filter(item =>
    (auditActionFilter === 'Todas' || item.action === auditActionFilter) &&
    `${item.time} ${item.user} ${item.action} ${item.target} ${item.detail}`.toLowerCase().includes(auditQuery.trim().toLowerCase())
  )
  const auditActions = [...new Set(auditItems.map(item => item.action))]
  const errorsForSection = {
    'Visão geral': ['as reservas', 'as mensagens de atendimento'],
    Reservas: ['as reservas'],
    Cadastros: ['os usuários', 'as organizações'],
    Atendimento: ['as mensagens de atendimento'],
    Auditoria: ['a auditoria'],
  }[section] || []
  if (!user) return <div className="crm-login" role="main"><div className="crm-login-visual"><Logo variant="institutionalDark" /><div><Title as="h1">O ecossistema,<br /><em>em movimento.</em></Title><p>Gestão inteligente dos encontros e espaços do Lote 73.</p><div className="crm-location icon-text"><MapPin size={17} />Sapiens Parque · Florianópolis</div></div><small>AMBIENTE DE GESTÃO INTERNA</small></div><div className="crm-login-form"><Title as="h2">Acesso ao painel</Title><p>Entre com sua conta da equipe para gerenciar reservas, espaços e cadastros.</p><LoginInline onLogin={setUser} /></div></div>
  return <div className={`crm-layout ${sidebarCollapsed ? 'crm-sidebar-collapsed' : ''} ${mobileSidebarOpen ? 'crm-mobile-sidebar-open' : ''}`} data-theme={crmTheme}>
    <button type="button" className="crm-sidebar-backdrop" aria-label="Fechar menu lateral" onClick={() => setMobileSidebarOpen(false)} />
    <aside ref={sidebarRef} id="crm-sidebar" className="crm-sidebar" aria-label="Navegação do painel" role={mobileSidebarOpen ? 'dialog' : undefined} aria-modal={mobileSidebarOpen || undefined} tabIndex={mobileSidebarOpen ? -1 : undefined}>
      <div className="crm-sidebar-header"><a href="/?view=home" className="crm-logo-button" aria-label="Ir para o início do site"><Logo variant={sidebarCollapsed ? 'compactDark' : 'horizontalDark'} /></a><button type="button" className="crm-sidebar-close" aria-label="Fechar menu" onClick={() => setMobileSidebarOpen(false)}><X size={19} /></button></div>
      <div className="workspace-label">ESPAÇO DE TRABALHO</div>
      <nav className="crm-nav">{nav.map(({ name, icon: Icon }) => <button type="button" key={name} aria-label={name} className={section === name ? 'crm-nav-active' : ''} onClick={() => { setSection(name); setMobileSidebarOpen(false) }}><Icon size={18} /><span>{name}</span>{name === 'Reservas' && pending.length > 0 && <b>{pending.length}</b>}{name === 'Atendimento' && pendingQuestions.length > 0 && <b className="crm-nav-badge" aria-label={`${pendingQuestions.length} mensagens novas`}>{pendingQuestions.length}</b>}</button>)}</nav>
      <div className="sidebar-spacer" />
      <Menu as="div" className="crm-profile-menu">
        <MenuButton type="button" className="profile-button" aria-label={`Perfil de ${user.nome || 'Equipe InPETU'}`}>
          <Avatar user={user} tamanho={36} />
          <span><strong>{user.nome || 'Equipe InPETU'}</strong><small>{getProfileRoleLabel(user)}</small></span>
        </MenuButton>
        <MenuItems className="crm-profile-menu-items">
          <MenuItem><button type="button" onClick={() => setProfileDetailsOpen(true)}>Meu perfil</button></MenuItem>
          <div className="profile-menu-divider" role="separator" />
          <MenuItem><button type="button" className="profile-menu-signout" onClick={logout}><DoorOpen size={15} /> Sair da conta</button></MenuItem>
        </MenuItems>
      </Menu>
    </aside>
    <main className="crm-main"><header className="crm-topbar"><button ref={sidebarToggleRef} type="button" className="crm-sidebar-toggle" aria-label="Alternar menu lateral" aria-expanded={window.matchMedia?.('(max-width: 767px)').matches ? mobileSidebarOpen : !sidebarCollapsed} aria-controls="crm-sidebar" onClick={toggleSidebar}><MenuIcon size={19} /></button><a href="/?view=home" className="crm-mobile-logo" aria-label="Ir para o início do site"><Logo variant={crmTheme === 'dark' ? 'horizontalDark' : 'horizontalLight'} /></a><div className="breadcrumbs"><span>InPETU Connect</span><span>/</span><strong>{section}</strong></div><label className="global-search"><Search size={16} /><input placeholder="Buscar em tudo" value={search} onChange={e => setSearch(e.target.value)} /></label><NotificationCenter user={user} routeKey={section} onNavigate={destination => { setSection(destination === 'support' ? 'Atendimento' : 'Reservas'); setMobileSidebarOpen(false) }} /><button type="button" className="crm-icon crm-help-button" aria-label="Ajuda e atendimento" title="Ajuda e atendimento" onClick={() => setSection('Atendimento')}><CircleHelp size={18} /></button><button type="button" className="crm-icon crm-theme-toggle" aria-label={crmTheme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'} aria-pressed={crmTheme === 'dark'} onClick={toggleTheme}>{crmTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button></header>
      <ProfileDialog open={profileDetailsOpen} close={() => setProfileDetailsOpen(false)} user={user} onUserUpdate={updated => { const next = omitPersona({ ...user, ...updated }); storeUser(next); setUser(next); setStaff(items => items.map(person => person.idUsuario === next.idUsuario ? { ...person, ...updated } : person)); setClientUsers(items => items.map(person => person.idUsuario === next.idUsuario ? { ...person, ...updated } : person)) }} />
      <div className="crm-content">
        {crmDataError && <div className="form-message" role="alert">{crmDataError}</div>}
        {errorsForSection.map(name => crmSectionErrors[name] && <div className="form-message" role="alert" key={name}>{crmSectionErrors[name]}</div>)}
        {section === 'Visão geral' && <>
          <div className="crm-greeting">
            <div><Title as="h1">Bom dia, {user.nome?.split(' ')[0] || 'equipe'}</Title><p>{isDashboardToday ? 'O Lote 73 está em movimento. Veja o que precisa de atenção.' : 'Visualizando reservas e ocupação desta data.'}</p></div>
            <div className="date-navigation" role="group" aria-label="Navegação da agenda">
              <button type="button" className="date-step" aria-label="Dia anterior" onClick={() => shiftDashboardDate(-1)}><ChevronLeft size={16} /></button>
              <label className="date-button"><CalendarDays size={16} /><span>{isDashboardToday ? 'Hoje · ' : ''}{selectedDay.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')}</span><input aria-label="Selecionar data da agenda" type="date" value={dashboardDate} onChange={event => setDashboardDate(event.target.value)} /></label>
              <button type="button" className="date-step" aria-label="Próximo dia" onClick={() => shiftDashboardDate(1)}><ChevronRight size={16} /></button>
              {!isDashboardToday && <button type="button" className="date-today" onClick={() => setDashboardDate(todayKey)}>Hoje</button>}
            </div>
          </div>
          <div className="kpi-grid">
            <Kpi icon={CalendarDays} label="Reservas no dia" value={String(selectedReservations.length).padStart(2, '0')} change={`${occupiedSpaces.size} espaços com agenda nesta data`} accent="mint" />
            <Kpi icon={Clock3} label="Aguardando aprovação" value={String(pending.length).padStart(2, '0')} change="Precisam da sua atenção" accent="yellow" />
            <Kpi icon={DoorOpen} label="Ocupação do Lote 73" value={`${occupancyRate}%`} change={`${occupiedSpaces.size} de ${activeSpaces.length} espaços ocupados nesta data`} accent="blue" />
            <Kpi icon={MessageCircle} label="Dúvidas em aberto" value={String(pendingQuestions.length).padStart(2, '0')} change={`${tickets.length} mensagens recebidas`} accent="coral" />
          </div>
          <div className="dashboard-columns">
            <section className="crm-panel conflict-panel"><div className="panel-heading"><div className="conflict-heading"><Title as="h2">Solicitações pendentes</Title><span className="conflict-count">{selectedPending.length}</span></div><button type="button" className="subtle-action" onClick={() => setSection('Reservas')}>Ver todas <ArrowRight size={15} /></button></div>{selectedPending.length ? selectedPending.map(item => <div className="conflict-card" key={item.idReserva}><strong>{item.tituloEvento}</strong><span>{item.espaco} · {item.solicitante}</span></div>) : <div className="empty-inline">Nenhuma solicitação pendente nesta data.</div>}</section>
            <section className="crm-panel today-panel"><div className="panel-heading"><Title as="h2">Agenda do dia</Title><button type="button" className="icon-button" aria-label="Abrir agenda" onClick={() => setSection('Reservas')}><ArrowUpRight size={18} /></button></div>{selectedReservations.length ? selectedReservations.map(item => <div className="timeline-event" key={item.idReserva}><span>{formatTimeForDisplay(item.horarioInicio)}</span><div><strong>{item.tituloEvento}</strong><small>{item.espaco} · {item.statusReserva}</small></div></div>) : <div className="empty-inline">Nenhuma reserva nesta data.</div>}<button type="button" className="full-width-link" onClick={() => setSection('Reservas')}>Abrir agenda completa <ArrowRight size={15} /></button></section>
          </div>
          <section className="crm-panel recent-panel"><div className="panel-heading"><Title as="h2">Cadastros recentes</Title><button type="button" className="subtle-action" onClick={() => setSection('Cadastros')}>Gerenciar cadastros <ArrowRight size={15} /></button></div><table className="data-table"><thead><tr><th>Organização</th><th>Contato principal</th><th>E-mail</th></tr></thead><tbody>{partners.slice(0, 3).map(partner => <tr key={partner.id}><td>{partner.name}</td><td>{partner.contact}</td><td>{partner.email}</td></tr>)}</tbody></table></section>
        </>}
        {section === 'Reservas' && <>
          <CrmTitle title="Reservas" description="Revise solicitações e acompanhe a ocupação dos espaços." />
          <div className="crm-panel">
            <div className="panel-heading"><div><Title as="h2">{pending.length} solicitações pendentes</Title></div><button type="button" className="subtle-action" aria-expanded={reservationFiltersOpen} onClick={() => setReservationFiltersOpen(value => !value)}><Filter size={15} /> {reservationFiltersOpen ? 'Ocultar filtros' : 'Filtrar'}</button></div>
            {reservationFiltersOpen && <div className="crm-filter-panel" aria-label="Filtros de reservas"><label>Status<select value={reservationStatusFilter} onChange={event => setReservationStatusFilter(event.target.value)}><option>Todas</option><option>Pendente</option><option>Confirmada</option><option>Cancelada</option><option>Excede cota</option></select></label><label>Data<input type="date" value={reservationDateFilter} onChange={event => setReservationDateFilter(event.target.value)} /></label><label>Espaço<select value={reservationSpaceFilter} onChange={event => setReservationSpaceFilter(event.target.value)}><option value="">Todos os espaços</option>{spaces.map(space => <option key={space.idEspaco} value={space.idEspaco}>{space.nomeEspaco}</option>)}</select></label><button type="button" className="table-action" onClick={() => { setReservationStatusFilter('Todas'); setReservationDateFilter(''); setReservationSpaceFilter('') }}>Limpar filtros</button></div>}
            <div className="crm-filter-count">{filteredReservations.length} de {reservations.length} reservas</div>
            <div className="crm-reservations">{filteredReservations.map(item => {
              const day = item.dataReserva ? new Date(`${item.dataReserva}T12:00:00`) : null
              return <div className="crm-reservation" key={item.idReserva}>
                <div className="res-date-block"><strong>{day?.toLocaleDateString('pt-BR', { day: '2-digit' }) || '--'}</strong><small>{day?.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase() || ''}</small></div>
                <div className="crm-res-main"><strong>{item.tituloEvento}</strong><small>{item.espaco} · {formatTimeForDisplay(item.horarioInicio)}-{formatTimeForDisplay(item.horarioFim)} · {item.solicitante}{item.quantidadeParticipantes ? ` · ${item.quantidadeParticipantes} visitantes` : ''}</small>{item.statusReserva === 'Cancelada' && item.motivoCancelamento && <small className="crm-cancellation-reason">Motivo: {item.motivoCancelamento}</small>}</div>
                {item.excedeCota && <span className="quota-exceeded-badge">Excede cota · negociar</span>}
                <span className={`status-pill ${item.statusReserva === 'Confirmada' ? 'status-confirmed' : item.statusReserva === 'Cancelada' ? 'status-cancelled' : 'status-pending'}`}><i />{reservationStatusLabel(item.statusReserva)}</span>
                {item.statusReserva === 'Pendente' && <button className="decision-button compact-decision" disabled={approvingReservationId !== null} onClick={() => approve(item)}><Check size={14} /> {approvingReservationId === item.idReserva ? 'Aprovando...' : item.excedeCota && !item.dataNegociacao ? 'Negociar' : 'Aprovar'}</button>}
                {item.statusReserva !== 'Cancelada' && <button className="table-action" onClick={() => editReservation(item)}>Editar</button>}
                {item.statusReserva !== 'Cancelada' && <button className="table-action table-action-danger" onClick={() => { setReservationCancelTarget(item); setReservationCancelReason(''); setReservationCancelError('') }}>Cancelar</button>}
              </div>
            })}</div>
          </div>
        </>}
        {section === 'Cadastros' && <>
          <CrmTitle title="Cadastros e ficha do cliente" description="Consulte dados, histórico e ações de cada cadastro em uma ficha única." action={<Button icon={Plus} onClick={() => { setRegistrationCreateError(''); setRegistrationPhoneSubmitAttempted(false); setRegistrationCreateOpen(true) }}>Novo cadastro</Button>} />
          <div className="crm-panel registration-panel">
            <div className="panel-heading registration-toolbar">
              <div className="segmented-control registration-filters">
                <button type="button" className={partnerScope === 'all' ? 'segment-active' : ''} aria-pressed={partnerScope === 'all'} onClick={() => setPartnerScope('all')}>Todos os cadastros</button>
                <button type="button" className={partnerScope === 'pending' ? 'segment-active' : ''} aria-pressed={partnerScope === 'pending'} onClick={() => setPartnerScope('pending')}>Aguardando classificação <span>{partners.filter(p => !p.persona).length}</span></button>
              </div>
              <button type="button" className="subtle-action registration-export" onClick={exportPartners}><Download size={15} /> Exportar CSV</button>
            </div>
            <div className="registration-table-wrap">
              <table className="data-table registration-table">
                <thead><tr><th>Organização</th><th>Responsável</th><th>E-mail</th><th>Status</th><th>Ações</th></tr></thead>
                <tbody>{filteredPartners.map(p => <tr key={p.userId || p.id}>
                  <td><strong>{p.name}</strong><small>{p.dataCadastro ? new Date(p.dataCadastro).toLocaleDateString('pt-BR') : 'Cadastro sem data'}</small></td>
                  <td><div className="team-person-cell"><Avatar user={clientUsers.find(person => person.idUsuario === p.userId) || { idUsuario: p.userId, nomeCompleto: p.contact }} tamanho={34} /><span>{p.contact}</span></div></td>
                  <td>{p.email}</td>
                  <td>{p.persona ? 'Classificado' : 'Aguardando classificação'}</td>
                  <td><button type="button" className="table-action client-profile-open" onClick={() => setClientProfile(clientUsers.find(person => person.idUsuario === p.userId) || null)}>Abrir ficha <ArrowRight size={14} /></button></td>
                </tr>)}</tbody>
              </table>
            </div>
            <div className="registration-cards">
              {filteredPartners.map(p => {
                const person = clientUsers.find(client => client.idUsuario === p.userId)
                return <article className="registration-card" key={`card-${p.userId || p.id}`}>
                  <div className="registration-card-person">
                    <Avatar user={person || { idUsuario: p.userId, nomeCompleto: p.contact }} tamanho={40} />
                    <div><strong>{p.contact}</strong><small>{p.email}</small></div>
                  </div>
                  <dl>
                    <div><dt>Organização</dt><dd>{p.name}</dd></div>
                    <div><dt>Status</dt><dd>{p.persona ? 'Classificado' : 'Aguardando classificação'}</dd></div>
                    <div><dt>Data de cadastro</dt><dd>{p.dataCadastro ? new Date(p.dataCadastro).toLocaleDateString('pt-BR') : 'Cadastro sem data'}</dd></div>
                  </dl>
                  <button type="button" className="table-action client-profile-open" disabled={!person} onClick={() => setClientProfile(person || null)}>Abrir ficha <ArrowRight size={14} /></button>
                </article>
              })}
            </div>
          </div>
          <div className="privacy-callout"><ShieldCheck size={18} /><span><strong>Dados internos</strong><small>Os dados detalhados do cadastro ficam disponíveis apenas para a equipe autorizada na ficha do solicitante.</small></span></div>
        </>}
        {section === 'Espaços' && <><CrmTitle title="Gestão de espaços" description="Mantenha o catálogo de ambientes atualizado e disponível." action={<Button icon={Plus} onClick={() => setSpaceModal(true)}>Novo espaço</Button>} /><div className="crm-panel"><table className="data-table"><thead><tr><th>Espaço</th><th>Tipo</th><th>Capacidade</th><th>Disponibilidade</th><th>Ações</th></tr></thead><tbody>{spaces.map(space => <tr key={space.idEspaco}><td><strong>{space.nomeEspaco}</strong><small>{space.descricao || space.equipamentosDisponiveis}</small></td><td>{space.tipoEspaco}</td><td>{space.capacidadePessoas} pessoas</td><td>{space.ativo !== false ? <span className="availability-text"><i /> Disponível</span> : <span className="availability-text availability-unavailable"><i /> Indisponível<small>{space.motivoIndisponibilidade}</small><small>{unavailableDeadlineLabel(space.dataPrevisaoRetorno)}</small></span>}</td><td><div className="space-management-actions"><button type="button" className="table-action" onClick={() => openEditSpace(space)}>Editar</button><button className={`toggle ${space.ativo !== false ? 'toggle-on' : ''}`} aria-label={`${space.ativo !== false ? 'Inativar' : 'Reativar'} ${space.nomeEspaco}`} aria-pressed={space.ativo !== false} onClick={() => toggleSpace(space)}><span /></button></div></td></tr>)}</tbody></table></div></>}
        {section === 'Atendimento' && <>
          <CrmTitle
            title="Mensagens recebidas"
            description="Contatos enviados pelo Fale conosco. Responda por aqui; a resposta segue por e-mail."
          />
          <div className={`support-grid support-inbox ${tickets.length ? '' : 'support-inbox-empty'}`}>
            <div className="crm-panel support-list">
              <div className="support-toolbar">
                <strong className="support-new-count" aria-live="polite">
                  {crmSectionErrors['as mensagens de atendimento']
                    ? 'Contagem indisponível'
                    : `${pendingQuestions.length} ${pendingQuestions.length === 1 ? 'nova' : 'novas'}`}
                </strong>
                <label className="ticket-filter">Status
                  <select aria-label="Filtrar mensagens por status" value={ticketStatusFilter} onChange={event => setTicketStatusFilter(event.target.value)}>
                    <option>Todas</option>
                    <option>Novas</option>
                    <option>Respondidas</option>
                  </select>
                </label>
                <label className="ticket-search">
                  <Search size={16} aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Buscar mensagens recebidas"
                    placeholder="Buscar por e-mail, telefone ou mensagem"
                    value={ticketQuery}
                    onChange={event => setTicketQuery(event.target.value)}
                  />
                </label>
              </div>
              <div className="support-list-items">
                {filteredTickets.length ? filteredTickets
                  .slice()
                  .sort((left, right) => new Date(right.dataEnvio).getTime() - new Date(left.dataEnvio).getTime())
                  .map(ticket => {
                    const email = ticket.emailContato || 'E-mail não informado'
                    return (
                      <button
                        type="button"
                        className={`ticket-row ${visibleSelectedTicket?.idDuvida === ticket.idDuvida ? 'ticket-selected' : ''}`}
                        key={ticket.idDuvida}
                        aria-pressed={visibleSelectedTicket?.idDuvida === ticket.idDuvida}
                        onClick={() => setSelectedTicket(ticket)}
                      >
                        <Avatar
                          user={clientUsers.find(person => person.email?.toLowerCase() === ticket.emailContato?.toLowerCase())}
                          nome={email.split('@')[0].split(/[._-]/).join(' ')}
                          tamanho={36}
                          className="ticket-avatar"
                        />
                        <span className="ticket-row-content">
                          <strong>{email}</strong>
                          <small>{ticket.mensagemDuvida}</small>
                          <em>{ticket.statusAtendimento === 'Respondida' ? 'Respondida' : 'Nova'} · {new Date(ticket.dataEnvio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</em>
                        </span>
                      </button>
                    )
                  }) : tickets.length ? (
                  <div className="empty-state support-empty">
                    <Mail size={24} />
                    <strong>Nenhuma mensagem encontrada</strong>
                  </div>
                ) : !crmSectionErrors['as mensagens de atendimento'] ? (
                  <div className="empty-state support-empty">
                    <Mail size={24} />
                    <strong>Nenhuma mensagem recebida</strong>
                  </div>
                ) : null}
              </div>
            </div>
            {tickets.length > 0 && <div className="crm-panel ticket-detail">
              {visibleSelectedTicket ? <>
                <div className="ticket-detail-head">
                  <div>
                    <span className={`status-pill ${visibleSelectedTicket.statusAtendimento === 'Respondida' ? 'status-confirmed' : 'status-pending'}`}>
                      <i />{visibleSelectedTicket.statusAtendimento === 'Respondida' ? 'Respondida' : 'Nova'}
                    </span>
                    <small>{new Date(visibleSelectedTicket.dataEnvio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small>
                  </div>
                  {visibleSelectedTicket.caminhoAnexo && <a className="table-action" href={`${API}/duvidas/${visibleSelectedTicket.idDuvida}/anexo`} target="_blank" rel="noreferrer"><Download size={15} /> Ver anexo</a>}
                </div>
                <Title as="h2">{visibleSelectedTicket.emailContato || 'E-mail não informado'}</Title>
                {visibleSelectedTicket.telefoneContato && <p className="ticket-phone"><strong>Telefone para retorno:</strong> {visibleSelectedTicket.telefoneContato}</p>}
                <p className="ticket-message">{visibleSelectedTicket.mensagemDuvida}</p>
                <label className="ticket-answer">Sua resposta por e-mail
                  <textarea rows="5" value={answer} onChange={event => setAnswer(event.target.value)} placeholder="Escreva uma resposta para enviar por e-mail..." />
                </label>
                <Button disabled={!answer.trim()} onClick={sendAnswer}><Mail size={16} /> Enviar resposta por e-mail</Button>
              </> : <div className="empty-state support-empty"><Mail size={24} /><strong>Selecione uma mensagem</strong></div>}
            </div>}
          </div>
        </>}
        {optionalExtensions.map((extension, index) => {
          if (!extension.matchesSection?.(section) || !extension.Panel) return null
          const ExtensionPanel = extension.Panel
          return <ExtensionPanel key={`${section}-${index}`} API={API} request={request} CrmTitle={CrmTitle} notify={notify} />
        })}
        {section === 'Auditoria' && <><CrmTitle title="Histórico de ações" description="Acompanhe quem fez cada alteração, quando aconteceu e qual registro foi afetado." /><div className="crm-panel audit-panel"><div className="audit-toolbar"><label className="audit-search"><Search size={17} /><input type="search" value={auditQuery} onChange={event => setAuditQuery(event.target.value)} placeholder="Buscar por responsável, ação ou registro" aria-label="Buscar no histórico de auditoria" /></label><label className="audit-filter-label">Ação<select value={auditActionFilter} onChange={event => setAuditActionFilter(event.target.value)} aria-label="Filtrar por ação"><option>Todas</option>{auditActions.map(action => <option key={action}>{action}</option>)}</select></label><span className="audit-result-count">{filteredAuditItems.length} {filteredAuditItems.length === 1 ? 'registro' : 'registros'}</span></div><div className="audit-table-wrap"><table className="data-table audit-table"><thead><tr><th>Data e hora</th><th>Responsável</th><th>Ação</th><th>Registro afetado</th><th>Detalhes</th></tr></thead><tbody>{filteredAuditItems.map((item, i) => <tr key={`${item.time}-${item.user}-${i}`}><td><span className="audit-time">{item.time}</span></td><td><strong className="audit-actor">{item.user}</strong></td><td><span className="audit-action"><i />{item.action}</span></td><td><strong className="audit-target">{item.target}</strong></td><td className="audit-detail">{item.detail}</td></tr>)}</tbody></table>{filteredAuditItems.length === 0 && <div className="audit-empty"><ListChecks size={22} /><strong>{auditItems.length ? 'Nenhum registro encontrado' : 'Ainda não há ações registradas'}</strong><span>{auditItems.length ? 'Tente ajustar a busca ou o filtro selecionado.' : 'As alterações realizadas pela equipe aparecerão aqui.'}</span></div>}</div></div></>}
        {section === 'Equipe' && (user.perfil === 1 || user.perfil === 5) && <><CrmTitle title="Equipe e permissões" description="Gerencie os acessos da equipe em um só lugar." />{user.perfil === 1 && <div className="crm-panel team-management"><div><strong>Adicionar pessoa à equipe</strong><span>Escolha uma conta existente e defina o acesso de equipe.</span></div><Button onClick={() => setTeamInviteOpen(true)}><Plus size={16} /> Adicionar à equipe</Button></div>}<div className="crm-panel"><table className="data-table"><thead><tr><th>Usuário</th><th>E-mail</th><th>Perfil</th><th>Status</th><th>Ações</th></tr></thead><tbody>{managedUsers.map(person => {
          const isCurrentUser = person.idUsuario === user.idUsuario
          return <tr key={person.idUsuario}>
            <td><div className="team-person-cell"><Avatar user={person} tamanho={34} /><span><strong>{person.nomeCompleto}</strong><small>{person.cargoVinculo || person.organizacao || 'Sem vínculo informado'}</small></span></div></td>
            <td>{person.email}</td>
            <td>{getProfileRoleLabel(person)}</td>
            <td><span className={`status-pill ${person.ativo ? 'status-confirmed' : 'status-cancelled'}`}><i />{person.ativo ? 'Ativo' : 'Inativo'}</span></td>
            <td>{isCurrentUser ? <span className="table-action-disabled" title="Você não pode alterar seu próprio perfil">Seu perfil</span> : <><button type="button" className="table-action" onClick={() => openUserFicha(person)}>Abrir ficha</button>{user.perfil === 5 && person.idPerfil !== 5 && <button type="button" className="table-action" onClick={() => requestPromotion(person)}>Promover a admin</button>}</>}</td>
          </tr>
        })}</tbody></table></div></>}
      </div></main>{toast && <div className="toast"><Check size={17} />{toast}</div>}
    <Modal open={teamInviteOpen} close={() => { if (!teamInviteBusy) setTeamInviteOpen(false) }} title="Adicionar à equipe">
      <form className="form-stack" onSubmit={addTeamMember}>
        <p className="access-intro">A pessoa precisa ter uma conta ativa. Ela deverá entrar novamente depois que você salvar.</p>
        <label>Conta<select required value={teamInviteUserId} onChange={event => setTeamInviteUserId(event.target.value)}><option value="">Selecione uma pessoa</option>{clientUsers.filter(person => person.ativo !== false).map(person => <option key={person.idUsuario} value={person.idUsuario}>{person.nomeCompleto} · {person.email}</option>)}</select></label>
        <label>Acesso<select value={teamInviteRole} onChange={event => setTeamInviteRole(event.target.value)}><option value="2">Gestor de Espaços</option><option value="3">Staff / Atendente</option></select></label>
        <Button type="submit" disabled={!teamInviteUserId || teamInviteBusy}>{teamInviteBusy ? 'Salvando...' : 'Adicionar à equipe'}</Button>
      </form>
    </Modal>
    <Modal open={Boolean(promotionTarget)} close={() => { if (!promotionBusy) { setPromotionTarget(''); setPromotionCode(''); setPromotionError(''); sessionStorage.removeItem('inpetu-promotion-user') } }} title="Confirmar promoção">
      <form className="form-stack" onSubmit={confirmPromotion}>
        <p className="access-intro">Enviamos um código de seis dígitos para o seu e-mail. Este formulário fica aberto enquanto você alterna entre abas.</p>
        <label>Código recebido<input autoFocus required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} value={promotionCode} onChange={event => setPromotionCode(event.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
        {promotionError && <p className="form-message" role="alert">{promotionError}</p>}
        <Button type="submit" disabled={promotionCode.length !== 6 || promotionBusy}>{promotionBusy ? 'Confirmando...' : 'Confirmar promoção'}</Button>
      </form>
    </Modal>
    <Modal open={Boolean(reservationCancelTarget)} close={() => { if (!reservationCancelBusy) { setReservationCancelTarget(null); setReservationCancelError('') } }} title="Cancelar reserva">
      <div className="cancel-summary"><span>RESERVA #{reservationCancelTarget?.idReserva}</span><strong>{reservationCancelTarget?.tituloEvento}</strong><small>{reservationCancelTarget?.dataReserva} · {formatTimeForDisplay(reservationCancelTarget?.horarioInicio)}-{formatTimeForDisplay(reservationCancelTarget?.horarioFim)}</small></div>
      <p className="access-intro">O cancelamento da equipe é permitido em qualquer data. O solicitante e a equipe receberão uma notificação por e-mail e no painel.</p>
      <label className="reason-field">Motivo do cancelamento<textarea rows="4" maxLength={1000} required value={reservationCancelReason} onChange={event => { setReservationCancelReason(event.target.value); setReservationCancelError('') }} placeholder="Informe o motivo para manter no histórico" /></label>
      {reservationCancelError && <p className="form-message" role="alert">{reservationCancelError}</p>}
      <Button variant="danger" disabled={!reservationCancelReason.trim() || reservationCancelBusy} onClick={cancelReservationByTeam}>{reservationCancelBusy ? 'Cancelando...' : 'Confirmar cancelamento'}</Button>
    </Modal>
    <Modal open={Boolean(reservationEditTarget)} close={() => { if (!reservationEditBusy) { setReservationEditTarget(null); setReservationEditForm(null); setReservationEditError('') } }} title="Editar reserva" wide>
      {reservationEditForm && <form className="form-stack reservation-edit-form" onSubmit={saveReservationEdit}>
        <p className="access-intro">As alterações são auditadas. Horários ocupados não podem ser salvos; se a nova duração ultrapassar a cota do cliente, a reserva volta para negociação manual.</p>
        <label>Título do encontro<input required maxLength={150} value={reservationEditForm.tituloEvento} onChange={event => setReservationEditForm({ ...reservationEditForm, tituloEvento: event.target.value })} /></label>
        <label>Descrição e finalidade<textarea required rows={3} value={reservationEditForm.descricaoFinalidade} onChange={event => setReservationEditForm({ ...reservationEditForm, descricaoFinalidade: event.target.value })} /></label>
        <section className="reservation-contact-card" aria-label="Contato desta reserva">
          <strong>Contato desta reserva</strong>
          <label>Telefone para contato ou alteração<PhoneInput value={reservationEditForm.telefoneContato} validationAttempted={reservationPhoneSubmitAttempted} onChange={telefoneContato => setReservationEditForm({ ...reservationEditForm, telefoneContato })} /><small>Celular informado pelo solicitante para assuntos desta reserva.</small></label>
        </section>
        <label>Espaço<select value={reservationEditForm.idEspaco} onChange={event => setReservationEditForm({ ...reservationEditForm, idEspaco: event.target.value })}>{spaces.map(space => <option key={space.idEspaco} value={space.idEspaco}>{space.nomeEspaco}</option>)}</select></label>
        <label>Data<input required type="date" min={reservationEditLocalTime.date} aria-invalid={Boolean(reservationEditValidation && reservationEditForm.dataReserva < reservationEditLocalTime.date)} value={reservationEditForm.dataReserva} onChange={event => { setReservationEditForm({ ...reservationEditForm, dataReserva: event.target.value }); setReservationEditError('') }} onBlur={() => setReservationEditTouched(current => ({ ...current, dataReserva: true }))} /></label>
        {reservationEditApprovalMessage && <p className="booking-guided-note" role="note">{reservationEditApprovalMessage}</p>}
        <div className="form-row reservation-edit-time-row"><label>Início<input required type="time" min={reservationEditEarliestStart} max={reservationEditLatestStart} aria-invalid={Boolean(reservationEditValidation)} aria-describedby={reservationEditValidation ? 'reservation-edit-hours-error' : undefined} value={reservationEditForm.horarioInicio} onChange={event => { setReservationEditForm({ ...reservationEditForm, horarioInicio: event.target.value }); setReservationEditError('') }} onBlur={() => setReservationEditTouched(current => ({ ...current, horarioInicio: true }))} /></label><label>Fim<input required type="time" min={reservationEditForm.horarioInicio ? addMinutesToTime(reservationEditForm.horarioInicio, 30) : reservationEditOpeningTime} max={reservationEditOperatingHours?.fechamento?.slice(0, 5)} aria-invalid={Boolean(reservationEditValidation)} aria-describedby={reservationEditValidation ? 'reservation-edit-hours-error' : undefined} value={reservationEditForm.horarioFim} onChange={event => { setReservationEditForm({ ...reservationEditForm, horarioFim: event.target.value }); setReservationEditError('') }} onBlur={() => setReservationEditTouched(current => ({ ...current, horarioFim: true }))} /></label></div>
        {isGuidedTour(spaces.find(space => Number(space.idEspaco) === Number(reservationEditForm.idEspaco))?.tipoEspaco) && <label>Quantidade de visitantes<input required type="number" min="1" value={reservationEditForm.quantidadeParticipantes} onChange={event => setReservationEditForm({ ...reservationEditForm, quantidadeParticipantes: event.target.value === '' ? '' : event.target.value })} /></label>}
        {(reservationEditValidation || reservationEditError) && <p id="reservation-edit-hours-error" className="form-message" role="alert">{reservationEditValidation || reservationEditError}</p>}
        <Button type="submit" icon={Check} disabled={reservationEditBusy || Boolean(reservationEditValidation)}>{reservationEditBusy ? 'Salvando...' : 'Salvar alterações'}</Button>
      </form>}
    </Modal>
    <Modal open={Boolean(negotiationTarget)} close={() => { if (!negotiationBusy) { setNegotiationTarget(null); setNegotiationError('') } }} title="Negociar excedente de cota">
      <div className="quota-negotiation-callout"><strong>{negotiationTarget?.solicitante}</strong><span>{negotiationTarget?.tituloEvento}</span><small>Registre o contato e o resultado da negociação com o solicitante. A reserva só poderá ser aprovada depois desse registro.</small></div>
      <label className="reason-field">Contato e resultado da negociação<textarea rows="5" required maxLength={4000} value={negotiationNote} onChange={event => setNegotiationNote(event.target.value)} placeholder="Informe quando e como o solicitante foi contatado e qual foi o acordo." /></label>
      {negotiationError && <p className="form-message" role="alert">{negotiationError}</p>}
      <Button icon={Check} disabled={!negotiationNote.trim() || negotiationBusy} onClick={recordNegotiationAndApprove}>{negotiationBusy ? 'Registrando...' : 'Registrar negociação e aprovar'}</Button>
    </Modal>
    <ClientProfileDialog key={clientProfile?.idUsuario || 'closed'} client={clientProfile} reservations={reservations} tickets={tickets} auditItems={auditItems} close={() => setClientProfile(null)} onSave={saveClientProfile} onPersona={saveClientPersona} onRole={saveRole} canManageRole={user.perfil === 1 && clientProfile?.idUsuario !== user.idUsuario} onDeactivate={deactivateClient} canDeactivate={user.perfil === 1} canManageStatus={user.perfil === 1 || user.perfil === 5} currentUserId={user.idUsuario} onStatus={updateClientAccess} canResetPassword={user.perfil === 1} onResetPassword={(target, payload) => request(`/usuarios/${target.idUsuario}/redefinir-senha`, { method: 'POST', body: JSON.stringify(payload) })} />
    <Modal open={registrationCreateOpen} close={() => { if (!registrationCreateBusy) { setRegistrationCreateOpen(false); setRegistrationCreateError(''); setRegistrationPhoneSubmitAttempted(false); setRegistrationFieldsTouched({}) } }} title="Criar cadastro para uma organização">
      <form className="form-stack" noValidate onSubmit={createRegistration}>
        <p className="access-intro">Cadastre a organização e uma pessoa responsável. A pessoa entrará usando e-mail e senha.</p>
        <label>Nome da organização<input id="crm-organization" required maxLength={100} className={visibleRegistrationError('organizacao') ? 'field-validation-input' : ''} aria-invalid={Boolean(visibleRegistrationError('organizacao'))} aria-describedby={visibleRegistrationError('organizacao') ? 'crm-organization-error' : undefined} value={newRegistration.organizacao} onChange={event => setNewRegistration({ ...newRegistration, organizacao: event.target.value })} onBlur={() => setRegistrationFieldsTouched(current => ({ ...current, organizacao: true }))} />{visibleRegistrationError('organizacao') && <small id="crm-organization-error" className="field-validation-error" aria-live="polite">{visibleRegistrationError('organizacao')}</small>}</label>
        <label>Nome e sobrenome do responsável<input id="crm-name" required maxLength={100} className={visibleRegistrationError('nomeCompleto') ? 'field-validation-input' : ''} aria-invalid={Boolean(visibleRegistrationError('nomeCompleto'))} aria-describedby={visibleRegistrationError('nomeCompleto') ? 'crm-name-error' : undefined} value={newRegistration.nomeCompleto} onChange={event => setNewRegistration({ ...newRegistration, nomeCompleto: sanitizeNameInput(event.target.value) })} onBlur={() => { setRegistrationFieldsTouched(current => ({ ...current, nomeCompleto: true })); setNewRegistration(current => ({ ...current, nomeCompleto: normalizeFullName(current.nomeCompleto) })) }} />{visibleRegistrationError('nomeCompleto') && <small id="crm-name-error" className="field-validation-error" aria-live="polite">{visibleRegistrationError('nomeCompleto')}</small>}</label>
        <label>E-mail<input id="crm-email" required type="email" maxLength={100} autoCapitalize="none" spellCheck="false" className={visibleRegistrationError('email') ? 'field-validation-input' : ''} aria-invalid={Boolean(visibleRegistrationError('email'))} aria-describedby={visibleRegistrationError('email') ? 'crm-email-error' : undefined} value={newRegistration.email} onChange={event => setNewRegistration({ ...newRegistration, email: normalizeEmail(event.target.value) })} onBlur={() => setRegistrationFieldsTouched(current => ({ ...current, email: true }))} />{visibleRegistrationError('email') && <small id="crm-email-error" className="field-validation-error" aria-live="polite">{visibleRegistrationError('email')}</small>}</label>
        <div className="form-row">
          <label>Telefone (opcional)<PhoneInput value={newRegistration.telefone} validationAttempted={registrationPhoneSubmitAttempted} onChange={telefone => setNewRegistration({ ...newRegistration, telefone })} /></label>
          <label>Cargo ou vínculo<input id="crm-role" required maxLength={80} className={visibleRegistrationError('cargoVinculo') ? 'field-validation-input' : ''} aria-invalid={Boolean(visibleRegistrationError('cargoVinculo'))} aria-describedby={visibleRegistrationError('cargoVinculo') ? 'crm-role-error' : undefined} value={newRegistration.cargoVinculo} onChange={event => setNewRegistration({ ...newRegistration, cargoVinculo: event.target.value })} onBlur={() => setRegistrationFieldsTouched(current => ({ ...current, cargoVinculo: true }))} />{visibleRegistrationError('cargoVinculo') && <small id="crm-role-error" className="field-validation-error" aria-live="polite">{visibleRegistrationError('cargoVinculo')}</small>}</label>
        </div>
        <label>Senha inicial<input required minLength={8} maxLength={64} type="password" autoComplete="new-password" value={newRegistration.senha} onChange={event => setNewRegistration({ ...newRegistration, senha: event.target.value })} /></label>
        {registrationCreateError && <p className="form-message" role="alert">{registrationCreateError}</p>}
        <Button type="submit" icon={Check} disabled={registrationCreateBusy}>{registrationCreateBusy ? 'Criando cadastro...' : 'Criar cadastro'}</Button>
      </form>
    </Modal>
    <Modal open={Boolean(spaceToDeactivate)} close={() => { if (!spaceStatusBusy) { setSpaceToDeactivate(null); setSpaceReason(''); setSpaceReturnDate(''); setSpaceStatusError('') } }} title="Marcar espaço como indisponível"><p className="access-intro">Informe o motivo e, se souber, quando o espaço deve voltar a ficar disponível. A data é opcional.</p><div className="cancel-summary"><strong>{spaceToDeactivate?.nomeEspaco}</strong><small>O espaço e seus horários não poderão ser solicitados até ser reativado.</small></div><label className="reason-field">Motivo da indisponibilidade<textarea rows="4" maxLength={500} required value={spaceReason} onChange={event => setSpaceReason(event.target.value)} placeholder="Ex.: manutenção do projetor" /></label><label className="reason-field unavailable-date-field">Previsão de retorno (opcional)<input type="date" min={localDateValue()} value={spaceReturnDate} onChange={event => setSpaceReturnDate(event.target.value)} /></label>{spaceStatusError && <p className="form-message" role="alert">{spaceStatusError}</p>}<Button variant="danger" disabled={!spaceReason.trim() || spaceStatusBusy} onClick={() => updateSpaceStatus(spaceToDeactivate, false, spaceReason, spaceReturnDate || null)}>{spaceStatusBusy ? 'Salvando...' : 'Confirmar indisponibilidade'}</Button></Modal>
    <Modal open={Boolean(spaceEditTarget)} close={closeEditSpace} title="Editar espaço" wide>
      {spaceEditForm && <form className="form-stack" onSubmit={saveSpaceEdit}>
        <label>Nome do espaço<input required maxLength={100} value={spaceEditForm.nomeEspaco} onChange={event => setSpaceEditForm({ ...spaceEditForm, nomeEspaco: event.target.value })} /></label>
        <label>Tipo de espaço<input required maxLength={50} value={spaceEditForm.tipoEspaco} onChange={event => setSpaceEditForm({ ...spaceEditForm, tipoEspaco: event.target.value })} /></label>
        <label>Capacidade<input required type="number" min="1" value={spaceEditForm.capacidadePessoas} onChange={event => setSpaceEditForm({ ...spaceEditForm, capacidadePessoas: toNumberOrEmpty(event.target.value) })} /></label>
        <label>Equipamentos (opcional)<textarea rows="3" maxLength={2000} value={spaceEditForm.equipamentosDisponiveis} onChange={event => setSpaceEditForm({ ...spaceEditForm, equipamentosDisponiveis: event.target.value })} /></label>
        <label>Descrição (opcional)<textarea rows="3" maxLength={2000} value={spaceEditForm.descricao} onChange={event => setSpaceEditForm({ ...spaceEditForm, descricao: event.target.value })} /></label>
        <label className="space-approval-option"><input type="checkbox" checked={spaceEditForm.exigeAprovacaoManual} onChange={event => setSpaceEditForm({ ...spaceEditForm, exigeAprovacaoManual: event.target.checked })} /> Exige aprovação manual</label>
        <ImageUploadField label="Imagem de capa" previewSrc={spaceCoverPreview} fileName={spaceCoverImage?.name} onFile={selectSpaceCoverImage} onRemove={() => selectSpaceCoverImage(null)} error={spaceCoverError} />
        <section className="space-photo-manager" aria-label="Galeria de fotos do espaço">
          <div className="space-photo-manager-heading"><strong>Fotos do espaço</strong><span>{spacePhotos.length} fotos</span></div>
          <label>Legenda da próxima foto (opcional)<input maxLength={200} value={spacePhotoCaption} onChange={event => setSpacePhotoCaption(event.target.value)} /></label>
          <ImageUploadField label="Adicionar foto à galeria" onFile={addSpacePhoto} disabled={spacePhotosBusy} previewWhileUploading />
          {spacePhotosLoading && <p className="space-photo-feedback">Carregando fotos...</p>}
          {spacePhotos.length > 0 && <div className="space-photo-grid">{spacePhotos.map(photo => <article className="space-photo-item" key={photo.idEspacoFoto}>
            <img src={`${API}/espacos/${spaceEditTarget.idEspaco}/fotos/${photo.idEspacoFoto}/imagem`} alt={photo.legenda || `Foto ${photo.ordem + 1} de ${spaceEditTarget.nomeEspaco}`} />
            <div className="space-photo-item-info"><strong>{photo.legenda || `Foto ${photo.ordem + 1}`}</strong>{spaceEditTarget.arquivoImagem === photo.arquivo && <span className="space-photo-cover-label">Capa</span>}</div>
            <div className="space-photo-item-actions"><button type="button" className="table-action" disabled={spacePhotosBusy || spaceEditTarget.arquivoImagem === photo.arquivo} onClick={() => setSpacePhotoCover(photo)}>Definir capa</button><button type="button" className="table-action space-photo-remove" disabled={spacePhotosBusy} onClick={() => removeSpacePhoto(photo)}>Remover</button></div>
          </article>)}</div>}
          {!spacePhotosLoading && spacePhotos.length === 0 && <p className="space-photo-feedback">Nenhuma foto adicional cadastrada.</p>}
          {spacePhotosError && <p className="form-message" role="alert">{spacePhotosError}</p>}
        </section>
        {spaceEditError && <p className="form-message" role="alert">{spaceEditError}</p>}
        <Button type="submit" icon={Check} disabled={spaceEditBusy || Boolean(spaceCoverError)}>{spaceEditBusy ? 'Salvando...' : 'Salvar alterações'}</Button>
      </form>}
    </Modal>
    <Modal open={spaceModal} close={closeSpaceModal} title="Adicionar espaço">
      <form className="form-stack" onSubmit={addSpace}>
        <label>Nome do espaço<input required maxLength={100} value={newSpace.nomeEspaco} onChange={event => setNewSpace({ ...newSpace, nomeEspaco: event.target.value })} placeholder="Ex.: Laboratório de prototipagem" /></label>
        <label>Tipo de espaço<input required maxLength={50} value={newSpace.tipoEspaco} onChange={event => setNewSpace({ ...newSpace, tipoEspaco: event.target.value })} placeholder="Digite um tipo ou categoria" /></label>
        <label>Capacidade<input required type="number" min="1" value={newSpace.capacidadePessoas} onChange={event => setNewSpace({ ...newSpace, capacidadePessoas: toNumberOrEmpty(event.target.value) })} /></label>
        <label>Equipamentos ou descrição (opcional)<textarea rows="3" maxLength={2000} value={newSpace.equipamentosDisponiveis} onChange={event => setNewSpace({ ...newSpace, equipamentosDisponiveis: event.target.value })} placeholder="Ex.: Impressora 3D, bancadas e ferramentas" /></label>
        <ImageUploadField label="Imagem do espaço" previewSrc={spaceImagePreview} fileName={spaceImage?.name} onFile={selectSpaceImage} onRemove={() => selectSpaceImage(null)} error={spaceImageError} />
        {spaceCreateError && <p className="form-message" role="alert">{spaceCreateError}</p>}
        <Button type="submit" icon={Plus} disabled={spaceCreateBusy || Boolean(spaceImageError)}>{spaceCreateBusy ? 'Salvando espaço...' : 'Adicionar ao catálogo'}</Button>
      </form>
    </Modal></div>
}
