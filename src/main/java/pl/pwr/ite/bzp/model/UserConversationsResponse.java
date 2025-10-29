package pl.pwr.ite.bzp.model;

import java.util.List;
import java.util.concurrent.ConcurrentHashMap;

public class UserConversationsResponse {
    private Long userId;
    private ConcurrentHashMap<String, List<Message>> conversations;

    public UserConversationsResponse() {}

    public UserConversationsResponse(Long userId, ConcurrentHashMap<String, List<Message>> conversations) {
        this.userId = userId;
        this.conversations = conversations;
    }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public ConcurrentHashMap<String, List<Message>> getConversations() { return conversations; }
    public void setConversations(ConcurrentHashMap<String, List<Message>> conversations) { this.conversations = conversations; }
}
