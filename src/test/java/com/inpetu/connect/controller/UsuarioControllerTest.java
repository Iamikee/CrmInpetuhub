package com.inpetu.connect.controller;

import com.inpetu.connect.dto.MotivoExclusaoCadastroRequest;
import com.inpetu.connect.dto.CadastroAdministrativoRequest;
import com.inpetu.connect.dto.CadastroEdicaoRequest;
import com.inpetu.connect.dto.UsuarioResumo;
import com.inpetu.connect.model.LogAuditoria;
import com.inpetu.connect.model.Organizacao;
import com.inpetu.connect.model.UsuarioFoto;
import com.inpetu.connect.model.Usuario;
import com.inpetu.connect.repository.UsuarioFotoRepository;
import com.inpetu.connect.security.JwtService;
import com.inpetu.connect.repository.LogAuditoriaRepository;
import com.inpetu.connect.repository.OrganizacaoRepository;
import com.inpetu.connect.repository.UsuarioRepository;
import com.inpetu.connect.repository.DuvidaAtendimentoRepository;
import com.inpetu.connect.service.EmailSender;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Objects;
import java.util.Optional;
import java.time.LocalDateTime;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UsuarioControllerTest {
    @Mock UsuarioRepository usuarios;
    @Mock LogAuditoriaRepository auditoria;
    @Mock OrganizacaoRepository organizacoes;
    @Mock DuvidaAtendimentoRepository duvidas;
    @Mock PasswordEncoder passwordEncoder;
    @Mock UsuarioFotoRepository fotos;
    @Mock JwtService jwt;
    @Mock UserDetailsService userDetailsService;
    @Mock EmailSender emailSender;
    @Mock Authentication authentication;
    @InjectMocks UsuarioController controller;

    @Test
    void codigoPromocaoUsadoUmaVezERejeitadoNaSegundaTentativa() {
        Usuario desenvolvedor = new Usuario();
        desenvolvedor.setIdUsuario(1);
        desenvolvedor.setEmail("dev@example.org");
        desenvolvedor.setIdPerfil(5);
        Usuario alvo = new Usuario();
        alvo.setIdUsuario(9);
        alvo.setEmail("alvo@example.org");
        alvo.setIdPerfil(4);
        alvo.setCodigoPromocaoHash(hashUnchecked("123456"));
        alvo.setCodigoPromocaoExpiraEm(LocalDateTime.now().plusMinutes(5));
        when(authentication.getName()).thenReturn("dev@example.org");
        when(usuarios.findByEmailIgnoreCase("dev@example.org")).thenReturn(Optional.of(desenvolvedor));
        when(usuarios.findById(9)).thenReturn(Optional.of(alvo));
        when(usuarios.save(alvo)).thenReturn(alvo);

        UsuarioResumo promovido = controller.confirmarPromocaoDesenvolvedor(
            9, java.util.Map.of("codigo", "123456"), authentication);

        assertEquals(5, promovido.idPerfil());
        assertEquals(5, alvo.getIdPerfil());
        assertNull(alvo.getCodigoPromocaoHash());

        ResponseStatusException reuse = assertThrows(ResponseStatusException.class,
            () -> controller.confirmarPromocaoDesenvolvedor(
                9, java.util.Map.of("codigo", "123456"), authentication));
        assertEquals(HttpStatus.BAD_REQUEST, reuse.getStatusCode());
    }

    @Test
    void desenvolvedorSemCodigoNaoPromove() {
        Usuario desenvolvedor = new Usuario();
        desenvolvedor.setIdUsuario(1);
        desenvolvedor.setEmail("dev@example.org");
        desenvolvedor.setIdPerfil(5);
        Usuario alvo = new Usuario();
        alvo.setIdUsuario(9);
        alvo.setIdPerfil(4);
        when(authentication.getName()).thenReturn("dev@example.org");
        when(usuarios.findByEmailIgnoreCase("dev@example.org")).thenReturn(Optional.of(desenvolvedor));
        when(usuarios.findById(9)).thenReturn(Optional.of(alvo));

        ResponseStatusException invalid = assertThrows(ResponseStatusException.class,
            () -> controller.confirmarPromocaoDesenvolvedor(9, java.util.Map.of(), authentication));

        assertEquals(HttpStatus.BAD_REQUEST, invalid.getStatusCode());
        verify(usuarios, never()).save(any());
        assertEquals(4, alvo.getIdPerfil());
    }

    @Test
    void codigoErradoRecusadoComUmQuatroCincoSeis() {
        Usuario desenvolvedor = new Usuario();
        desenvolvedor.setIdUsuario(1);
        desenvolvedor.setEmail("dev@example.org");
        desenvolvedor.setIdPerfil(5);
        Usuario alvo = new Usuario();
        alvo.setIdUsuario(9);
        alvo.setIdPerfil(4);
        alvo.setCodigoPromocaoHash(hashUnchecked("123456"));
        alvo.setCodigoPromocaoExpiraEm(LocalDateTime.now().plusMinutes(5));
        when(authentication.getName()).thenReturn("dev@example.org");
        when(usuarios.findByEmailIgnoreCase("dev@example.org")).thenReturn(Optional.of(desenvolvedor));
        when(usuarios.findById(9)).thenReturn(Optional.of(alvo));

        ResponseStatusException invalid = assertThrows(ResponseStatusException.class,
            () -> controller.confirmarPromocaoDesenvolvedor(
                9, java.util.Map.of("codigo", "1456"), authentication));

        assertEquals(HttpStatus.BAD_REQUEST, invalid.getStatusCode());
        verify(usuarios, never()).save(any());
        assertEquals(4, alvo.getIdPerfil());
    }

    @Test
    void codigoExpiradoERejeitado() {
        Usuario desenvolvedor = new Usuario();
        desenvolvedor.setIdUsuario(1);
        desenvolvedor.setEmail("dev@example.org");
        desenvolvedor.setIdPerfil(5);
        Usuario alvo = new Usuario();
        alvo.setIdUsuario(9);
        alvo.setIdPerfil(4);
        alvo.setCodigoPromocaoHash(hashUnchecked("123456"));
        alvo.setCodigoPromocaoExpiraEm(LocalDateTime.now().minusMinutes(1));
        when(authentication.getName()).thenReturn("dev@example.org");
        when(usuarios.findByEmailIgnoreCase("dev@example.org")).thenReturn(Optional.of(desenvolvedor));
        when(usuarios.findById(9)).thenReturn(Optional.of(alvo));

        ResponseStatusException expired = assertThrows(ResponseStatusException.class,
            () -> controller.confirmarPromocaoDesenvolvedor(
                9, java.util.Map.of("codigo", "123456"), authentication));

        assertEquals(HttpStatus.BAD_REQUEST, expired.getStatusCode());
        assertEquals(4, alvo.getIdPerfil());
        verify(usuarios, never()).save(any());
    }

    @Test
    void responsavelAusenteRecebe403ENaoSalvaPromocao() {
        Usuario desenvolvedor = new Usuario();
        desenvolvedor.setIdUsuario(1);
        desenvolvedor.setEmail("dev@example.org");
        desenvolvedor.setIdPerfil(5);
        Usuario alvo = new Usuario();
        alvo.setIdUsuario(9);
        alvo.setIdPerfil(4);
        alvo.setCodigoPromocaoHash(hashUnchecked("123456"));
        alvo.setCodigoPromocaoExpiraEm(LocalDateTime.now().plusMinutes(5));
        when(authentication.getName()).thenReturn("dev@example.org");
        when(usuarios.findByEmailIgnoreCase("dev@example.org"))
                .thenReturn(Optional.of(desenvolvedor), Optional.empty());
        when(usuarios.findById(9)).thenReturn(Optional.of(alvo));

        ResponseStatusException forbidden = assertThrows(ResponseStatusException.class,
            () -> controller.confirmarPromocaoDesenvolvedor(
                9, java.util.Map.of("codigo", "123456"), authentication));

        assertEquals(HttpStatus.FORBIDDEN, forbidden.getStatusCode());
        assertEquals("Responsável pela ação não identificado.", forbidden.getReason());
        verify(usuarios, never()).save(any());
        verify(auditoria, never()).save(any());
        assertEquals(4, alvo.getIdPerfil());
    }

    @Test
    void coordenadorPerfil1Recebe403NaPromocao() {
        Usuario coordenador = new Usuario();
        coordenador.setIdUsuario(1);
        coordenador.setEmail("coord@example.org");
        coordenador.setIdPerfil(1);
        when(authentication.getName()).thenReturn("coord@example.org");
        when(usuarios.findByEmailIgnoreCase("coord@example.org")).thenReturn(Optional.of(coordenador));

        ResponseStatusException forbidden = assertThrows(ResponseStatusException.class,
            () -> controller.solicitarPromocaoDesenvolvedor(9, authentication));

        assertEquals(HttpStatus.FORBIDDEN, forbidden.getStatusCode());
        verify(usuarios, never()).findById(any());
        verifyNoInteractions(emailSender);
    }

    @Test
    void codigoPromocaoVaiParaChamadorEIdentificaAlvo() {
        Usuario desenvolvedor = new Usuario();
        desenvolvedor.setIdUsuario(1);
        desenvolvedor.setEmail("dev@example.org");
        desenvolvedor.setNomeCompleto("Dev Exemplo");
        desenvolvedor.setIdPerfil(5);
        Usuario alvo = new Usuario();
        alvo.setIdUsuario(9);
        alvo.setEmail("alvo@example.org");
        alvo.setNomeCompleto("Joana Silva");
        alvo.setIdPerfil(3);
        when(authentication.getName()).thenReturn("dev@example.org");
        when(usuarios.findByEmailIgnoreCase("dev@example.org")).thenReturn(Optional.of(desenvolvedor));
        when(usuarios.findById(9)).thenReturn(Optional.of(alvo));
        when(usuarios.save(alvo)).thenReturn(alvo);

        controller.solicitarPromocaoDesenvolvedor(9, authentication);

        ArgumentCaptor<String> code = ArgumentCaptor.forClass(String.class);
        verify(emailSender).sendProfilePromotionCode(
                org.mockito.ArgumentMatchers.eq("dev@example.org"),
                org.mockito.ArgumentMatchers.eq("Dev Exemplo"),
                code.capture(),
                org.mockito.ArgumentMatchers.eq(10),
                org.mockito.ArgumentMatchers.eq("Joana Silva"));
        assertTrue(code.getValue().matches("\\d{6}"));
        verifyNoMoreInteractions(emailSender);
        assertNotNull(alvo.getCodigoPromocaoHash());
        assertTrue(alvo.getCodigoPromocaoExpiraEm().isAfter(LocalDateTime.now()));
        assertEquals(0, alvo.getTentativasPromocao());
    }

    @Test
    void coordenadorNaoPodeDefinirPerfil5PorAlteracaoGenerica() {
        Usuario alvo = new Usuario();
        alvo.setIdUsuario(9);
        alvo.setEmail("alvo@example.org");
        alvo.setIdPerfil(4);

        ResponseStatusException invalidProfile = assertThrows(ResponseStatusException.class,
            () -> controller.alterarPerfil(9, java.util.Map.of("idPerfil", 5), authentication));

        assertEquals(HttpStatus.BAD_REQUEST, invalidProfile.getStatusCode());
        verify(usuarios, never()).save(any());
        assertEquals(4, alvo.getIdPerfil());
    }

    private static String hashUnchecked(String code) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return java.util.HexFormat.of().formatHex(
                digest.digest(code.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @Test
    void excluiCadastroPublicoComMotivoERegistraAuditoria() {
        Usuario solicitante = new Usuario();
        solicitante.setIdUsuario(9);
        solicitante.setIdPerfil(4);
        solicitante.setAtivo(true);
        Usuario coordenador = new Usuario();
        coordenador.setIdUsuario(1);
        when(usuarios.findById(9)).thenReturn(Optional.of(solicitante));
        when(authentication.getName()).thenReturn("coord@example.org");
        when(usuarios.findByEmailIgnoreCase("coord@example.org")).thenReturn(Optional.of(coordenador));
        when(usuarios.save(solicitante)).thenReturn(solicitante);

        var result = controller.excluirCadastro(9,
            new MotivoExclusaoCadastroRequest("  Cadastro duplicado  "), authentication);

        assertFalse(result.ativo());
        assertFalse(solicitante.getAtivo());
        ArgumentCaptor<LogAuditoria> log = ArgumentCaptor.forClass(LogAuditoria.class);
        verify(auditoria).save(log.capture());
        assertEquals("EXCLUSAO_CADASTRO", log.getValue().getAcao());
        assertEquals("Cadastro duplicado", log.getValue().getDetalhesAlteracao());
        assertEquals(9, log.getValue().getIdRegistroAfetado());
        assertEquals(1, log.getValue().getIdUsuarioResponsavel());
    }

    @Test
    void naoPermiteExcluirContaInternaComoCadastroPublico() {
        Usuario staff = new Usuario();
        staff.setIdPerfil(3);
        staff.setAtivo(true);
        when(usuarios.findById(9)).thenReturn(Optional.of(staff));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
            () -> controller.excluirCadastro(9,
                new MotivoExclusaoCadastroRequest("Solicitação inválida"), authentication));

        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        verify(usuarios, never()).save(any());
        verifyNoInteractions(auditoria);
    }

    @Test
    void naoPermiteInativarPropriaConta() {
        Usuario coordenador = new Usuario();
        coordenador.setIdUsuario(1);
        coordenador.setEmail("coord@example.org");
        coordenador.setIdPerfil(1);
        coordenador.setAtivo(true);
        when(authentication.getName()).thenReturn("coord@example.org");
        when(usuarios.findByEmailIgnoreCase("coord@example.org")).thenReturn(Optional.of(coordenador));
        when(usuarios.findById(1)).thenReturn(Optional.of(coordenador));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
            () -> controller.status(1, java.util.Map.of("ativo", false), authentication));

        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        assertEquals("Você não pode inativar sua própria conta.", error.getReason());
        verify(usuarios, never()).save(any());
        verifyNoInteractions(auditoria);
    }

    @Test
    void coordenadorNaoPodeInativarContaDeDesenvolvedor() {
        Usuario coordenador = new Usuario();
        coordenador.setIdUsuario(1);
        coordenador.setEmail("coord@example.org");
        coordenador.setIdPerfil(1);
        Usuario desenvolvedor = new Usuario();
        desenvolvedor.setIdUsuario(5);
        desenvolvedor.setIdPerfil(5);
        desenvolvedor.setAtivo(true);
        when(authentication.getName()).thenReturn("coord@example.org");
        when(usuarios.findByEmailIgnoreCase("coord@example.org")).thenReturn(Optional.of(coordenador));
        when(usuarios.findById(5)).thenReturn(Optional.of(desenvolvedor));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
            () -> controller.status(5, java.util.Map.of("ativo", false), authentication));

        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        assertEquals("Somente um Desenvolvedor / Admin pode inativar uma conta de Desenvolvedor / Admin.",
                error.getReason());
        verify(usuarios, never()).save(any());
        verifyNoInteractions(auditoria);
    }

    @Test
    void inativarContaDaEquipeInvalidaSessoesERegistraAuditoria() {
        Usuario coordenador = new Usuario();
        coordenador.setIdUsuario(1);
        coordenador.setEmail("coord@example.org");
        coordenador.setIdPerfil(1);
        Usuario staff = new Usuario();
        staff.setIdUsuario(3);
        staff.setIdPerfil(3);
        staff.setAtivo(true);
        staff.setVersaoToken(2);
        when(authentication.getName()).thenReturn("coord@example.org");
        when(usuarios.findByEmailIgnoreCase("coord@example.org")).thenReturn(Optional.of(coordenador));
        when(usuarios.findById(3)).thenReturn(Optional.of(staff));
        when(usuarios.save(staff)).thenReturn(staff);

        UsuarioResumo result = controller.status(3, java.util.Map.of("ativo", false), authentication);

        assertFalse(result.ativo());
        assertFalse(staff.getAtivo());
        assertEquals(3, staff.getVersaoToken());
        ArgumentCaptor<LogAuditoria> log = ArgumentCaptor.forClass(LogAuditoria.class);
        verify(auditoria).save(log.capture());
        assertEquals("ALTERACAO_STATUS", log.getValue().getAcao());
    }

    @Test
    void naoPermiteCoordenadorAlterarProprioPerfil() {
        Usuario coordenador = new Usuario();
        coordenador.setIdUsuario(1);
        coordenador.setEmail("coord@example.org");
        coordenador.setIdPerfil(1);
        when(usuarios.findById(1)).thenReturn(Optional.of(coordenador));
        when(authentication.getName()).thenReturn("coord@example.org");

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
            () -> controller.alterarPerfil(1, java.util.Map.of("idPerfil", 2), authentication));

        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        assertEquals(1, coordenador.getIdPerfil());
        verify(usuarios, never()).save(any());
        verifyNoInteractions(auditoria);
    }

    @Test
    void coordenadorPodePromoverSolicitanteEInvalidaSessoesAnteriores() {
        Usuario solicitante = new Usuario();
        solicitante.setIdUsuario(9);
        solicitante.setEmail("solicitante@example.org");
        solicitante.setIdPerfil(4);
        solicitante.setVersaoToken(2);
        Usuario coordenador = new Usuario();
        coordenador.setIdUsuario(1);
        when(usuarios.findById(9)).thenReturn(Optional.of(solicitante));
        when(usuarios.save(solicitante)).thenReturn(solicitante);
        when(authentication.getName()).thenReturn("coord@example.org");
        when(usuarios.findByEmailIgnoreCase("coord@example.org")).thenReturn(Optional.of(coordenador));

        UsuarioResumo result = controller.alterarPerfil(9, java.util.Map.of("idPerfil", 3), authentication);

        assertEquals(3, result.idPerfil());
        assertEquals(3, solicitante.getIdPerfil());
        assertEquals(3, solicitante.getVersaoToken());
        ArgumentCaptor<LogAuditoria> log = ArgumentCaptor.forClass(LogAuditoria.class);
        verify(auditoria).save(log.capture());
        assertEquals("ALTERACAO_PERFIL", log.getValue().getAcao());
        assertEquals("Perfil alterado de Solicitante para Staff/Atendente. Sessões anteriores invalidadas.",
                log.getValue().getDetalhesAlteracao());
    }

    @Test
    void criaCadastroDeSolicitanteParaEquipeERegistraAuditoria() {
        Organizacao organizacao = new Organizacao();
        organizacao.setIdOrganizacao(12);
        organizacao.setNomeOrganizacao("InPETU Labs");
        Usuario staff = new Usuario();
        staff.setIdUsuario(3);
        when(usuarios.findByEmailIgnoreCase("novo@exemplo.org")).thenReturn(Optional.empty());
        when(organizacoes.findByNomeOrganizacaoIgnoreCase("InPETU Labs")).thenReturn(Optional.of(organizacao));
        when(usuarios.save(any(Usuario.class))).thenAnswer(invocation -> {
            Usuario usuario = invocation.getArgument(0);
            usuario.setIdUsuario(27);
            return usuario;
        });
        when(authentication.getName()).thenReturn("staff@example.org");
        when(usuarios.findByEmailIgnoreCase("staff@example.org")).thenReturn(Optional.of(staff));
        when(passwordEncoder.encode("SenhaSegura123!")).thenReturn("bcrypt-hash");

        UsuarioResumo result = controller.criarCadastro(
            new CadastroAdministrativoRequest("  Joana Silva ", " NOVO@EXEMPLO.ORG ", "(48) 99999-1111", "InPETU Labs", "Coordenadora", "SenhaSegura123!"),
            authentication);

        assertEquals(27, result.idUsuario());
        assertEquals("novo@exemplo.org", result.email());
        assertEquals(4, result.idPerfil());
        assertEquals(12, result.idOrganizacao());
        assertNull(result.idPersona());
        ArgumentCaptor<Usuario> saved = ArgumentCaptor.forClass(Usuario.class);
        verify(usuarios).save(saved.capture());
        assertEquals("Joana Silva", saved.getValue().getNomeCompleto());
        assertEquals("bcrypt-hash", saved.getValue().getSenhaHash());
        assertTrue(saved.getValue().getSenhaTemporaria());
        ArgumentCaptor<LogAuditoria> log = ArgumentCaptor.forClass(LogAuditoria.class);
        verify(auditoria).save(log.capture());
        assertEquals("CADASTRO_CRIADO", log.getValue().getAcao());
        assertEquals(27, log.getValue().getIdRegistroAfetado());
    }

    @Test
    void naoCriaCadastroComEmailJaUsado() {
        when(usuarios.findByEmailIgnoreCase("usado@exemplo.org")).thenReturn(Optional.of(new Usuario()));

        ResponseStatusException error = assertThrows(ResponseStatusException.class, () ->
            controller.criarCadastro(new CadastroAdministrativoRequest("Joana Silva", "usado@exemplo.org", null, "Org", "Gestora", "SenhaSegura123!"), authentication));

        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        verify(organizacoes, never()).save(any());
        verify(usuarios, never()).save(any());
        verifyNoInteractions(auditoria);
    }

    @Test
    void editaCadastroEAtualizaOrganizacaoCompartilhadaEEmailHistorico() {
        Usuario solicitante = new Usuario();
        solicitante.setIdUsuario(9);
        solicitante.setIdPerfil(4);
        solicitante.setIdOrganizacao(12);
        solicitante.setNomeCompleto("Joana Silva");
        solicitante.setEmail("joana@exemplo.org");
        Organizacao organizacao = new Organizacao();
        organizacao.setIdOrganizacao(12);
        organizacao.setNomeOrganizacao("InPETU Labs");
        Usuario staff = new Usuario();
        staff.setIdUsuario(3);
        when(usuarios.findById(9)).thenReturn(Optional.of(solicitante));
        when(usuarios.findByEmailIgnoreCase("joana.nova@exemplo.org")).thenReturn(Optional.empty());
        when(organizacoes.findById(12)).thenReturn(Optional.of(organizacao));
        when(organizacoes.findByNomeOrganizacaoIgnoreCase("InPETU Hub")).thenReturn(Optional.empty());
        when(usuarios.save(solicitante)).thenReturn(solicitante);
        when(organizacoes.save(organizacao)).thenReturn(organizacao);
        when(authentication.getName()).thenReturn("staff@example.org");
        when(usuarios.findByEmailIgnoreCase("staff@example.org")).thenReturn(Optional.of(staff));

        UsuarioResumo result = controller.editarCadastro(9,
                new CadastroEdicaoRequest(" Joana Souza ", " JOANA.NOVA@EXEMPLO.ORG ",
                        " (48) 99999-1111 ", " InPETU Hub ", " Pesquisadora "),
                authentication);

        assertEquals("Joana Souza", result.nomeCompleto());
        assertEquals("joana.nova@exemplo.org", result.email());
        assertEquals("InPETU Hub", organizacao.getNomeOrganizacao());
        assertEquals("Pesquisadora", solicitante.getCargoVinculo());
        verify(duvidas).atualizarEmailContato("joana@exemplo.org", "joana.nova@exemplo.org");
        ArgumentCaptor<LogAuditoria> log = ArgumentCaptor.forClass(LogAuditoria.class);
        verify(auditoria).save(log.capture());
        assertEquals("ALTERACAO_CADASTRO", log.getValue().getAcao());
    }

    @Test
    void naoPermiteEditarCadastroComEmailDeOutraConta() {
        Usuario solicitante = new Usuario();
        solicitante.setIdUsuario(9);
        solicitante.setIdPerfil(4);
        solicitante.setIdOrganizacao(12);
        Usuario outraConta = new Usuario();
        outraConta.setIdUsuario(10);
        when(usuarios.findById(9)).thenReturn(Optional.of(solicitante));
        when(usuarios.findByEmailIgnoreCase("usado@exemplo.org")).thenReturn(Optional.of(outraConta));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> controller.editarCadastro(9,
                        new CadastroEdicaoRequest("Joana Souza", "usado@exemplo.org", null, "InPETU", "Pesquisadora"),
                        authentication));

        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        verify(organizacoes, never()).findById(any());
        verify(usuarios, never()).save(any());
        verifyNoInteractions(duvidas, auditoria);
    }

    @Test
    void atualizaSomentePerfilDoUsuarioAutenticadoERegistraAuditoria() {
        Usuario solicitante = new Usuario();
        solicitante.setIdUsuario(27);
        solicitante.setIdPerfil(4);
        solicitante.setEmail("joana@example.org");
        solicitante.setIdOrganizacao(12);
        Organizacao organizacao = new Organizacao();
        organizacao.setIdOrganizacao(12);
        organizacao.setNomeOrganizacao("InPETU");
        Organizacao novaOrganizacao = new Organizacao();
        novaOrganizacao.setIdOrganizacao(13);
        when(authentication.getName()).thenReturn("joana@example.org");
        when(usuarios.findByEmailIgnoreCase("joana@example.org")).thenReturn(Optional.of(solicitante));
        when(organizacoes.findById(12)).thenReturn(Optional.of(organizacao));
        when(organizacoes.findByNomeOrganizacaoIgnoreCase("InPETU Hub")).thenReturn(Optional.empty());
        when(organizacoes.save(any(Organizacao.class))).thenAnswer(invocation -> {
            Organizacao criada = invocation.getArgument(0);
            criada.setIdOrganizacao(13);
            return criada;
        });

        var result = controller.atualizarMeuPerfil(
                new com.inpetu.connect.dto.PerfilUsuarioRequest("Joana Silva", "(48) 99999-1234", "InPETU Hub", "Pesquisadora"),
                authentication);

        assertEquals("Joana Silva", solicitante.getNomeCompleto());
        assertEquals("Joana Silva", result.get("nomeCompleto"));
        assertEquals("InPETU", organizacao.getNomeOrganizacao());
        assertEquals(13, solicitante.getIdOrganizacao());
        ArgumentCaptor<Organizacao> organization = ArgumentCaptor.forClass(Organizacao.class);
        verify(organizacoes).save(organization.capture());
        assertEquals("InPETU Hub", organization.getValue().getNomeOrganizacao());
        assertEquals("Pendente de classificação", organization.getValue().getTipoOrganizacao());
        assertEquals("joana@example.org", result.get("email"));
        verify(usuarios, never()).findById(anyInt());
        ArgumentCaptor<LogAuditoria> log = ArgumentCaptor.forClass(LogAuditoria.class);
        verify(auditoria).save(log.capture());
        assertEquals("ALTERACAO_PERFIL_PROPRIO", log.getValue().getAcao());
        assertEquals(27, log.getValue().getIdRegistroAfetado());
    }

    @Test
    void alteraSenhaPropriaSemAuditarOValorDaSenha() {
        Usuario solicitante = new Usuario();
        solicitante.setIdUsuario(27);
        solicitante.setEmail("joana@example.org");
        solicitante.setSenhaHash("hash-antigo");
        when(authentication.getName()).thenReturn("joana@example.org");
        when(usuarios.findByEmailIgnoreCase("joana@example.org")).thenReturn(Optional.of(solicitante));
        when(passwordEncoder.matches("SenhaAtual123!", "hash-antigo")).thenReturn(true);
        when(passwordEncoder.matches("SenhaNova123!", "hash-antigo")).thenReturn(false);
        when(passwordEncoder.encode("SenhaNova123!")).thenReturn("hash-novo");
        UserDetails principal = User.withUsername("joana@example.org").password("hash-novo").roles("SOLICITANTE").build();
        when(userDetailsService.loadUserByUsername("joana@example.org")).thenReturn(principal);
        when(jwt.gerar(principal, 1)).thenReturn("fresh-token");
        when(jwt.expirationMs()).thenReturn(3_600_000L);

        controller.alterarMinhaSenha(
                new com.inpetu.connect.dto.AlterarSenhaRequest("SenhaAtual123!", "SenhaNova123!", "SenhaNova123!"),
                authentication, new MockHttpServletResponse());

        assertEquals("hash-novo", solicitante.getSenhaHash());
        assertEquals(1, solicitante.getVersaoToken());
        ArgumentCaptor<LogAuditoria> log = ArgumentCaptor.forClass(LogAuditoria.class);
        verify(auditoria).save(log.capture());
        assertEquals("ALTERACAO_SENHA", log.getValue().getAcao());
        assertFalse(log.getValue().getDetalhesAlteracao().contains("SenhaNova123!"));
    }

    @Test
    void rejeitaConfirmacaoDeSenhaDiferenteAntesDeSalvar() {
        Usuario solicitante = new Usuario();
        solicitante.setIdUsuario(27);
        solicitante.setEmail("joana@example.org");
        solicitante.setSenhaHash("hash-antigo");
        when(authentication.getName()).thenReturn("joana@example.org");
        when(usuarios.findByEmailIgnoreCase("joana@example.org")).thenReturn(Optional.of(solicitante));
        when(passwordEncoder.matches("SenhaAtual123!", "hash-antigo")).thenReturn(true);

        ResponseStatusException error = assertThrows(ResponseStatusException.class, () ->
                controller.alterarMinhaSenha(
                        new com.inpetu.connect.dto.AlterarSenhaRequest(
                                "SenhaAtual123!", "SenhaNova123!", "SenhaDiferente123!"),
                        authentication, new MockHttpServletResponse()));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        assertTrue(error.getReason().contains("confirmação"));
        verify(usuarios, never()).save(any());
        verifyNoInteractions(auditoria);
    }

    @ParameterizedTest
    @CsvSource({"1,2", "1,3", "1,4", "5,1", "5,2", "5,3", "5,4"})
    void redefineSenhaTemporariaParaPerfilDeMenorAutoridade(int perfilResponsavel, int perfilAlvo) {
        Usuario responsavel = new Usuario();
        responsavel.setIdUsuario(1);
        responsavel.setIdPerfil(perfilResponsavel);
        responsavel.setEmail("responsavel@example.org");
        Usuario alvo = new Usuario();
        alvo.setIdUsuario(27);
        alvo.setIdPerfil(perfilAlvo);
        prepararUsuariosRedefinicao(responsavel, alvo);
        when(auditoria.countRecentPasswordResets(eq(1), any())).thenReturn(0L);
        when(passwordEncoder.encode(anyString())).thenReturn("bcrypt-hash");

        var result = controller.redefinirSenha(27,
                new com.inpetu.connect.dto.RedefinirSenhaRequest(true, null), authentication);

        String temporaryPassword = result.get("senhaTemporaria");
        assertEquals(12, temporaryPassword.length());
        assertFalse(temporaryPassword.matches(".*[0OIl1].*"));
        assertTrue(Boolean.TRUE.equals(alvo.getSenhaTemporaria()));
        assertEquals("bcrypt-hash", alvo.getSenhaHash());
        assertEquals(1, alvo.getVersaoToken());
        ArgumentCaptor<LogAuditoria> log = ArgumentCaptor.forClass(LogAuditoria.class);
        verify(auditoria).save(log.capture());
        assertEquals("REDEFINICAO_SENHA", log.getValue().getAcao());
        assertFalse(log.getValue().getDetalhesAlteracao().contains(temporaryPassword));
    }

    @ParameterizedTest
    @CsvSource({"1,5", "2,1"})
    void bloqueiaRedefinicaoDeSenhaDePerfilComMaiorAutoridade(
            int perfilResponsavel, int perfilAlvo) {
        Usuario responsavel = new Usuario();
        responsavel.setIdUsuario(1);
        responsavel.setIdPerfil(perfilResponsavel);
        responsavel.setEmail("responsavel@example.org");
        Usuario alvo = new Usuario();
        alvo.setIdUsuario(27);
        alvo.setIdPerfil(perfilAlvo);
        prepararUsuariosRedefinicao(responsavel, alvo);

        ResponseStatusException error = assertThrows(ResponseStatusException.class, () ->
                controller.redefinirSenha(27,
                        new com.inpetu.connect.dto.RedefinirSenhaRequest(true, null), authentication));

        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        verify(passwordEncoder, never()).encode(anyString());
        verifyNoInteractions(auditoria);
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 2, 3, 4, 5})
    void bloqueiaRedefinicaoDeSenhaDaPropriaContaEmTodosOsPerfis(int perfil) {
        Usuario proprioUsuario = new Usuario();
        proprioUsuario.setIdUsuario(1);
        proprioUsuario.setIdPerfil(perfil);
        proprioUsuario.setEmail("responsavel@example.org");
        prepararUsuariosRedefinicao(proprioUsuario, proprioUsuario);

        ResponseStatusException error = assertThrows(ResponseStatusException.class, () ->
                controller.redefinirSenha(1,
                        new com.inpetu.connect.dto.RedefinirSenhaRequest(true, null), authentication));

        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        verify(passwordEncoder, never()).encode(anyString());
        verifyNoInteractions(auditoria);
    }

    private void prepararUsuariosRedefinicao(Usuario responsavel, Usuario alvo) {
        when(authentication.getName()).thenReturn(responsavel.getEmail());
        when(usuarios.findByEmailIgnoreCase(responsavel.getEmail())).thenReturn(Optional.of(responsavel));
        when(usuarios.findById(alvo.getIdUsuario())).thenReturn(Optional.of(alvo));
    }

    @Test
    void respostaDoPerfilProprioNaoExpoePersonaEIncluiVersaoDaFoto() {
        Usuario solicitante = new Usuario();
        solicitante.setIdUsuario(27);
        solicitante.setIdPerfil(4);
        solicitante.setIdPersona(5);
        solicitante.setNomeCompleto("Joana Silva");
        solicitante.setEmail("joana@example.org");
        UsuarioFoto foto = new UsuarioFoto();
        foto.setIdUsuario(27);
        foto.setConteudo(new byte[] { 1, 2, 3 });
        foto.setAtualizadaEm(LocalDateTime.of(2026, 10, 12, 10, 30));
        when(authentication.getName()).thenReturn("joana@example.org");
        when(usuarios.findByEmailIgnoreCase("joana@example.org")).thenReturn(Optional.of(solicitante));
        when(fotos.findById(27)).thenReturn(Optional.of(foto));

        var result = controller.meuPerfil(authentication);

        assertFalse(result.containsKey("idPersona"));
        assertFalse(result.containsKey("persona"));
        assertEquals(true, result.get("temFoto"));
        assertEquals(foto.getAtualizadaEm().toInstant(java.time.ZoneOffset.UTC).toEpochMilli(),
                result.get("fotoVersao"));
    }

    @Test
    void solicitantePodeLerFotoDeOutroCadastro() {
        Usuario solicitante = new Usuario();
        solicitante.setIdUsuario(9);
        solicitante.setIdPerfil(4);
        UsuarioFoto foto = new UsuarioFoto();
        foto.setIdUsuario(27);
        foto.setConteudo(new byte[] { 1, 2, 3 });
        when(authentication.getName()).thenReturn("joana@example.org");
        when(usuarios.findByEmailIgnoreCase("joana@example.org")).thenReturn(Optional.of(solicitante));
        when(fotos.findById(27)).thenReturn(Optional.of(foto));

        var result = controller.fotoCadastro(27, authentication, null);

        assertEquals(HttpStatus.OK, result.getStatusCode());
        assertArrayEquals(new byte[] { 1, 2, 3 }, result.getBody());
        verify(fotos).findById(27);
    }

    @Test
    void equipePodeLerFotoDeOutraConta() {
        Usuario equipe = new Usuario();
        equipe.setIdUsuario(1);
        equipe.setIdPerfil(3);
        UsuarioFoto foto = new UsuarioFoto();
        foto.setIdUsuario(27);
        foto.setConteudo(new byte[] { 4, 5, 6 });
        when(authentication.getName()).thenReturn("staff@example.org");
        when(usuarios.findByEmailIgnoreCase("staff@example.org")).thenReturn(Optional.of(equipe));
        when(fotos.findById(27)).thenReturn(Optional.of(foto));

        var result = controller.fotoCadastro(27, authentication, null);

        assertEquals(HttpStatus.OK, result.getStatusCode());
        assertArrayEquals(new byte[] { 4, 5, 6 }, result.getBody());
        verify(fotos).findById(27);
    }

    @Test
    void usuarioPodeLerPropriaFotoComEtags() {
        Usuario solicitante = new Usuario();
        solicitante.setIdUsuario(27);
        solicitante.setIdPerfil(4);
        UsuarioFoto foto = new UsuarioFoto();
        foto.setIdUsuario(27);
        foto.setConteudo(new byte[] { 1, 2, 3 });
        when(authentication.getName()).thenReturn("joana@example.org");
        when(usuarios.findByEmailIgnoreCase("joana@example.org")).thenReturn(Optional.of(solicitante));
        when(fotos.findById(27)).thenReturn(Optional.of(foto));

        var first = controller.fotoCadastro(27, authentication, null);
        var cached = controller.fotoCadastro(27, authentication, first.getHeaders().getETag());

        assertEquals(HttpStatus.OK, first.getStatusCode());
        assertArrayEquals(new byte[] { 1, 2, 3 }, first.getBody());
        assertEquals(HttpStatus.NOT_MODIFIED, cached.getStatusCode());
        verify(fotos, times(2)).findById(27);
    }

    @Test
    void uploadDaFotoSalvaNoIdDoUsuarioAutenticado() throws IOException {
        Usuario solicitante = new Usuario();
        solicitante.setIdUsuario(27);
        solicitante.setIdPerfil(4);
        solicitante.setEmail("joana@example.org");
        BufferedImage image = new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        assertTrue(ImageIO.write(image, "png", bytes));
        MockMultipartFile upload = new MockMultipartFile("foto", "perfil.png", "image/png", bytes.toByteArray());
        UsuarioFoto persistedPhoto = new UsuarioFoto();
        when(authentication.getName()).thenReturn("joana@example.org");
        when(usuarios.findByEmailIgnoreCase("joana@example.org")).thenReturn(Optional.of(solicitante));
        when(fotos.findById(27)).thenReturn(Optional.of(persistedPhoto));

        var result = controller.atualizarMinhaFoto(upload, authentication);

        assertEquals(HttpStatus.OK, result.getStatusCode());
        verify(fotos).save(persistedPhoto);
        assertEquals(27, persistedPhoto.getIdUsuario());
        assertTrue(Objects.requireNonNull(result.getBody()).containsKey("temFoto"));
        verify(fotos, times(2)).findById(27);
    }
}
