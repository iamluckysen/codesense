package app.iamluckysen.codesense_backend.config;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.ChatClientRequest;
import org.springframework.ai.chat.client.ChatClientResponse;
import org.springframework.ai.chat.client.advisor.api.Advisor;
import org.springframework.ai.chat.client.advisor.api.CallAdvisor;
import org.springframework.ai.chat.client.advisor.api.CallAdvisorChain;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.session.DefaultSessionService;
import org.springframework.ai.session.InMemorySessionRepository;
import org.springframework.ai.session.SessionService;
import org.springframework.ai.session.advisor.SessionAdvisors;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;

import java.util.List;

@Configuration
public class AiModelConfig {

    @Bean
    public SessionService sessionService() {
        return DefaultSessionService.builder()
                .sessionRepository(InMemorySessionRepository.builder().build())
                .build();
    }

    @Bean
    public ChatClient chatClient(ChatClient.Builder builder, SessionService sessionService) {
        return builder
                .defaultAdvisors(SessionAdvisors.builder(sessionService).build()) // passes List<Advisor>
                .defaultAdvisors(stripReasoningContentAdvisor())                  // appends single Advisor
                .build();
    }

    private CallAdvisor stripReasoningContentAdvisor() {
        return new CallAdvisor() {
            @Override
            public ChatClientResponse adviseCall(ChatClientRequest request, CallAdvisorChain chain) {
                Prompt originalPrompt = request.prompt();

                // Rebuild past AssistantMessages with text only (drops unsupported reasoning_content)
                List<Message> cleanedMessages = originalPrompt.getInstructions().stream()
                        .map(msg -> {
                            if (msg instanceof AssistantMessage am) {
                                String text = am.getText() != null ? am.getText() : "";
                                return (Message) AssistantMessage.builder()
                                        .content(text)
                                        .build();
                            }
                            return msg;
                        })
                        .toList();

                Prompt cleanedPrompt = new Prompt(cleanedMessages, originalPrompt.getOptions());
                ChatClientRequest cleanedRequest = request.mutate()
                        .prompt(cleanedPrompt)
                        .build();

                return chain.nextCall(cleanedRequest);
            }

            @Override
            public String getName() {
                return "StripReasoningContentAdvisor";
            }

            @Override
            public int getOrder() {
                // Runs after SessionTurnAdvisor loads history, right before Groq is called
                return Ordered.LOWEST_PRECEDENCE - 100;
            }
        };
    }
}