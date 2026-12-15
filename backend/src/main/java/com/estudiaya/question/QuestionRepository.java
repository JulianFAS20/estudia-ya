package com.estudiaya.question;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface QuestionRepository extends JpaRepository<Question, Long> {
    List<Question> findByMaterialIdOrderByPositionAsc(Long materialId);
    long countByMaterialId(Long materialId);
}
