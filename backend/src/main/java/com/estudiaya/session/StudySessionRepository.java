package com.estudiaya.session;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StudySessionRepository extends JpaRepository<StudySession, Long> {
    List<StudySession> findByMaterialIdOrderByStartedAtDesc(Long materialId);
    boolean existsByMaterialIdAndSignature(Long materialId, String signature);
    List<StudySession> findByMaterialId(Long materialId);
}
