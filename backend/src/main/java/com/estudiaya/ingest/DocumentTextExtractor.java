package com.estudiaya.ingest;

import com.estudiaya.common.BusinessException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xslf.usermodel.*;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/** Extrae el texto plano de los documentos de estudio soportados. */
@Component
public class DocumentTextExtractor {

    public static boolean isSupported(String filename) {
        String ext = extension(filename);
        return switch (ext) {
            case "pdf", "docx", "pptx", "txt", "md" -> true;
            default -> false;
        };
    }

    public String extract(String filename, byte[] content) {
        try {
            return switch (extension(filename)) {
                case "pdf" -> pdf(content);
                case "docx" -> docx(content);
                case "pptx" -> pptx(content);
                case "txt", "md" -> new String(content, StandardCharsets.UTF_8);
                default -> throw new BusinessException("Formato no soportado: " + filename
                        + ". Usa PDF, DOCX, PPTX, TXT, MD o un banco de preguntas JSON.");
            };
        } catch (IOException e) {
            throw new BusinessException("No se pudo leer el archivo " + filename + ". ¿Está dañado o protegido?");
        }
    }

    private String pdf(byte[] content) throws IOException {
        try (PDDocument doc = Loader.loadPDF(content)) {
            return new PDFTextStripper().getText(doc);
        }
    }

    private String docx(byte[] content) throws IOException {
        try (XWPFDocument doc = new XWPFDocument(new ByteArrayInputStream(content));
             XWPFWordExtractor extractor = new XWPFWordExtractor(doc)) {
            return extractor.getText();
        }
    }

    private String pptx(byte[] content) throws IOException {
        StringBuilder sb = new StringBuilder();
        try (XMLSlideShow show = new XMLSlideShow(new ByteArrayInputStream(content))) {
            int n = 1;
            for (XSLFSlide slide : show.getSlides()) {
                sb.append("\n--- Diapositiva ").append(n++).append(" ---\n");
                for (XSLFShape shape : slide.getShapes()) appendShape(shape, sb);
                XSLFNotes notes = slide.getNotes();
                if (notes != null) {
                    for (XSLFShape shape : notes.getShapes()) appendShape(shape, sb);
                }
            }
        }
        return sb.toString();
    }

    private void appendShape(XSLFShape shape, StringBuilder sb) {
        if (shape instanceof XSLFTextShape text) {
            String t = text.getText();
            if (t != null && !t.isBlank()) sb.append(t.strip()).append('\n');
        } else if (shape instanceof XSLFGroupShape group) {
            for (XSLFShape child : group.getShapes()) appendShape(child, sb);
        } else if (shape instanceof XSLFTable table) {
            for (XSLFTableRow row : table.getRows()) {
                for (XSLFTableCell cell : row.getCells()) sb.append(cell.getText()).append(" | ");
                sb.append('\n');
            }
        }
    }

    static String extension(String filename) {
        if (filename == null) return "";
        int dot = filename.lastIndexOf('.');
        return dot < 0 ? "" : filename.substring(dot + 1).toLowerCase(Locale.ROOT);
    }
}
