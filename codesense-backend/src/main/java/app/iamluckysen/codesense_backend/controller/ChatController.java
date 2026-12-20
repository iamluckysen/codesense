package app.iamluckysen.codesense_backend.controller;

import app.iamluckysen.codesense_backend.dto.ChatMessageResponse;
import app.iamluckysen.codesense_backend.dto.ChatRequest;
import app.iamluckysen.codesense_backend.dto.ChatResponse;
import app.iamluckysen.codesense_backend.entity.ChatSession;
import app.iamluckysen.codesense_backend.service.ChatService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    @PostMapping
    public ChatResponse chat(@RequestBody ChatRequest request) {
        if (request.repoName() == null || request.repoName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "repoName is required");
        }
        if (request.question() == null || request.question().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "question is required");
        }

        String chatId = (request.chatId() == null || request.chatId().isBlank())
                ? UUID.randomUUID().toString()
                : request.chatId();

        String answer = chatService.askQuestion(request.repoName(), request.question(), chatId);
        return new ChatResponse(request.repoName(), chatId, answer);
    }

    @GetMapping("/sessions")
    public List<ChatSession> getSessions(@RequestParam String repoName) {
        return chatService.getSessionsForRepo(repoName);
    }

    @GetMapping("/sessions/{chatId}/messages")
    public List<ChatMessageResponse> getSessionMessages(@PathVariable String chatId) {
        return chatService.getSessionMessages(chatId);
    }

    @DeleteMapping("/sessions/{chatId}")
    public ResponseEntity<Void> deleteSession(@PathVariable String chatId) {
        chatService.deleteSession(chatId);
        return ResponseEntity.noContent().build();
    }
}