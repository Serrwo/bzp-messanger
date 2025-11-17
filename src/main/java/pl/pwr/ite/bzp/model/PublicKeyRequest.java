package pl.pwr.ite.bzp.model;

import lombok.Data;

public class PublicKeyRequest {

    private Long userId;

    public PublicKeyRequest() {}

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
}
