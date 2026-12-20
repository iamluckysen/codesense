package app.iamluckysen.codesense_backend.controller;

import app.iamluckysen.codesense_backend.dto.ChatMessageResponse;
import app.iamluckysen.codesense_backend.dto.ChatResponse;
import app.iamluckysen.codesense_backend.entity.ChatSession;
import app.iamluckysen.codesense_backend.service.ChatService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    @GetMapping
    public ResponseEntity<ChatResponse> chat(
            @RequestParam String repoName,
            @RequestParam String question,
            @RequestParam(defaultValue = "default-session") String chatId
    ) {
        String answer = chatService.askQuestion(repoName, question, chatId);
        return ResponseEntity.ok(new ChatResponse(repoName, chatId, answer));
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