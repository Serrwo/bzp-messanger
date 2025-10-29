package pl.pwr.ite.bzp.model;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.security.KeyPair;

public class KeyPairInfo {

    private KeyPair keyPair;
    private String publicKeyBase64;

    public KeyPairInfo(KeyPair keyPair, String publicKeyBase64) {
        this.keyPair = keyPair;
        this.publicKeyBase64 = publicKeyBase64;
    }

    public KeyPair getKeyPair() {
        return keyPair;
    }

    public void setKeyPair(KeyPair keyPair) {
        this.keyPair = keyPair;
    }

    public String getPublicKeyBase64() {
        return publicKeyBase64;
    }

    public void setPublicKeyBase64(String publicKeyBase64) {
        this.publicKeyBase64 = publicKeyBase64;
    }
}
