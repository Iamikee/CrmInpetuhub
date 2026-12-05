package com.inpetu.connect.service;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Year;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class EmailTemplateRenderer {
    private static final Pattern CODE_TOKEN = Pattern.compile("\\{\\{([A-Z_]+)}}");

    public EmailContent confirmation(String name, String code, int validityMinutes) {
        return renderCode(name, code, validityMinutes, new CodeMessage(
            "Cadastro", "Confirme seu cadastro", "Código de confirmação",
            "Confirme seu e-mail para ativar sua conta no InPETU Connect.",
            "Volte à tela de verificação do cadastro e digite o código.",
            "Se você não iniciou um cadastro, ignore esta mensagem."));
    }

    public EmailContent passwordReset(String name, String code, int validityMinutes) {
        return renderCode(name, code, validityMinutes, new CodeMessage(
            "Segurança da conta", "Redefina sua senha", "Código para redefinir a senha",
            "Recebemos uma solicitação para redefinir a senha da sua conta.",
            "Volte à tela «Esqueci minha senha», digite o código e crie uma nova senha.",
            "Ignore esta mensagem. Sua senha só muda após a conclusão da redefinição."));
    }

    public EmailContent profilePromotion(String name, String code, int validityMinutes, String targetName) {
        return renderCode(name, code, validityMinutes, new CodeMessage(
            "Permissões da equipe", "Confirme a mudança de perfil", "Código de confirmação",
            "Foi solicitada a mudança de perfil de " + plainText(targetName) + " para Desenvolvedor / Admin.",
            "Volte à ficha dessa pessoa, em «Acesso ao sistema», e digite o código para confirmar a alteração.",
            "Ignore esta mensagem se você não solicitou a mudança."));
    }

    public EmailContent doubtResponse(String response) {
        return renderMessage("resposta-duvida", "", "Resposta da equipe InPETU Hub", response);
    }

    public EmailContent notification(String name, String title, String message) {
        return renderMessage("notificacao", name, title, message);
    }

    private EmailContent renderCode(String name, String code, int validityMinutes, CodeMessage message) {
        if (code == null || !code.matches("\\d{6}")) {
            throw new IllegalArgumentException("O código do e-mail deve conter seis dígitos.");
        }
        String normalizedName = plainText(name);
        String greeting = greeting(normalizedName);
        var values = Map.of(
            "SAUDACAO", greeting,
            "PREVIA", "Use o código da mensagem em até " + validityMinutes + " minutos.",
            "CATEGORIA", message.category(),
            "TITULO", message.title(),
            "ROTULO_CODIGO", message.codeLabel(),
            "CONTEXTO", message.context(),
            "INSTRUCAO", message.instruction(),
            "AVISO", message.safetyNote(),
            "CODIGO", code);
        return new EmailContent(
            applyCodeTemplate(readTemplate("codigo-de-acesso.html"), values, validityMinutes, true),
            applyCodeTemplate(readTemplate("codigo-de-acesso.txt"), values, validityMinutes, false));
    }

    private String applyCodeTemplate(String template, Map<String, String> values, int validityMinutes, boolean html) {
        return CODE_TOKEN.matcher(template).replaceAll(match -> {
            String key = match.group(1);
            String value = switch (key) {
                case "ANO" -> Integer.toString(Year.now().getValue());
                case "VALIDADE_MIN" -> Integer.toString(validityMinutes);
                default -> values.get(key);
            };
            if (value == null) throw new IllegalStateException("Campo desconhecido no modelo de e-mail: " + key);
            return Matcher.quoteReplacement(html ? escapeHtml(value) : value);
        });
    }

    private record CodeMessage(String category, String title, String codeLabel, String context,
                               String instruction, String safetyNote) {}

    private String readTemplate(String fileName) {
        try {
            try (var input = new ClassPathResource("templates/email/" + fileName).getInputStream()) {
                return new String(input.readAllBytes(), StandardCharsets.UTF_8);
            }
        } catch (IOException e) {
            throw new IllegalStateException("Não foi possível carregar o modelo de e-mail " + fileName + ".", e);
        }
    }

    private EmailContent renderMessage(String templateName, String name, String title, String message) {
        String safeName = name == null ? "" : name;
        String safeTitle = title == null ? "" : title;
        String safeMessage = message == null ? "" : message;
        String plainName = plainText(safeName);
        String plainTitle = plainText(safeTitle);
        String plainMessage = safeMessage.replace("\r\n", "\n").replace('\r', '\n').strip();
        int year = Year.now().getValue();
        return new EmailContent(
            readTemplate(templateName + ".html")
                .replace("{{SAUDACAO}}", escapeHtml(greeting(plainName)))
                .replace("{{TITULO}}", escapeHtml(safeTitle))
                .replace("{{MENSAGEM}}", escapeHtml(safeMessage).replace("\r\n", "\n").replace("\n", "<br>"))
                .replace("{{ANO}}", Integer.toString(year)),
            readTemplate(templateName + ".txt")
                .replace("{{SAUDACAO}}", greeting(plainName))
                .replace("{{TITULO}}", plainTitle)
                .replace("{{MENSAGEM}}", plainMessage)
                .replace("{{ANO}}", Integer.toString(year)));
    }

    private String escapeHtml(String value) {
        return value.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&#39;");
    }

    private String greeting(String name) {
        return name.isEmpty() ? "Olá!" : "Olá, " + name + ".";
    }

    private String plainText(String value) {
        return value == null ? "" : value.replaceAll("[\\r\\n]+", " ").trim();
    }

    public record EmailContent(String html, String text) {}
}
