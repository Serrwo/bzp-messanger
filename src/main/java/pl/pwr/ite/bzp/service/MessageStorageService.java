package pl.pwr.ite.bzp.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import pl.pwr.ite.bzp.model.Message;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MessageStorageService {

    private final ConcurrentHashMap<String, List<Message>> messageStore = new ConcurrentHashMap<>();
    private final List<Message> broadcastMessages = new ArrayList<>();

    public synchronized void storeMessage(Message message) {
        if (message.getReceiverId() == null) {
            broadcastMessages.add(message);
        } else {
            String key = message.getSenderId() + "-" + message.getReceiverId();
            messageStore.computeIfAbsent(key, k -> new ArrayList<>()).add(message);
        }
    }

    public List<Message> getMessages(Long user1, Long user2) {
        String key = user1 + "-" + user2;
        return new ArrayList<>(messageStore.getOrDefault(key, new ArrayList<>()));
    }

    public synchronized List<Message> getBroadcastMessages() {
        return new ArrayList<>(broadcastMessages);
    }

    public List<Message> getAllMessagesForUser(Long userId) {
        List<Message> allMessages = new ArrayList<>();
        allMessages.addAll(broadcastMessages);

        messageStore.forEach((key, messages) -> {
            if (key.startsWith(userId + "-") || key.endsWith("-" + userId)) {
                allMessages.addAll(messages);
            }
        });

        return allMessages;
    }
}
