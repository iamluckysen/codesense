package app.iamluckysen.codesense_backend.repository;

import app.iamluckysen.codesense_backend.entity.ChatSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ChatSessionRepository extends JpaRepository<ChatSession, String> {
    List<ChatSession> findByRepoNameOrderByUpdatedAtDesc(String repoName);
}