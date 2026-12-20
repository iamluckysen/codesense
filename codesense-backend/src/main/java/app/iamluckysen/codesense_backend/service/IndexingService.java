package app.iamluckysen.codesense_backend.service;

import app.iamluckysen.codesense_backend.entity.ChatSession;
import app.iamluckysen.codesense_backend.entity.RepositoryInfo;
import app.iamluckysen.codesense_backend.entity.RepositoryStatus;
import app.iamluckysen.codesense_backend.repository.ChatSessionRepository;
import app.iamluckysen.codesense_backend.repository.RepositoryInfoRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.document.Document;
import org.springframework.ai.session.SessionService;
import org.springframework.ai.transformer.splitter.TokenTextSplitter;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.springframework.ai.vectorstore.filter.FilterExpressionBuilder;
import org.springframework.web.server.ResponseStatusException;

@Service
@Slf4j
@RequiredArgsConstructor
public class IndexingService {

    private final RepositoryInfoRepository repositoryInfoRepository;
    private final VectorStore vectorStore;
    private final ChatSessionRepository chatSessionRepository;
    private final SessionService sessionService;


    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            ".java", ".kt", ".py", ".js", ".ts", ".jsx", ".tsx",
            ".html", ".css", ".sql", ".xml", ".json", ".yml", ".yaml",
            ".properties", ".gradle", ".md", ".txt", ".c", ".cpp", ".go"
    );


    private static final List<String> IGNORED_DIRS = List.of(
            "node_modules/", ".git/", "target/", "build/", "dist/", ".idea/", ".gradle/"
    );

    private static final long MAX_FILE_SIZE_BYTES = 200 * 1024; // 200 KB cap per file

    public RepositoryInfo indexRepository(String githubUrl) {
        String[] ownerAndRepo = extractOwnerAndRepo(githubUrl);
        String owner = ownerAndRepo[0];
        String repoName = ownerAndRepo[1];

        Optional<RepositoryInfo> existing = repositoryInfoRepository.findByRepoName(repoName);
        boolean isReindex = existing.isPresent();

        RepositoryInfo repoInfo = existing.orElseGet(() -> RepositoryInfo.builder()
                .repoName(repoName)
                .githubUrl(githubUrl)
                .build());
        repoInfo.setGithubUrl(githubUrl);
        repoInfo.setStatus(RepositoryStatus.INDEXING);
        repoInfo.setIndexedAt(LocalDateTime.now());
        repoInfo = repositoryInfoRepository.save(repoInfo);

        try {
            log.info("Downloading repository: {}/{}", owner, repoName);
            List<Document> rawDocuments = downloadAndReadCodeFiles(owner, repoName);
            log.info("Read {} source files from '{}'", rawDocuments.size(), repoName);

            TokenTextSplitter splitter = TokenTextSplitter.builder()
                    .withChunkSize(400)
                    .withMinChunkSizeChars(100)
                    .withMinChunkLengthToEmbed(20)
                    .withKeepSeparator(true)
                    .build();

            List<Document> chunks = splitter.apply(rawDocuments);
            log.info("Split into {} chunks. Generating embeddings via Ollama...", chunks.size());

            int batchSize = 20;
            for (int i = 0; i < chunks.size(); i += batchSize) {
                int end = Math.min(i + batchSize, chunks.size());
                vectorStore.add(chunks.subList(i, end));
                log.info("Saved chunks {} to {} of {}", i + 1, end, chunks.size());
            }

            repoInfo.setStatus(RepositoryStatus.READY);
            repoInfo.setIndexedAt(LocalDateTime.now());
            return repositoryInfoRepository.save(repoInfo);

        } catch (Exception e) {
            log.error("Failed to index repository '{}': {}", repoName, e.getMessage(), e);
            repoInfo.setStatus(RepositoryStatus.FAILED);
            repositoryInfoRepository.save(repoInfo);
            throw new RuntimeException("Indexing failed: " + e.getMessage(), e);
        }
    }

    private List<Document> downloadAndReadCodeFiles(String owner, String repoName) throws Exception {
        String zipUrl = "https://api.github.com/repos/" + owner + "/" + repoName + "/zipball";

        HttpClient client = HttpClient.newBuilder()
                .followRedirects(HttpClient.Redirect.ALWAYS)
                .build();

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(zipUrl))
                .header("User-Agent", "CodeSense-AI")
                .GET()
                .build();

        HttpResponse<InputStream> response = client.send(request, HttpResponse.BodyHandlers.ofInputStream());
        if (response.statusCode() != 200) {
            throw new RuntimeException("GitHub returned HTTP " + response.statusCode()
                    + ". Make sure the repository URL is public and valid.");
        }

        List<Document> documents = new ArrayList<>();

        try (ZipInputStream zis = new ZipInputStream(response.body())) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if (entry.isDirectory()) {
                    continue;
                }

                String rawPath = entry.getName();
                int firstSlash = rawPath.indexOf('/');
                String cleanPath = (firstSlash != -1) ? rawPath.substring(firstSlash + 1) : rawPath;

                if (!shouldIncludeFile(cleanPath, entry.getSize())) {
                    continue;
                }

                String content = new String(zis.readAllBytes(), StandardCharsets.UTF_8);
                if (content.isBlank() || content.length() > MAX_FILE_SIZE_BYTES) {
                    continue;
                }

                String enrichedContent = "// File: " + cleanPath + "\n\n" + content;

                Map<String, Object> metadata = Map.of(
                        "repo_name", repoName,
                        "file_path", cleanPath
                );

                documents.add(new Document(enrichedContent, metadata));
            }
        }
        return documents;
    }

    private boolean shouldIncludeFile(String path, long size) {
        if (size > MAX_FILE_SIZE_BYTES) {
            return false;
        }
        String lower = path.toLowerCase();
        for (String ignored : IGNORED_DIRS) {
            if (lower.contains(ignored)) {
                return false;
            }
        }
        return ALLOWED_EXTENSIONS.stream().anyMatch(lower::endsWith);
    }

    private String[] extractOwnerAndRepo(String githubUrl) {
        String cleaned = githubUrl.trim()
                .replace("https://github.com/", "")
                .replace("http://github.com/", "")
                .replaceAll("\\.git$", "")
                .replaceAll("/$", "");

        String[] parts = cleaned.split("/");
        if (parts.length < 2) {
            throw new IllegalArgumentException(
                    "Invalid GitHub URL. Expected format: https://github.com/owner/repo"
            );
        }
        return new String[]{parts[0], parts[1]};
    }

    public void deleteRepository(String repoName) {
        RepositoryInfo repoInfo = repositoryInfoRepository.findByRepoName(repoName)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Repository not found: " + repoName));

        log.info("Deleting vector chunks for repository '{}'...", repoName);
        FilterExpressionBuilder filterBuilder = new FilterExpressionBuilder();
        vectorStore.delete(filterBuilder.eq("repo_name", repoName).build());

        List<ChatSession> sessions = chatSessionRepository.findByRepoNameOrderByUpdatedAtDesc(repoName);
        for (ChatSession session : sessions) {
            sessionService.delete(session.getChatId());
        }
        chatSessionRepository.deleteAll(sessions);
        log.info("Deleted {} chat session(s) for repository '{}'", sessions.size(), repoName);


        repositoryInfoRepository.delete(repoInfo);
        log.info("Repository '{}' deleted successfully.", repoName);
    }
}