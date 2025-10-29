package pl.pwr.ite.bzp.model;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.util.List;

public class MessageHistory {

    private List<Message> messages;

    public MessageHistory(List<Message> messages) {
        this.messages = messages;
    }

    public List<Message> getMessages() {
        return messages;
    }

    public void setMessages(List<Message> messages) {
        this.messages = messages;
    }
}
