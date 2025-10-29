package pl.pwr.ite.bzp.model;

import lombok.AllArgsConstructor;
import lombok.Data;

public class PublicKeyResponse {

    private Long userId;
    private String publicKey;

    public PublicKeyResponse(Long userId, String publicKey) {
        this.userId = userId;
        this.publicKey = publicKey;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getPublicKey() {
        return publicKey;
    }

    public void setPublicKey(String publicKey) {
        this.publicKey = publicKey;
    }
}
