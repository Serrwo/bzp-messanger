package pl.pwr.ite.bzp.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;
import pl.pwr.ite.bzp.model.*;
import pl.pwr.ite.bzp.service.EncryptionService;
import pl.pwr.ite.bzp.service.MessageStorageService;
import pl.pwr.ite.bzp.service.UserService;

import java.util.List;
import java.util.concurrent.ConcurrentHashMap;

@Controller
public class MessageController {

    @Autowired
    private UserService userService;

    @Autowired
    private MessageStorageService messageStorage;

    @Autowired
    private EncryptionService encryptionService;

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    @MessageMapping("/login")
    public void login(LoginRequest request) {
        try {
            Long userId = userService.getUserId(request.getLogin());

            if (!encryptionService.hasKeys(userId)) {
                encryptionService.generateKeyPair(userId);
            }

            String publicKey = encryptionService.getPublicKey(userId);
            LoginResponse response = new LoginResponse(userId, request.getLogin(), publicKey);

            sendUserMessageHistory(userId, request.getLogin());

            messagingTemplate.convertAndSend("/topic/login/" + request.getLogin(), response);

        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private void sendUserMessageHistory(Long userId, String login) {
        try {
            var allUserMessages = messageStorage.getAllMessagesForUser(userId);

            MessageHistory history = new MessageHistory(allUserMessages);
            messagingTemplate.convertAndSend("/topic/user/" + userId, history);

            System.out.println("Sent " + allUserMessages.size() + " messages to user " + userId + " (" + login + ")");

        } catch (Exception e) {
            System.err.println("Error sending message history to user " + userId + ": " + e.getMessage());
        }
    }

    @MessageMapping("/getPublicKey")
    public void getPublicKey(PublicKeyRequest request) {
        String publicKey = encryptionService.getPublicKey(request.getUserId());
        PublicKeyResponse response = new PublicKeyResponse(request.getUserId(), publicKey);
        messagingTemplate.convertAndSend("/topic/publicKey/" + request.getUserId(), response);
    }

    @MessageMapping("/message")
    public void sendMessage(Message message) {
        messageStorage.storeMessage(message);

        if (message.getReceiverId() == null) {
            handleBroadcastMessage(message);
        } else {
            handleDirectMessage(message);
        }
    }

    private void handleBroadcastMessage(Message message) {
        MessageHistory history = new MessageHistory(messageStorage.getBroadcastMessages());

        messagingTemplate.convertAndSend("/topic/all", history);

        List<Message> senderMessages = messageStorage.getAllMessagesForUser(message.getSenderId());
        messagingTemplate.convertAndSend("/topic/user/" + message.getSenderId(),
                new MessageHistory(senderMessages));
    }

    private void handleDirectMessage(Message message) {
        Long senderId = message.getSenderId();
        Long receiverId = message.getReceiverId();

        List<Message> senderMessages = messageStorage.getMessages(senderId, receiverId);
        List<Message> receiverMessages = messageStorage.getMessages(receiverId, senderId);

        messagingTemplate.convertAndSend("/topic/user/" + senderId,
                new MessageHistory(senderMessages));

        messagingTemplate.convertAndSend("/topic/user/" + receiverId,
                new MessageHistory(receiverMessages));
    }

    @MessageMapping("/getAllMessages")
    public void getAllMessages(GetAllMessagesRequest request) {
        try {
            List<Message> allMessages = messageStorage.getAllMessagesForUser(request.getUserId());
            MessageHistory history = new MessageHistory(allMessages);

            messagingTemplate.convertAndSend("/topic/allMessages/" + request.getUserId(), history);

        } catch (Exception e) {
            System.err.println("Error getting all messages for user " + request.getUserId() + ": " + e.getMessage());
        }
    }

    @MessageMapping("/getConversations")
    public void getConversations(GetConversationsRequest request) {
        try {
            ConcurrentHashMap<String, List<Message>> conversations =
                    messageStorage.getUserConversations(request.getUserId());

            UserConversationsResponse response = new UserConversationsResponse(
                    request.getUserId(), conversations);

            messagingTemplate.convertAndSend("/topic/conversations/" + request.getUserId(), response);

        } catch (Exception e) {
            System.err.println("Error getting conversations for user " + request.getUserId() + ": " + e.getMessage());
        }
    }
}
