package com.estudiaya.session;

import org.junit.jupiter.api.Test;

import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;

class SessionLayoutTest {

    private static Map<Long, List<Long>> bank(int questions) {
        Map<Long, List<Long>> map = new LinkedHashMap<>();
        for (long q = 1; q <= questions; q++) {
            map.put(q, List.of(q * 10, q * 10 + 1, q * 10 + 2, q * 10 + 3));
        }
        return map;
    }

    @Test
    void shuffleKeepsEveryQuestionAndOptionExactlyOnce() {
        Map<Long, List<Long>> bank = bank(30);
        SessionLayout layout = SessionLayout.shuffle(bank, new Random(1));

        assertThat(layout.items()).hasSize(30);
        assertThat(layout.items().stream().map(SessionLayout.Item::questionId)).containsExactlyInAnyOrderElementsOf(bank.keySet());
        for (SessionLayout.Item item : layout.items()) {
            assertThat(item.optionIds()).containsExactlyInAnyOrderElementsOf(bank.get(item.questionId()));
        }
    }

    @Test
    void serializeAndParseRoundTrip() {
        SessionLayout layout = SessionLayout.shuffle(bank(5), new Random(7));
        SessionLayout parsed = SessionLayout.parse(layout.serialize());

        assertThat(parsed).isEqualTo(layout);
        assertThat(parsed.signature()).isEqualTo(layout.signature());
    }

    @Test
    void consecutiveShufflesProduceDifferentForms() {
        Map<Long, List<Long>> bank = bank(20);
        Random random = new Random(42);
        Set<String> signatures = new HashSet<>();
        for (int i = 0; i < 500; i++) {
            signatures.add(SessionLayout.shuffle(bank, random).signature());
        }
        assertThat(signatures).hasSize(500);
    }
}
