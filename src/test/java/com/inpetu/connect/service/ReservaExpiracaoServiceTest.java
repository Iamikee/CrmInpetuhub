package com.inpetu.connect.service;

import com.inpetu.connect.model.CancelamentoReserva;
import com.inpetu.connect.model.LogAuditoria;
import com.inpetu.connect.model.Reserva;
import com.inpetu.connect.model.Usuario;
import com.inpetu.connect.repository.CancelamentoReservaRepository;
import com.inpetu.connect.repository.LogAuditoriaRepository;
import com.inpetu.connect.repository.ReservaRepository;
import com.inpetu.connect.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Pageable;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReservaExpiracaoServiceTest {
    private static final ZoneId ZONA = ZoneId.of("America/Sao_Paulo");
    private static final LocalDateTime AGORA = LocalDateTime.of(2026, 12, 5, 9, 0);

    @Mock ReservaRepository reservas;
    @Mock CancelamentoReservaRepository cancelamentos;
    @Mock LogAuditoriaRepository auditoria;
    @Mock UsuarioRepository usuarios;
    @Mock NotificacaoService notificacoes;

    private ReservaExpiracaoService service;

    @BeforeEach
    void configurarServico() {
        Clock clock = Clock.fixed(AGORA.atZone(ZONA).toInstant(), ZONA);
        service = new ReservaExpiracaoService(reservas, cancelamentos, auditoria, usuarios, notificacoes, clock);
    }

    @Test
    void expiraNoHorarioExatoComMotivoAuditoriaENotificacao() {
        Reserva reserva = reserva(10, AGORA, "Pendente");
        Usuario solicitante = solicitante();
        when(reservas.findPendentesVencidasForUpdate(
                eq(AGORA.toLocalDate()), eq(AGORA.toLocalTime()), any(Pageable.class)))
                .thenReturn(List.of(reserva));
        when(usuarios.findById(7)).thenReturn(Optional.of(solicitante));

        assertEquals(1, service.cancelarPendentesVencidas());

        assertEquals("Cancelada", reserva.getStatusReserva());
        assertEquals(ReservaExpiracaoService.MOTIVO, reserva.getMotivoCancelamento());
        ArgumentCaptor<CancelamentoReserva> cancelamento =
                ArgumentCaptor.forClass(CancelamentoReserva.class);
        verify(cancelamentos).save(cancelamento.capture());
        assertEquals(ReservaExpiracaoService.MOTIVO, cancelamento.getValue().getMotivoCancelamento());
        assertEquals(AGORA, cancelamento.getValue().getDataCancelamento());
        ArgumentCaptor<LogAuditoria> log = ArgumentCaptor.forClass(LogAuditoria.class);
        verify(auditoria).save(log.capture());
        assertEquals("CANCELAMENTO", log.getValue().getAcao());
        assertTrue(log.getValue().getDetalhesAlteracao().contains("Responsável: sistema."));
        assertNull(log.getValue().getIdUsuarioResponsavel());
        verify(notificacoes).enviar(List.of(solicitante), "RESERVA_CANCELADA",
                "Reserva cancelada automaticamente", "Sua reserva \"Reserva fictícia\" para "
                        + AGORA.toLocalDate() + ", das " + AGORA.toLocalTime()
                        + " às 10:00 foi cancelada automaticamente. Motivo: "
                        + ReservaExpiracaoService.MOTIVO);
    }

    @Test
    void mantemPendentesFuturasEReservasConfirmadasVencidas() {
        Reserva futura = reserva(11, AGORA.plusMinutes(1), "Pendente");
        Reserva confirmada = reserva(12, AGORA.minusHours(1), "Confirmada");
        Reserva cancelada = reserva(17, AGORA.minusHours(1), "Cancelada");
        Reserva concluida = reserva(18, AGORA.minusHours(1), "Concluída");
        when(reservas.findPendentesVencidasForUpdate(
                eq(AGORA.toLocalDate()), eq(AGORA.toLocalTime()), any(Pageable.class)))
                .thenReturn(List.of(futura, confirmada, cancelada, concluida));

        assertEquals(0, service.cancelarPendentesVencidas());

        assertEquals("Pendente", futura.getStatusReserva());
        assertEquals("Confirmada", confirmada.getStatusReserva());
        assertEquals("Cancelada", cancelada.getStatusReserva());
        assertEquals("Concluída", concluida.getStatusReserva());
        verify(reservas, never()).save(any(Reserva.class));
        verify(cancelamentos, never()).save(any(CancelamentoReserva.class));
        verify(auditoria, never()).save(any(LogAuditoria.class));
        verify(notificacoes, never()).enviar(any(), any(), any(), any());
    }

    @Test
    void expiraReservaPendenteVencidaDeVisitaGuiada() {
        Reserva visita = reserva(13, AGORA.minusMinutes(30), "Pendente");
        visita.setIdEspaco(6);
        when(reservas.findPendentesVencidasForUpdate(
                eq(AGORA.toLocalDate()), eq(AGORA.toLocalTime()), any(Pageable.class)))
                .thenReturn(List.of(visita));
        when(usuarios.findById(7)).thenReturn(Optional.of(solicitante()));

        assertEquals(1, service.cancelarPendentesVencidas());

        assertEquals("Cancelada", visita.getStatusReserva());
    }

    @Test
    void duasExecucoesNaoRepetemCancelamentoAuditoriaOuNotificacao() {
        Reserva reserva = reserva(14, AGORA.minusHours(1), "Pendente");
        when(reservas.findPendentesVencidasForUpdate(
                eq(AGORA.toLocalDate()), eq(AGORA.toLocalTime()), any(Pageable.class)))
                .thenReturn(List.of(reserva), List.of());
        when(usuarios.findById(7)).thenReturn(Optional.of(solicitante()));

        assertEquals(1, service.cancelarPendentesVencidas());
        assertEquals(0, service.cancelarPendentesVencidas());

        verify(reservas).save(reserva);
        verify(cancelamentos).save(any(CancelamentoReserva.class));
        verify(auditoria).save(any(LogAuditoria.class));
        verify(notificacoes).enviar(any(), any(), any(), any());
    }

    @Test
    void cancelaDuzentosEProcessaAReservaRestanteNaExecucaoSeguinte() {
        List<Reserva> primeiraLote = IntStream.range(0, 200)
                .mapToObj(i -> reserva(100 + i, AGORA.minusDays(9 + i), "Pendente"))
                .toList();
        Reserva restante = reserva(500, AGORA.minusDays(8), "Pendente");
        when(reservas.findPendentesVencidasForUpdate(
                eq(AGORA.toLocalDate()), eq(AGORA.toLocalTime()), any(Pageable.class)))
                .thenReturn(primeiraLote, List.of(restante));

        assertEquals(200, service.cancelarPendentesVencidas(AGORA));
        assertEquals(1, service.cancelarPendentesVencidas(AGORA));

        assertTrue(primeiraLote.stream().allMatch(r -> "Cancelada".equals(r.getStatusReserva())));
        assertEquals("Cancelada", restante.getStatusReserva());
        ArgumentCaptor<Pageable> pages = ArgumentCaptor.forClass(Pageable.class);
        verify(reservas, times(2)).findPendentesVencidasForUpdate(
                eq(AGORA.toLocalDate()), eq(AGORA.toLocalTime()), pages.capture());
        assertEquals(List.of(200, 200), pages.getAllValues().stream().map(Pageable::getPageSize).toList());
        verify(cancelamentos, times(201)).save(any(CancelamentoReserva.class));
        verify(auditoria, times(201)).save(any(LogAuditoria.class));
    }

    @Test
    void propriedadeDoLoteAceitaValorValidoEUsaPadraoParaValorInvalidoOuMenorQueUm() {
        when(reservas.findPendentesVencidasForUpdate(
                eq(AGORA.toLocalDate()), eq(AGORA.toLocalTime()), any(Pageable.class)))
                .thenReturn(List.of());
        service("17").cancelarPendentesVencidas(AGORA);
        service("invalid").cancelarPendentesVencidas(AGORA);
        service("0").cancelarPendentesVencidas(AGORA);

        ArgumentCaptor<Pageable> pages = ArgumentCaptor.forClass(Pageable.class);
        verify(reservas, times(3)).findPendentesVencidasForUpdate(
                eq(AGORA.toLocalDate()), eq(AGORA.toLocalTime()), pages.capture());
        assertEquals(List.of(17, 200, 200), pages.getAllValues().stream().map(Pageable::getPageSize).toList());
    }

    @Test
    void naoNotificaReservasComInicioHaMaisDeSeteDiasMasAuditaCancelamento() {
        LocalDateTime inicioAntigo = AGORA.minusDays(8);
        Reserva reserva = reserva(15, inicioAntigo, "Pendente");
        when(reservas.findPendentesVencidasForUpdate(
                eq(AGORA.toLocalDate()), eq(AGORA.toLocalTime()), any(Pageable.class)))
                .thenReturn(List.of(reserva));

        assertEquals(1, service.cancelarPendentesVencidas());

        assertEquals("Cancelada", reserva.getStatusReserva());
        verify(cancelamentos).save(any(CancelamentoReserva.class));
        verify(auditoria).save(any(LogAuditoria.class));
        verify(notificacoes, never()).enviar(any(), any(), any(), any());
    }

    @Test
    void notificaReservaIniciadaExatamenteHaSeteDias() {
        LocalDateTime inicio = AGORA.minusDays(7);
        Reserva reserva = reserva(16, inicio, "Pendente");
        when(reservas.findPendentesVencidasForUpdate(
                eq(AGORA.toLocalDate()), eq(AGORA.toLocalTime()), any(Pageable.class)))
                .thenReturn(List.of(reserva));
        when(usuarios.findById(7)).thenReturn(Optional.of(solicitante()));

        assertEquals(1, service.cancelarPendentesVencidas());

        verify(notificacoes).enviar(any(), any(), any(), any());
    }

    private Reserva reserva(Integer id, LocalDateTime inicio, String status) {
        Reserva reserva = new Reserva();
        reserva.setIdReserva(id);
        reserva.setIdSolicitante(7);
        reserva.setIdEspaco(2);
        reserva.setTituloEvento("Reserva fictícia");
        reserva.setDataReserva(inicio.toLocalDate());
        reserva.setHorarioInicio(inicio.toLocalTime());
        reserva.setHorarioFim(inicio.toLocalTime().plusHours(1));
        reserva.setStatusReserva(status);
        return reserva;
    }

    private Usuario solicitante() {
        Usuario solicitante = new Usuario();
        solicitante.setIdUsuario(7);
        solicitante.setEmail("solicitante@example.invalid");
        solicitante.setNomeCompleto("Solicitante de teste");
        solicitante.setAtivo(true);
        return solicitante;
    }

    private ReservaExpiracaoService service(String lote) {
        Clock clock = Clock.fixed(AGORA.atZone(ZONA).toInstant(), ZONA);
        return new ReservaExpiracaoService(reservas, cancelamentos, auditoria, usuarios, notificacoes, clock, lote);
    }
}
