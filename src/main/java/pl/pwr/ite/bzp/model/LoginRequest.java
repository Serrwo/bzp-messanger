package pl.pwr.ite.bzp.model;

import lombok.Data;

public class LoginRequest {

    private String login;

    public String getLogin() {
        return login;
    }

    public void setLogin(String login) {
        this.login = login;
    }
}
