package pl.pwr.ite.bzp.model;

import lombok.AllArgsConstructor;
import lombok.Data;

public class LoginResponse {

    private Long userId;
    private String login;
    private String publicKey;

    public LoginResponse(Long userId, String login, String publicKey) {
        this.userId = userId;
        this.login = login;
        this.publicKey = publicKey;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getLogin() {
        return login;
    }

    public void setLogin(String login) {
        this.login = login;
    }

    public String getPublicKey() {
        return publicKey;
    }

    public void setPublicKey(String publicKey) {
        this.publicKey = publicKey;
    }
}
