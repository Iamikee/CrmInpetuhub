package com.inpetu.connect.repository;

import com.inpetu.connect.model.Reserva;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.data.domain.PageRequest;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@DataJpaTest(properties = "spring.sql.init.mode=never")
class ReservaExpiracaoRepositoryTest {
    @Autowired ReservaRepository reservas;
    @Autowired TestEntityManager entityManager;

    @Test
    void selecionaSomentePendentesComInicioAnteriorOuIgualAoLimite() {
        LocalDate data = LocalDate.of(2026, 12, 5);
        LocalTime limite = LocalTime.of(9, 0);
        Reserva anterior = salvar(data, LocalTime.of(8, 59), "Pendente");
        Reserva exata = salvar(data, limite, "Pendente");
        salvar(data, LocalTime.of(9, 1), "Pendente");
        salvar(data, LocalTime.of(8, 0), "Confirmada");
        salvar(data, LocalTime.of(8, 0), "Cancelada");
        salvar(data, LocalTime.of(8, 0), "Concluída");
        entityManager.flush();
        entityManager.clear();

        List<Integer> ids = reservas.findPendentesVencidasForUpdate(data, limite, PageRequest.of(0, 200)).stream()
                .map(Reserva::getIdReserva)
                .toList();

        assertEquals(2, ids.size());
        assertTrue(ids.contains(anterior.getIdReserva()));
        assertTrue(ids.contains(exata.getIdReserva()));
    }

    @Test
    void processaAsDuzentasMaisAntigasEDeixaAReservaSeguinteParaOutroLote() {
        LocalDateTime agora = LocalDateTime.of(2026, 12, 5, 9, 0);
        for (int diasAtras = 201; diasAtras >= 1; diasAtras--) {
            salvar(agora.minusDays(diasAtras).toLocalDate(), LocalTime.of(8, 0), "Pendente");
        }
        entityManager.flush();
        entityManager.clear();

        List<Reserva> primeiraLote = reservas.findPendentesVencidasForUpdate(
                agora.toLocalDate(), agora.toLocalTime(), PageRequest.of(0, 200));

        assertEquals(200, primeiraLote.size());
        assertEquals(agora.toLocalDate().minusDays(201), primeiraLote.get(0).getDataReserva());
        assertEquals(agora.toLocalDate().minusDays(2), primeiraLote.get(199).getDataReserva());
        primeiraLote.forEach(reserva -> reserva.setStatusReserva("Cancelada"));
        reservas.saveAll(primeiraLote);
        entityManager.flush();
        entityManager.clear();

        List<Reserva> segundaLote = reservas.findPendentesVencidasForUpdate(
                agora.toLocalDate(), agora.toLocalTime(), PageRequest.of(0, 200));

        assertEquals(1, segundaLote.size());
        assertEquals(agora.toLocalDate().minusDays(1), segundaLote.get(0).getDataReserva());
    }

    private Reserva salvar(LocalDate data, LocalTime inicio, String status) {
        Reserva reserva = new Reserva();
        reserva.setTituloEvento("Reserva fictícia");
        reserva.setDataReserva(data);
        reserva.setHorarioInicio(inicio);
        reserva.setHorarioFim(inicio.plusHours(1));
        reserva.setIdEspaco(2);
        reserva.setIdSolicitante(7);
        reserva.setDataSolicitacao(LocalDateTime.of(data.minusDays(1), LocalTime.NOON));
        reserva.setStatusReserva(status);
        return entityManager.persist(reserva);
    }
}
