package com.inpetu.connect.controller;

import com.inpetu.connect.service.EmailTemplateRenderer;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class EmailPreviewControllerTest {
    @Test
    void rendersAccountEmailPreviewsWithSampleData() {
        String preview = new EmailPreviewController(new EmailTemplateRenderer()).preview();

        assertTrue(preview.contains("E-mail de confirmação"));
        assertTrue(preview.contains("E-mail de redefinição de senha"));
        assertTrue(preview.contains("srcdoc=\"&lt;!doctype html&gt;"));
        assertTrue(preview.contains("482917"));
        assertTrue(preview.contains("907314"));
        assertTrue(preview.contains("361205"));
        assertTrue(preview.contains("E-mail de mudança de perfil"));
        assertFalse(preview.contains("{{NOME}}"));
        assertFalse(preview.contains("{{CODIGO}}"));
    }
}
