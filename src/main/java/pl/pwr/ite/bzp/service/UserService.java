package pl.pwr.ite.bzp.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@Service
@RequiredArgsConstructor
public class UserService {

    private final ConcurrentHashMap<String, Long> loginToId = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<Long, String> userPublicKeys = new ConcurrentHashMap<>();
    private final AtomicLong idGenerator = new AtomicLong(1);

    public Long getUserId(String login) {
        return loginToId.computeIfAbsent(login, k -> idGenerator.getAndIncrement());
    }

    public void storePublicKey(Long userId, String publicKey) {
        userPublicKeys.put(userId, publicKey);
    }

    public String getPublicKey(Long userId) {
        return userPublicKeys.get(userId);
    }

    public boolean userExists(String login) {
        return loginToId.containsKey(login);
    }
}
