package app.iamluckysen.codesense_backend.controller;

import app.iamluckysen.codesense_backend.dto.IndexRepoRequest;
import app.iamluckysen.codesense_backend.dto.LocalIndexRequest;
import app.iamluckysen.codesense_backend.entity.RepositoryInfo;
import app.iamluckysen.codesense_backend.repository.RepositoryInfoRepository;
import app.iamluckysen.codesense_backend.service.IndexingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/repos")
@RequiredArgsConstructor
public class RepositoryController {

    private final IndexingService indexingService;
    private final RepositoryInfoRepository repositoryInfoRepository;

    @PostMapping("/index")
    public ResponseEntity<RepositoryInfo> indexRepository(@RequestBody IndexRepoRequest request) {
        RepositoryInfo saved = indexingService.indexRepository(request.githubUrl());
        return ResponseEntity.ok(saved);
    }

    @GetMapping
    public ResponseEntity<List<RepositoryInfo>> getAllRepositories() {
        return ResponseEntity.ok(repositoryInfoRepository.findAll());
    }
    @DeleteMapping("/{repoName}")
    public ResponseEntity<Void> deleteRepository(@PathVariable String repoName) {
        indexingService.deleteRepository(repoName);
        return ResponseEntity.noContent().build();
    }
    @PostMapping("/index-local")
    public ResponseEntity<RepositoryInfo> indexLocalRepository(@RequestBody LocalIndexRequest request) {
        RepositoryInfo info = indexingService.indexLocalRepository(
                request.localPath(),
                request.repoName()
        );
        return ResponseEntity.ok(info);
    }
}