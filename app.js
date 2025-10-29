class WebSocketClient {
    constructor() {
        this.stompClient = null;
        this.isConnected = false;
        this.userId = null;
        this.login = null;
        this.publicKeys = new Map();

        // Store messages by conversation key: "senderId-receiverId" or "broadcast"
        this.conversations = new Map();
        this.activeConversation = null;

        this.initializeElements();
        this.setupEventListeners();

        // Always initialize broadcast conversation
        this.conversations.set('broadcast', {
            type: 'broadcast',
            messages: [],
            displayName: '📢 Broadcast'
        });
    }

    initializeElements() {
        // Connection elements
        this.statusElement = document.getElementById('status');
        this.connectBtn = document.getElementById('connectBtn');
        this.disconnectBtn = document.getElementById('disconnectBtn');
        this.connectionSection = document.getElementById('connectionSection');

        // Login elements
        this.loginSection = document.getElementById('loginSection');
        this.loginInput = document.getElementById('loginInput');
        this.loginBtn = document.getElementById('loginBtn');

        // User info elements
        this.userInfoSection = document.getElementById('userInfoSection');
        this.userLoginElement = document.getElementById('userLogin');
        this.userIdElement = document.getElementById('userId');
        this.userPublicKeyElement = document.getElementById('userPublicKey');

        // Message elements
        this.messageSection = document.getElementById('messageSection');
        this.receiverInput = document.getElementById('receiverInput');
        this.publicKeyBtn = document.getElementById('publicKeyBtn');
        this.messageInput = document.getElementById('messageInput');
        this.sendBtn = document.getElementById('sendBtn');
        this.broadcastBtn = document.getElementById('broadcastBtn');

        // Public keys elements
        this.publicKeysSection = document.getElementById('publicKeysSection');
        this.publicKeysList = document.getElementById('publicKeysList');

        // Messages elements
        this.messageCountElement = document.getElementById('messageCount');
        this.messagesContainer = document.getElementById('messagesContainer');

        // Error elements
        this.errorSection = document.getElementById('errorSection');
        this.errorMessage = document.getElementById('errorMessage');
    }

    setupEventListeners() {
        this.loginInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleLogin();
        });

        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });
    }

    connect() {
        try {
            const socket = new SockJS('http://localhost:8080/ws');
            this.stompClient = Stomp.over(socket);
            this.stompClient.debug = null;

            this.stompClient.connect({},
                (frame) => {
                    this.isConnected = true;
                    this.updateConnectionStatus();
                    this.hideError();
                    console.log('Connected: ' + frame);

                    // Subscribe to broadcast messages
                    this.stompClient.subscribe('/topic/all', (message) => {
                        const history = JSON.parse(message.body);
                        this.updateConversationMessages('broadcast', history.messages);
                    });
                },
                (error) => {
                    this.isConnected = false;
                    this.updateConnectionStatus();
                    this.showError('Connection failed: ' + error);
                    console.error('STOMP error:', error);
                }
            );

        } catch (error) {
            this.showError('Failed to create connection: ' + error);
        }
    }

    disconnect() {
        if (this.stompClient && this.isConnected) {
            this.stompClient.disconnect(() => {
                console.log('Disconnected');
            });
        }
        this.stompClient = null;
        this.isConnected = false;
        this.userId = null;
        this.login = null;
        this.updateConnectionStatus();
        this.hideAllSections();
        this.showLoginSection();
    }

    handleLogin() {
        if (!this.isConnected || !this.stompClient) {
            this.showError('Please connect first!');
            return;
        }

        const login = this.loginInput.value.trim();
        if (!login) {
            this.showError('Please enter a login');
            return;
        }

        this.login = login;

        // Subscribe to login response
        this.stompClient.subscribe(`/topic/login/${login}`, (message) => {
            const response = JSON.parse(message.body);
            this.handleLoginResponse(response);
        });

        // Send login request
        this.stompClient.send('/app/login', {}, JSON.stringify({ login: login }));
    }

    handleLoginResponse(response) {
        this.userId = response.userId;
        this.publicKeys.set(response.userId, response.publicKey);

        this.updateUserInfo();
        this.showUserInfoSection();
        this.showMessageSection();
        this.updatePublicKeysList();

        // Subscribe to personal messages - this will receive ALL user messages on login
        this.stompClient.subscribe(`/topic/user/${this.userId}`, (message) => {
            const history = JSON.parse(message.body);
            console.log('Received message history:', history.messages.length, 'messages');
            this.processAllMessages(history.messages);
        });

        console.log('Logged in with userId:', this.userId);

        // Show broadcast conversation by default
        this.showConversation('broadcast');
    }

    getConversationKey(senderId, receiverId) {
        if (receiverId === null) {
            return 'broadcast';
        }

        // Always create the key in a consistent order
        const participants = [senderId, receiverId || this.userId].sort((a, b) => a - b);
        return `${participants[0]}-${participants[1]}`;
    }

    getConversationDisplayName(conversationKey) {
        if (conversationKey === 'broadcast') {
            return '📢 Broadcast';
        }

        const [user1, user2] = conversationKey.split('-').map(Number);
        const otherUserId = user1 === this.userId ? user2 : user1;
        return `💬 User ${otherUserId}`;
    }

    // NEW: Process all messages and group them by conversation
    processAllMessages(allMessages) {
        // Clear existing conversations but keep broadcast
        const broadcastMessages = this.conversations.get('broadcast')?.messages || [];
        this.conversations.clear();

        // Reinitialize broadcast conversation with existing messages
        this.conversations.set('broadcast', {
            type: 'broadcast',
            messages: [...broadcastMessages],
            displayName: '📢 Broadcast'
        });

        // Group messages by conversation
        allMessages.forEach(message => {
            if (message.receiverId === null) {
                // Broadcast message
                const broadcastConv = this.conversations.get('broadcast');
                // Avoid duplicates
                if (!broadcastConv.messages.some(m =>
                    m.senderId === message.senderId &&
                    m.content === message.content &&
                    m.timestamp === message.timestamp)) {
                    broadcastConv.messages.push(message);
                }
            } else {
                // Direct message
                const conversationKey = this.getConversationKey(message.senderId, message.receiverId);

                if (!this.conversations.has(conversationKey)) {
                    this.conversations.set(conversationKey, {
                        type: 'private',
                        messages: [],
                        displayName: this.getConversationDisplayName(conversationKey)
                    });
                }

                const conversation = this.conversations.get(conversationKey);
                // Avoid duplicates
                if (!conversation.messages.some(m =>
                    m.senderId === message.senderId &&
                    m.receiverId === message.receiverId &&
                    m.content === message.content &&
                    m.timestamp === message.timestamp)) {
                    conversation.messages.push(message);
                }
            }
        });

        // Sort messages in each conversation by timestamp
        this.conversations.forEach((conversation, key) => {
            conversation.messages.sort((a, b) => a.timestamp - b.timestamp);
        });

        // Update UI
        this.updateConversationList();

        // Refresh current conversation display
        if (this.activeConversation) {
            this.displayConversation(this.activeConversation);
        } else {
            this.showConversation('broadcast');
        }

        console.log(`Processed ${allMessages.length} messages into ${this.conversations.size} conversations`);
    }

    updateConversationMessages(conversationKey, newMessages) {
        if (!this.conversations.has(conversationKey)) {
            this.conversations.set(conversationKey, {
                type: conversationKey === 'broadcast' ? 'broadcast' : 'private',
                messages: [...newMessages],
                displayName: this.getConversationDisplayName(conversationKey)
            });
        } else {
            const conversation = this.conversations.get(conversationKey);
            // Replace all messages with the new ones (server has the complete history)
            conversation.messages = [...newMessages];
        }

        // If this is the active conversation, update the display
        if (this.activeConversation === conversationKey) {
            this.displayConversation(conversationKey);
        }

        this.updateConversationList();
    }

    displayConversation(conversationKey) {
        this.activeConversation = conversationKey;
        const conversation = this.conversations.get(conversationKey);

        if (!conversation) return;

        this.messageCountElement.textContent = conversation.messages.length;
        this.messagesContainer.innerHTML = '';

        if (conversation.messages.length === 0) {
            this.messagesContainer.innerHTML = `
                <div style="text-align: center; color: #999; padding: 20px;">
                    No messages in this conversation
                </div>
            `;
            return;
        }

        conversation.messages.forEach((msg, index) => {
            const messageElement = document.createElement('div');
            messageElement.className = `message ${msg.senderId === this.userId ? 'my-message' : 'other-message'}`;

            const direction = msg.receiverId ? `→ To: ${msg.receiverId}` : '→ Broadcast';
            const time = new Date(msg.timestamp).toLocaleTimeString();

            messageElement.innerHTML = `
                <div class="message-header">
                    From: ${msg.senderId} ${msg.senderId === this.userId ? '(You)' : ''} ${direction}
                    <span style="float: right;">${time}</span>
                </div>
                <div>${msg.content}</div>
            `;

            this.messagesContainer.appendChild(messageElement);
        });

        // Scroll to bottom
        this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }

    updateConversationList() {
        // Update the public keys section to show conversations instead
        if (this.conversations.size === 0) {
            this.publicKeysSection.style.display = 'none';
            return;
        }

        this.publicKeysSection.style.display = 'block';
        this.publicKeysList.innerHTML = '<h4>Conversations</h4>';

        this.conversations.forEach((conversation, key) => {
            const conversationElement = document.createElement('div');
            conversationElement.className = `conversation-item ${key === this.activeConversation ? 'active' : ''}`;
            conversationElement.style.cssText = `
                padding: 8px;
                margin: 5px 0;
                border: 1px solid #ddd;
                border-radius: 4px;
                cursor: pointer;
                background: ${key === this.activeConversation ? '#e6f7ff' : 'white'};
                transition: background-color 0.2s;
            `;
            conversationElement.innerHTML = `
                <strong>${conversation.displayName}</strong>
                <span style="float: right; color: #666; font-size: 12px;">
                    ${conversation.messages.length} messages
                </span>
            `;
            conversationElement.onclick = () => this.showConversation(key);
            this.publicKeysList.appendChild(conversationElement);
        });

        // Add refresh button
        const refreshButton = document.createElement('button');
        refreshButton.textContent = '🔄 Refresh All Messages';
        refreshButton.style.cssText = `
            margin-top: 10px;
            padding: 5px 10px;
            background: #28a745;
            color: white;
            border: none;
            border-radius: 4px;
            cursor: pointer;
        `;
        refreshButton.onclick = () => this.requestAllMessages();
        this.publicKeysList.appendChild(refreshButton);
    }

    showConversation(conversationKey) {
        this.displayConversation(conversationKey);
        this.updateConversationList();

        // Update receiver input for private conversations
        if (conversationKey !== 'broadcast') {
            const [user1, user2] = conversationKey.split('-').map(Number);
            const otherUserId = user1 === this.userId ? user2 : user1;
            this.receiverInput.value = otherUserId;
        } else {
            this.receiverInput.value = '';
        }
    }

    // NEW: Request all messages on demand
    requestAllMessages() {
        if (!this.isConnected || !this.stompClient) {
            this.showError('Not connected');
            return;
        }

        if (!this.userId) {
            this.showError('Please login first');
            return;
        }

        console.log('Requesting all messages for user:', this.userId);

        // Subscribe to all messages response
        this.stompClient.subscribe(`/topic/allMessages/${this.userId}`, (message) => {
            const history = JSON.parse(message.body);
            console.log('Received all messages:', history.messages.length);
            this.processAllMessages(history.messages);
        });

        // Send get all messages request
        this.stompClient.send('/app/getAllMessages', {}, JSON.stringify({ userId: this.userId }));
    }

    requestPublicKey() {
        if (!this.isConnected || !this.stompClient) {
            this.showError('Not connected');
            return;
        }

        const targetUserId = this.receiverInput.value.trim();
        if (!targetUserId) {
            this.showError('Please enter a user ID');
            return;
        }

        // Subscribe to public key response
        this.stompClient.subscribe(`/topic/publicKey/${targetUserId}`, (message) => {
            const response = JSON.parse(message.body);
            this.publicKeys.set(response.userId, response.publicKey);
            this.updatePublicKeysList();
        });

        // Send public key request
        this.stompClient.send('/app/getPublicKey', {}, JSON.stringify({ userId: parseInt(targetUserId) }));
    }

    sendMessage() {
        if (!this.isConnected || !this.stompClient) {
            this.showError('Not connected');
            return;
        }

        const message = this.messageInput.value.trim();
        const receiverId = this.receiverInput.value.trim();

        if (!message) {
            this.showError('Please enter a message');
            return;
        }

        if (!receiverId) {
            this.showError('Please enter a receiver ID');
            return;
        }

        const messageObj = {
            senderId: this.userId,
            receiverId: parseInt(receiverId),
            content: message,
            timestamp: Date.now()
        };

        this.stompClient.send('/app/message', {}, JSON.stringify(messageObj));

        // Add message to local conversation immediately for instant feedback
        const conversationKey = this.getConversationKey(this.userId, parseInt(receiverId));
        if (this.conversations.has(conversationKey)) {
            const conversation = this.conversations.get(conversationKey);
            conversation.messages.push(messageObj);
            this.displayConversation(conversationKey);
        }

        this.messageInput.value = '';
    }

    sendBroadcast() {
        if (!this.isConnected || !this.stompClient) {
            this.showError('Not connected');
            return;
        }

        const message = this.messageInput.value.trim();

        if (!message) {
            this.showError('Please enter a message');
            return;
        }

        const messageObj = {
            senderId: this.userId,
            receiverId: null,
            content: message,
            timestamp: Date.now()
        };

        this.stompClient.send('/app/message', {}, JSON.stringify(messageObj));

        // Add message to broadcast conversation immediately for instant feedback
        const broadcastConversation = this.conversations.get('broadcast');
        broadcastConversation.messages.push(messageObj);
        this.displayConversation('broadcast');

        this.messageInput.value = '';
    }

    updateConnectionStatus() {
        this.statusElement.textContent = this.isConnected ? 'Connected' : 'Disconnected';
        this.connectionSection.className = this.isConnected ? 'section connected' : 'section disconnected';
        this.connectBtn.disabled = this.isConnected;
        this.disconnectBtn.disabled = !this.isConnected;

        if (this.isConnected) {
            this.loginBtn.disabled = false;
        }
    }

    updateUserInfo() {
        this.userLoginElement.textContent = this.login;
        this.userIdElement.textContent = this.userId;
        this.userPublicKeyElement.textContent = this.publicKeys.get(this.userId)?.substring(0, 50) + '...';
    }

    updatePublicKeysList() {
        // This is now used for conversations, but keep the public keys display
        if (this.publicKeys.size > 0) {
            let keysElement = this.publicKeysList.querySelector('.public-keys-container');
            if (!keysElement) {
                keysElement = document.createElement('div');
                keysElement.className = 'public-keys-container';
                keysElement.innerHTML = '<h4>Public Keys</h4>';
                this.publicKeysList.appendChild(keysElement);
            }

            // Update public keys
            keysElement.innerHTML = '<h4>Public Keys</h4>';
            this.publicKeys.forEach((key, userId) => {
                const keyElement = document.createElement('div');
                keyElement.style.cssText = 'margin: 5px 0; padding: 5px; background: #f8f9fa; border-radius: 3px;';
                keyElement.innerHTML = `
                    <strong>User ${userId}:</strong> 
                    <span class="public-key">${key.substring(0, 50)}...</span>
                `;
                keysElement.appendChild(keyElement);
            });
        }
    }

    showLoginSection() {
        this.loginSection.style.display = 'block';
        this.userInfoSection.style.display = 'none';
        this.messageSection.style.display = 'none';
        this.publicKeysSection.style.display = 'none';
    }

    showUserInfoSection() {
        this.userInfoSection.style.display = 'block';
        this.loginSection.style.display = 'none';
    }

    showMessageSection() {
        this.messageSection.style.display = 'block';
        this.publicKeysSection.style.display = 'block';
    }

    hideAllSections() {
        this.loginSection.style.display = 'none';
        this.userInfoSection.style.display = 'none';
        this.messageSection.style.display = 'none';
        this.publicKeysSection.style.display = 'none';
    }

    showError(message) {
        this.errorMessage.textContent = message;
        this.errorSection.style.display = 'block';

        // Auto-hide error after 5 seconds
        setTimeout(() => {
            this.hideError();
        }, 5000);
    }

    hideError() {
        this.errorSection.style.display = 'none';
    }
}

// Global instance
let client = new WebSocketClient();

// Global functions for HTML buttons
function connect() {
    client.connect();
}

function disconnect() {
    client.disconnect();
}

function handleLogin() {
    client.handleLogin();
}

function requestPublicKey() {
    client.requestPublicKey();
}

function sendMessage() {
    client.sendMessage();
}

function sendBroadcast() {
    client.sendBroadcast();
}

// NEW: Global function to refresh all messages
function refreshAllMessages() {
    client.requestAllMessages();
}