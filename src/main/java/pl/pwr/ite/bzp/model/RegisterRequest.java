package pl.pwr.ite.bzp.model;

public class RegisterRequest {

    private String login;
    private String publicKey;

    public RegisterRequest() {}

    public String getLogin() { return login; }
    public void setLogin(String login) { this.login = login; }

    public String getPublicKey() { return publicKey; }
    public void setPublicKey(String publicKey) { this.publicKey = publicKey; }
}
