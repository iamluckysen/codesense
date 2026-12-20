package app.iamluckysen.codesense_backend.dto;

public record ChatRequest(
        String repoName,
        String question,
        String chatId
) {}