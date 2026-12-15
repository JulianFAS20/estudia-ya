package com.estudiaya.session;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Orden concreto de un formulario: qué preguntas aparecen, en qué orden, y en qué orden
 * se muestran sus opciones.
 */
public record SessionLayout(List<Item> items) {

    public record Item(long questionId, List<Long> optionIds) {}

    /** Genera un layout aleatorio barajando las preguntas y, dentro de cada una, sus opciones. */
    public static SessionLayout shuffle(Map<Long, List<Long>> optionsByQuestion, Random random) {
        List<Long> questionIds = new ArrayList<>(optionsByQuestion.keySet());
        Collections.shuffle(questionIds, random);
        List<Item> items = new ArrayList<>(questionIds.size());
        for (Long qid : questionIds) {
            List<Long> opts = new ArrayList<>(optionsByQuestion.get(qid));
            Collections.shuffle(opts, random);
            items.add(new Item(qid, List.copyOf(opts)));
        }
        return new SessionLayout(List.copyOf(items));
    }

    public String serialize() {
        return items.stream()
                .map(i -> i.questionId() + ":" + i.optionIds().stream().map(String::valueOf).collect(Collectors.joining(",")))
                .collect(Collectors.joining("|"));
    }

    public static SessionLayout parse(String raw) {
        List<Item> items = new ArrayList<>();
        if (raw == null || raw.isBlank()) return new SessionLayout(items);
        for (String part : raw.split("\\|")) {
            String[] qo = part.split(":");
            List<Long> opts = Arrays.stream(qo[1].split(",")).map(Long::valueOf).toList();
            items.add(new Item(Long.parseLong(qo[0]), opts));
        }
        return new SessionLayout(List.copyOf(items));
    }

    /** SHA-256 del layout: dos formularios con la misma huella serían idénticos. */
    public String signature() {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(serialize().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** true si ambas sesiones presentan las preguntas exactamente en el mismo orden. */
    public boolean sameQuestionOrderAs(SessionLayout other) {
        if (other == null || other.items.size() != items.size()) return false;
        for (int i = 0; i < items.size(); i++) {
            if (items.get(i).questionId() != other.items.get(i).questionId()) return false;
        }
        return true;
    }

    public Optional<Item> find(long questionId) {
        return items.stream().filter(i -> i.questionId() == questionId).findFirst();
    }
}
