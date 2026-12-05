package com.inpetu.connect.repository;

import com.inpetu.connect.model.CancelamentoReserva;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;

public interface CancelamentoReservaRepository extends JpaRepository<CancelamentoReserva, Integer> {
    List<CancelamentoReserva> findByIdReservaIn(Collection<Integer> idReservas);
}
