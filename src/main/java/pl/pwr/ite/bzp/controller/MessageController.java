package pl.pwr.ite.bzp.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;
import pl.pwr.ite.bzp.model.*;
import pl.pwr.ite.bzp.service.MessageStorageService;
import pl.pwr.ite.bzp.service.UserService;

import java.util.List;

@Controller
public class MessageController {

    @Autowired
    private UserService userService;

    @Autowired
    private MessageStorageService messageStorage;

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    @MessageMapping("/register")
    public void register(RegisterRequest request) {
        try {
            Long userId = userService.getUserId(request.getLogin());
            userService.storePublicKey(userId, request.getPublicKey());

            RegisterResponse response = new RegisterResponse(userId, request.getLogin());
            messagingTemplate.convertAndSend("/topic/register/" + request.getLogin(), response);

        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    @MessageMapping("/getPublicKey")
    public void getPublicKey(PublicKeyRequest request) {
        String publicKey = userService.getPublicKey(request.getUserId());
        PublicKeyResponse response = new PublicKeyResponse(request.getUserId(), publicKey);
        messagingTemplate.convertAndSend("/topic/publicKey/" + request.getUserId(), response);
    }

    @MessageMapping("/message")
    public void sendMessage(Message message) {
        messageStorage.storeMessage(message);

        if (message.getReceiverId() == null) {
            MessageHistory history = new MessageHistory(messageStorage.getBroadcastMessages());
            messagingTemplate.convertAndSend("/topic/all", history);
        } else {
            List<Message> messages = messageStorage.getMessages(message.getSenderId(), message.getReceiverId());
            MessageHistory history = new MessageHistory(messages);
            messagingTemplate.convertAndSend("/topic/user/" + message.getReceiverId(), history);
        }
    }

    @MessageMapping("/getAllMessages")
    public void getAllMessages(GetAllMessagesRequest request) {
        List<Message> messages = messageStorage.getAllMessagesForUser(request.getUserId());
        MessageHistory history = new MessageHistory(messages);
        messagingTemplate.convertAndSend("/topic/allMessages/" + request.getUserId(), history);
    }
}
