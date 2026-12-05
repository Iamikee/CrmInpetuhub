package com.inpetu.connect;

import com.inpetu.connect.model.Espaco;
import com.inpetu.connect.repository.UsuarioRepository;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.context.annotation.Bean;
import java.time.Clock;
import java.time.ZoneId;

@SpringBootApplication
@EnableScheduling
@EntityScan(basePackageClasses = Espaco.class)
@EnableJpaRepositories(basePackageClasses = UsuarioRepository.class)
public class InpetuConnectApplication {
    @Bean
    public Clock reservaClock() {
        return Clock.system(ZoneId.of("America/Sao_Paulo"));
    }

    public static void main(String[] args) {
        SpringApplication.run(InpetuConnectApplication.class, args);
    }
}
