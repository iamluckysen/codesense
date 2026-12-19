package app.iamluckysen.codesense_backend.controller;

import app.iamluckysen.codesense_backend.dto.ChatResponse;
import app.iamluckysen.codesense_backend.service.ChatService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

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
}