package com.inpetu.connect.service;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "reservas.expiracao.enabled", havingValue = "true", matchIfMissing = true)
public class ReservaExpiracaoScheduler {
    private final ReservaExpiracaoService expiracao;

    public ReservaExpiracaoScheduler(ReservaExpiracaoService expiracao) {
        this.expiracao = expiracao;
    }

    @Scheduled(fixedDelayString = "${reservas.expiracao.intervalo-ms:300000}")
    public void expirarPendentesVencidas() {
        expiracao.cancelarPendentesVencidas();
    }
}
