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
import org.springframework.ai.vectorstore.filter.FilterExpressionBuilder;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@Service
@Slf4j
@RequiredArgsConstructor
public class IndexingService {

    private final RepositoryInfoRepository repositoryInfoRepository;
    private final VectorStore vectorStore;
    private final ChatSessionRepository chatSessionRepository;
    private final SessionService sessionService;

    private static final Set<String> IGNORED_DIRS = Set.of(
            ".git", "node_modules", "build", "target", "dist", ".gradle",
            ".idea", ".vscode", ".venv", "venv", "__pycache__", ".next",
            "out", "bin", "obj", "coverage", ".mvn"
    );

    private static final Set<String> IGNORED_FILES = Set.of(
            ".env", "package-lock.json", "yarn.lock", "pnpm-lock.yaml",
            "application-local.properties", "application-secret.properties"
    );

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            ".java", ".kt", ".ts", ".tsx", ".js", ".jsx", ".py", ".go", ".rs",
            ".c", ".cpp", ".h", ".cs", ".sql", ".json", ".yaml", ".yml", ".xml",
            ".properties", ".gradle", ".md", ".html", ".css", ".sh"
    );

    private static final long MAX_FILE_SIZE_BYTES = 512 * 1024; // 512 KB
    private static final int VECTOR_BATCH_SIZE = 20;

    public RepositoryInfo indexRepository(String githubUrl) {
        String[] ownerAndRepo = extractOwnerAndRepo(githubUrl);
        String owner = ownerAndRepo[0];
        String repoName = ownerAndRepo[1];

        RepositoryInfo repoInfo = repositoryInfoRepository.findByRepoName(repoName)
                .orElseGet(() -> RepositoryInfo.builder()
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
            if (rawDocuments.isEmpty()) {
                throw new IllegalStateException("No supported source files found in " + owner + "/" + repoName);
            }
            log.info("Read {} source files from '{}'", rawDocuments.size(), repoName);

            replaceAndSaveChunks(repoName, rawDocuments);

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

    public RepositoryInfo indexLocalRepository(String localPath, String customRepoName) {
        if (localPath == null || localPath.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "localPath is required");
        }

        Path rootPath = Path.of(localPath.trim()).toAbsolutePath().normalize();
        if (!Files.exists(rootPath) || !Files.isDirectory(rootPath)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Directory does not exist: " + rootPath);
        }

        String repoName = (customRepoName != null && !customRepoName.isBlank())
                ? customRepoName.trim()
                : rootPath.getFileName().toString();

        RepositoryInfo repoInfo = repositoryInfoRepository.findByRepoName(repoName)
                .orElseGet(() -> RepositoryInfo.builder()
                        .repoName(repoName)
                        .build());

        repoInfo.setGithubUrl("local://" + rootPath);
        repoInfo.setStatus(RepositoryStatus.INDEXING);
        repoInfo.setIndexedAt(LocalDateTime.now());
        repoInfo = repositoryInfoRepository.save(repoInfo);

        try {
            List<Document> rawDocs = readLocalDocuments(rootPath, repoName);
            if (rawDocs.isEmpty()) {
                throw new IllegalStateException("No supported source files found in " + rootPath);
            }
            log.info("Read {} local source files from '{}'", rawDocs.size(), rootPath);

            replaceAndSaveChunks(repoName, rawDocs);

            repoInfo.setStatus(RepositoryStatus.READY);
            repoInfo.setIndexedAt(LocalDateTime.now());
            log.info("Indexed local repo '{}' successfully.", repoName);
            return repositoryInfoRepository.save(repoInfo);

        } catch (Exception e) {
            log.error("Failed to index local repository '{}': {}", repoName, e.getMessage(), e);
            repoInfo.setStatus(RepositoryStatus.FAILED);
            repositoryInfoRepository.save(repoInfo);
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR, "Local indexing failed: " + e.getMessage(), e);
        }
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

    private void replaceAndSaveChunks(String repoName, List<Document> rawDocuments) {
        TokenTextSplitter splitter = TokenTextSplitter.builder()
                .withChunkSize(400)
                .withMinChunkSizeChars(100)
                .withMinChunkLengthToEmbed(20)
                .withMaxNumChunks(10000)
                .withKeepSeparator(true)
                .build();

        List<Document> chunks = splitter.apply(rawDocuments);
        log.info("Split '{}' into {} chunks. Replacing old vectors and embedding via Ollama...",
                repoName, chunks.size());

        FilterExpressionBuilder filterBuilder = new FilterExpressionBuilder();
        vectorStore.delete(filterBuilder.eq("repo_name", repoName).build());

        for (int i = 0; i < chunks.size(); i += VECTOR_BATCH_SIZE) {
            int end = Math.min(i + VECTOR_BATCH_SIZE, chunks.size());
            vectorStore.add(chunks.subList(i, end));
            log.info("Saved chunks {} to {} of {}", i + 1, end, chunks.size());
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

                if (!shouldIncludeZipPath(cleanPath, entry.getSize())) {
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

    private List<Document> readLocalDocuments(Path rootPath, String repoName) throws IOException {
        List<Document> documents = new ArrayList<>();

        Files.walkFileTree(rootPath, new SimpleFileVisitor<>() {
            @Override
            public FileVisitResult preVisitDirectory(Path dir, BasicFileAttributes attrs) {
                if (!dir.equals(rootPath)) {
                    String dirName = dir.getFileName().toString().toLowerCase();
                    if (IGNORED_DIRS.contains(dirName)) {
                        return FileVisitResult.SKIP_SUBTREE;
                    }
                }
                return FileVisitResult.CONTINUE;
            }

            @Override
            public FileVisitResult visitFile(Path file, BasicFileAttributes attrs) {
                if (!shouldIndexLocalFile(file, attrs)) {
                    return FileVisitResult.CONTINUE;
                }
                try {
                    String content = Files.readString(file, StandardCharsets.UTF_8);
                    if (content.isBlank()) {
                        return FileVisitResult.CONTINUE;
                    }

                    String relativePath = rootPath.relativize(file).toString().replace("\\", "/");
                    String enrichedContent = "// File: " + relativePath + "\n\n" + content;
                    Map<String, Object> metadata = Map.of(
                            "repo_name", repoName,
                            "file_path", relativePath
                    );
                    documents.add(new Document(enrichedContent, metadata));
                } catch (IOException ex) {
                    log.warn("Skipping unreadable/binary file {}: {}", file, ex.getMessage());
                }
                return FileVisitResult.CONTINUE;
            }
        });

        return documents;
    }

    private boolean shouldIncludeZipPath(String path, long size) {
        if (size > MAX_FILE_SIZE_BYTES) {
            return false;
        }
        String[] segments = path.toLowerCase().split("/");
        for (int i = 0; i < segments.length - 1; i++) {
            if (IGNORED_DIRS.contains(segments[i])) {
                return false;
            }
        }
        return isAllowedFileName(segments[segments.length - 1]);
    }

    private boolean shouldIndexLocalFile(Path file, BasicFileAttributes attrs) {
        if (!attrs.isRegularFile() || attrs.size() == 0 || attrs.size() > MAX_FILE_SIZE_BYTES) {
            return false;
        }
        return isAllowedFileName(file.getFileName().toString().toLowerCase());
    }

    private boolean isAllowedFileName(String lowerName) {
        if (IGNORED_FILES.contains(lowerName)
                || lowerName.startsWith(".env.")
                || lowerName.endsWith(".pem")
                || lowerName.endsWith(".key")
                || lowerName.endsWith(".p12")
                || lowerName.endsWith(".jks")) {
            return false;
        }

        if (lowerName.equals("dockerfile") || lowerName.equals("makefile")) {
            return true;
        }

        int dotIndex = lowerName.lastIndexOf('.');
        if (dotIndex < 0) {
            return false;
        }
        return ALLOWED_EXTENSIONS.contains(lowerName.substring(dotIndex));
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
}