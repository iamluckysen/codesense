package app.iamluckysen.codesense_backend.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.document.Document;
import org.springframework.ai.session.advisor.SessionAdvisors;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.ai.vectorstore.filter.FilterExpressionBuilder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
@Slf4j
@RequiredArgsConstructor
public class ChatService {

    private final VectorStore vectorStore;
    private final ChatClient chatClient;

    public String askQuestion(String repoName, String question, String chatId) {
        // 1. Build a safe metadata filter so we ONLY search chunks from the chosen repo
        FilterExpressionBuilder filterBuilder = new FilterExpressionBuilder();
        SearchRequest searchRequest = SearchRequest.builder()
                .query(question)
                .topK(5)
                .filterExpression(filterBuilder.eq("repo_name", repoName).build())
                .build();

        // 2. Run vector similarity search (Spring AI calls Ollama -> queries pgvector)
        List<Document> relevantChunks = vectorStore.similaritySearch(searchRequest);
        log.info("Found {} relevant chunks in repo '{}' for chatId '{}'",
                relevantChunks.size(), repoName, chatId);

        // 3. Join the retrieved code snippets into one context block
        String codeContext = relevantChunks.isEmpty()
                ? "No relevant code snippets were found in this repository."
                : relevantChunks.stream()
                .map(Document::getText)
                .collect(Collectors.joining("\n\n---\n\n"));

        // 4. Construct the system prompt (injected fresh every turn; not saved in session log)
        String systemPrompt = """
                You are CodeSense AI, an expert senior software engineer assisting a developer with their codebase.
                Answer the user's question clearly and concisely using ONLY the retrieved code snippets below.
                Always cite the file path (e.g., `src/...`) when referencing classes or methods.
                If the answer is not present in the provided code snippets, say so honestly instead of guessing.

                --- RETRIEVED CODE CONTEXT (Repository: %s) ---
                %s
                """.formatted(repoName, codeContext);

        // 5. Call Groq with Session memory tied to chatId
        return chatClient.prompt()
                .system(systemPrompt)
                .user(question)
                .advisors(SessionAdvisors.session(chatId))
                .call()
                .content();
    }
}