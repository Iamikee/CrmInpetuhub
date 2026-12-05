package com.inpetu.connect.service;

import com.inpetu.connect.model.CancelamentoReserva;
import com.inpetu.connect.model.LogAuditoria;
import com.inpetu.connect.model.Reserva;
import com.inpetu.connect.model.Usuario;
import com.inpetu.connect.repository.CancelamentoReservaRepository;
import com.inpetu.connect.repository.LogAuditoriaRepository;
import com.inpetu.connect.repository.ReservaRepository;
import com.inpetu.connect.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

@Service
public class ReservaExpiracaoService {
    static final String MOTIVO = "Cancelada automaticamente: sem aprovação até o horário agendado";
    static final int LOTE_PADRAO = 200;
    private static final ZoneId ZONA_INPETU = ZoneId.of("America/Sao_Paulo");
    private static final Logger logger = LoggerFactory.getLogger(ReservaExpiracaoService.class);
    private final ReservaRepository reservas;
    private final CancelamentoReservaRepository cancelamentos;
    private final LogAuditoriaRepository auditoria;
    private final UsuarioRepository usuarios;
    private final NotificacaoService notificacoes;
    private final Clock clock;
    private final int lote;

    @Autowired
    public ReservaExpiracaoService(ReservaRepository reservas, CancelamentoReservaRepository cancelamentos,
            LogAuditoriaRepository auditoria, UsuarioRepository usuarios, NotificacaoService notificacoes,
            Clock clock, @Value("${reservas.expiracao.lote:200}") String loteConfigurado) {
        this.reservas = reservas;
        this.cancelamentos = cancelamentos;
        this.auditoria = auditoria;
        this.usuarios = usuarios;
        this.notificacoes = notificacoes;
        this.clock = clock;
        this.lote = parseLote(loteConfigurado);
    }

    public ReservaExpiracaoService(ReservaRepository reservas, CancelamentoReservaRepository cancelamentos,
            LogAuditoriaRepository auditoria, UsuarioRepository usuarios, NotificacaoService notificacoes,
            Clock clock) {
        this(reservas, cancelamentos, auditoria, usuarios, notificacoes, clock, String.valueOf(LOTE_PADRAO));
    }

    @Transactional
    public int cancelarPendentesVencidas() {
        return cancelarPendentesVencidas(LocalDateTime.now(clock.withZone(ZONA_INPETU)));
    }

    @Transactional
    public int cancelarPendentesVencidas(LocalDateTime agora) {
        List<Reserva> vencidas = reservas.findPendentesVencidasForUpdate(agora.toLocalDate(), agora.toLocalTime(),
                PageRequest.of(0, lote));
        int canceladas = 0;
        for (Reserva reserva : vencidas) {
            LocalDateTime inicioAgendado = LocalDateTime.of(reserva.getDataReserva(), reserva.getHorarioInicio());
            if (!"Pendente".equals(reserva.getStatusReserva()) || inicioAgendado.isAfter(agora)) continue;
            cancelar(reserva, agora, inicioAgendado);
            canceladas++;
        }
        return canceladas;
    }

    public boolean pendenteVencida(Reserva reserva) {
        if (!"Pendente".equals(reserva.getStatusReserva())) return false;
        LocalDateTime inicioAgendado = LocalDateTime.of(reserva.getDataReserva(), reserva.getHorarioInicio());
        return !inicioAgendado.isAfter(LocalDateTime.now(clock.withZone(ZONA_INPETU)));
    }

    private static int parseLote(String valor) {
        try {
            int configurado = Integer.parseInt(valor);
            if (configurado > 0) return configurado;
        } catch (NumberFormatException ignored) {
            // Invalid configuration uses the documented default.
        }
        logger.warn("Propriedade reservas.expiracao.lote invalida; usando padrao {}.", LOTE_PADRAO);
        return LOTE_PADRAO;
    }

    private void cancelar(Reserva reserva, LocalDateTime agora, LocalDateTime inicioAgendado) {
        reserva.setStatusReserva("Cancelada");
        reserva.setMotivoCancelamento(MOTIVO);
        reservas.save(reserva);

        CancelamentoReserva cancelamento = new CancelamentoReserva();
        cancelamento.setIdReserva(reserva.getIdReserva());
        cancelamento.setMotivoCancelamento(MOTIVO);
        cancelamento.setDataCancelamento(agora);
        cancelamentos.save(cancelamento);

        LogAuditoria log = new LogAuditoria();
        log.setTabelaAfetada("reserva");
        log.setIdRegistroAfetado(reserva.getIdReserva());
        log.setAcao("CANCELAMENTO");
        log.setDetalhesAlteracao("Responsável: sistema. " + MOTIVO);
        log.setDataHora(agora);
        auditoria.save(log);

        if (!inicioAgendado.isBefore(agora.minusDays(7))) {
            usuarios.findById(reserva.getIdSolicitante()).ifPresentOrElse(
                    solicitante -> notificacoes.enviar(List.of(solicitante), "RESERVA_CANCELADA",
                            "Reserva cancelada automaticamente",
                            "Sua reserva \"" + reserva.getTituloEvento() + "\" para "
                                    + reserva.getDataReserva() + ", das " + reserva.getHorarioInicio()
                                    + " às " + reserva.getHorarioFim()
                                    + " foi cancelada automaticamente. Motivo: " + MOTIVO),
                    () -> logger.warn("Reserva expirada sem notificação: solicitante não encontrado."));
        }
    }
}
