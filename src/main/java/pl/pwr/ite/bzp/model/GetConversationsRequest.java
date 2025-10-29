package pl.pwr.ite.bzp.model;

public class GetConversationsRequest {
    private Long userId;

    public GetConversationsRequest() {}

    public GetConversationsRequest(Long userId) {
        this.userId = userId;
    }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
}
