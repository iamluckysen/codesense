package app.iamluckysen.codesense_backend.dto;

public record LocalIndexRequest(
        String localPath,
        String repoName
) {}