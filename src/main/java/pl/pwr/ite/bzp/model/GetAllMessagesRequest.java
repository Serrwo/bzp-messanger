package pl.pwr.ite.bzp.model;

public class GetAllMessagesRequest {
    private Long userId;

    public GetAllMessagesRequest() {}

    public GetAllMessagesRequest(Long userId) {
        this.userId = userId;
    }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
}
