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
            String key1 = message.getSenderId() + "-" + message.getReceiverId();
            String key2 = message.getReceiverId() + "-" + message.getSenderId();

            messageStore.computeIfAbsent(key1, k -> new ArrayList<>()).add(message);
            messageStore.computeIfAbsent(key2, k -> new ArrayList<>()).add(message);
        }
    }

    public List<Message> getMessages(Long senderId, Long receiverId) {
        String key = senderId + "-" + receiverId;
        return new ArrayList<>(messageStore.getOrDefault(key, new ArrayList<>()));
    }

    public synchronized List<Message> getBroadcastMessages() {
        return new ArrayList<>(broadcastMessages);
    }

    public List<Message> getAllMessagesForUser(Long userId) {
        List<Message> allUserMessages = new ArrayList<>();

        allUserMessages.addAll(broadcastMessages);

        messageStore.forEach((key, messages) -> {
            String[] parts = key.split("-");
            if (parts.length == 2) {
                Long user1 = Long.parseLong(parts[0]);
                Long user2 = Long.parseLong(parts[1]);

                if (user1.equals(userId) || user2.equals(userId)) {
                    allUserMessages.addAll(messages);
                }
            }
        });

        return allUserMessages.stream()
                .sorted(Comparator.comparingLong(Message::getTimestamp))
                .collect(Collectors.toList());
    }

    public ConcurrentHashMap<String, List<Message>> getUserConversations(Long userId) {
        ConcurrentHashMap<String, List<Message>> conversations = new ConcurrentHashMap<>();

        conversations.put("broadcast", new ArrayList<>(broadcastMessages));

        messageStore.forEach((key, messages) -> {
            String[] parts = key.split("-");
            if (parts.length == 2) {
                Long user1 = Long.parseLong(parts[0]);
                Long user2 = Long.parseLong(parts[1]);

                if (user1.equals(userId) || user2.equals(userId)) {
                    Long otherUserId = user1.equals(userId) ? user2 : user1;
                    String conversationKey = userId + "-" + otherUserId;

                    if (!conversations.containsKey(conversationKey)) {
                        conversations.put(conversationKey, new ArrayList<>(messages));
                    }
                }
            }
        });

        return conversations;
    }
}
