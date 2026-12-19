package app.iamluckysen.codesense_backend.repository;

import app.iamluckysen.codesense_backend.entity.RepositoryInfo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RepositoryInfoRepository extends JpaRepository<RepositoryInfo, Long> {

    Optional<RepositoryInfo> findByRepoName(String repoName);
    boolean existsByRepoName(String repoName);
}
