package pl.pwr.ite.bzp.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import pl.pwr.ite.bzp.model.KeyPairInfo;

import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.util.Base64;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
public class EncryptionService {

    private static final String ALGORITHM = "RSA";
    private static final int KEY_SIZE = 2048;

    private final ConcurrentHashMap<Long, KeyPairInfo> userKeys = new ConcurrentHashMap<>();

    public KeyPairInfo generateKeyPair(Long userId) throws Exception {
        var keyGen = KeyPairGenerator.getInstance(ALGORITHM);
        keyGen.initialize(KEY_SIZE);
        var keyPair = keyGen.generateKeyPair();

        String publicKeyBase64 = Base64.getEncoder().encodeToString(keyPair.getPublic().getEncoded());

        KeyPairInfo info = new KeyPairInfo(keyPair, publicKeyBase64);
        userKeys.put(userId, info);
        return info;
    }

    public String getPublicKey(Long userId) {
        KeyPairInfo info = userKeys.get(userId);
        return info != null ? info.getPublicKeyBase64() : null;
    }

    public KeyPair getKeyPair(Long userId) {
        KeyPairInfo info = userKeys.get(userId);
        return info != null ? info.getKeyPair() : null;
    }

    public boolean hasKeys(Long userId) {
        return userKeys.containsKey(userId);
    }
}
