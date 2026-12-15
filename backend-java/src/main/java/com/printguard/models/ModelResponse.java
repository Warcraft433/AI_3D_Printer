package com.printguard.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.OffsetDateTime;

public record ModelResponse(
    Long id,
    String prompt,
    @JsonProperty("file_path") String filePath,
    @JsonProperty("thumbnail_path") String thumbnailPath,
    @JsonProperty("generation_time") Double generationTime,
    String status,
    @JsonProperty("is_repaired") Boolean isRepaired,
    @JsonProperty("source_type") String sourceType,
    Integer steps,
    @JsonProperty("created_at") OffsetDateTime createdAt,
    @JsonProperty("error_detail") String errorDetail,
    @JsonProperty("file_url") String fileUrl,
    @JsonProperty("is_fallback") Boolean isFallback,
    @JsonProperty("generation_method") String generationMethod,
    @JsonProperty("is_procedural") Boolean isProcedural
) {
    public static ModelResponse from(GeneratedModelEntity entity) {
        String ext = "";
        if (entity.getFilePath() != null && !entity.getFilePath().isBlank()) {
            int dot = entity.getFilePath().lastIndexOf('.');
            if (dot >= 0) {
                ext = entity.getFilePath().substring(dot);
            }
        }
        String url = (entity.getFilePath() != null && !entity.getFilePath().isBlank())
            ? (entity.getId() != null ? "/api/models/" + entity.getId() + "/file" + ext : (entity.getFilePath().startsWith("/") ? entity.getFilePath() : "/media/" + entity.getFilePath()))
            : "";
        boolean cadFallback = entity.getErrorDetail() != null && entity.getErrorDetail().startsWith("[PROCEDURAL CAD FALLBACK]");
        boolean fallback = cadFallback || entity.getErrorDetail() != null && entity.getErrorDetail().contains("[DEMO FALLBACK]");
        boolean procedural = cadFallback || entity.getErrorDetail() != null && entity.getErrorDetail().contains("[PROCEDURAL CAD]");
        boolean shapE = entity.getErrorDetail() != null && (entity.getErrorDetail().contains("[SHAP-E NEURAL]") || entity.getErrorDetail().contains("[SHAP-E VISION]"));
        String method = procedural ? "procedural_cad" : (shapE ? "shap_e" : (fallback ? "demo_fallback" : "ai_inference"));
        return new ModelResponse(
            entity.getId(),
            entity.getPrompt(),
            entity.getFilePath(),
            entity.getThumbnailPath(),
            entity.getGenerationTime(),
            entity.getStatus(),
            entity.getIsRepaired(),
            entity.getSourceType(),
            entity.getSteps(),
            entity.getCreatedAt(),
            entity.getErrorDetail(),
            url,
            fallback,
            method,
            procedural
        );
    }
}
